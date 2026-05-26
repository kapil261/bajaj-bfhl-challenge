import React, { useState } from 'react';
import { formatAge, updateTicket } from '../api';

const MOVES = {
  open:        [{ to: 'in_progress', label: '→ In Progress', back: false }],
  in_progress: [{ to: 'open', label: '← Open', back: true }, { to: 'resolved', label: '→ Resolved', back: false }],
  resolved:    [{ to: 'in_progress', label: '← In Progress', back: true }, { to: 'closed', label: '→ Closed', back: false }],
  closed:      [],
};

export default function TicketCard({ ticket, onUpdated, isDragging }) {
  const [errMsg, setErr] = useState(null);
  const [moving, setMoving] = useState(false);

  async function move(toStatus) {
    if (moving) return;
    setMoving(true); setErr(null);
    try {
      const updated = await updateTicket(ticket._id, { status: toStatus });
      onUpdated(updated);
    } catch (e) {
      setErr(e.message || 'Failed');
      setTimeout(() => setErr(null), 2000);
    } finally { setMoving(false); }
  }

  const cls = ['tcard', `p-${ticket.priority}`,
    ticket.slaBreached ? 'sla-on' : '',
    isDragging ? 'dragging' : '',
    errMsg ? 'err-flash' : '',
  ].filter(Boolean).join(' ');

  return (
    <div className={cls}>
      <div className="tc-hdr">
        <span className="tc-subj">{ticket.subject}</span>
        {ticket.slaBreached && <span className="sla-badge">⚠ SLA</span>}
      </div>
      <div className="tc-meta">
        <span className={`pri-badge ${ticket.priority}`}>{ticket.priority}</span>
        <span className="tc-age">🕐 {formatAge(ticket.ageMinutes)}</span>
      </div>
      {errMsg && <div className="tc-err">✕ {errMsg}</div>}
      {MOVES[ticket.status]?.length > 0 && (
        <div className="tc-actions">
          {MOVES[ticket.status].map(m => (
            <button key={m.to} id={`mv-${ticket._id}-${m.to.replace('_','-')}`}
              className={`mv-btn ${m.back ? 'back' : ''}`}
              onClick={() => move(m.to)} disabled={moving}>
              {moving ? '…' : m.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
