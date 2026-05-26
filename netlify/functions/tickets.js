const mongoose = require('mongoose');

// ─── Schema ───────────────────────────────────────────────────────────────────
const ticketSchema = new mongoose.Schema({
  subject:       { type: String, required: true, trim: true },
  description:   { type: String, required: true, trim: true },
  customerEmail: {
    type: String, required: true, trim: true, lowercase: true,
    match: [/^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/, 'Invalid email'],
  },
  priority: { type: String, enum: ['low','medium','high','urgent'], required: true },
  status:   { type: String, enum: ['open','in_progress','resolved','closed'], default: 'open' },
  createdAt:  { type: Date, default: Date.now },
  resolvedAt: { type: Date, default: null },
}, { versionKey: false });

const Ticket = mongoose.models.Ticket || mongoose.model('Ticket', ticketSchema);

// ─── DB Connection (cached for warm lambdas) ──────────────────────────────────
let dbConnected = false;
async function connectDB() {
  if (dbConnected && mongoose.connection.readyState === 1) return;
  await mongoose.connect(process.env.MONGODB_URI);
  dbConnected = true;
}

// ─── SLA Targets ──────────────────────────────────────────────────────────────
const SLA = { urgent: 60, high: 240, medium: 1440, low: 4320 };

function computeDerived(ticket) {
  const t = typeof ticket.toObject === 'function' ? ticket.toObject() : { ...ticket };
  const isFinished = t.status === 'resolved' || t.status === 'closed';
  const end = isFinished && t.resolvedAt ? new Date(t.resolvedAt) : new Date();
  const ageMinutes = Math.floor((end - new Date(t.createdAt)) / 60000);
  const target = SLA[t.priority];
  let slaBreached;
  if (!isFinished) {
    slaBreached = ageMinutes > target;
  } else {
    const resMin = t.resolvedAt
      ? Math.floor((new Date(t.resolvedAt) - new Date(t.createdAt)) / 60000)
      : ageMinutes;
    slaBreached = resMin > target;
  }
  return { ...t, ageMinutes, slaBreached };
}

// ─── Status Transitions ───────────────────────────────────────────────────────
const VALID_TRANSITIONS = {
  open:        ['in_progress'],
  in_progress: ['open', 'resolved'],
  resolved:    ['in_progress', 'closed'],
  closed:      [],
};

// ─── Response helpers ─────────────────────────────────────────────────────────
const CORS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Content-Type': 'application/json',
};

const resp = (statusCode, body) => ({
  statusCode, headers: CORS, body: JSON.stringify(body),
});

// ─── Main Handler ─────────────────────────────────────────────────────────────
exports.handler = async (event) => {
  // Preflight
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: CORS, body: '' };

  // Connect DB
  try { await connectDB(); }
  catch (e) { return resp(503, { success: false, message: 'DB connection failed: ' + e.message }); }

  // Parse path segment after /tickets
  const rawPath = event.path || '';
  const suffix = rawPath.replace(/^\/.netlify\/functions\/tickets\/?/, '');
  const isStats = suffix === 'stats';
  const id = !isStats && suffix ? suffix : null;
  const method = event.httpMethod;
  const qs = event.queryStringParameters || {};

  try {
    // ── GET /tickets/stats ──────────────────────────────────────────────────
    if (method === 'GET' && isStats) {
      const all = await Ticket.find({});
      const byStatus   = { open: 0, in_progress: 0, resolved: 0, closed: 0 };
      const byPriority = { low: 0, medium: 0, high: 0, urgent: 0 };
      let slaBreachedOpen = 0;
      for (const t of all.map(computeDerived)) {
        if (byStatus[t.status]   !== undefined) byStatus[t.status]++;
        if (byPriority[t.priority] !== undefined) byPriority[t.priority]++;
        if (t.slaBreached && t.status !== 'resolved' && t.status !== 'closed') slaBreachedOpen++;
      }
      return resp(200, { success: true, data: { byStatus, byPriority, slaBreachedOpen } });
    }

    // ── GET /tickets ────────────────────────────────────────────────────────
    if (method === 'GET' && !id) {
      const filter = {};
      if (qs.status)   filter.status   = qs.status;
      if (qs.priority) filter.priority = qs.priority;
      let tickets = await Ticket.find(filter).sort({ createdAt: -1 });
      let derived = tickets.map(computeDerived);
      if (qs.breached === 'true') derived = derived.filter(t => t.slaBreached);
      return resp(200, { success: true, data: derived });
    }

    // ── POST /tickets ───────────────────────────────────────────────────────
    if (method === 'POST' && !id) {
      const body = JSON.parse(event.body || '{}');
      const { subject, description, customerEmail, priority } = body;
      const errors = {};
      if (!subject?.trim())       errors.subject = 'Subject is required';
      if (!description?.trim())   errors.description = 'Description is required';
      if (!customerEmail?.trim()) errors.customerEmail = 'Customer email is required';
      else if (!/^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(customerEmail))
        errors.customerEmail = 'Invalid email format';
      const validP = ['low','medium','high','urgent'];
      if (!priority)           errors.priority = 'Priority is required';
      else if (!validP.includes(priority)) errors.priority = 'Invalid priority value';
      if (Object.keys(errors).length) return resp(400, { success: false, errors });
      const ticket = await Ticket.create({
        subject: subject.trim(), description: description.trim(),
        customerEmail: customerEmail.trim().toLowerCase(), priority,
      });
      return resp(201, { success: true, data: computeDerived(ticket) });
    }

    // ── PATCH /tickets/:id ──────────────────────────────────────────────────
    if (method === 'PATCH' && id) {
      const ticket = await Ticket.findById(id);
      if (!ticket) return resp(404, { success: false, message: 'Ticket not found' });
      const { status } = JSON.parse(event.body || '{}');
      if (status && status !== ticket.status) {
        const allowed = VALID_TRANSITIONS[ticket.status] || [];
        if (!allowed.includes(status))
          return resp(400, { success: false, message: `Invalid transition: ${ticket.status} → ${status}` });
        if (status === 'resolved') ticket.resolvedAt = new Date();
        else if (ticket.status === 'resolved') ticket.resolvedAt = null;
        ticket.status = status;
      }
      await ticket.save();
      return resp(200, { success: true, data: computeDerived(ticket) });
    }

    // ── DELETE /tickets/:id ─────────────────────────────────────────────────
    if (method === 'DELETE' && id) {
      const ticket = await Ticket.findByIdAndDelete(id);
      if (!ticket) return resp(404, { success: false, message: 'Ticket not found' });
      return resp(200, { success: true, message: 'Ticket deleted successfully' });
    }

    return resp(404, { success: false, message: 'Route not found' });

  } catch (e) {
    if (e.name === 'CastError') return resp(404, { success: false, message: 'Ticket not found' });
    console.error('[tickets fn]', e.message);
    return resp(500, { success: false, message: 'Server error: ' + e.message });
  }
};
