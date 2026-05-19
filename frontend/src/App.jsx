import { useState, useEffect } from 'react';
import ApplicationForm from './components/ApplicationForm.jsx';
import DecisionPanel from './components/DecisionPanel.jsx';
import Portfolio from './components/Portfolio.jsx';
import { scoreApplication, healthCheck } from './api/index.js';
import styles from './App.module.css';

const TABS = [
  {
    id: 'apply',
    label: 'Apply',
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/>
      </svg>
    )
  },
  {
    id: 'portfolio',
    label: 'Portfolio',
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>
      </svg>
    )
  },
];

export default function App() {
  const [tab, setTab] = useState('apply');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [serverStatus, setServerStatus] = useState('checking'); // 'ok' | 'error' | 'checking'
  const [portfolioRefresh, setPortfolioRefresh] = useState(0);

  useEffect(() => {
    healthCheck()
      .then(() => setServerStatus('ok'))
      .catch(() => setServerStatus('error'));
  }, []);

  const handleSubmit = async (payload) => {
    try {
      setLoading(true);
      setError(null);
      const res = await scoreApplication(payload);
      setResult(res);
      setPortfolioRefresh(n => n + 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setResult(null);
    setError(null);
  };

  return (
    <div className={styles.root}>
      {/* Sidebar */}
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <div className={styles.brandIcon}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>
            </svg>
          </div>
          <div>
            <div className={styles.brandName}>MicroCredit</div>
            <div className={styles.brandSub}>Loan Engine v1.0</div>
          </div>
        </div>

        <nav className={styles.nav}>
          {TABS.map(t => (
            <button
              key={t.id}
              className={`${styles.navItem} ${tab === t.id ? styles.navActive : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </nav>

        <div className={styles.sidebarBottom}>
          <div className={`${styles.status} ${serverStatus === 'ok' ? styles.statusOk : serverStatus === 'error' ? styles.statusError : styles.statusChecking}`}>
            <span className={styles.statusDot} />
            {serverStatus === 'ok' ? 'Backend connected' : serverStatus === 'error' ? 'Backend offline' : 'Connecting...'}
          </div>
          <div className={styles.sidebarMeta}>
            Rule-based scoring · 300–900 scale · DTI weighted
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className={styles.main}>
        {/* Top Bar */}
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <h1 className={styles.pageTitle}>
              {tab === 'apply' ? 'Credit Evaluation' : 'Portfolio Dashboard'}
            </h1>
            <p className={styles.pageDesc}>
              {tab === 'apply'
                ? 'Transparent, rule-based micro-loan assessment'
                : 'Aggregated view of all evaluated applications'}
            </p>
          </div>
          {serverStatus === 'error' && (
            <div className={styles.serverBanner}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              Start backend: <code>uvicorn main:app --reload</code>
            </div>
          )}
        </header>

        {/* Apply Tab */}
        {tab === 'apply' && (
          <div className={styles.applyLayout}>
            <div className={styles.formCol}>
              {!result ? (
                <ApplicationForm onSubmit={handleSubmit} loading={loading} />
              ) : (
                <DecisionPanel result={result} onReset={handleReset} />
              )}
              {error && (
                <div className={styles.errorBanner}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                  {error}
                </div>
              )}
            </div>

            {/* Info Panel */}
            <aside className={styles.infoPanel}>
              <div className={styles.infoCard}>
                <div className={styles.infoTitle}>How Scoring Works</div>
                <div className={styles.infoItems}>
                  <InfoItem color="var(--emerald)" label="750–900" desc="Low risk · Full approval at standard terms" />
                  <InfoItem color="var(--blue)" label="650–749" desc="Acceptable risk · Standard terms" />
                  <InfoItem color="var(--amber)" label="550–649" desc="Moderate risk · Reduced limit or higher rate" />
                  <InfoItem color="var(--red)" label="300–549" desc="High risk · Application declined" />
                </div>
              </div>
              <div className={styles.infoCard}>
                <div className={styles.infoTitle}>Key Factors</div>
                <div className={styles.factorList}>
                  <FactorRow icon="₹" label="Income Level" weight="High" />
                  <FactorRow icon="%" label="Debt-to-Income" weight="Highest" />
                  <FactorRow icon="⚡" label="Credit History" weight="Medium" />
                  <FactorRow icon="⚠" label="Past Defaults" weight="Hard gate" />
                  <FactorRow icon="🏦" label="Active Loans" weight="Medium" />
                  <FactorRow icon="★" label="Repeat Customer" weight="Bonus" />
                </div>
              </div>
              <div className={styles.infoCard}>
                <div className={styles.infoTitle}>Hard Rejection Gates</div>
                <div className={styles.gateList}>
                  <div className={styles.gate}>Income below <strong>₹15,000/mo</strong></div>
                  <div className={styles.gate}>More than <strong>1 past default</strong></div>
                  <div className={styles.gate}>Credit history under <strong>6 months</strong></div>
                  <div className={styles.gate}><strong>4+</strong> existing active loans</div>
                  <div className={styles.gate}>Disposable income under <strong>₹5,000</strong></div>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* Portfolio Tab */}
        {tab === 'portfolio' && (
          <div className={styles.portfolioLayout}>
            <Portfolio refreshTrigger={portfolioRefresh} />
          </div>
        )}
      </main>
    </div>
  );
}

function InfoItem({ color, label, desc }) {
  return (
    <div className={styles.infoItem}>
      <div className={styles.infoItemScore} style={{ color }}>{label}</div>
      <div className={styles.infoItemDesc}>{desc}</div>
    </div>
  );
}

function FactorRow({ icon, label, weight }) {
  const weightColor =
    weight === 'Highest' ? 'var(--red)' :
    weight === 'High' ? 'var(--amber)' :
    weight === 'Hard gate' ? 'var(--red)' :
    weight === 'Bonus' ? 'var(--emerald)' :
    'var(--text-muted)';
  return (
    <div className={styles.factorRow}>
      <span className={styles.factorIcon}>{icon}</span>
      <span className={styles.factorLabel}>{label}</span>
      <span className={styles.factorWeight} style={{ color: weightColor }}>{weight}</span>
    </div>
  );
}
