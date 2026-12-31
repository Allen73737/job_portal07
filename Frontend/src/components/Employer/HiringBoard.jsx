import { useState } from 'react';
import { FiStar } from 'react-icons/fi';
import { nextStatuses, STATUS_NAMES, statusOf } from './statuses';

/** Applicants as columns. Drag a card, or use its menu with a keyboard or touch. */
export default function HiringBoard({ applicants, onMove }) {
  const [dragged, setDragged] = useState(null);
  const [over, setOver] = useState('');
  const canDrop = (status) => dragged && nextStatuses(dragged).includes(status);

  return (
    <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-5 lg:px-0">
      {Object.entries(STATUS_NAMES).map(([status, name]) => {
        const cards = applicants.filter((a) => statusOf(a) === status);
        return (
          <section
            key={status} aria-label={`${name}, ${cards.length}`}
            onDragOver={(e) => { if (canDrop(status)) { e.preventDefault(); setOver(status); } }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(''); }}
            onDrop={(e) => { e.preventDefault(); setOver(''); if (canDrop(status)) onMove(dragged, status); }}
            className={`min-h-72 w-64 shrink-0 snap-start rounded-xl p-2 transition-colors lg:w-auto ${over === status ? 'bg-mark-soft' : 'bg-sunken'} ${dragged && !canDrop(status) && statusOf(dragged) !== status ? 'opacity-50' : ''}`}
          >
            <h2 className="flex justify-between px-2 py-2 text-lg">{name} <span className="tabular-nums text-soft">{cards.length}</span></h2>
            <ul className="space-y-2">
              {cards.map((a) => {
                const options = nextStatuses(a);
                return (
                  <li
                    key={a.email} draggable={options.length > 0}
                    onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', a.name); setDragged(a); }}
                    onDragEnd={() => { setDragged(null); setOver(''); }}
                    className={`rounded-lg border border-line bg-raised p-3 transition-opacity ${options.length ? 'cursor-grab active:cursor-grabbing' : ''} ${dragged === a ? 'opacity-40' : ''}`}
                  >
                    <h3 className="break-words text-base">{a.name}</h3>
                    {a.location && <p className="text-sm text-soft">{a.location}</p>}
                    {a.rating > 0 && <p className="mt-1 flex items-center gap-1 text-sm font-medium"><FiStar className="fill-mark" aria-hidden="true" /> {a.rating} of 5</p>}
                    {options.length > 0 && (
                      <select className="input mt-2 !min-h-9 !py-1 text-sm" aria-label={`Move ${a.name}`} value="" onChange={(e) => onMove(a, e.target.value)}>
                        <option value="">Move to…</option>
                        {options.map((s) => <option key={s} value={s}>{STATUS_NAMES[s]}</option>)}
                      </select>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
