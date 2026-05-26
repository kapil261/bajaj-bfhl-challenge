import React from 'react';

export default function StatsStrip({ stats, loading }) {
  if (loading && !stats) return <div className="stats-loading">Loading stats…</div>;
  if (!stats) return null;
  const { byStatus, slaBreachedOpen } = stats;
  return (
    <div className="stats-strip" role="region" aria-label="Ticket statistics">
      {[['Open', byStatus.open, 'var(--open-c)'],
        ['In Progress', byStatus.in_progress, 'var(--prog-c)'],
        ['Resolved', byStatus.resolved, 'var(--res-c)'],
        ['Closed', byStatus.closed, 'var(--cls-c)'],
      ].map(([lbl, val, color]) => (
        <div key={lbl} className="stat-item">
          <span className="stat-lbl">{lbl}</span>
          <span className="stat-val" style={{ color }}>{val}</span>
        </div>
      ))}
      <div className="stat-item sla">
        <span className="stat-lbl">🔴 SLA Breached</span>
        <span className="stat-val">{slaBreachedOpen}</span>
      </div>
    </div>
  );
}
