import { useEffect, useState } from 'react';
import styles from './DecisionPanel.module.css';

const DECISION_CONFIG = {
  APPROVE: {
    color: 'var(--emerald)',
    glow: 'var(--emerald-glow)',
    bg: 'rgba(16, 216, 139, 0.08)',
    border: 'rgba(16, 216, 139, 0.25)',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 11.08V12a10 10 0 11-5.93-9.14"/>
        <polyline points="22 4 12 14.01 9 11.01"/>
      </svg>
    ),
    label: 'Approved',
  },
  CONDITIONAL_APPROVE: {
    color: 'var(--amber)',
    glow: 'var(--amber-glow)',
    bg: 'rgba(245, 166, 35, 0.08)',
    border: 'rgba(245, 166, 35, 0.25)',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
        <line x1="12" y1="9" x2="12" y2="13"/>
        <line x1="12" y1="17" x2="12.01" y2="17"/>
      </svg>
    ),
    label: 'Conditional',
  },
  REJECT: {
    color: 'var(--red)',
    glow: 'var(--red-glow)',
    bg: 'rgba(255, 75, 110, 0.08)',
    border: 'rgba(255, 75, 110, 0.25)',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10"/>
        <line x1="15" y1="9" x2="9" y2="15"/>
        <line x1="9" y1="9" x2="15" y2="15"/>
      </svg>
    ),
    label: 'Declined',
  },
};

function ScoreGauge({ score, decision }) {
  const [animated, setAnimated] = useState(false);
  const cfg = DECISION_CONFIG[decision] || DECISION_CONFIG.REJECT;

  useEffect(() => {
    const t = setTimeout(() => setAnimated(true), 80);
    return () => clearTimeout(t);
  }, [score]);

  // Gauge: half-circle arc
  const radius = 72;
  const cx = 100;
  const cy = 100;
  const circumference = Math.PI * radius; // half circle
  const pct = (score - 300) / 600; // 300-900 range
  const dashOffset = animated ? circumference * (1 - pct) : circumference;

  return (
    <div className={styles.gaugeWrap}>
      <svg width="200" height="110" viewBox="0 0 200 110">
        {/* Track */}
        <path
          d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
          fill="none"
          stroke="var(--border)"
          strokeWidth="10"
          strokeLinecap="round"
        />
        {/* Fill */}
        <path
          d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
          fill="none"
          stroke={cfg.color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{
            transition: 'stroke-dashoffset 1.2s cubic-bezier(0.34, 1.56, 0.64, 1)',
            filter: `drop-shadow(0 0 8px ${cfg.color})`,
          }}
        />
        {/* Score ticks */}
        {[300, 450, 600, 750, 900].map((s, i) => {
          const anglePct = (s - 300) / 600;
          const angle = Math.PI + anglePct * Math.PI;
          const tx = cx + (radius + 14) * Math.cos(angle);
          const ty = cy + (radius + 14) * Math.sin(angle);
          return (
            <text key={s} x={tx} y={ty} textAnchor="middle" dominantBaseline="middle"
              fill="var(--text-muted)" fontSize="8" fontFamily="JetBrains Mono, monospace">
              {s}
            </text>
          );
        })}
      </svg>
      <div className={styles.gaugeCenter}>
        <div className={styles.scoreNum} style={{ color: cfg.color }}>
          {animated ? score : '—'}
        </div>
        <div className={styles.scoreLabel}>Credit Score</div>
      </div>
    </div>
  );
}

export default function DecisionPanel({ result, onReset }) {
  const cfg = DECISION_CONFIG[result.decision] || DECISION_CONFIG.REJECT;

  return (
    <div className={styles.wrap}>
      {/* Decision Badge */}
      <div
        className={styles.badge}
        style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, color: cfg.color }}
      >
        {cfg.icon}
        <span className={styles.badgeLabel}>{cfg.label}</span>
        <span className={styles.badgeId}>#{result.application_id}</span>
      </div>

      {/* Gauge + Band */}
      <div className={styles.gaugeSection}>
        <ScoreGauge score={result.score} decision={result.decision} />
        <div className={styles.bandWrap}>
          <div className={styles.bandLabel} style={{ color: cfg.color }}>{result.band_label}</div>
          <div className={styles.action}>{result.suggested_action}</div>
        </div>
      </div>

      {/* Metrics */}
      <div className={styles.metricsGrid}>
        <MetricCard
          label="DTI Ratio"
          value={`${result.metrics.dti_percent}%`}
          sub={result.metrics.dti_percent > 45 ? 'High' : result.metrics.dti_percent > 30 ? 'Moderate' : 'Healthy'}
          color={result.metrics.dti_percent > 45 ? 'var(--red)' : result.metrics.dti_percent > 30 ? 'var(--amber)' : 'var(--emerald)'}
        />
        <MetricCard
          label="Disposable Income"
          value={`₹${result.metrics.disposable_income.toLocaleString('en-IN')}`}
          sub="Monthly buffer"
          color="var(--text-secondary)"
        />
        <MetricCard
          label="Max Affordable EMI"
          value={`₹${result.metrics.affordability_max_emi.toLocaleString('en-IN')}`}
          sub="50% of disposable"
          color="var(--text-secondary)"
        />
        {result.metrics.suggested_emi && (
          <MetricCard
            label="Requested EMI"
            value={`₹${result.metrics.suggested_emi.toLocaleString('en-IN')}`}
            sub="@14% p.a."
            color={result.metrics.suggested_emi > result.metrics.affordability_max_emi ? 'var(--red)' : 'var(--emerald)'}
          />
        )}
      </div>

      {/* Reasons */}
      {result.reasons.length > 0 && (
        <div className={styles.section}>
          <div className={styles.sectionTitle}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            Risk Factors
          </div>
          <div className={styles.reasons}>
            {result.reasons.map((r, i) => (
              <div key={i} className={styles.reason} style={{ animationDelay: `${i * 0.07}s` }}>
                <div className={styles.reasonCode}>{r.code}</div>
                <div className={styles.reasonMsg}>{r.message}</div>
                <div className={styles.reasonImpact} style={{ color: r.impact > 0 ? 'var(--emerald)' : 'var(--red)' }}>
                  {r.impact > 0 ? `+${r.impact}` : r.impact === -999 ? 'GATE' : r.impact}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Positive Factors */}
      {result.positive_factors.length > 0 && (
        <div className={styles.section}>
          <div className={styles.sectionTitle}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            Positive Factors
          </div>
          <div className={styles.positives}>
            {result.positive_factors.map((p, i) => (
              <div key={i} className={styles.positive} style={{ animationDelay: `${i * 0.06}s` }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--emerald)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                {p}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Reset */}
      <button className={styles.resetBtn} onClick={onReset}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>
        New Application
      </button>
    </div>
  );
}

function MetricCard({ label, value, sub, color }) {
  return (
    <div className={styles.metricCard}>
      <div className={styles.metricValue} style={{ color }}>{value}</div>
      <div className={styles.metricLabel}>{label}</div>
      <div className={styles.metricSub}>{sub}</div>
    </div>
  );
}
