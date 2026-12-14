# PrepMate

Your personalized DSA & coding interview prep coach. PrepMate collects your target
role, company type, interview date, daily study hours and self-rated topic strengths,
then uses an LLM to generate a **day-by-day coding sheet**. Every problem is validated
by generating a reference solution and running it against its test cases — failures are
discarded, so only verified problems reach you.

## Tech stack

- **Frontend:** React (CRA + CRACO), Tailwind CSS, Framer Motion, React Router
- **Backend:** FastAPI (Python)
- **Database:** MongoDB
- **Auth:** Emergent-managed Clerk (email + Google)
- **AI:** Emergent Universal LLM key (Anthropic Claude by default)

## Setup

### Prerequisites
- Node 18+ and Yarn
- Python 3.11+
- MongoDB running locally

### Backend
```bash
cd backend
pip install -r requirements.txt
# backend/.env must contain (managed by the platform / your environment):
#   MONGO_URL, DB_NAME, CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY, EMERGENT_LLM_KEY
uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```

### Frontend
```bash
cd frontend
yarn install
# frontend/.env contains REACT_APP_BACKEND_URL
yarn start
```

## Environment variables

Secrets live **only** in environment variables and are never committed (see `.gitignore`).

| Variable | Location | Purpose |
|---|---|---|
| `MONGO_URL`, `DB_NAME` | backend | MongoDB connection |
| `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | backend | Auth (managed) |
| `EMERGENT_LLM_KEY` | backend | LLM access (managed) |
| `REACT_APP_BACKEND_URL` | frontend | API base URL |

## API

| Method | Route | Auth | Description |
|---|---|---|---|
| GET | `/api/` | – | Health check |
| GET | `/api/topics` | – | Core DSA topics |
| GET | `/api/clerk/config` | – | Clerk runtime config |
| GET | `/api/me/profile` | ✓ | Current user's onboarding profile |
| POST | `/api/me/profile` | ✓ | Save onboarding profile |
| POST | `/api/sheet/generate` | ✓ | Generate & validate a personalized sheet |
| GET | `/api/sheet` | ✓ | Fetch the user's active sheet |

## Feature checklist

- [x] Repo setup (.gitignore, README, env-only secrets)
- [x] Auth (sign in / sign up)
- [x] Onboarding wizard (role, company, date, hours, topic strengths)
- [x] LLM sheet generation with reference-solution validation
- [ ] Code editor with run-against-tests
- [ ] Tiered hints + AI code review (complexity)
- [ ] Attempt tracking, topic mastery heatmap & streaks
- [ ] Adaptive sheet based on performance
- [ ] Mock interview mode (AI interviewer, timer, think-aloud, scorecard)
