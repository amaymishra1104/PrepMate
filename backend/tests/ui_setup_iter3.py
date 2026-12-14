# UI setup helper (iteration 3): creates TEST user + 3-day sheet, writes ids/ticket to /tmp/ui3.json
import json, sys, time
from datetime import date, timedelta
from pathlib import Path
import requests
from dotenv import dotenv_values
from pymongo import MongoClient
from clerk_helpers import create_user, session_token, sign_in_ticket, delete_user

BASE = dotenv_values("/app/frontend/.env")["REACT_APP_BACKEND_URL"].rstrip("/")
UA = "Mozilla/5.0 Chrome/120"
env = dotenv_values(Path("/app/backend/.env"))
MDB = MongoClient(env["MONGO_URL"])[env["DB_NAME"]]

if sys.argv[1:] == ["cleanup"]:
    d = json.load(open("/tmp/ui3.json"))
    for c in ("profiles", "sheets", "sheet_jobs", "progress"):
        MDB[c].delete_many({"user_id": d["user_id"]})
    delete_user(d["user_id"]); print("cleaned"); sys.exit()
if sys.argv[1:] == ["ticket"]:
    d = json.load(open("/tmp/ui3.json")); d["ticket"] = sign_in_ticket(d["user_id"])
    json.dump(d, open("/tmp/ui3.json", "w")); print("ticket ok"); sys.exit()

u = create_user("ui3")
s = requests.Session(); s.headers.update({"User-Agent": UA, "Authorization": "Bearer " + session_token(u["id"])[0]})
s.post(f"{BASE}/api/me/profile", json={"target_role": "SDE Intern", "company_type": "Product startup",
       "interview_date": (date.today() + timedelta(days=3)).isoformat(), "daily_hours": 1,
       "topic_strengths": {"Arrays & Hashing": 2}}).raise_for_status()
assert s.post(f"{BASE}/api/sheet/generate").status_code == 202
for _ in range(50):
    j = s.get(f"{BASE}/api/sheet/status").json()["job"]
    if j and j["status"] in ("done", "failed"): break
    time.sleep(5)
print("job", j["status"])
sh = MDB.sheets.find_one({"user_id": u["id"]})
probs = [{"id": p["id"], "fn": p["function_name"], "ref": p["reference_solution"], "topic": d["topic"]} for d in sh["days"] for p in d["problems"]]
json.dump({"user_id": u["id"], "ticket": sign_in_ticket(u["id"]), "probs": probs}, open("/tmp/ui3.json", "w"))
print("ok", len(probs), [p["topic"] for p in probs])
