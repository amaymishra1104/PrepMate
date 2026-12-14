# PrepMate — PRD

## Original problem statement
Student interview-prep web app. Onboarding collects target role, company type, interview date, daily study hours, self-rated topic strengths. LLM generates a personalized day-by-day DSA sheet (statement, examples, constraints, test cases, topic, pattern, difficulty, estimated time). Each problem validated by running an LLM reference solution against its test cases; failures discarded. Later: code editor, tiered hints, AI complexity review, attempt tracking, mastery heatmap, streaks, adaptive sheet, AI mock interviews with scorecard.
Repo: github.com/amaymishra1104/PrepMate (commit per feature, never commit secrets, README with checklist). Agent cannot push (token read-only); user pushes via "Save to Github".

## User choices
- Session 1 style: Playful, colorful. Session 2: changed to **Warm and friendly** (cream, rounded, soft colours; terracotta primary, Lexend headings)
- Editor languages: Python and JavaScript
- Hints: 3 tiers, created with the sheet, revealed one at a time
- Daily banner: today's topic, time to set aside, today's problems solved count, days left

## Architecture
- FastAPI backend: server.py, clerk_auth.py, llm_service.py (Claude via Emergent key), runner.py (sandboxed Python: system python -I -S, uid nobody, audit-hook blocks files/network/processes; JS via mini-racer V8 subprocess), validator.py (uses runner), db.py
- Mongo collections: profiles, sheets, sheet_jobs, progress (user_id+problem_id: attempts, code per language, solved, hints_revealed)
- API: /api/me/profile, /api/sheet (+today summary, solved flags), /api/sheet/generate (202) + /api/sheet/status, /api/problems/{id}, /api/problems/{id}/hints/reveal, /api/problems/{id}/run
- Frontend: Landing, Onboarding (prefilled on edit), Dashboard (CountdownBanner, day chips, cards), ProblemWorkspace (/problem/:id: ProblemInfo, HintsPanel, Monaco CodeEditor warm-latte theme, TestResults)

## Implemented
- Dec 2026 S1: repo setup, Clerk auth, onboarding, LLM sheet generation + validation, background generation
- Dec 2026 S2: warm theme, code editor + test runner (Py/JS), tiered hints, daily banner, prefilled goals, sandbox hardening
- Dec 2026 S3: AI code review (POST /api/problems/{id}/review, saved as progress.last_review), topic mastery heatmap (GET /api/mastery; statuses new/attempted/solved/solved_hints via hints_at_solve)

## Backlog
- P2: Mobile workspace toolbar labels wrap; collapse empty heatmap topics on mobile; taller review panel
- P1: Validate target_role/company_type/daily_hours against allowed options
- P1: Slider track still dark (old style); Cancel link in edit-goals mode; workspace width align with header
- P2: shadcn Calendar instead of native date input; banner could list today's problem titles; dashboard resumes in-progress generation after refresh
- Future: AI complexity review, attempt tracking (time/confidence), mastery heatmap, streaks, adaptive sheet, mock interviews
