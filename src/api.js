// All API calls use relative URLs — same Netlify site
const BASE = '/.netlify/functions/tickets';

async function apiFetch(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const json = await res.json();
  if (!res.ok) {
    const err = new Error(json.message || 'Request failed');
    err.status = res.status;
    err.fieldErrors = json.errors || {};
    throw err;
  }
  return json;
}

export const fetchTickets = (params = {}) => {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([,v]) => v))
  ).toString();
  return apiFetch(qs ? `?${qs}` : '').then(r => r.data);
};

export const fetchStats = () =>
  apiFetch('/stats').then(r => r.data);

export const createTicket = (body) =>
  apiFetch('', { method: 'POST', body: JSON.stringify(body) }).then(r => r.data);

export const updateTicket = (id, body) =>
  apiFetch(`/${id}`, { method: 'PATCH', body: JSON.stringify(body) }).then(r => r.data);

export const deleteTicket = (id) =>
  apiFetch(`/${id}`, { method: 'DELETE' });

export function formatAge(minutes) {
  if (minutes < 1) return '< 1m';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}
