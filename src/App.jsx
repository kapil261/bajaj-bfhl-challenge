import React, { useState, useEffect, useCallback, useRef } from 'react';
import { DragDropContext } from '@hello-pangea/dnd';
import StatsStrip from './components/StatsStrip';
import FilterBar from './components/FilterBar';
import Column from './components/Column';
import CreateTicketModal from './components/CreateTicketModal';
import { fetchTickets, fetchStats, updateTicket } from './api';

const STATUSES = ['open', 'in_progress', 'resolved', 'closed'];
const VALID = { open: ['in_progress'], in_progress: ['open','resolved'], resolved: ['in_progress','closed'], closed: [] };

function group(tickets) {
  const g = { open: [], in_progress: [], resolved: [], closed: [] };
  for (const t of tickets) if (g[t.status]) g[t.status].push(t);
  return g;
}

export default function App() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [boardErr, setBoardErr] = useState(null);
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [priority, setPriority] = useState('');
  const [slaOnly, setSlaOnly] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const statsTimer = useRef(null);

  const loadTickets = useCallback(async () => {
    try {
      setBoardErr(null);
      const data = await fetchTickets({ status: undefined, priority: priority || undefined, breached: slaOnly ? 'true' : undefined });
      setTickets(data);
    } catch (e) { setBoardErr(e.message); }
    finally { setLoading(false); }
  }, [priority, slaOnly]);

  const loadStats = useCallback(async () => {
    try { const d = await fetchStats(); setStats(d); }
    catch {} finally { setStatsLoading(false); }
  }, []);

  useEffect(() => { setLoading(true); loadTickets(); }, [loadTickets]);
  useEffect(() => {
    loadStats();
    statsTimer.current = setInterval(loadStats, 30000);
    return () => clearInterval(statsTimer.current);
  }, [loadStats]);

  function onUpdated(updated) {
    setTickets(p => p.map(t => t._id === updated._id ? updated : t));
    loadStats();
  }

  function onCreated(ticket) {
    setTickets(p => [ticket, ...p]);
    setShowModal(false);
    loadStats();
  }

  // ── Drag & Drop ──────────────────────────────────────────────────────────────
  const [cardErrs, setCardErrs] = useState({});

  function flashErr(id, msg) {
    setCardErrs(p => ({ ...p, [id]: msg }));
    setTimeout(() => setCardErrs(p => { const n = { ...p }; delete n[id]; return n; }), 2000);
  }

  async function onDragEnd({ draggableId, source, destination }) {
    if (!destination || source.droppableId === destination.droppableId) return;
    const from = source.droppableId, to = destination.droppableId;
    if (!(VALID[from] || []).includes(to)) { flashErr(draggableId, `Invalid: ${from} → ${to}`); return; }

    // Optimistic
    setTickets(p => p.map(t => t._id === draggableId ? { ...t, status: to } : t));
    try {
      const updated = await updateTicket(draggableId, { status: to });
      setTickets(p => p.map(t => t._id === draggableId ? updated : t));
      loadStats();
    } catch (e) {
      setTickets(p => p.map(t => t._id === draggableId ? { ...t, status: from } : t));
      flashErr(draggableId, e.message || 'Transition failed');
    }
  }

  const groups = group(tickets);

  return (
    <div className="app">
      <header className="app-header">
        <div className="logo-icon">🎯</div>
        <h1 className="app-title">DeskFlow</h1>
        <div className="header-spacer" />
        <button id="new-ticket-btn" className="new-btn" onClick={() => setShowModal(true)}>＋ New Ticket</button>
      </header>

      <StatsStrip stats={stats} loading={statsLoading} />
      <FilterBar priority={priority} onPriority={setPriority} slaOnly={slaOnly} onSla={setSlaOnly} />

      <main className="board-wrap">
        {loading ? (
          <div className="spinner-wrap"><div className="spinner" /></div>
        ) : boardErr ? (
          <div className="err-state">
            <div className="err-state-ic">⚠️</div>
            <div className="err-state-ttl">Failed to load tickets</div>
            <div>{boardErr}</div>
            <button className="btn-pri" style={{marginTop:12}} onClick={loadTickets}>Retry</button>
          </div>
        ) : (
          <DragDropContext onDragEnd={onDragEnd}>
            <div className="board">
              {STATUSES.map(s => (
                <Column key={s} status={s} tickets={groups[s]} onUpdated={onUpdated} />
              ))}
            </div>
          </DragDropContext>
        )}
      </main>

      {showModal && <CreateTicketModal onClose={() => setShowModal(false)} onCreated={onCreated} />}
    </div>
  );
}
