# MicroCredit — Loan Approval Engine

A full-stack micro-loan credit evaluation system with a rule-based scoring engine (300–900) and a modern React dashboard.

---

## Project Structure

```
micro-credit/
├── backend/           # FastAPI application
│   ├── main.py        # API routes & CORS
│   ├── rule_engine.py # Scoring logic (hard gates + scorecard)
│   ├── models.py      # Pydantic schemas
│   ├── rules.json     # Configurable scoring rules
│   └── requirements.txt
│
└── frontend/          # React + Vite application
    ├── src/
    │   ├── App.jsx             # Main layout + tabs
    │   ├── components/
    │   │   ├── ApplicationForm.jsx   # Multi-step form
    │   │   ├── DecisionPanel.jsx     # Score gauge + results
    │   │   └── Portfolio.jsx         # History dashboard
    │   └── api/index.js        # API client
    ├── package.json
    └── vite.config.js
```

---

## Quick Start

### 1. Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
# → Runs on http://localhost:8000
# → Swagger docs at http://localhost:8000/docs
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
# → Runs on http://localhost:5173
```

Open **http://localhost:5173** in your browser.

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/score` | Evaluate a loan application |
| `GET` | `/api/portfolio` | View all past decisions |
| `DELETE` | `/api/portfolio` | Clear portfolio history |
| `GET` | `/api/rules` | View active scoring rules |
| `POST` | `/api/rules/reload` | Hot-reload rules.json |
| `GET` | `/api/health` | Liveness check |

### Sample Request

```json
POST /api/score
{
  "applicant_name": "Priya Sharma",
  "monthly_income": 40000,
  "monthly_expense": 18000,
  "existing_loans": 1,
  "credit_history_months": 24,
  "defaults": 0,
  "previous_loans_repaid": 1,
  "requested_amount": 100000,
  "tenure_months": 12
}
```

---

## Scoring Rules (configurable via rules.json)

**Hard Rejection Gates**
- Income < ₹15,000/mo → Instant REJECT
- Defaults > 1 → Instant REJECT  
- Credit history < 6 months → Instant REJECT
- 4+ active loans (stacking) → Instant REJECT
- Disposable income < ₹5,000 → Instant REJECT

**Score Bands**
| Score | Decision | Label |
|-------|----------|-------|
| 750–900 | APPROVE | Low risk |
| 650–749 | APPROVE | Acceptable risk |
| 550–649 | CONDITIONAL_APPROVE | Moderate risk |
| 300–549 | REJECT | High risk |

---

## Frontend Features

- **Multi-step application form** with live DTI preview
- **Animated score gauge** (300–900 arc) with decision colors
- **Risk factor breakdown** with penalty/bonus codes
- **Portfolio dashboard** with stats, band distribution table
- **Backend status indicator** with connection check
- **Responsive** sidebar layout

---

## Tech Stack

- **Backend**: Python · FastAPI · Pydantic · Uvicorn
- **Frontend**: React 18 · Vite · CSS Modules
- **Fonts**: Sora · DM Sans · JetBrains Mono (Google Fonts)
