# Micro-Credit Approval Engine — Backend

Rule-based loan scoring API built with FastAPI. Computes a 300–900 credit score using a configurable rule matrix and returns Approve / Conditional Approve / Reject with transparent reason codes.

## Tech stack

- **Python 3.9+**
- **FastAPI** — async web framework with auto OpenAPI docs
- **Pydantic v2** — request/response validation
- **Uvicorn** — ASGI server

No database. Portfolio history is in-memory (resets on restart).

## Project structure

```
backend/
├── main.py            # FastAPI app + endpoints
├── rule_engine.py     # Scoring logic (3-stage pipeline)
├── models.py          # Pydantic schemas
├── rules.json         # Configurable thresholds (hot-reloadable)
├── test_engine.py     # Smoke tests
└── requirements.txt
```

## Setup

```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

## Run

```bash
python main.py
# or:  uvicorn main:app --reload --port 8000
```

API runs at `http://localhost:8000`.
Interactive docs (Swagger UI) at `http://localhost:8000/docs`.

## Quick test

```bash
python test_engine.py
```

Runs 5 scenarios end-to-end against the engine without needing the server.

## API endpoints

| Method | Path                  | Purpose                              |
| ------ | --------------------- | ------------------------------------ |
| GET    | `/api/health`         | Liveness check                       |
| POST   | `/api/score`          | Evaluate a loan application          |
| GET    | `/api/rules`          | View active rule config              |
| POST   | `/api/rules/reload`   | Hot-reload `rules.json` from disk    |
| GET    | `/api/portfolio`      | Aggregated stats across applications |
| DELETE | `/api/portfolio`      | Clear portfolio history              |

### `POST /api/score`

Request:
```json
{
  "monthly_income": 30000,
  "monthly_expense": 18000,
  "existing_loans": 1,
  "credit_history_months": 18,
  "defaults": 0,
  "requested_amount": 100000,
  "tenure_months": 12,
  "applicant_name": "Optional tag"
}
```

`requested_amount`, `tenure_months`, `applicant_name` are optional.

Response (truncated):
```json
{
  "decision": "APPROVE",
  "score": 680,
  "band_label": "Acceptable risk",
  "suggested_action": "Standard terms",
  "metrics": {
    "dti_percent": 60.0,
    "disposable_income": 12000.0,
    "affordability_max_emi": 6000.0,
    "suggested_emi": 9358.84
  },
  "reasons": [
    { "code": "DTI_HIGH", "message": "...", "impact": -120 }
  ],
  "positive_factors": ["No past defaults"],
  "application_id": "66086688"
}
```

## How the engine works

Three-stage pipeline implemented in `rule_engine.py`:

1. **Hard rejection gates** (short-circuit) — income, defaults, history minimums
2. **Weighted additive scorecard** — start at 900, subtract penalties per factor (DTI, defaults, history depth, income tier, existing loans)
3. **Decision band lookup** — score → Approve / Conditional / Reject

All thresholds live in `rules.json`. Edit the file, hit `POST /api/rules/reload`, and the new rules apply without restarting.

## Stretch goals covered

- ✅ **EMI affordability calculator** — `affordability_max_emi` always returned; if `requested_amount` + `tenure_months` are passed, full EMI is computed
- ✅ **Dynamic rule configuration** — `rules.json` with hot-reload endpoint
- ✅ **Portfolio view** — `/api/portfolio` aggregates by decision and band

## Connecting the frontend

CORS is open for `http://localhost:5173` (Vite default). For production, restrict `allow_origins` in `main.py`.
