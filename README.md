# PeoplePilot

Portfolio project 01 · synthetic dashboard demo. Use only invented data. Never enter real employee, banking, tax or payroll information. No accounts or secrets are bundled.

## Public portfolio preview on GitHub Pages

The checked-in docs folder is the entire static website. Publish only that folder from the main branch of the PeoplePilot repository. The project URL must end in /PeoplePilot/ with matching case. No GitHub build step, server, Python, database, secrets or environment settings are needed. Keep .nojekyll, licenses.txt, index.html and the referenced assets together. Do not expose the repository root, local API, development server, database or .env through a web server.

Anyone can switch views. Both are read-only. Admin includes sample payroll. Staff hides that tab for illustration. Every fixture is public, including payroll, and the role selector provides no authentication or confidentiality. The demo uses invented data from demo.js and the visitor's local date. Search stays in browser memory. Refresh resets the view. Never put personal information or secrets in fixtures or frontend code. The host may log ordinary web requests.

### Rebuild when changing the frontend

Use Node 22.12+ (tested with 24.16.0) and the frontend packages in package.json. With dependencies available, run npm.cmd run build then npm.cmd run preview and open /PeoplePilot/ on the printed origin. The included output was compiled with React and React DOM 19.3.1, lucide-react 0.468.0 and Vite 6.4.6 using temporary package aliases. The manifest targets Vite 7. No lockfile is included, so later builds may differ.

The build preserves existing docs files. Before publishing, review all of docs and remove obsolete assets from earlier builds. Check the two role previews, search, filters and refresh. Confirm only static files are requested. Upload the updated source and docs together. Publishing from main /docs can update the live site on each push.

## Local full-stack setup

Use Python 3.12 and Node 22.12+ from this directory. The commands below are for PowerShell. Review dependencies before installing. No global packages or shell policy changes are needed.

1. Create the local environment and install packages.

   ~~~powershell
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   npm.cmd install
   Copy-Item .env.example .env
   ~~~

2. Configure the ignored local .env file before starting the API. Only copy the template on first setup. Use a unique random secret and two different demo passwords. The following commands print a secret, then prompt twice for separate passwords and output their salted hashes. Put the three outputs in JWT_SECRET, ADMIN_HASH and STAFF_HASH respectively. Keep the passwords private and separate from .env. Shell environment variables override .env.

   ~~~powershell
   .\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
   .\.venv\Scripts\python.exe auth.py
   .\.venv\Scripts\python.exe auth.py
   ~~~

3. SQLite is the default. Optionally seed an empty demo database once with four departments, twelve invented profiles and matching attendance and payroll rows for the server's current day and month. Without seeding, startup creates empty tables. Create a department before creating employees.

   ~~~powershell
   .\.venv\Scripts\python.exe db.py
   .\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
   ~~~

4. In another terminal run npm.cmd run dev and open the local address Vite prints. Vite proxies /api to port 8000. Select Admin or Staff and enter the corresponding demo password. To check the optimized bundle run npm.cmd run build:local followed by npm.cmd run preview:local. Keep both services on loopback.

### Optional MySQL

Use a dedicated empty MySQL 8 demo schema with utf8mb4 and a schema-scoped account that can create tables and perform CRUD. Install the optional driver in the virtual environment with:

~~~powershell
.\.venv\Scripts\python.exe -m pip install "PyMySQL[rsa]>=1.1,<2"
~~~

Set DB_ENGINE=mysql and fill in MYSQL_HOST, MYSQL_PORT, MYSQL_DATABASE, MYSQL_USER and MYSQL_PASSWORD in .env before seeding or starting. Use local MySQL only. The adapter uses InnoDB foreign keys. Switching engines does not transfer data. Startup creates missing tables only. There are no migrations.

## Access and workflows

| Resource | Staff | Admin |
| --- | --- | --- |
| Departments, employees, attendance | Read all | Read and write |
| Payroll | No access | Read and write |

Interactive API docs are at http://127.0.0.1:8000/docs. POST /api/login accepts JSON with account (admin or staff) and password. Use the returned token as a Bearer token. Each of /api/employees, /api/departments, /api/attendance and /api/payroll supports GET and POST. Append /{id} for GET, full PUT or DELETE. The API rejects unauthorized access, invalid values, duplicate keys and deletion of referenced records. Remove dependent rows first.

Search and filters operate on loaded lists. Employee aliases must use lowercase letters, digits, hyphens or underscores and end in @example.invalid. Attendance allows one entry per employee per day. The percentage uses present entries divided by recorded entries for the browser's local date. Missing entries are excluded. Payroll stores a single positive USD amount in integer cents per employee per month. Paid is just a label. No money moves.

## Verification

~~~powershell
.\.venv\Scripts\python.exe -m unittest -v
~~~

Tests use temporary SQLite files inside this folder and isolated environment values. They exercise failed password verification, signed token checks, staff restrictions, admin CRUD, validation and conflicts. Successful login tests substitute the password verifier. For a manual check, sign in with both local passwords, confirm staff cannot see payroll or write controls, then use admin to add a department, employee, attendance and payroll entry. Search, edit and delete in reverse dependency order. Check narrow layouts and horizontal table scrolling. Repeat against a separate MySQL demo schema to verify that adapter.

## Limitations

This demo uses two shared role identities, scrypt (128 MiB per verification plus overhead), and a small HS256 JWT implementation with a fixed algorithm, issuer and 30-minute expiry. The browser holds the token in memory. Refresh or sign-out clears the browser session. Issued tokens remain valid until expiry or signing key rotation. Startup checks configuration format, not secret strength. There is no rate limiting, MFA, token revocation, audit trail, per-employee privacy, TLS configuration, backup strategy or production security review. Lists load in full. Concurrent edits can overwrite each other. Free text cannot be guaranteed synthetic. There are no tax, benefit, leave, legal compliance or wage calculations. Do not deploy this as an HR or payroll service.
