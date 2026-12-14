# PrepMate — PRD

## Original problem statement
Student interview-prep web app. Onboarding collects target role, company type, interview date, daily study hours, self-rated topic strengths. LLM generates a personalized day-by-day DSA sheet (statement, examples, constraints, test cases, topic, pattern, difficulty, estimated time). Each problem is validated by running an LLM reference solution against its test cases; failures are discarded. Later: code editor with run-against-tests, tiered hints, AI complexity review, attempt tracking, mastery heatmap, streaks, adaptive sheet, AI mock interviews with scorecard.
Session 1 scope: repo setup, auth, onboarding, sheet generation. Style: Playful, colorful. Repo: github.com/amaymishra1104/PrepMate (commit per feature, never commit secrets, README with checklist).

## Architecture
- FastAPI backend (/app/backend): server.py routes, clerk_auth.py (Emergent-managed Clerk), llm_service.py (emergentintegrations, Emergent LLM key), validator.py (runs reference solutions in subprocess), db.py (Mongo: profiles, sheets, sheet_jobs)
- React frontend (/app/frontend): Landing, Home (routing), Onboarding (4-step wizard), Dashboard (stats, day chips, problem cards, drawer)
- API: GET /api/, GET /api/topics, GET/POST /api/me/profile, GET /api/sheet, POST /api/sheet/generate (202, background job; 409 if already running), GET /api/sheet/status

## Implemented (Dec 2026)
- Repo setup: .gitignore, README with setup + checklist, grouped commits
- Clerk sign-in (email + Google), protected routes, per-user data
- Onboarding wizard, profile persistence
- LLM sheet generation, days generated in parallel, each problem validated, failures discarded
- Background generation with progress polling (fixes the 60s gateway timeout)

## Backlog
- P1: Edit goals should pre-fill the wizard from the saved profile
- P1: Sandbox validator subprocess (strip env, isolate, resource limits)
- P2: Validate topic_strengths range / interview_date format; shadcn Calendar instead of native date input; smaller hero image
- P2: Dashboard resumes an in-progress generation after a page refresh
- Future: code editor + run tests, tiered hints, AI complexity review, attempt tracking, heatmap, streaks, adaptive sheet, mock interviews
