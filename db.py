"""Small DB-API adapter. Only internal schema constants become identifiers."""
import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

DB_FILE = Path(__file__).with_name("peoplepilot.db")
SCHEMA = {
    "departments": "name VARCHAR(60) NOT NULL UNIQUE, location VARCHAR(60) NOT NULL",
    "employees": """name VARCHAR(70) NOT NULL, email VARCHAR(100) NOT NULL UNIQUE,
        title VARCHAR(70) NOT NULL, department_id INTEGER NOT NULL, status VARCHAR(20) NOT NULL,
        FOREIGN KEY(department_id) REFERENCES departments(id)""",
    "attendance": """employee_id INTEGER NOT NULL, work_date DATE NOT NULL,
        status VARCHAR(20) NOT NULL, UNIQUE(employee_id, work_date),
        FOREIGN KEY(employee_id) REFERENCES employees(id)""",
    "payroll": """employee_id INTEGER NOT NULL, pay_month CHAR(7) NOT NULL,
        amount_cents INTEGER NOT NULL, status VARCHAR(20) NOT NULL,
        UNIQUE(employee_id, pay_month), FOREIGN KEY(employee_id) REFERENCES employees(id)"""
}


class Conflict(Exception):
    pass


class Unavailable(Exception):
    pass


@contextmanager
def connect():
    engine = os.getenv("DB_ENGINE", "sqlite")
    if engine == "mysql":
        import pymysql as driver
        def open_db():
            return driver.connect(host=os.environ["MYSQL_HOST"], port=int(os.getenv("MYSQL_PORT","3306")),
                                  user=os.environ["MYSQL_USER"], password=os.environ["MYSQL_PASSWORD"],
                                  database=os.environ["MYSQL_DATABASE"], charset="utf8mb4",
                                  cursorclass=driver.cursors.DictCursor, connect_timeout=5)
    elif engine == "sqlite":
        driver = sqlite3
        def open_db():
            db = sqlite3.connect(DB_FILE)
            db.row_factory = sqlite3.Row
            db.execute("PRAGMA foreign_keys=ON")
            return db
    else:
        raise ValueError("Unsupported DB_ENGINE")
    try:
        db = open_db()
        try:
            def execute(sql, args=()):
                cursor = db.cursor()
                cursor.execute(sql.replace("?", "%s") if engine == "mysql" else sql, args)
                return cursor
            yield execute
            db.commit()
        finally:
            db.close()
    except driver.IntegrityError as exc:
        raise Conflict from exc
    except driver.Error as exc:
        raise Unavailable from exc


def setup():
    mysql = os.getenv("DB_ENGINE") == "mysql"
    auto = "AUTO_INCREMENT" if mysql else "AUTOINCREMENT"
    suffix = " ENGINE=InnoDB" if mysql else ""
    with connect() as run:
        for table, columns in SCHEMA.items():
            run(f"CREATE TABLE IF NOT EXISTS {table} (id INTEGER PRIMARY KEY {auto}, {columns}){suffix}")


def insert(run, table, values):
    fields = ", ".join(values)
    marks = ", ".join("?" for _ in values)
    return run(f"INSERT INTO {table} ({fields}) VALUES ({marks})", tuple(values.values())).lastrowid


def seed():
    from datetime import date
    setup()
    with connect() as run:
        if run("SELECT id FROM departments LIMIT 1").fetchone():
            raise SystemExit("Seed requires empty demo tables")
        departments = [insert(run, "departments", dict(name=n, location=l)) for n,l in [
            ("Engineering","Orbit HQ"), ("Design","Remote"), ("Operations","Orbit HQ"), ("Growth","Remote")]]
        today = date.today().isoformat()
        for i, name in enumerate("Nova Pixel,Indigo Kite,Clover Byte,Atlas Comet,Coral Quill,Azure Finch,Maple Circuit,Luna Slate,Ember Cloud,Moss Beacon,Opal Drift,Cedar Echo".split(",")):
            eid = insert(run, "employees", dict(name=name, email=f"demo{i+1}@example.invalid",
                title=["Developer","Product designer","Coordinator","Strategist"][i%4],
                department_id=departments[i%4], status="On leave" if i==3 else "Active"))
            insert(run, "attendance", dict(employee_id=eid, work_date=today,
                   status="Leave" if i==3 else "Absent" if i==6 else "Present"))
            insert(run, "payroll", dict(employee_id=eid, pay_month=today[:7],
                   amount_cents=320000+i*13500, status="Pending" if i%3==0 else "Paid"))


if __name__ == "__main__":
    from dotenv import load_dotenv
    load_dotenv()
    seed()
