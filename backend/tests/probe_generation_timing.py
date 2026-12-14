# Timing probe: realistic 7-day / 2hr generation through public ingress + event-loop blocking check
import os, sys, time, threading, datetime, requests
sys.path.insert(0, os.path.dirname(__file__))
from clerk_helpers import create_user, session_token, delete_user
from test_prepmate_api import BASE_URL

u = create_user("prepT")
tok, _ = session_token(u["id"])
H = {"Authorization": f"Bearer {tok}"}
date = (datetime.date.today() + datetime.timedelta(days=14)).isoformat()
requests.post(f"{BASE_URL}/api/me/profile", headers=H, json={
    "target_role": "SDE 1 / Junior SWE", "company_type": "FAANG / Big Tech", "interview_date": date,
    "daily_hours": 2, "topic_strengths": {}}, timeout=20).raise_for_status()

lat = []
stop = False
def ping():
    while not stop:
        t = time.time()
        try:
            requests.get(f"{BASE_URL}/api/", timeout=30)
        except Exception:
            pass
        lat.append(time.time() - t)
        time.sleep(1)
th = threading.Thread(target=ping); th.start()
t0 = time.time()
try:
    r = requests.post(f"{BASE_URL}/api/sheet/generate", headers=H, timeout=600)
    print("status", r.status_code, "elapsed", round(time.time() - t0, 1))
    if r.ok:
        print("meta", r.json()["sheet"]["meta"])
    else:
        print(r.text[:300])
except Exception as e:
    print("EXC", e, "elapsed", round(time.time() - t0, 1))
stop = True; th.join()
print("health max latency", round(max(lat), 2), "n", len(lat))
# check if saved anyway
g = requests.get(f"{BASE_URL}/api/sheet", headers=H, timeout=20).json()["sheet"]
print("persisted sheet:", None if not g else g["meta"])
delete_user(u["id"])
