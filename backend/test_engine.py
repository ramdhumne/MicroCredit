"""Smoke tests for the rule engine. Run: python test_engine.py"""
from models import LoanApplication
from rule_engine import RuleEngine


def show(label: str, result):
    print(f"\n{'='*60}\n{label}\n{'='*60}")
    print(f"Decision: {result.decision}")
    print(f"Score:    {result.score}  ({result.band_label})")
    print(f"Action:   {result.suggested_action}")
    print(f"Metrics:  DTI={result.metrics.dti_percent}%, "
          f"Disposable=₹{result.metrics.disposable_income:,.0f}, "
          f"Max EMI=₹{result.metrics.affordability_max_emi:,.0f}")
    print("Reasons:")
    for r in result.reasons:
        print(f"  - [{r.code}] {r.message}  (impact: {r.impact})")
    print("Positive factors:")
    for p in result.positive_factors:
        print(f"  + {p}")


engine = RuleEngine("rules.json")

# Case 1: the sample input from the problem statement
show("CASE 1 — Sample input from problem statement",
     engine.evaluate(LoanApplication(
         monthly_income=30000, monthly_expense=18000,
         existing_loans=1, credit_history_months=18, defaults=0
     )))

# Case 2: strong applicant
show("CASE 2 — Strong applicant (high income, no loans, no defaults)",
     engine.evaluate(LoanApplication(
         monthly_income=80000, monthly_expense=25000,
         existing_loans=0, credit_history_months=48, defaults=0
     )))

# Case 3: hard reject — low income
show("CASE 3 — Hard reject: low income",
     engine.evaluate(LoanApplication(
         monthly_income=12000, monthly_expense=8000,
         existing_loans=0, credit_history_months=24, defaults=0
     )))

# Case 4: hard reject — multiple defaults
show("CASE 4 — Hard reject: multiple defaults",
     engine.evaluate(LoanApplication(
         monthly_income=50000, monthly_expense=15000,
         existing_loans=1, credit_history_months=36, defaults=3
     )))

# Case 5: conditional with EMI calc
show("CASE 5 — With EMI calculation (₹100k over 12 months)",
     engine.evaluate(LoanApplication(
         monthly_income=40000, monthly_expense=20000,
         existing_loans=1, credit_history_months=24, defaults=0,
         requested_amount=100000, tenure_months=12
     )))

# Case 6: NEW RULE — loan stacking (4 existing loans)
show("CASE 6 — Loan stacking (4 active loans → hard reject)",
     engine.evaluate(LoanApplication(
         monthly_income=60000, monthly_expense=20000,
         existing_loans=4, credit_history_months=36, defaults=0
     )))

# Case 7: NEW RULE — thin disposable buffer (looks fine by DTI alone)
show("CASE 7 — Thin disposable buffer (healthy DTI but low absolute disposable)",
     engine.evaluate(LoanApplication(
         monthly_income=20000, monthly_expense=12000,
         existing_loans=0, credit_history_months=24, defaults=0
     )))

# Case 8: NEW RULE — repeat customer bonus
show("CASE 8 — Repeat customer (3 prior loans fully repaid)",
     engine.evaluate(LoanApplication(
         monthly_income=30000, monthly_expense=18000,
         existing_loans=1, credit_history_months=18, defaults=0,
         previous_loans_repaid=3
     )))

# Case 9: NEW RULE — EMI burden too high
show("CASE 9 — Requested EMI exceeds 50% of disposable",
     engine.evaluate(LoanApplication(
         monthly_income=30000, monthly_expense=20000,
         existing_loans=0, credit_history_months=24, defaults=0,
         requested_amount=200000, tenure_months=12
     )))
