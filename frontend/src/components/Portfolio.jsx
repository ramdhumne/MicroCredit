import { useEffect, useState } from 'react';
import { getPortfolio, clearPortfolio } from '../api/index.js';
import styles from './Portfolio.module.css';

const DECISION_COLOR = {
  APPROVE: 'var(--emerald)',
  CONDITIONAL_APPROVE: 'var(--amber)',
  REJECT: 'var(--red)',
};

const DECISION_SHORT = {
  APPROVE: 'Approved',
  CONDITIONAL_APPROVE: 'Conditional',
  REJECT: 'Declined',
};

function StatCard({ label, value, color, sub }) {
  return (
    <div className={styles.statCard}>
      <div className={styles.statValue} style={{ color }}>{value}</div>
      <div className={styles.statLabel}>{label}</div>
      {sub && <div className={styles.statSub}>{sub}</div>}
    </div>
  );
}

export default function Portfolio({ refreshTrigger }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [clearing, setClearing] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const d = await getPortfolio();
      setData(d);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [refreshTrigger]);

  const handleClear = async () => {
    if (!window.confirm('Clear all portfolio history?')) return;
    try {
      setClearing(true);
      await clearPortfolio();
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setClearing(false);
    }
  };

  if (loading) return (
    <div className={styles.state}>
      <div className={styles.spinner} />
      <span>Loading portfolio...</span>
    </div>
  );

  if (error) return (
    <div className={styles.state}>
      <div className={styles.errorIcon}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--red)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
      </div>
      <span style={{ color: 'var(--red)', fontSize: '0.85rem' }}>{error}</span>
      <button className={styles.retryBtn} onClick={load}>Retry</button>
    </div>
  );

  if (!data || data.total === 0) return (
    <div className={styles.empty}>
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
      <p>No applications evaluated yet.</p>
      <span>Submit your first application to see it here.</span>
    </div>
  );

  const approvals = data.by_decision['APPROVE'] || 0;
  const conditionals = data.by_decision['CONDITIONAL_APPROVE'] || 0;
  const rejections = data.by_decision['REJECT'] || 0;
  const approvalRate = ((approvals + conditionals) / data.total * 100).toFixed(0);

  return (
    <div className={styles.wrap}>
      {/* Stats Row */}
      <div className={styles.statsRow}>
        <StatCard label="Total Evaluated" value={data.total} color="var(--text-primary)" />
        <StatCard label="Approved" value={approvals} color="var(--emerald)" sub={`+${conditionals} conditional`} />
        <StatCard label="Declined" value={rejections} color="var(--red)" />
        <StatCard label="Approval Rate" value={`${approvalRate}%`} color={approvalRate >= 60 ? 'var(--emerald)' : 'var(--amber)'} />
      </div>

      {/* Band Distribution */}
      {Object.keys(data.by_band).length > 0 && (
        <div className={styles.distribution}>
          <div className={styles.distTitle}>Band Distribution</div>
          <div className={styles.bands}>
            {Object.entries(data.by_band).map(([band, count]) => (
              <div key={band} className={styles.bandItem}>
                <span className={styles.bandName}>{band}</span>
                <div className={styles.bandBar}>
                  <div
                    className={styles.bandBarFill}
                    style={{ width: `${(count / data.total) * 100}%` }}
                  />
                </div>
                <span className={styles.bandCount}>{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Applications Table */}
      <div className={styles.tableSection}>
        <div className={styles.tableHeader}>
          <span className={styles.tableTitle}>Recent Applications</span>
          <div className={styles.tableActions}>
            <button className={styles.refreshBtn} onClick={load}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>
              Refresh
            </button>
            <button className={styles.clearBtn} onClick={handleClear} disabled={clearing}>
              {clearing ? 'Clearing...' : 'Clear All'}
            </button>
          </div>
        </div>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>ID</th>
                <th>Applicant</th>
                <th>Decision</th>
                <th>Score</th>
                <th>Band</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {data.entries.map((e, i) => (
                <tr key={e.application_id} style={{ animationDelay: `${i * 0.04}s` }} className={styles.tableRow}>
                  <td><span className={styles.appId}>#{e.application_id}</span></td>
                  <td className={styles.appName}>{e.applicant_name || <span style={{ color: 'var(--text-muted)' }}>Anonymous</span>}</td>
                  <td>
                    <span
                      className={styles.decisionBadge}
                      style={{ color: DECISION_COLOR[e.decision], borderColor: `${DECISION_COLOR[e.decision]}40`, background: `${DECISION_COLOR[e.decision]}12` }}
                    >
                      {DECISION_SHORT[e.decision] || e.decision}
                    </span>
                  </td>
                  <td>
                    <span className={styles.score} style={{ color: DECISION_COLOR[e.decision] }}>{e.score}</span>
                  </td>
                  <td className={styles.bandLabel}>{e.band_label}</td>
                  <td className={styles.time}>{new Date(e.timestamp).toLocaleTimeString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
