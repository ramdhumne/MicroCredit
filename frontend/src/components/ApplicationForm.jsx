import { useState, useMemo } from 'react';
import styles from './ApplicationForm.module.css';

const STEPS = ['Financials', 'Credit Profile', 'Loan Request'];

const fieldDefs = [
  // Step 0
  {
    step: 0, key: 'applicant_name', label: 'Applicant Name', type: 'text',
    placeholder: 'e.g. Priya Sharma', required: false, hint: 'Optional — for portfolio tracking'
  },
  {
    step: 0, key: 'monthly_income', label: 'Monthly Income (₹)', type: 'number',
    placeholder: '30000', required: true, min: 0, hint: 'Gross monthly income in INR'
  },
  {
    step: 0, key: 'monthly_expense', label: 'Monthly Expenses (₹)', type: 'number',
    placeholder: '18000', required: true, min: 0, hint: 'Total monthly outgoings'
  },
  // Step 1
  {
    step: 1, key: 'existing_loans', label: 'Active Loans', type: 'number',
    placeholder: '1', required: true, min: 0, max: 20, hint: 'Number of currently active loans'
  },
  {
    step: 1, key: 'credit_history_months', label: 'Credit History (months)', type: 'number',
    placeholder: '24', required: true, min: 0, max: 600, hint: 'Length of your credit record'
  },
  {
    step: 1, key: 'defaults', label: 'Past Defaults', type: 'number',
    placeholder: '0', required: true, min: 0, max: 20, hint: 'Number of loan defaults on record'
  },
  {
    step: 1, key: 'previous_loans_repaid', label: 'Loans Repaid With Us', type: 'number',
    placeholder: '0', required: false, min: 0, max: 50, hint: 'Earns a loyalty bonus on your score'
  },
  // Step 2
  {
    step: 2, key: 'requested_amount', label: 'Requested Amount (₹)', type: 'number',
    placeholder: '100000', required: false, min: 0, hint: 'Optional — enables EMI calculation'
  },
  {
    step: 2, key: 'tenure_months', label: 'Tenure (months)', type: 'number',
    placeholder: '12', required: false, min: 1, max: 120, hint: 'Desired repayment period'
  },
];

const INITIAL = {
  applicant_name: '',
  monthly_income: '',
  monthly_expense: '',
  existing_loans: '',
  credit_history_months: '',
  defaults: '',
  requested_amount: '',
  tenure_months: '',
  previous_loans_repaid: '0',
};

export default function ApplicationForm({ onSubmit, loading }) {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});

  const income = parseFloat(values.monthly_income) || 0;
  const expense = parseFloat(values.monthly_expense) || 0;
  const disposable = income - expense;
  const dti = income > 0 ? (expense / income) * 100 : 0;

  const dtiColor = dti > 60 ? 'var(--red)' : dti > 45 ? 'var(--amber)' : dti > 30 ? 'var(--amber)' : 'var(--emerald)';

  const stepFields = fieldDefs.filter(f => f.step === step);

  const validate = (key, val) => {
    const def = fieldDefs.find(f => f.key === key);
    if (!def) return '';
    if (def.required && (val === '' || val === null || val === undefined)) return 'Required';
    if (def.type === 'number' && val !== '') {
      const n = parseFloat(val);
      if (isNaN(n)) return 'Must be a number';
      if (def.min !== undefined && n < def.min) return `Min: ${def.min}`;
      if (def.max !== undefined && n > def.max) return `Max: ${def.max}`;
    }
    return '';
  };

  const handleChange = (key, val) => {
    setValues(v => ({ ...v, [key]: val }));
    if (touched[key]) {
      setErrors(e => ({ ...e, [key]: validate(key, val) }));
    }
  };

  const handleBlur = (key) => {
    setTouched(t => ({ ...t, [key]: true }));
    setErrors(e => ({ ...e, [key]: validate(key, values[key]) }));
  };

  const validateStep = () => {
    const newErrors = {};
    let valid = true;
    const newTouched = {};
    stepFields.forEach(f => {
      newTouched[f.key] = true;
      const err = validate(f.key, values[f.key]);
      if (err) { newErrors[f.key] = err; valid = false; }
    });
    setTouched(t => ({ ...t, ...newTouched }));
    setErrors(e => ({ ...e, ...newErrors }));
    return valid;
  };

  const next = () => {
    if (validateStep()) setStep(s => s + 1);
  };
  const back = () => setStep(s => s - 1);

  const handleSubmit = () => {
    if (!validateStep()) return;
    const payload = {};
    fieldDefs.forEach(f => {
      const v = values[f.key];
      if (v === '' || v === null) return;
      payload[f.key] = f.type === 'number' ? parseFloat(v) : v;
    });
    onSubmit(payload);
  };

  return (
    <div className={styles.card}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.iconWrap}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
            <polyline points="9 22 9 12 15 12 15 22"/>
          </svg>
        </div>
        <div>
          <h2 className={styles.title}>New Application</h2>
          <p className={styles.subtitle}>Credit evaluation in seconds</p>
        </div>
      </div>

      {/* Stepper */}
      <div className={styles.stepper}>
        {STEPS.map((s, i) => (
          <div key={s} className={styles.stepItem}>
            <div className={`${styles.stepDot} ${i < step ? styles.done : i === step ? styles.active : ''}`}>
              {i < step ? (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              ) : (
                <span>{i + 1}</span>
              )}
            </div>
            <span className={`${styles.stepLabel} ${i === step ? styles.activeLabel : ''}`}>{s}</span>
            {i < STEPS.length - 1 && <div className={`${styles.stepLine} ${i < step ? styles.lineFilled : ''}`} />}
          </div>
        ))}
      </div>

      {/* Live DTI Preview (Step 0 only) */}
      {step === 0 && (income > 0 || expense > 0) && (
        <div className={styles.dtiPreview} style={{ '--dti-color': dtiColor }}>
          <div className={styles.dtiRow}>
            <span className={styles.dtiLabel}>Debt-to-Income Ratio</span>
            <span className={styles.dtiValue} style={{ color: dtiColor }}>{dti.toFixed(1)}%</span>
          </div>
          <div className={styles.dtiBar}>
            <div className={styles.dtiBarFill} style={{ width: `${Math.min(dti, 100)}%`, background: dtiColor }} />
          </div>
          <div className={styles.dtiMetrics}>
            <span>Disposable: <strong style={{ color: disposable >= 10000 ? 'var(--emerald)' : disposable >= 5000 ? 'var(--amber)' : 'var(--red)' }}>₹{disposable.toLocaleString('en-IN')}</strong></span>
            <span style={{ color: dtiColor }}>{dti <= 30 ? '✓ Healthy' : dti <= 45 ? '△ Moderate' : '⚠ High burden'}</span>
          </div>
        </div>
      )}

      {/* Fields */}
      <div className={styles.fields} key={step}>
        {stepFields.map((f, idx) => (
          <div
            key={f.key}
            className={styles.field}
            style={{ animationDelay: `${idx * 0.05}s` }}
          >
            <label className={styles.label}>
              {f.label}
              {!f.required && <span className={styles.optional}>optional</span>}
            </label>
            <input
              className={`${styles.input} ${errors[f.key] && touched[f.key] ? styles.inputError : ''}`}
              type={f.type}
              placeholder={f.placeholder}
              value={values[f.key]}
              onChange={e => handleChange(f.key, e.target.value)}
              onBlur={() => handleBlur(f.key)}
              min={f.min}
              max={f.max}
              step={f.type === 'number' ? 'any' : undefined}
            />
            {errors[f.key] && touched[f.key] ? (
              <span className={styles.error}>{errors[f.key]}</span>
            ) : (
              <span className={styles.hint}>{f.hint}</span>
            )}
          </div>
        ))}
      </div>

      {/* Actions */}
      <div className={styles.actions}>
        {step > 0 && (
          <button className={styles.btnSecondary} onClick={back} disabled={loading}>
            Back
          </button>
        )}
        {step < STEPS.length - 1 ? (
          <button className={styles.btnPrimary} onClick={next}>
            Continue
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
          </button>
        ) : (
          <button className={styles.btnSubmit} onClick={handleSubmit} disabled={loading}>
            {loading ? (
              <>
                <span className={styles.spinner} />
                Evaluating...
              </>
            ) : (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 11.08 22 12 12 22 2 12 2 11.08"/><path d="M7 2l5 5 5-5"/></svg>
                Submit Application
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
