# Iteration 3: AI code review (POST /api/problems/{id}/review) and mastery heatmap (GET /api/mastery)
import time
from datetime import date, timedelta
from pathlib import Path

import pytest
import requests
from dotenv import dotenv_values
from pymongo import MongoClient

from clerk_helpers import create_user, session_token, delete_user

BASE_URL = dotenv_values("/app/frontend/.env")["REACT_APP_BACKEND_URL"].rstrip("/")
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36"
_benv = dotenv_values(Path("/app/backend/.env"))
MDB = MongoClient(_benv["MONGO_URL"])[_benv["DB_NAME"]]
BASE_TOPICS = requests.get(f"{BASE_URL}/api/topics", headers={"User-Agent": UA}).json()["topics"]

PROFILE = {
    "target_role": "SDE Intern",
    "company_type": "Product startup",
    "interview_date": (date.today() + timedelta(days=3)).isoformat(),
    "daily_hours": 1,
    "topic_strengths": {"Arrays & Hashing": 2, "Two Pointers": 3},
}


def _session(token):
    s = requests.Session()
    s.headers.update({"User-Agent": UA, "Content-Type": "application/json", "Authorization": f"Bearer {token}"})
    return s


@pytest.fixture(scope="module")
def ctx():
    ua, ub = create_user("rvA"), create_user("rvB")
    a, b = _session(session_token(ua["id"])[0]), _session(session_token(ub["id"])[0])
    try:
        # mastery before any sheet: all topics, mastery null
        pre = a.get(f"{BASE_URL}/api/mastery")
        assert a.post(f"{BASE_URL}/api/me/profile", json=PROFILE).status_code == 200
        assert a.post(f"{BASE_URL}/api/sheet/generate").status_code == 202
        deadline, status = time.time() + 240, None
        while time.time() < deadline:
            job = a.get(f"{BASE_URL}/api/sheet/status").json()["job"]
            status = job and job.get("status")
            if status in ("done", "failed"):
                break
            time.sleep(5)
        assert status == "done", f"generation status={status}"
        sheet = MDB.sheets.find_one({"user_id": ua["id"]}, {"_id": 0})
        probs = [(d, p) for d in sheet["days"] for p in d["problems"]]
        yield {"a": a, "b": b, "ua": ua, "pre": pre, "sheet": sheet, "probs": probs}
    finally:
        for u in (ua, ub):
            for c in ("profiles", "sheets", "sheet_jobs", "progress"):
                MDB[c].delete_many({"user_id": u["id"]})
            delete_user(u["id"])


def _mastery(ctx):
    r = ctx["a"].get(f"{BASE_URL}/api/mastery")
    assert r.status_code == 200
    return r.json()["topics"]


def _cell(topics, pid):
    for t in topics:
        for c in t["problems"]:
            if c["id"] == pid:
                return t, c
    raise AssertionError("cell not found")


# --- mastery ---
def test_mastery_no_sheet_and_auth(ctx):
    assert ctx["pre"].status_code == 200
    rows = ctx["pre"].json()["topics"]
    assert [r["topic"] for r in rows] == BASE_TOPICS and len(rows) == 9
    assert all(r["mastery"] is None and r["problems"] == [] for r in rows)
    assert requests.get(f"{BASE_URL}/api/mastery", headers={"User-Agent": UA}).status_code == 401


def test_mastery_initial_state(ctx):
    rows = _mastery(ctx)
    names = [r["topic"] for r in rows]
    assert all(t in names for t in BASE_TOPICS)
    plan_topics = {d["topic"] for d in ctx["sheet"]["days"]}
    for r in rows:
        if r["topic"] in plan_topics:
            assert r["mastery"] == 0 and r["total"] > 0 and r["solved"] == 0
            assert all(c["status"] == "new" for c in r["problems"])
        else:
            assert r["mastery"] is None and r["total"] == 0
    assert len(rows) == 9, f"extra topics: {names}"
    # user B sees nothing of A
    rb = ctx["b"].get(f"{BASE_URL}/api/mastery").json()["topics"]
    assert all(r["problems"] == [] for r in rb)


def test_failing_run_marks_attempted(ctx):
    d, p = ctx["probs"][0]
    code = f"def {p['function_name']}(*args):\n    return '__wrong__'\n"
    r = ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/run", json={"language": "python", "code": code})
    assert r.status_code == 200 and r.json()["all_passed"] is False
    t, c = _cell(_mastery(ctx), p["id"])
    assert c["status"] == "attempted" and c["attempts"] == 1
    assert t["mastery"] == round(100 * 0.2 / t["total"])


def test_passing_run_marks_solved_and_mastery_rises(ctx):
    d, p = ctx["probs"][1]
    before, _ = _cell(_mastery(ctx), p["id"])
    r = ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/run",
                      json={"language": "python", "code": p["reference_solution"]})
    assert r.json()["all_passed"] is True, r.json()
    t, c = _cell(_mastery(ctx), p["id"])
    assert c["status"] == "solved"
    assert t["mastery"] > before["mastery"] and t["solved"] == before["solved"] + 1


def test_hint_then_pass_marks_solved_hints(ctx):
    d, p = ctx["probs"][2]
    assert ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/hints/reveal").status_code == 200
    r = ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/run",
                      json={"language": "python", "code": p["reference_solution"]})
    assert r.json()["all_passed"] is True, r.json()
    t, c = _cell(_mastery(ctx), p["id"])
    assert c["status"] == "solved_hints" and c["hints"] == 1


# --- review ---
REVIEW_KEYS = {"time_complexity", "space_complexity", "time_explanation", "space_explanation",
               "optimal_time", "is_optimal", "summary", "suggestions", "rating", "tests_passed", "tests_total"}


def _check_review(rv, total):
    missing = REVIEW_KEYS - set(rv)
    assert not missing, missing
    assert isinstance(rv["time_complexity"], str) and rv["time_complexity"].startswith("O(")
    assert isinstance(rv["space_complexity"], str) and rv["space_complexity"].startswith("O(")
    assert isinstance(rv["is_optimal"], bool)
    assert isinstance(rv["suggestions"], list) and 1 <= len(rv["suggestions"]) <= 4
    assert isinstance(rv["rating"], int) and 1 <= rv["rating"] <= 5
    assert rv["tests_total"] == total and isinstance(rv["summary"], str) and rv["summary"]


def test_review_python_saved(ctx):
    d, p = ctx["probs"][1]
    r = ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/review",
                      json={"language": "python", "code": p["reference_solution"]}, timeout=120)
    assert r.status_code == 200, r.text
    rv = r.json()["review"]
    _check_review(rv, len(p["test_cases"]))
    assert rv["tests_passed"] == rv["tests_total"] and rv["language"] == "python"
    print("PY_REVIEW", rv["time_complexity"], rv["space_complexity"], rv["optimal_time"], rv["is_optimal"], rv["rating"])
    g = ctx["a"].get(f"{BASE_URL}/api/problems/{p['id']}").json()
    assert g["progress"]["last_review"] == rv


def test_review_javascript_bruteish(ctx):
    d, p = ctx["probs"][0]
    code = f"function {p['function_name']}(...args) {{ return null; }}"
    r = ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/review",
                      json={"language": "javascript", "code": code}, timeout=120)
    assert r.status_code == 200, r.text
    rv = r.json()["review"]
    _check_review(rv, len(p["test_cases"]))
    assert rv["tests_passed"] == 0 and rv["language"] == "javascript"
    print("JS_REVIEW", rv["rating"], rv["suggestions"][:1])
    # review does not mark solved / change status
    _, c = _cell(_mastery(ctx), p["id"])
    assert c["status"] == "attempted"


def test_review_auth_isolation_validation(ctx):
    d, p = ctx["probs"][0]
    body = {"language": "python", "code": "x=1"}
    assert requests.post(f"{BASE_URL}/api/problems/{p['id']}/review", json=body,
                         headers={"User-Agent": UA}).status_code == 401
    assert ctx["b"].post(f"{BASE_URL}/api/problems/{p['id']}/review", json=body).status_code == 404
    assert ctx["a"].post(f"{BASE_URL}/api/problems/nope/review", json=body).status_code == 404
    assert ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/review",
                         json={"language": "ruby", "code": "x"}).status_code == 422
    assert ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/review",
                         json={"language": "python", "code": ""}).status_code == 422
