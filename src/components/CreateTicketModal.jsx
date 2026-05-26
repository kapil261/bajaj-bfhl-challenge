import React, { useState } from 'react';
import { createTicket } from '../api';

const INIT = { subject: '', description: '', customerEmail: '', priority: '' };

export default function CreateTicketModal({ onClose, onCreated }) {
  const [form, setForm] = useState(INIT);
  const [ferrs, setFerrs] = useState({});
  const [apiErr, setApiErr] = useState(null);
  const [busy, setBusy] = useState(false);

  const change = e => {
    const { name, value } = e.target;
    setForm(p => ({ ...p, [name]: value }));
    if (ferrs[name]) setFerrs(p => ({ ...p, [name]: undefined }));
  };

  function validate() {
    const e = {};
    if (!form.subject.trim()) e.subject = 'Subject is required';
    if (!form.description.trim()) e.description = 'Description is required';
    if (!form.customerEmail.trim()) e.customerEmail = 'Email is required';
    else if (!/^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(form.customerEmail))
      e.customerEmail = 'Invalid email format';
    if (!form.priority) e.priority = 'Priority is required';
    return e;
  }

  async function submit(e) {
    e.preventDefault(); setApiErr(null);
    const errs = validate();
    if (Object.keys(errs).length) { setFerrs(errs); return; }
    setBusy(true);
    try {
      const ticket = await createTicket(form);
      onCreated(ticket);
    } catch (err) {
      if (err.fieldErrors && Object.keys(err.fieldErrors).length) setFerrs(err.fieldErrors);
      else setApiErr(err.message || 'Failed to create ticket');
    } finally { setBusy(false); }
  }

  const F = ({ name, label, type = 'text', placeholder }) => (
    <div className="fg">
      <label className="flbl" htmlFor={`f-${name}`}>{label} *</label>
      <input id={`f-${name}`} name={name} type={type}
        className={`finput ${ferrs[name] ? 'err' : ''}`}
        value={form[name]} onChange={change} placeholder={placeholder} />
      {ferrs[name] && <div className="ferr">✕ {ferrs[name]}</div>}
    </div>
  );

  return (
    <div className="overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-hdr">
          <span className="modal-title">🎫 New Support Ticket</span>
          <button id="modal-close" className="modal-x" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={submit} noValidate>
          {apiErr && <div className="api-err">⚠ {apiErr}</div>}
          <F name="subject" label="Subject" placeholder="Brief issue description" />
          <div className="fg">
            <label className="flbl" htmlFor="f-desc">Description *</label>
            <textarea id="f-desc" name="description"
              className={`ftxt ${ferrs.description ? 'err' : ''}`}
              value={form.description} onChange={change} rows={3}
              placeholder="Detailed description…" />
            {ferrs.description && <div className="ferr">✕ {ferrs.description}</div>}
          </div>
          <F name="customerEmail" label="Customer Email" type="email" placeholder="customer@example.com" />
          <div className="fg">
            <label className="flbl" htmlFor="f-pri">Priority *</label>
            <select id="f-pri" name="priority"
              className={`fsel ${ferrs.priority ? 'err' : ''}`}
              value={form.priority} onChange={change}>
              <option value="">Select priority…</option>
              <option value="low">🔵 Low — SLA 72h</option>
              <option value="medium">🟡 Medium — SLA 24h</option>
              <option value="high">🟠 High — SLA 4h</option>
              <option value="urgent">🔴 Urgent — SLA 1h</option>
            </select>
            {ferrs.priority && <div className="ferr">✕ {ferrs.priority}</div>}
          </div>
          <div className="modal-actions">
            <button type="button" id="cancel-btn" className="btn-sec" onClick={onClose}>Cancel</button>
            <button type="submit" id="submit-btn" className="btn-pri" disabled={busy}>
              {busy ? '⏳ Creating…' : '✓ Create Ticket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
