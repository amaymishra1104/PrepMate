"""Generates a personalized day-by-day DSA sheet with an LLM, including a Python
reference solution per problem so each can be validated against its test cases."""
import json
import os
import re
import uuid

from emergentintegrations.llm.chat import LlmChat, UserMessage

MODEL_PROVIDER = "anthropic"
MODEL_NAME = "claude-sonnet-5-5"

# Curriculum progression used to lay out the day plan.
BASE_TOPICS = [
    "Arrays & Hashing",
    "Two Pointers",
    "Sliding Window",
    "Stack & Queue",
    "Binary Search",
    "Linked Lists",
    "Trees & BST",
    "Graphs",
    "Dynamic Programming",
]

HARD_FOCUS_TIERS = {"FAANG / Big Tech", "Fintech / HFT"}


def _new_chat(session_id: str, system: str) -> LlmChat:
    return LlmChat(
        api_key=os.environ["EMERGENT_LLM_KEY"],
        session_id=session_id,
        system_message=system,
    ).with_model(MODEL_PROVIDER, MODEL_NAME).with_params(max_tokens=8192)


def plan_days(profile: dict, days_available: int) -> list[dict]:
    """Return a list of {day, topic} entries, weakest topics prioritized."""
    strengths = profile.get("topic_strengths", {}) or {}
    # Rank base topics: weakest first (unknown => treated as medium strength 3).
    ranked = sorted(BASE_TOPICS, key=lambda t: strengths.get(t, 3))
    hours = profile.get("daily_hours", 2)
    num_days = max(3, min(days_available, 7))
    ppd = {1: 2, 2: 3, 3: 4, 4: 4, 5: 5}.get(int(hours), 3)

    plan = []
    for i in range(num_days):
        topic = ranked[i % len(ranked)]
        plan.append({"day": i + 1, "topic": topic, "num_problems": ppd})
    return plan


def _difficulty_mix(company_type: str, day_index: int) -> str:
    hard = company_type in HARD_FOCUS_TIERS
    if day_index <= 1:
        return "mostly Easy with one Medium"
    if hard:
        return "a mix of Medium and Hard (at least one Hard)"
    return "mostly Medium with one Easy"


def _build_prompt(profile: dict, day: dict, day_index: int) -> str:
    mix = _difficulty_mix(profile.get("company_type", ""), day_index)
    return f"""Generate exactly {day['num_problems']} distinct DSA interview problems for a student.

Candidate target role: {profile.get('target_role')}
Target company type: {profile.get('company_type')}
Day {day['day']} focus topic: {day['topic']}
Difficulty guidance for this day: {mix}.

Return ONLY a JSON array (no prose, no markdown fences). Each element must be an object with EXACTLY these keys:
- "title": short problem name (string)
- "topic": "{day['topic']}"
- "pattern": the core technique/pattern (string, e.g. "Hashing", "Sliding Window")
- "difficulty": one of "Easy", "Medium", "Hard"
- "estimated_minutes": integer minutes to solve
- "statement": clear problem statement (string)
- "examples": array of {{"input": string, "output": string, "explanation": string}}
- "constraints": array of strings
- "function_name": a valid function name (letters, digits, underscores) usable in both Python and JavaScript
- "params": array of parameter names in order; never use JavaScript or Python reserved words (e.g. "in", "new", "class", "function", "lambda", "from")
- "test_cases": array of {{"input": {{paramName: value}}, "output": value}} with 4-6 cases. "input" MUST be an object keyed by the exact param names. "output" is the exact return value.
- "hints": array of EXACTLY 3 strings that get progressively more revealing: [1] a gentle nudge toward the key insight without naming the technique, [2] the pattern and data structure to use, [3] a step-by-step outline of the algorithm in plain words (no code).
- "reference_solution": a COMPLETE, CORRECT Python function named exactly function_name taking exactly params, returning the answer. Pure standard library only. Deterministic output (if returning a list whose order is unspecified, return it sorted).

Critical rules:
- test_cases outputs must be the TRUE outputs of reference_solution for those inputs.
- Use only JSON-serializable values (numbers, strings, booleans, arrays). No null unless meaningful.
- Keep solutions self-contained (no input()/print()).
Return the raw JSON array only."""


def _extract_json_array(text: str):
    text = text.strip()
    # strip markdown fences if present
    if text.startswith("```"):
        text = re.sub(r"^```[a-zA-Z]*\n", "", text)
        text = re.sub(r"\n```$", "", text)
    start = text.find("[")
    end = text.rfind("]")
    if start == -1 or end == -1:
        return None
    try:
        return json.loads(text[start:end + 1])
    except json.JSONDecodeError:
        return None


async def generate_day_problems(profile: dict, day: dict, day_index: int) -> list[dict]:
    system = "You are an expert competitive-programming coach who outputs strictly valid JSON."
    chat = _new_chat(f"gen-{uuid.uuid4()}", system)
    reply = await chat.send_message(UserMessage(text=_build_prompt(profile, day, day_index)))
    problems = _extract_json_array(reply)
    if not isinstance(problems, list):
        return []
    cleaned = []
    for p in problems:
        if not isinstance(p, dict):
            continue
        p.setdefault("topic", day["topic"])
        hints = p.get("hints")
        p["hints"] = [str(h) for h in hints][:3] if isinstance(hints, list) else []
        p["id"] = str(uuid.uuid4())
        cleaned.append(p)
    return cleaned
