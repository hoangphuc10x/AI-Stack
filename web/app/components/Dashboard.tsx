'use client';

import { useEffect, useState } from 'react';

type Summary = {
  todaySpend: number;
  dailyLimit: number;
  remaining: number;
  ratio: number;
  locked: boolean;
  action: 'lock' | 'switch';
  fallbackModelKey: string;
  byModel: { modelKey: string; provider: string; cost: number; calls: number }[];
};
type Budget = {
  dailyLimitUsd: string;
  action: 'lock' | 'switch';
  fallbackModelKey: string;
};
type ModelInfo = { key: string; label: string };
type SeriesPoint = { date: string; cost: number };

export default function Dashboard() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [series, setSeries] = useState<SeriesPoint[]>([]);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [limit, setLimit] = useState('');
  const [action, setAction] = useState<'lock' | 'switch'>('switch');
  const [fallback, setFallback] = useState('qwen-local');
  const [saved, setSaved] = useState(false);

  async function loadAll() {
    const [s, ser] = await Promise.all([
      fetch('/api/usage/summary').then((r) => r.json()),
      fetch('/api/usage/series?days=7').then((r) => r.json()),
    ]);
    setSummary(s);
    setSeries(ser);
  }

  async function loadBudget() {
    const b: Budget = await fetch('/api/budget').then((r) => r.json());
    setLimit(String(Number(b.dailyLimitUsd)));
    setAction(b.action);
    setFallback(b.fallbackModelKey);
  }

  useEffect(() => {
    loadAll();
    loadBudget();
    fetch('/api/models').then((r) => r.json()).then(setModels);
    // Real-time updates: poll every 5 seconds.
    const t = setInterval(loadAll, 5000);
    return () => clearInterval(t);
  }, []);

  async function saveBudget() {
    await fetch('/api/budget', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        dailyLimitUsd: Number(limit),
        action,
        fallbackModelKey: fallback,
      }),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    loadAll();
  }

  const ratio = Math.min(1, summary?.ratio ?? 0);
  const pct = Math.round(ratio * 100);
  const over = (summary?.ratio ?? 0) >= 1;
  const maxSeries = Math.max(0.000001, ...series.map((p) => p.cost));

  return (
    <main className="dash">
      <h1>📊 Cost Dashboard</h1>

      {/* Overview cards */}
      <div className="cards">
        <div className="card">
          <div className="card-label">Today's cost</div>
          <div className="card-value">${summary?.todaySpend.toFixed(4) ?? '—'}</div>
        </div>
        <div className="card">
          <div className="card-label">Budget / day</div>
          <div className="card-value">${summary?.dailyLimit.toFixed(2) ?? '—'}</div>
        </div>
        <div className="card">
          <div className="card-label">Remaining</div>
          <div className="card-value">${summary?.remaining.toFixed(4) ?? '—'}</div>
        </div>
        <div className="card">
          <div className="card-label">Status</div>
          <div className={`card-value ${over ? 'red' : 'green'}`}>
            {over
              ? summary?.action === 'lock'
                ? '🔒 Locked'
                : '↪ Switching model'
              : '✓ Within budget'}
          </div>
        </div>
      </div>

      {/* Budget progress bar */}
      <div className="gauge">
        <div className="gauge-track">
          <div
            className={`gauge-fill ${over ? 'over' : pct > 80 ? 'warn' : ''}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="gauge-text">
          {pct}% of daily budget used
        </div>
      </div>

      <div className="dash-grid">
        {/* Cost by model */}
        <section className="panel">
          <h2>Cost by model (today)</h2>
          <table className="tbl">
            <thead>
              <tr>
                <th>Model</th>
                <th>Provider</th>
                <th>Requests</th>
                <th>Cost</th>
              </tr>
            </thead>
            <tbody>
              {(summary?.byModel.length ?? 0) === 0 && (
                <tr>
                  <td colSpan={4} className="muted">No data for today yet</td>
                </tr>
              )}
              {summary?.byModel.map((r) => (
                <tr key={r.modelKey}>
                  <td>{r.modelKey}</td>
                  <td>{r.provider}</td>
                  <td>{r.calls}</td>
                  <td>${r.cost.toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* 7-day chart */}
        <section className="panel">
          <h2>Cost over the last 7 days</h2>
          <div className="chart">
            {series.map((p) => (
              <div key={p.date} className="bar-col" title={`$${p.cost.toFixed(4)}`}>
                <div
                  className="bar"
                  style={{ height: `${(p.cost / maxSeries) * 100}%` }}
                />
                <div className="bar-label">{p.date.slice(5)}</div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Budget configuration */}
      <section className="panel">
        <h2>⚙️ Budget & automation settings</h2>
        <div className="form-row">
          <label>
            Budget / day (USD)
            <input
              type="number"
              step="0.01"
              min="0"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
            />
          </label>
          <label>
            When the budget is exceeded
            <select value={action} onChange={(e) => setAction(e.target.value as any)}>
              <option value="switch">Switch to fallback model</option>
              <option value="lock">Lock chat</option>
            </select>
          </label>
          <label>
            Fallback model
            <select value={fallback} onChange={(e) => setFallback(e.target.value)}>
              {models.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <button className="save-btn" onClick={saveBudget}>
            {saved ? '✓ Saved' : 'Save'}
          </button>
        </div>
        <p className="hint">
          When the daily cost reaches the budget: <b>Lock</b> mode blocks all new
          requests; <b>Switch</b> mode automatically uses the fallback model (e.g. the free
          local Qwen) for subsequent requests.
        </p>
      </section>
    </main>
  );
}
