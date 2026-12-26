import os
import tempfile
import unittest
from unittest.mock import patch
from pathlib import Path

from fastapi.testclient import TestClient
import auth
import db
from main import app


class Workflows(unittest.TestCase):
    def setUp(self):
        folder = self.enterContext(tempfile.TemporaryDirectory(dir="."))
        self.enterContext(patch.object(db, "DB_FILE", Path(folder)/"test.db"))
        self.enterContext(patch.dict(os.environ, dict(DB_ENGINE="sqlite", JWT_SECRET="test"*8,
            ADMIN_HASH="00"*48, STAFF_HASH="11"*48)))
        self.client = self.enterContext(TestClient(app))

    def signin(self, account):
        with patch.object(auth,"verify",return_value=True) as check:
            response = self.client.post("/api/login", json=dict(account=account,password="fixture"))
            check.assert_called_once_with("fixture",os.environ[account.upper()+"_HASH"])
        self.client.headers["Authorization"] = "Bearer "+response.json()["token"]

    def test_auth(self):
        self.assertEqual(self.client.get("/api/employees").status_code,401)
        self.assertEqual(self.client.post("/api/login",json=dict(account="admin",password="wrong")).status_code,401)
        self.signin("staff")
        with patch("auth.time.time", return_value=9999999999):
            self.assertEqual(self.client.get("/api/employees").status_code,401)
        self.client.headers["Authorization"] += "x"
        self.assertEqual(self.client.get("/api/employees").status_code,401)

    def test_staff(self):
        db.seed()
        self.signin("staff")
        for table in db.SCHEMA:
            url = "/api/"+table
            for suffix in ["","/1"]:
                self.assertEqual(self.client.get(url+suffix).status_code,403 if table=="payroll" else 200)
            for method,suffix in [("POST",""),("PUT","/1"),("DELETE","/1")]:
                self.assertEqual(self.client.request(method,url+suffix,json={}).status_code,403)

    def test_admin(self):
        self.signin("admin")
        c = self.client
        items = dict(departments=dict(name="Design",location="Orbit"),
            employees=dict(name="Nova Pixel",title="Artist",email="nova@example.invalid",department_id=1,status="Active"),
            attendance=dict(employee_id=1,work_date="2026-01-01",status="Present"),
            payroll=dict(employee_id=1,pay_month="2026-01",amount_cents=500,status="Paid"))
        for key, item in items.items():
            url = "/api/"+key
            self.assertEqual(c.post(url,json=item).status_code,201)
            self.assertEqual(c.post(url,json=item).status_code,409)
            item.update(dict(departments=dict(location="Remote"),employees=dict(title="Designer"),
                attendance=dict(status="Leave"),payroll=dict(amount_cents=600))[key])
            self.assertEqual(c.put(url+"/1",json=item).status_code,200)
            self.assertEqual(c.get(url).json(),[dict(item,id=1)])
        self.assertEqual(c.delete("/api/employees/1").status_code,409)
        for key, changes in [("employees",dict(email="x@example.com")),("attendance",dict(work_date="2026-02-31")),
                             ("payroll",dict(amount_cents=-1)),("departments",dict(name=" "))]:
            self.assertEqual(c.post("/api/"+key,json=items[key]|changes).status_code,422)
        for key in reversed(items):
            url="/api/"+key+"/1"
            self.assertEqual(c.delete(url).status_code,204)
            self.assertEqual(c.get(url).status_code,404)
