"""PrepMate API: auth-protected onboarding + LLM sheet generation with validation."""
import asyncio
import logging
from datetime import datetime, timezone, date, timedelta

from fastapi import FastAPI, APIRouter, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Literal
from pymongo.errors import DuplicateKeyError

from db import profiles, sheets
from runner import run_tests

sheet_jobs = sheets.database["sheet_jobs"]
progress = sheets.database["progress"]
from llm_service import plan_days, generate_day_problems, review_code, BASE_TOPICS
from validator import validate_problem

try:  # launched as `backend.server`
    from backend.clerk_auth import clerk_router, require_user
except ModuleNotFoundError:  # launched from inside backend/ as `server`
    from clerk_auth import clerk_router, require_user

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("prepmate")

app = FastAPI(title="PrepMate API")
api_router = APIRouter(prefix="/api")


# ---------- models ----------
class ProfileIn(BaseModel):
    target_role: str
    company_type: str
    interview_date: str | None = None
    daily_hours: int = Field(default=2, ge=1, le=5)
    topic_strengths: dict[str, int] = Field(default_factory=dict)


# ---------- helpers ----------
def _days_until(interview_date: str | None) -> int:
    if not interview_date:
        return 5
    try:
        target = date.fromisoformat(interview_date[:10])
    except ValueError:
        return 5
    delta = (target - date.today()).days
    return max(3, delta)


def _public_problem(p: dict, solved_ids: set | None = None) -> dict:
    return {
        "id": p.get("id"),
        "title": p.get("title"),
        "topic": p.get("topic"),
        "pattern": p.get("pattern"),
        "difficulty": p.get("difficulty"),
        "estimated_minutes": p.get("estimated_minutes"),
        "statement": p.get("statement"),
        "examples": p.get("examples", []),
        "constraints": p.get("constraints", []),
        "test_cases": p.get("test_cases", []),
        "function_name": p.get("function_name"),
        "params": p.get("params", []),
        "verified": p.get("verified", False),
        "num_test_cases": len(p.get("test_cases", []) or []),
        "hints_total": len(p.get("hints") or []),
        "solved": p.get("id") in (solved_ids or set()),
    }


def _public_sheet(sheet: dict, solved_ids: set | None = None) -> dict:
    return {
        "generated_at": sheet.get("generated_at"),
        "meta": sheet.get("meta", {}),
        "days": [
            {
                "day": d["day"],
                "topic": d["topic"],
                "problems": [_public_problem(p, solved_ids) for p in d.get("problems", [])],
            }
            for d in sheet.get("days", [])
        ],
    }


def _today_summary(sheet: dict, profile: dict | None, solved_ids: set) -> dict | None:
    days = sheet.get("days") or []
    if not days:
        return None
    start = date.fromisoformat(sheet["generated_at"][:10])
    idx = min(max((date.today() - start).days, 0), len(days) - 1)
    day = days[idx]
    probs = day.get("problems", [])
    days_left = None
    if profile and profile.get("interview_date"):
        try:
            days_left = (date.fromisoformat(profile["interview_date"][:10]) - date.today()).days
        except ValueError:
            days_left = None
    return {
        "day": day["day"],
        "topic": day["topic"],
        "total": len(probs),
        "solved": sum(1 for p in probs if p.get("id") in solved_ids),
        "minutes": sum(int(p.get("estimated_minutes") or 0) for p in probs),
        "daily_hours": (profile or {}).get("daily_hours"),
        "days_left": days_left,
    }


async def _solved_ids(user_id: str) -> set:
    return {d["problem_id"] async for d in progress.find({"user_id": user_id, "solved": True}, {"problem_id": 1})}


async def _find_problem(user_id: str, pid: str) -> tuple[dict, dict]:
    sheet = await sheets.find_one({"user_id": user_id, "days.problems.id": pid}, {"_id": 0, "days": 1})
    if sheet:
        for d in sheet["days"]:
            for p in d.get("problems", []):
                if p.get("id") == pid:
                    return p, d
    raise HTTPException(status_code=404, detail="Problem not found")


# ---------- routes ----------
@api_router.get("/")
async def root():
    return {"status": "ok", "service": "PrepMate"}


@api_router.get("/topics")
async def topics():
    return {"topics": BASE_TOPICS}


@api_router.get("/me/profile")
async def get_profile(user: dict = Depends(require_user)):
    doc = await profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return {"profile": doc}


@api_router.post("/me/profile")
async def save_profile(payload: ProfileIn, user: dict = Depends(require_user)):
    now = datetime.now(timezone.utc).isoformat()
    doc = payload.model_dump()
    doc["user_id"] = user["user_id"]
    doc["updated_at"] = now
    await profiles.update_one(
        {"user_id": user["user_id"]},
        {"$set": doc, "$setOnInsert": {"created_at": now}},
        upsert=True,
    )
    saved = await profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return {"profile": saved}


@api_router.get("/sheet")
async def get_sheet(user: dict = Depends(require_user)):
    uid = user["user_id"]
    sheet = await sheets.find_one({"user_id": uid}, {"_id": 0})
    if not sheet:
        return {"sheet": None}
    solved = await _solved_ids(uid)
    profile = await profiles.find_one({"user_id": uid}, {"_id": 0})
    public = _public_sheet(sheet, solved)
    public["today"] = _today_summary(sheet, profile, solved)
    return {"sheet": public}


@api_router.get("/problems/{pid}")
async def get_problem(pid: str, user: dict = Depends(require_user)):
    uid = user["user_id"]
    p, d = await _find_problem(uid, pid)
    prog = await progress.find_one({"user_id": uid, "problem_id": pid}, {"_id": 0}) or {}
    hints = p.get("hints") or []
    problem = _public_problem(p, {pid} if prog.get("solved") else set())
    problem["day"] = d["day"]
    return {
        "problem": problem,
        "hints": hints[: prog.get("hints_revealed", 0)],
        "progress": {"attempts": prog.get("attempts", 0), "code": prog.get("code", {}), "language": prog.get("language"), "last_review": prog.get("last_review")},
    }


@api_router.post("/problems/{pid}/hints/reveal")
async def reveal_hint(pid: str, user: dict = Depends(require_user)):
    uid = user["user_id"]
    p, _ = await _find_problem(uid, pid)
    hints = p.get("hints") or []
    if not hints:
        raise HTTPException(status_code=404, detail="This problem has no hints yet. Regenerate your sheet to get hints.")
    key = {"user_id": uid, "problem_id": pid}
    await progress.update_one(key, {"$inc": {"hints_revealed": 1}}, upsert=True)
    await progress.update_one(key, {"$min": {"hints_revealed": len(hints)}})
    prog = await progress.find_one(key, {"_id": 0, "hints_revealed": 1})
    return {"hints": hints[: prog["hints_revealed"]], "hints_total": len(hints)}


class RunIn(BaseModel):
    language: Literal["python", "javascript"]
    code: str = Field(min_length=1, max_length=20000)


@api_router.post("/problems/{pid}/run")
async def run_problem(pid: str, payload: RunIn, user: dict = Depends(require_user)):
    uid = user["user_id"]
    p, _ = await _find_problem(uid, pid)
    result = await asyncio.to_thread(
        run_tests, payload.language, payload.code, p.get("function_name") or "",
        p.get("params") or [], p.get("test_cases") or [],
    )
    all_passed = result["total"] > 0 and result["passed"] == result["total"]
    now = datetime.now(timezone.utc).isoformat()
    update = {
        "$inc": {"attempts": 1},
        "$set": {f"code.{payload.language}": payload.code, "language": payload.language, "last_run_at": now},
    }
    if all_passed:
        update["$set"]["solved"] = True
        update["$min"] = {"solved_at": now}
        prev = await progress.find_one({"user_id": uid, "problem_id": pid}, {"solved": 1, "hints_revealed": 1}) or {}
        if not prev.get("solved"):
            update["$set"]["hints_at_solve"] = prev.get("hints_revealed", 0)
    await progress.update_one({"user_id": uid, "problem_id": pid}, update, upsert=True)
    result["all_passed"] = all_passed
    return result


@api_router.post("/problems/{pid}/review")
async def review_problem(pid: str, payload: RunIn, user: dict = Depends(require_user)):
    uid = user["user_id"]
    p, _ = await _find_problem(uid, pid)
    tests = await asyncio.to_thread(
        run_tests, payload.language, payload.code, p.get("function_name") or "",
        p.get("params") or [], p.get("test_cases") or [],
    )
    summary = tests["error"] or f"{tests['passed']} of {tests['total']} test cases passed"
    review = await review_code(p, payload.language, payload.code, summary)
    if not review:
        raise HTTPException(status_code=502, detail="The reviewer couldn't finish. Please try again.")
    review["tests_passed"], review["tests_total"] = tests["passed"], tests["total"]
    review["language"] = payload.language
    await progress.update_one(
        {"user_id": uid, "problem_id": pid},
        {"$set": {"last_review": review}, "$inc": {"reviews": 1}},
        upsert=True,
    )
    return {"review": review}


SCORE = {"solved": 1.0, "solved_hints": 0.7, "attempted": 0.2, "new": 0.0}


@api_router.get("/mastery")
async def mastery(user: dict = Depends(require_user)):
    uid = user["user_id"]
    sheet = await sheets.find_one({"user_id": uid}, {"_id": 0, "days": 1}) or {}
    profile = await profiles.find_one({"user_id": uid}, {"_id": 0, "topic_strengths": 1}) or {}
    progs = {d["problem_id"]: d async for d in progress.find({"user_id": uid}, {"_id": 0})}
    topics = {t: [] for t in BASE_TOPICS}
    for d in sheet.get("days", []):
        for p in d.get("problems", []):
            pr = progs.get(p.get("id"), {})
            if pr.get("solved"):
                status = "solved_hints" if pr.get("hints_at_solve", pr.get("hints_revealed")) else "solved"
            elif pr.get("attempts"):
                status = "attempted"
            else:
                status = "new"
            topics.setdefault(d["topic"], []).append({
                "id": p.get("id"), "title": p.get("title"), "difficulty": p.get("difficulty"),
                "day": d["day"], "status": status,
                "attempts": pr.get("attempts", 0), "hints": pr.get("hints_revealed", 0),
            })
    strengths = profile.get("topic_strengths") or {}
    rows = []
    for topic, cells in topics.items():
        score = round(100 * sum(SCORE[c["status"]] for c in cells) / len(cells)) if cells else None
        rows.append({
            "topic": topic, "self_rating": strengths.get(topic), "mastery": score, "problems": cells,
            "solved": sum(c["status"].startswith("solved") for c in cells), "total": len(cells),
        })
    return {"topics": rows}


STALE_JOB = timedelta(minutes=15)
_day_limit = asyncio.Semaphore(4)


async def _build_day(profile: dict, day: dict, idx: int, user_id: str) -> dict:
    async with _day_limit:
        try:
            raw = await generate_day_problems(profile, day, idx)
        except Exception:
            logger.exception("Day %s generation failed", day["day"])
            raw = []
    kept, discarded = [], 0
    for p in raw:
        if await asyncio.to_thread(validate_problem, p):
            p["verified"] = True
            kept.append(p)
        else:
            discarded += 1
    await sheet_jobs.update_one({"user_id": user_id}, {"$inc": {"days_done": 1}})
    return {"day": day["day"], "topic": day["topic"], "problems": kept, "discarded": discarded}


async def _run_generation(user_id: str, profile: dict):
    try:
        days_available = _days_until(profile.get("interview_date"))
        plan = plan_days(profile, days_available)
        await sheet_jobs.update_one({"user_id": user_id}, {"$set": {"days_total": len(plan)}})
        built = await asyncio.gather(*[_build_day(profile, d, i, user_id) for i, d in enumerate(plan)])
        await _save_sheet(user_id, profile, days_available, built)
        await sheet_jobs.update_one({"user_id": user_id}, {"$set": {"status": "done"}})
    except Exception:
        logger.exception("Sheet generation failed")
        await sheet_jobs.update_one(
            {"user_id": user_id},
            {"$set": {"status": "failed", "error": "Sheet generation failed. Please try again."}},
        )


@api_router.post("/sheet/generate", status_code=202)
async def generate_sheet(user: dict = Depends(require_user)):
    uid = user["user_id"]
    profile = await profiles.find_one({"user_id": uid}, {"_id": 0})
    if not profile:
        raise HTTPException(status_code=400, detail="Complete onboarding first")

    now = datetime.now(timezone.utc)
    stale_before = (now - STALE_JOB).isoformat()
    try:
        await sheet_jobs.update_one(
            {"user_id": uid, "$or": [{"status": {"$ne": "running"}}, {"started_at": {"$lt": stale_before}}]},
            {"$set": {"status": "running", "started_at": now.isoformat(), "days_done": 0,
                      "days_total": 0, "error": None}},
            upsert=True,
        )
    except DuplicateKeyError:
        raise HTTPException(status_code=409, detail="Your sheet is already being generated")

    asyncio.create_task(_run_generation(uid, profile))
    return {"status": "running"}


@api_router.get("/sheet/status")
async def sheet_status(user: dict = Depends(require_user)):
    job = await sheet_jobs.find_one({"user_id": user["user_id"]}, {"_id": 0, "user_id": 0})
    return {"job": job}


async def _save_sheet(user_id: str, profile: dict, days_available: int, built: list[dict]):
    totals = {"Easy": 0, "Medium": 0, "Hard": 0}
    result_days, verified_count, discarded = [], 0, 0
    for d in built:
        discarded += d.pop("discarded")
        for p in d["problems"]:
            diff = p.get("difficulty", "Medium")
            if diff in totals:
                totals[diff] += 1
            verified_count += 1
        result_days.append(d)

    now = datetime.now(timezone.utc).isoformat()
    meta = {
        "target_role": profile.get("target_role"),
        "company_type": profile.get("company_type"),
        "interview_date": profile.get("interview_date"),
        "days_until_interview": days_available,
        "total_problems": verified_count,
        "difficulty_split": totals,
        "discarded_invalid": discarded,
        "num_days": len(result_days),
    }
    sheet_doc = {
        "user_id": user_id,
        "generated_at": now,
        "meta": meta,
        "days": result_days,
    }
    await sheets.update_one({"user_id": user_id}, {"$set": sheet_doc}, upsert=True)


@app.on_event("startup")
async def _indexes():
    await sheet_jobs.create_index("user_id", unique=True)
    await progress.create_index([("user_id", 1), ("problem_id", 1)], unique=True)


app.include_router(api_router)
app.include_router(clerk_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
