# Testing: Emergent-managed Clerk (web)

On preview the app uses Clerk's development instance. Clerk's bot protection blocks
sign-up and password sign-in from automated/headless browsers (passes invisibly for
real users). Do NOT rewrite auth or drop Clerk because of this.

## Backend (signed-in API calls)
Create a test user + session token with the dev secret key (read from env, falling
back to /app/backend/.env inside the script — never print the key):

```python
import os, json, urllib.request
def _dev_secret(name="CLERK_SECRET_KEY"):
    if os.environ.get(name): return os.environ[name]
    for path in ("/app/backend/.env", "/app/.env"):
        if os.path.exists(path):
            for line in open(path):
                if line.startswith(name + "="): return line.split("=", 1)[1].strip().strip('"')
    raise SystemExit(name + " is not set")
SK = _dev_secret()  # sk_test_… ; never print it
def bapi(path, body):
    req = urllib.request.Request("https://api.clerk.com/v1" + path, data=json.dumps(body).encode(), method="POST",
        headers={"Authorization": "Bearer " + SK, "Content-Type": "application/json", "User-Agent": "emergent-test"})
    return json.load(urllib.request.urlopen(req))
user = bapi("/users", {"email_address": ["jane+clerk_test@example.com"], "password": "Test-pass-12345!", "skip_password_checks": True})
session = bapi("/sessions", {"user_id": user["id"]})
token = bapi(f"/sessions/{session['id']}/tokens", {"expires_in_seconds": 600})["jwt"]
# curl -H "Authorization: Bearer $token" "$REACT_APP_BACKEND_URL/api/<route>" → 200; without → 401
```
Test isolation with two users: user B must not see user A's data.

## UI (signed-in screens)
Create a one-time sign-in ticket for the same user, open <preview_url>/sign-in, wait
for window.Clerk?.loaded, and sign in directly in page JS:
```python
ticket = bapi("/sign_in_tokens", {"user_id": user["id"], "expires_in_seconds": 600})["token"]
# In Playwright page JS on <preview_url>/sign-in:
#   const si = await window.Clerk.client.signIn.create({strategy: "ticket", ticket});
#   await window.Clerk.setActive({session: si.createdSessionId});
```
Sign-up by hand: `+clerk_test` emails always get verification code `424242`.

## Verify
Protected API 401 without token, 200 with; per-user data isolation; signed-in UI renders.
Never open/cat/grep backend/.env (holds the Clerk secret key).
