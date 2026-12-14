# Clerk dev-instance helpers for tests: create users, session tokens, sign-in tickets
import os
import json
import uuid
import urllib.request


def _dev_secret(name="CLERK_SECRET_KEY"):
    if os.environ.get(name):
        return os.environ[name]
    for path in ("/app/backend/.env", "/app/.env"):
        if os.path.exists(path):
            for line in open(path):
                if line.startswith(name + "="):
                    return line.split("=", 1)[1].strip().strip('"')
    raise SystemExit(name + " is not set")


def _req(method, path, body=None):
    sk = _dev_secret()
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request("https://api.clerk.com/v1" + path, data=data, method=method,
                                 headers={"Authorization": "Bearer " + sk, "Content-Type": "application/json",
                                          "User-Agent": "emergent-test"})
    return json.load(urllib.request.urlopen(req))


def bapi(path, body):
    return _req("POST", path, body)


def create_user(prefix="test"):
    email = f"{prefix}{uuid.uuid4().hex[:8]}+clerk_test@example.com"
    return bapi("/users", {"email_address": [email], "password": "Test-pass-12345!",
                           "skip_password_checks": True, "first_name": "TEST_" + prefix})


def session_token(user_id, ttl=3600):
    s = bapi("/sessions", {"user_id": user_id})
    return bapi(f"/sessions/{s['id']}/tokens", {"expires_in_seconds": ttl})["jwt"], s["id"]


def fresh_token(session_id, ttl=3600):
    return bapi(f"/sessions/{session_id}/tokens", {"expires_in_seconds": ttl})["jwt"]


def sign_in_ticket(user_id):
    return bapi("/sign_in_tokens", {"user_id": user_id, "expires_in_seconds": 600})["token"]


def delete_user(user_id):
    try:
        _req("DELETE", f"/users/{user_id}")
    except Exception:
        pass
