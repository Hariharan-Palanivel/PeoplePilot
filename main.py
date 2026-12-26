import os
from contextlib import asynccontextmanager
from datetime import date
from typing import Annotated, Literal

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

import auth
import db


@asynccontextmanager
async def lifespan(app):
    load_dotenv()
    auth.configure()
    db.setup()
    yield


app = FastAPI(title="PeoplePilot Demo", lifespan=lifespan)


@app.exception_handler(db.Conflict)
async def conflict(request, exc):
    return JSONResponse({"detail":"Duplicate record or record still in use."}, 409)


@app.exception_handler(db.Unavailable)
async def unavailable(request, exc):
    return JSONResponse({"detail":"Database unavailable. Try again later."}, 503)


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    error = exc.errors()[0]
    return JSONResponse({"detail":f"{error['loc'][-1]}: {error['msg']}"}, 422)


class Login(BaseModel):
    account: str = Field(max_length=20)
    password: str = Field(min_length=1, max_length=256)


@app.post("/api/login")
def login(body: Login):
    role = body.account
    if role not in auth.ROLES or not auth.verify(body.password, os.environ[role.upper()+"_HASH"]):
        raise HTTPException(401, "Incorrect account or password")
    return {"token":auth.issue(role), "role":role}


class Record(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


Label = Annotated[str, StringConstraints(min_length=2, max_length=60)]
Id = Annotated[int, Field(gt=0, le=2147483647, strict=True)]


class Department(Record):
    name: Label
    location: Label

    @field_validator("name")
    @classmethod
    def normalize(cls, value):
        return value.title()


class Employee(Record):
    name: Label
    title: Label
    department_id: Id
    email: str = Field(pattern=r"^[a-z0-9_-]+@example\.invalid$", max_length=100)
    status: Literal["Active","On leave","Inactive"]


class Attendance(Record):
    employee_id: Id
    work_date: date = Field(ge=date(2000,1,1), le=date(2099,12,31))
    status: Literal["Present","Absent","Leave"]

    @field_validator("work_date", mode="before")
    @classmethod
    def calendar_date(cls, value):
        if not isinstance(value, str) or len(value)!=10 or value[4] != "-":
            raise ValueError("Use YYYY-MM-DD")
        return value


class Payroll(Record):
    employee_id: Id
    pay_month: str = Field(pattern=r"^20[0-9]{2}-(0[1-9]|1[0-2])$")
    amount_cents: int = Field(gt=0, le=100000000, strict=True)
    status: Literal["Pending","Paid"]


def routes(table, model):
    # Table and column names come exclusively from this registry and typed models.
    path = "/api/"+table
    read = [Depends(auth.admin if table=="payroll" else auth.current)]
    write = [Depends(auth.admin)]

    def lookup(run, id):
        row = run(f"SELECT * FROM {table} WHERE id=?", (id,)).fetchone()
        if not row:
            raise HTTPException(404, "Record not found")
        return dict(row)

    @app.get(path, dependencies=read)
    def records():
        with db.connect() as run:
            return [dict(r) for r in run(f"SELECT * FROM {table} ORDER BY id DESC").fetchall()]

    @app.get(path+"/{id}", dependencies=read)
    def detail(id: int):
        with db.connect() as run:
            return lookup(run, id)

    @app.post(path, dependencies=write, status_code=201)
    def create(body: model):
        with db.connect() as run:
            id = db.insert(run, table, body.model_dump(mode="json"))
            return lookup(run, id)

    @app.put(path+"/{id}", dependencies=write)
    def update(id: int, body: model):
        values = body.model_dump(mode="json")
        assignments = ", ".join(f"{k}=?" for k in values)
        with db.connect() as run:
            run(f"UPDATE {table} SET {assignments} WHERE id=?", (*values.values(),id))
            return lookup(run, id)

    @app.delete(path+"/{id}", dependencies=write, status_code=204)
    def remove(id: int):
        with db.connect() as run:
            if not run(f"DELETE FROM {table} WHERE id=?", (id,)).rowcount:
                raise HTTPException(404, "Record not found")


for table, model in [("employees",Employee), ("departments",Department),
                     ("attendance",Attendance), ("payroll",Payroll)]:
    routes(table, model)
