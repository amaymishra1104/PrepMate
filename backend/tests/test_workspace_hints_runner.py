# Iteration 2 regression: problem workspace API (GET problem, hint reveal, code runner, today banner, isolation)
import os
import json
import time
from datetime import date, timedelta
from pathlib import Path

import pytest
import requests
from dotenv import dotenv_values
from pymongo import MongoClient

from clerk_helpers import create_user, session_token, fresh_token, delete_user

BASE_URL = dotenv_values("/app/frontend/.env")["REACT_APP_BACKEND_URL"].rstrip("/")
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36"
_benv = dotenv_values(Path("/app/backend/.env"))
MDB = MongoClient(_benv["MONGO_URL"])[_benv["DB_NAME"]]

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
    ua, ub = create_user("wsA"), create_user("wsB")
    ta, _ = session_token(ua["id"])
    tb, _ = session_token(ub["id"])
    a, b = _session(ta), _session(tb)
    assert a.post(f"{BASE_URL}/api/me/profile", json=PROFILE).status_code == 200
    r = a.post(f"{BASE_URL}/api/sheet/generate")
    assert r.status_code == 202, r.text
    # second call while running -> 409
    r2 = a.post(f"{BASE_URL}/api/sheet/generate")
    conflict = r2.status_code
    deadline = time.time() + 240
    status = None
    while time.time() < deadline:
        job = a.get(f"{BASE_URL}/api/sheet/status").json()["job"]
        status = job and job.get("status")
        if status in ("done", "failed"):
            break
        time.sleep(5)
    assert status == "done", f"generation status={status}"
    sheet = a.get(f"{BASE_URL}/api/sheet").json()["sheet"]
    data = {"a": a, "b": b, "ua": ua, "ub": ub, "sheet": sheet, "conflict": conflict}
    yield data
    for u in (ua, ub):
        MDB.profiles.delete_many({"user_id": u["id"]})
        MDB.sheets.delete_many({"user_id": u["id"]})
        MDB.sheet_jobs.delete_many({"user_id": u["id"]})
        MDB.progress.delete_many({"user_id": u["id"]})
        delete_user(u["id"])


def _first_problem(ctx, day_idx=0):
    return ctx["sheet"]["days"][day_idx]["problems"][0]


def _ref(ctx, pid):
    s = MDB.sheets.find_one({"user_id": ctx["ua"]["id"]}, {"_id": 0, "days": 1})
    for d in s["days"]:
        for p in d["problems"]:
            if p["id"] == pid:
                return p
    raise AssertionError("problem not in db")


def _js_lookup(p):
    """JS solution that maps JSON(args) -> expected; validates arg passing into JS harness."""
    params = p.get("params") or []
    table = {}
    for t in p["test_cases"]:
        inp = t["input"]
        if isinstance(inp, dict):
            args = [inp[k] for k in params] if params and all(k in inp for k in params) else list(inp.values())
        elif isinstance(inp, list):
            args = inp
        else:
            args = [inp]
        table[json.dumps(args, separators=(",", ":"))] = t["output"]
    return ("function %s(...args){ const m = %s; return m[JSON.stringify(args)]; }"
            % (p["function_name"], json.dumps(table)))


# --- generation / job ---
def test_generate_conflict_409(ctx):
    assert ctx["conflict"] == 409


def test_sheet_has_today_summary_and_hints(ctx):
    sh = ctx["sheet"]
    assert sh["days"], "no days"
    t = sh["today"]
    for k in ("day", "topic", "total", "solved", "minutes", "daily_hours", "days_left"):
        assert k in t
    assert t["day"] == 1 and t["solved"] == 0 and t["daily_hours"] == 1
    assert t["days_left"] == 3
    assert t["total"] == len(sh["days"][0]["problems"])
    assert t["minutes"] == sum(p["estimated_minutes"] or 0 for p in sh["days"][0]["problems"])
    assert all(p["hints_total"] == 3 for d in sh["days"] for p in d["problems"])
    # hints / reference solution must not leak via /sheet
    p = _first_problem(ctx)
    assert "hints" not in p and "reference_solution" not in p


# --- GET problem ---
def test_get_problem(ctx):
    p = _first_problem(ctx)
    r = ctx["a"].get(f"{BASE_URL}/api/problems/{p['id']}")
    assert r.status_code == 200
    d = r.json()
    assert d["problem"]["id"] == p["id"] and d["problem"]["hints_total"] == 3
    assert d["problem"]["solved"] is False and d["problem"]["day"] == 1
    assert d["hints"] == []
    assert d["progress"] == {"attempts": 0, "code": {}, "language": None, "last_review": None}
    assert "reference_solution" not in d["problem"]


def test_get_problem_isolation_and_auth(ctx):
    p = _first_problem(ctx)
    assert ctx["b"].get(f"{BASE_URL}/api/problems/{p['id']}").status_code == 404
    assert ctx["b"].post(f"{BASE_URL}/api/problems/{p['id']}/hints/reveal").status_code == 404
    assert ctx["b"].post(f"{BASE_URL}/api/problems/{p['id']}/run",
                         json={"language": "python", "code": "x=1"}).status_code == 404
    anon = requests.get(f"{BASE_URL}/api/problems/{p['id']}", headers={"User-Agent": UA})
    assert anon.status_code == 401
    assert ctx["a"].get(f"{BASE_URL}/api/problems/does-not-exist").status_code == 404


# --- hints ---
def test_hint_reveal_progressive_capped(ctx):
    p = _first_problem(ctx, -1)
    lens = []
    for _ in range(5):
        r = ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/hints/reveal")
        assert r.status_code == 200
        lens.append(len(r.json()["hints"]))
        assert r.json()["hints_total"] == 3
    assert lens == [1, 2, 3, 3, 3]
    d = ctx["a"].get(f"{BASE_URL}/api/problems/{p['id']}").json()
    assert len(d["hints"]) == 3 and all(isinstance(h, str) and h for h in d["hints"])


# --- runner ---
def test_run_wrong_solution(ctx):
    p = _first_problem(ctx)
    code = f"def {p['function_name']}(*args):\n    return '__wrong__'\n"
    r = ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/run", json={"language": "python", "code": code})
    assert r.status_code == 200
    d = r.json()
    assert d["all_passed"] is False and d["passed"] == 0 and d["total"] == len(p["test_cases"])
    for res in d["results"]:
        assert set(res) >= {"passed", "input", "expected", "actual", "error"}
        assert res["actual"] == "__wrong__"


def test_run_python_syntax_error(ctx):
    p = _first_problem(ctx)
    r = ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/run",
                      json={"language": "python", "code": "def oops(:\n  pass"})
    d = r.json()
    assert r.status_code == 200 and d["all_passed"] is False
    assert d["error"] and "SyntaxError" in d["error"]


def test_run_js_syntax_error_and_missing_fn(ctx):
    p = _first_problem(ctx)
    r = ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/run",
                      json={"language": "javascript", "code": "function ( {"})
    assert r.status_code == 200 and r.json()["error"]
    r = ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/run",
                      json={"language": "javascript", "code": "function notIt(){return 1}"})
    assert "not found" in (r.json()["error"] or "")


def test_run_python_infinite_loop(ctx):
    p = _first_problem(ctx)
    code = f"def {p['function_name']}(*a):\n    while True:\n        pass\n"
    t0 = time.time()
    r = ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/run",
                      json={"language": "python", "code": code}, timeout=60)
    el = time.time() - t0
    d = r.json()
    assert r.status_code == 200 and d["all_passed"] is False
    assert "Time limit" in (d["error"] or ""), d
    assert el < 25


def test_run_js_infinite_loop(ctx):
    p = _first_problem(ctx)
    code = f"function {p['function_name']}(){{ while(true){{}} }}"
    t0 = time.time()
    r = ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/run",
                      json={"language": "javascript", "code": code}, timeout=60)
    el = time.time() - t0
    d = r.json()
    assert r.status_code == 200 and d["all_passed"] is False
    assert any(res["error"] for res in d["results"]) or d["error"]
    assert el < 25


def test_env_secrets_not_visible(ctx):
    p = _first_problem(ctx)
    code = f"import os\ndef {p['function_name']}(*a):\n    return sorted(os.environ.keys())\n"
    d = ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/run",
                      json={"language": "python", "code": code}).json()
    keys = d["results"][0]["actual"]
    assert not any(k in keys for k in ("CLERK_SECRET_KEY", "MONGO_URL", "EMERGENT_LLM_KEY")), keys


def test_backend_env_file_not_readable(ctx):
    """Security probe: can user code read secrets from disk or parent /proc? Returns booleans only."""
    p = _first_problem(ctx)
    code = (
        "import os\n"
        f"def {p['function_name']}(*a):\n"
        "    out = {}\n"
        "    try:\n        out['dotenv'] = 'CLERK_SECRET_KEY' in open('/app/backend/.env').read()\n"
        "    except Exception as e:\n        out['dotenv'] = 'ERR'\n"
        "    try:\n        out['proc'] = b'CLERK_SECRET_KEY' in open('/proc/%d/environ' % os.getppid(), 'rb').read()\n"
        "    except Exception as e:\n        out['proc'] = 'ERR'\n"
        "    return out\n"
    )
    d = ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/run",
                      json={"language": "python", "code": code}).json()
    leaked = d["results"][0]["actual"]
    print("SECRET_PROBE", leaked)
    assert leaked.get("dotenv") is not True and leaked.get("proc") is not True, leaked


def test_run_correct_javascript(ctx):
    p = _ref(ctx, _first_problem(ctx)["id"])
    r = ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/run",
                      json={"language": "javascript", "code": _js_lookup(p)})
    d = r.json()
    assert r.status_code == 200 and d["all_passed"] is True, d
    # JS pass on day-1 problem marks it solved
    sh = ctx["a"].get(f"{BASE_URL}/api/sheet").json()["sheet"]
    assert sh["today"]["solved"] == 1


def test_run_correct_python_marks_solved(ctx):
    p = _ref(ctx, ctx["sheet"]["days"][0]["problems"][1]["id"]) if len(ctx["sheet"]["days"][0]["problems"]) > 1 \
        else _ref(ctx, _first_problem(ctx)["id"])
    r = ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/run",
                      json={"language": "python", "code": p["reference_solution"]})
    d = r.json()
    assert d["all_passed"] is True and d["passed"] == d["total"], d
    g = ctx["a"].get(f"{BASE_URL}/api/problems/{p['id']}").json()
    assert g["problem"]["solved"] is True
    assert g["progress"]["code"]["python"] == p["reference_solution"]
    assert g["progress"]["language"] == "python" and g["progress"]["attempts"] >= 1
    sh = ctx["a"].get(f"{BASE_URL}/api/sheet").json()["sheet"]
    solved_flags = {q["id"]: q["solved"] for q in sh["days"][0]["problems"]}
    assert solved_flags[p["id"]] is True
    expected = 2 if len(sh["days"][0]["problems"]) > 1 else 1
    assert sh["today"]["solved"] == expected


def test_failed_run_after_solved_keeps_solved(ctx):
    p = _first_problem(ctx)
    ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/run",
                  json={"language": "python", "code": "x = 1"})
    g = ctx["a"].get(f"{BASE_URL}/api/problems/{p['id']}").json()
    assert g["problem"]["solved"] is True


def test_run_invalid_language(ctx):
    p = _first_problem(ctx)
    r = ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/run", json={"language": "ruby", "code": "x"})
    assert r.status_code == 422
    r = ctx["a"].post(f"{BASE_URL}/api/problems/{p['id']}/run", json={"language": "python", "code": ""})
    assert r.status_code == 422
