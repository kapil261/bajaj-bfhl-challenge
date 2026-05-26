import React from 'react';
const PRI = ['All','Low','Medium','High','Urgent'];

export default function FilterBar({ priority, onPriority, slaOnly, onSla }) {
  return (
    <div className="filter-bar">
      <span className="filter-lbl">Priority</span>
      <div className="fbg">
        {PRI.map(p => {
          const val = p === 'All' ? '' : p.toLowerCase();
          const active = priority === val;
          return (
            <button key={p} id={`fp-${p.toLowerCase()}`}
              className={`fbtn ${active ? `active p-${val || 'all'}` : ''}`}
              onClick={() => onPriority(active ? '' : val)}
            >{p}</button>
          );
        })}
      </div>
      <div className="fdiv" />
      <label className={`sla-toggle ${slaOnly ? 'on' : ''}`} htmlFor="sla-sw">
        <span className="sw">
          <input id="sla-sw" type="checkbox" checked={slaOnly} onChange={e => onSla(e.target.checked)} />
          <span className="sw-track" />
        </span>
        ⚠ SLA Breached Only
      </label>
    </div>
  );
}
