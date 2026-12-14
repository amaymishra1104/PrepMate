# PrepMate API regression: public routes, auth guard, profile CRUD, sheet generation, isolation
import os
import sys
import datetime
import pytest
import requests

sys.path.insert(0, os.path.dirname(__file__))
from clerk_helpers import create_user, session_token, delete_user  # noqa: E402


def _base():
    url = os.environ.get("REACT_APP_BACKEND_URL")
    if not url:
        for line in open("/app/frontend/.env"):
            if line.startswith("REACT_APP_BACKEND_URL="):
                url = line.split("=", 1)[1].strip()
    return url.rstrip("/")


BASE_URL = _base()


@pytest.fixture(scope="module")
def users():
    a = create_user("prepA")
    b = create_user("prepB")
    ta, _ = session_token(a["id"])
    tb, _ = session_token(b["id"])
    yield {"a": (a, ta), "b": (b, tb)}
    delete_user(a["id"])
    delete_user(b["id"])


def h(tok):
    return {"Authorization": f"Bearer {tok}"}


# Public endpoints
class TestPublic:
    def test_health(self):
        r = requests.get(f"{BASE_URL}/api/", timeout=20)
        assert r.status_code == 200 and r.json()["status"] == "ok"

    def test_topics(self):
        r = requests.get(f"{BASE_URL}/api/topics", timeout=20)
        assert r.status_code == 200
        assert "Arrays & Hashing" in r.json()["topics"]
        assert len(r.json()["topics"]) == 9


# Auth guard
class TestAuthGuard:
    @pytest.mark.parametrize("method,path", [("get", "/api/me/profile"), ("post", "/api/me/profile"),
                                             ("get", "/api/sheet"), ("post", "/api/sheet/generate")])
    def test_401_without_token(self, method, path):
        r = getattr(requests, method)(f"{BASE_URL}{path}", json={}, timeout=20)
        assert r.status_code == 401

    def test_401_bad_token(self):
        r = requests.get(f"{BASE_URL}/api/me/profile", headers=h("garbage.token.x"), timeout=20)
        assert r.status_code == 401


# Profile + sheet flows
class TestProfileAndSheet:
    def test_new_user_empty(self, users):
        _, ta = users["a"]
        r = requests.get(f"{BASE_URL}/api/me/profile", headers=h(ta), timeout=20)
        assert r.status_code == 200 and r.json()["profile"] is None
        r = requests.get(f"{BASE_URL}/api/sheet", headers=h(ta), timeout=20)
        assert r.status_code == 200 and r.json()["sheet"] is None

    def test_generate_without_profile_400(self, users):
        _, ta = users["a"]
        r = requests.post(f"{BASE_URL}/api/sheet/generate", headers=h(ta), timeout=60)
        assert r.status_code == 400

    def test_profile_validation(self, users):
        _, ta = users["a"]
        r = requests.post(f"{BASE_URL}/api/me/profile", headers=h(ta),
                          json={"target_role": "x", "company_type": "y", "daily_hours": 9}, timeout=20)
        assert r.status_code == 422

    def test_save_and_get_profile(self, users):
        _, ta = users["a"]
        date = (datetime.date.today() + datetime.timedelta(days=3)).isoformat()
        payload = {"target_role": "SWE Intern", "company_type": "Fast-growing Tech / Unicorn",
                   "interview_date": date, "daily_hours": 1,
                   "topic_strengths": {"Arrays & Hashing": 1, "Graphs": 5}}
        r = requests.post(f"{BASE_URL}/api/me/profile", headers=h(ta), json=payload, timeout=20)
        assert r.status_code == 200
        p = r.json()["profile"]
        assert p["target_role"] == "SWE Intern" and p["interview_date"] == date
        assert "_id" not in p
        g = requests.get(f"{BASE_URL}/api/me/profile", headers=h(ta), timeout=20).json()["profile"]
        assert g["daily_hours"] == 1 and g["topic_strengths"]["Graphs"] == 5
        assert g["company_type"] == "Fast-growing Tech / Unicorn"

    def test_generate_sheet(self, users):
        _, ta = users["a"]
        r = requests.post(f"{BASE_URL}/api/sheet/generate", headers=h(ta), timeout=290)
        assert r.status_code == 200, r.text[:300]
        sheet = r.json()["sheet"]
        assert sheet["meta"]["num_days"] == 3
        assert len(sheet["days"]) == 3
        # weakest topic first
        assert sheet["days"][0]["topic"] == "Arrays & Hashing"
        assert sheet["meta"]["total_problems"] > 0
        for d in sheet["days"]:
            for p in d["problems"]:
                for k in ("statement", "examples", "constraints", "test_cases", "topic", "pattern",
                          "difficulty", "estimated_minutes"):
                    assert k in p and p[k] not in (None, ""), k
                assert p["verified"] is True
                assert p["num_test_cases"] >= 1
                assert "reference_solution" not in p
        print("META", sheet["meta"])

    def test_get_sheet_persisted(self, users):
        _, ta = users["a"]
        r = requests.get(f"{BASE_URL}/api/sheet", headers=h(ta), timeout=20)
        assert r.status_code == 200
        s = r.json()["sheet"]
        assert s is not None and len(s["days"]) == 3

    def test_isolation(self, users):
        _, tb = users["b"]
        assert requests.get(f"{BASE_URL}/api/me/profile", headers=h(tb), timeout=20).json()["profile"] is None
        assert requests.get(f"{BASE_URL}/api/sheet", headers=h(tb), timeout=20).json()["sheet"] is None
