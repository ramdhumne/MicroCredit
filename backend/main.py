"""
FastAPI app for the Micro-Credit Approval Engine.

Endpoints:
  POST /api/score          -> evaluate an application
  GET  /api/rules          -> view current rule config
  POST /api/rules/reload   -> hot-reload rules.json (stretch)
  GET  /api/portfolio      -> aggregated view of past decisions (stretch)
  GET  /api/health         -> liveness check
"""
from datetime import datetime
from typing import List

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from models import (
    LoanApplication, DecisionResponse,
    PortfolioEntry, PortfolioSummary
)
from rule_engine import RuleEngine


app = FastAPI(
    title="Micro-Credit Approval Engine",
    description="Rule-based loan scoring with transparent reason codes",
    version="1.0.0",
)

# CORS for React dev server (Vite defaults to 5173)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

engine = RuleEngine(rules_path="rules.json")

# In-memory portfolio store (resets on restart — fine for a demo)
_portfolio: List[dict] = []


@app.get("/api/health")
def health():
    return {"status": "ok", "timestamp": datetime.utcnow().isoformat()}


@app.get("/api/rules")
def get_rules():
    """Return the active rule configuration."""
    return engine.rules


@app.post("/api/rules/reload")
def reload_rules():
    """Reload rules.json from disk."""
    try:
        engine.reload_rules()
        return {"status": "reloaded", "rules": engine.rules}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Reload failed: {e}")


@app.post("/api/score", response_model=DecisionResponse)
def score(application: LoanApplication):
    """Evaluate a loan application and return decision + reasons."""
    result = engine.evaluate(application)

    # Persist to portfolio
    _portfolio.append({
        "application_id": result.application_id,
        "applicant_name": application.applicant_name,
        "decision": result.decision,
        "score": result.score,
        "band_label": result.band_label,
        "timestamp": datetime.utcnow().isoformat(),
    })
    return result


@app.get("/api/portfolio", response_model=PortfolioSummary)
def portfolio():
    """Aggregate stats across all evaluated applications."""
    by_decision: dict = {}
    by_band: dict = {}
    for e in _portfolio:
        by_decision[e["decision"]] = by_decision.get(e["decision"], 0) + 1
        by_band[e["band_label"]] = by_band.get(e["band_label"], 0) + 1

    entries = [PortfolioEntry(**e) for e in reversed(_portfolio[-50:])]
    return PortfolioSummary(
        total=len(_portfolio),
        by_decision=by_decision,
        by_band=by_band,
        entries=entries,
    )


@app.delete("/api/portfolio")
def clear_portfolio():
    """Clear the portfolio history (handy for demos)."""
    _portfolio.clear()
    return {"status": "cleared"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
