import base64
import hashlib
import hmac
import json
import os
import secrets
import time

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

ROLES = ("admin", "staff")
HEADER = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9"
bearer = HTTPBearer(auto_error=False)


def derive(password, salt):
    return hashlib.scrypt(password.encode(), salt=salt, n=2**17, r=8, p=1,
                          maxmem=256*1024**2, dklen=32)


def verify(password, encoded):
    raw = bytes.fromhex(encoded)
    return hmac.compare_digest(derive(password, raw[:16]), raw[16:])


def configure():
    secret = os.getenv("JWT_SECRET", "")
    hashes = [os.getenv(role.upper()+"_HASH", "") for role in ROLES]
    if len(secret.encode()) < 32 or any(len(bytes.fromhex(x)) != 48 for x in hashes) or hashes[0]==hashes[1]:
        raise RuntimeError("Set JWT_SECRET and distinct ADMIN_HASH and STAFF_HASH as described in README")


def encode(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def signature(body):
    return encode(hmac.digest(os.environ["JWT_SECRET"].encode(), body.encode(), "sha256"))


def issue(role):
    claims = dict(sub=role, exp=int(time.time())+1800, iss="peoplepilot")
    body = HEADER + "." + encode(json.dumps(claims).encode())
    return body + "." + signature(body)


def current(auth: HTTPAuthorizationCredentials | None = Depends(bearer)):
    try:
        header, payload, sig = auth.credentials.split(".")
        if header == HEADER and hmac.compare_digest(signature(header+"."+payload), sig):
            data = json.loads(base64.urlsafe_b64decode(payload+"=="))
            if data["iss"]=="peoplepilot" and data["exp"]>time.time() and data["sub"] in ROLES:
                return data["sub"]
    except (ValueError, TypeError, KeyError, AttributeError):
        pass
    raise HTTPException(401, "Sign in again", headers={"WWW-Authenticate":"Bearer"})


def admin(role=Depends(current)):
    if role != "admin":
        raise HTTPException(403, "Admin access required")


if __name__ == "__main__":
    from getpass import getpass
    password = getpass("Demo password (at least 14 characters): ")
    if len(password)<14 or password != getpass("Confirm password: "):
        raise SystemExit("Password too short or confirmation failed")
    salt = secrets.token_bytes(16)
    print((salt + derive(password, salt)).hex())
