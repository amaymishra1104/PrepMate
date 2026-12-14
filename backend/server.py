"""PrepMate API: auth-protected onboarding + LLM sheet generation with validation."""
import asyncio
import logging
from datetime import datetime, timezone, date, timedelta

from fastapi import FastAPI, APIRouter, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from pymongo.errors import DuplicateKeyError

from db import profiles, sheets

sheet_jobs = sheets.database["sheet_jobs"]
from llm_service import plan_days, generate_day_problems, BASE_TOPICS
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


def _public_problem(p: dict) -> dict:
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
    }


def _public_sheet(sheet: dict) -> dict:
    return {
        "generated_at": sheet.get("generated_at"),
        "meta": sheet.get("meta", {}),
        "days": [
            {
                "day": d["day"],
                "topic": d["topic"],
                "problems": [_public_problem(p) for p in d.get("problems", [])],
            }
            for d in sheet.get("days", [])
        ],
    }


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
    sheet = await sheets.find_one({"user_id": user["user_id"]}, {"_id": 0})
    if not sheet:
        return {"sheet": None}
    return {"sheet": _public_sheet(sheet)}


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


app.include_router(api_router)
app.include_router(clerk_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
