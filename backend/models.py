"""Pydantic schemas for request/response validation."""
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional


class LoanApplication(BaseModel):
    """Incoming loan application data."""
    model_config = ConfigDict(json_schema_extra={
        "example": {
            "monthly_income": 30000,
            "monthly_expense": 18000,
            "existing_loans": 1,
            "credit_history_months": 18,
            "defaults": 0
        }
    })

    monthly_income: float = Field(..., ge=0, description="Monthly income in INR")
    monthly_expense: float = Field(..., ge=0, description="Monthly expenses in INR")
    existing_loans: int = Field(..., ge=0, le=20, description="Number of active loans")
    credit_history_months: int = Field(..., ge=0, le=600, description="Months of credit history")
    defaults: int = Field(..., ge=0, le=20, description="Past defaults count")
    # Optional fields for EMI stretch goal
    requested_amount: Optional[float] = Field(None, ge=0, description="Optional loan amount requested")
    tenure_months: Optional[int] = Field(None, ge=1, le=120, description="Optional desired tenure")
    applicant_name: Optional[str] = Field(None, max_length=80, description="Optional applicant tag")
    # Repeat customer bonus
    previous_loans_repaid: int = Field(0, ge=0, le=50, description="Past loans fully repaid with us")


class ReasonCode(BaseModel):
    code: str
    message: str
    impact: int  # negative number = penalty, 0 = neutral


class Metrics(BaseModel):
    dti_percent: float
    disposable_income: float
    affordability_max_emi: float
    suggested_emi: Optional[float] = None


class DecisionResponse(BaseModel):
    decision: str             # APPROVE | CONDITIONAL_APPROVE | REJECT
    score: int                # 300–900
    band_label: str
    suggested_action: str
    metrics: Metrics
    reasons: List[ReasonCode]
    positive_factors: List[str]
    application_id: str       # UUID for portfolio tracking


class PortfolioEntry(BaseModel):
    application_id: str
    applicant_name: Optional[str]
    decision: str
    score: int
    band_label: str
    timestamp: str


class PortfolioSummary(BaseModel):
    total: int
    by_decision: dict
    by_band: dict
    entries: List[PortfolioEntry]
