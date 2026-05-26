import React from 'react';
import { Droppable, Draggable } from '@hello-pangea/dnd';
import TicketCard from './TicketCard';

const META = {
  open:        { label: '📬 Open',        cls: 'col-open'   },
  in_progress: { label: '⚡ In Progress', cls: 'col-prog'   },
  resolved:    { label: '✅ Resolved',    cls: 'col-res'    },
  closed:      { label: '🔒 Closed',      cls: 'col-closed' },
};

export default function Column({ status, tickets, onUpdated }) {
  const { label, cls } = META[status];
  return (
    <div className={`col ${cls}`}>
      <div className="col-hdr">
        <div className="col-title-wrap"><span className="col-dot" /><span className="col-title">{label}</span></div>
        <span className="col-cnt">{tickets.length}</span>
      </div>
      <Droppable droppableId={status}>
        {(prov, snap) => (
          <div className="col-body" ref={prov.innerRef} {...prov.droppableProps}>
            {tickets.length === 0 && !snap.isDraggingOver && (
              <div className="col-empty"><div className="col-empty-ic">{label.split(' ')[0]}</div><div>No tickets</div></div>
            )}
            {tickets.map((t, i) => (
              <Draggable key={t._id} draggableId={t._id} index={i}>
                {(p, s) => (
                  <div ref={p.innerRef} {...p.draggableProps} {...p.dragHandleProps}>
                    <TicketCard ticket={t} onUpdated={onUpdated} isDragging={s.isDragging} />
                  </div>
                )}
              </Draggable>
            ))}
            {prov.placeholder}
          </div>
        )}
      </Droppable>
    </div>
  );
}
