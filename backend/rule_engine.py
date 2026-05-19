"""
Micro-Credit Approval Engine — Rule-based scoring system.

Pipeline:
  1. Hard rejection gates (short-circuit)
  2. Weighted additive scorecard (300–900)
  3. Decision band lookup + reason codes
"""
import json
import uuid
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Tuple

from models import (
    LoanApplication, DecisionResponse, Metrics, ReasonCode
)


class RuleEngine:
    """Loads rules from JSON config and evaluates loan applications."""

    def __init__(self, rules_path: str = "rules.json"):
        self.rules_path = Path(rules_path)
        self.rules = self._load_rules()

    def _load_rules(self) -> dict:
        with open(self.rules_path, "r") as f:
            return json.load(f)

    def reload_rules(self) -> None:
        """Hot-reload rules from disk (supports dynamic rule configuration)."""
        self.rules = self._load_rules()

    # ---------- Stage 1: Hard rejection gates ----------
    def _check_hard_gates(self, app: LoanApplication) -> List[ReasonCode]:
        """Return list of triggered hard-reject reasons. Empty = passed."""
        gates = self.rules["hard_gates"]
        extra = self.rules["extra_rules"]
        failures: List[ReasonCode] = []

        if app.monthly_income < gates["min_income"]:
            failures.append(ReasonCode(
                code="LOW_INCOME",
                message=f"Income ₹{app.monthly_income:,.0f} below minimum ₹{gates['min_income']:,}",
                impact=-999
            ))

        if app.defaults > gates["max_defaults"]:
            failures.append(ReasonCode(
                code="MULTIPLE_DEFAULTS",
                message=f"{app.defaults} past defaults exceeds maximum allowed ({gates['max_defaults']})",
                impact=-999
            ))

        if app.credit_history_months < gates["min_credit_history_months"]:
            failures.append(ReasonCode(
                code="INSUFFICIENT_HISTORY",
                message=f"{app.credit_history_months}-month history below minimum {gates['min_credit_history_months']} months",
                impact=-999
            ))

        # Rule: loan stacking cap
        if app.existing_loans >= extra["loan_stacking_max"]:
            failures.append(ReasonCode(
                code="LOAN_STACKING",
                message=f"{app.existing_loans} active loans exceeds safe limit of {extra['loan_stacking_max'] - 1}",
                impact=-999
            ))

        # Rule: disposable income floor
        disposable = app.monthly_income - app.monthly_expense
        if disposable < extra["disposable_floor_reject"]:
            failures.append(ReasonCode(
                code="INSUFFICIENT_DISPOSABLE",
                message=f"Disposable income ₹{disposable:,.0f} below minimum ₹{extra['disposable_floor_reject']:,}",
                impact=-999
            ))

        return failures

    # ---------- Stage 2: Scorecard ----------
    def _compute_score(
        self, app: LoanApplication, dti: float
    ) -> Tuple[int, List[ReasonCode], List[str]]:
        """Return (score, penalty_reasons, positive_factors)."""
        score = self.rules["base_score"]
        reasons: List[ReasonCode] = []
        positives: List[str] = []

        # --- DTI penalty (heaviest weight: affordability) ---
        dti_penalty, dti_label = self._bracket_penalty(
            value=dti,
            brackets=self.rules["dti_penalties"],
            key="threshold",
            order="desc"
        )
        if dti_penalty > 0:
            score -= dti_penalty
            reasons.append(ReasonCode(
                code="DTI_HIGH",
                message=f"DTI of {dti:.1f}% is {dti_label} (>{self._bracket_match_threshold(dti, self.rules['dti_penalties'])}%)",
                impact=-dti_penalty
            ))
        else:
            positives.append(f"Healthy DTI of {dti:.1f}%")

        # --- Defaults penalty (0 or 1 here; >1 caught by gate) ---
        if app.defaults == 1:
            penalty = self.rules["default_penalty"]
            score -= penalty
            reasons.append(ReasonCode(
                code="PAST_DEFAULT",
                message="1 past default on record",
                impact=-penalty
            ))
        else:
            positives.append("No past defaults")

        # --- Credit history depth ---
        hist_penalty, hist_label = self._bracket_penalty(
            value=app.credit_history_months,
            brackets=self.rules["history_penalties"],
            key="min_months",
            order="asc"
        )
        score -= hist_penalty
        if hist_penalty > 0:
            reasons.append(ReasonCode(
                code="HISTORY_DEPTH",
                message=f"{app.credit_history_months}-month history is {hist_label}",
                impact=-hist_penalty
            ))
        else:
            positives.append(f"Excellent credit history ({app.credit_history_months} months)")

        # --- Income tier ---
        inc_penalty, inc_label = self._bracket_penalty(
            value=app.monthly_income,
            brackets=self.rules["income_penalties"],
            key="min_income",
            order="asc"
        )
        score -= inc_penalty
        if inc_penalty > 0:
            reasons.append(ReasonCode(
                code="INCOME_TIER",
                message=f"Income tier: {inc_label} (₹{app.monthly_income:,.0f}/mo)",
                impact=-inc_penalty
            ))
        else:
            positives.append(f"Strong income tier (₹{app.monthly_income:,.0f}/mo)")

        # --- Existing loan exposure ---
        loan_map = self.rules["existing_loan_penalties"]
        key = str(app.existing_loans) if app.existing_loans < 3 else "3+"
        loan_penalty = loan_map.get(key, loan_map["3+"])
        score -= loan_penalty
        if loan_penalty > 0:
            reasons.append(ReasonCode(
                code="EXISTING_LOAN_LOAD",
                message=f"{app.existing_loans} active loan(s) reduce capacity",
                impact=-loan_penalty
            ))
        else:
            positives.append("No existing loan obligations")

        # --- Extra rule: disposable income soft penalty ---
        extra = self.rules["extra_rules"]
        disposable = app.monthly_income - app.monthly_expense
        if disposable < extra["disposable_floor_penalty_below"]:
            pen = extra["disposable_floor_penalty"]
            score -= pen
            reasons.append(ReasonCode(
                code="LOW_DISPOSABLE",
                message=f"Disposable income ₹{disposable:,.0f} leaves thin repayment buffer",
                impact=-pen
            ))

        # --- Extra rule: EMI-to-disposable burden (only if EMI computable) ---
        if app.requested_amount and app.tenure_months and disposable > 0:
            emi = self._compute_emi(
                app.requested_amount,
                self.rules["emi"]["default_interest_rate_annual"],
                app.tenure_months
            )
            ratio = emi / disposable
            if ratio > extra["emi_to_disposable_reject"]:
                # Treat as severe penalty (not hard reject — they may reduce request)
                pen = extra["emi_to_disposable_penalty"] * 2
                score -= pen
                reasons.append(ReasonCode(
                    code="EMI_UNAFFORDABLE",
                    message=f"Requested EMI ₹{emi:,.0f} exceeds 50% of disposable income",
                    impact=-pen
                ))
            elif ratio > extra["emi_to_disposable_penalty_above"]:
                pen = extra["emi_to_disposable_penalty"]
                score -= pen
                reasons.append(ReasonCode(
                    code="EMI_BURDEN_HIGH",
                    message=f"Requested EMI is {ratio*100:.0f}% of disposable income",
                    impact=-pen
                ))

        # --- Extra rule: repeat customer bonus ---
        if app.previous_loans_repaid > 0:
            per_loan = extra["repeat_customer_bonus_per_loan"]
            cap = extra["repeat_customer_bonus_max"]
            bonus = min(app.previous_loans_repaid * per_loan, cap)
            score += bonus
            reasons.append(ReasonCode(
                code="REPEAT_CUSTOMER",
                message=f"{app.previous_loans_repaid} prior loan(s) fully repaid with us",
                impact=+bonus
            ))
            positives.append(f"Trusted repeat customer (+{bonus})")

        # Clamp to bounds
        score = max(self.rules["min_score"], min(self.rules["max_score"], score))
        return score, reasons, positives

    @staticmethod
    def _bracket_penalty(
        value: float, brackets: List[dict], key: str, order: str
    ) -> Tuple[int, str]:
        """Find the first matching bracket and return (penalty, label).

        order='desc': brackets sorted by threshold descending, match when value > threshold
        order='asc':  brackets sorted by min_X descending, match when value >= min_X
        """
        if order == "desc":
            for b in sorted(brackets, key=lambda x: -x[key]):
                if value > b[key]:
                    return b["penalty"], b["label"]
            return 0, "healthy"
        else:  # asc
            for b in sorted(brackets, key=lambda x: -x[key]):
                if value >= b[key]:
                    return b["penalty"], b["label"]
            return 0, "n/a"

    @staticmethod
    def _bracket_match_threshold(value: float, brackets: List[dict]) -> int:
        for b in sorted(brackets, key=lambda x: -x["threshold"]):
            if value > b["threshold"]:
                return b["threshold"]
        return 0

    # ---------- Stage 3: Decision banding ----------
    def _decide(self, score: int) -> Tuple[str, str, str]:
        for band in sorted(
            self.rules["decision_bands"], key=lambda b: -b["min_score"]
        ):
            if score >= band["min_score"]:
                return band["decision"], band["label"], band["action"]
        # Fallback (shouldn't hit if config is sane)
        return "REJECT", "High risk", "Decline application"

    # ---------- EMI (stretch goal) ----------
    def _max_affordable_emi(self, disposable_income: float) -> float:
        ratio = self.rules["emi"]["max_emi_to_disposable_ratio"]
        return round(disposable_income * ratio, 2)

    def _compute_emi(self, principal: float, annual_rate: float, months: int) -> float:
        """Standard EMI formula: P*r*(1+r)^n / ((1+r)^n - 1)."""
        if principal <= 0 or months <= 0:
            return 0.0
        r = (annual_rate / 100) / 12
        if r == 0:
            return round(principal / months, 2)
        factor = (1 + r) ** months
        emi = principal * r * factor / (factor - 1)
        return round(emi, 2)

    # ---------- Public entry point ----------
    def evaluate(self, app: LoanApplication) -> DecisionResponse:
        application_id = str(uuid.uuid4())[:8]

        # Stage 1: hard gates
        gate_failures = self._check_hard_gates(app)
        dti = (app.monthly_expense / app.monthly_income * 100
               if app.monthly_income > 0 else 100.0)
        disposable = app.monthly_income - app.monthly_expense
        max_emi = self._max_affordable_emi(disposable)

        suggested_emi = None
        if app.requested_amount and app.tenure_months:
            suggested_emi = self._compute_emi(
                app.requested_amount,
                self.rules["emi"]["default_interest_rate_annual"],
                app.tenure_months
            )

        metrics = Metrics(
            dti_percent=round(dti, 2),
            disposable_income=round(disposable, 2),
            affordability_max_emi=max_emi,
            suggested_emi=suggested_emi
        )

        if gate_failures:
            return DecisionResponse(
                decision="REJECT",
                score=self.rules["min_score"],
                band_label="Hard rejection",
                suggested_action="Application does not meet minimum criteria",
                metrics=metrics,
                reasons=gate_failures,
                positive_factors=[],
                application_id=application_id,
            )

        # Stage 2: scorecard
        score, penalty_reasons, positives = self._compute_score(app, dti)

        # Stage 3: banding
        decision, band_label, action = self._decide(score)

        return DecisionResponse(
            decision=decision,
            score=score,
            band_label=band_label,
            suggested_action=action,
            metrics=metrics,
            reasons=penalty_reasons,
            positive_factors=positives,
            application_id=application_id,
        )
