import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { FiBell } from 'react-icons/fi';
import { timeAgo } from '../lib';

export const Badge = ({ count }) => (count > 0 ? (
  <span aria-hidden="true" key={count} className="rise absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-mark px-1 text-xs font-bold text-on-mark ring-2 ring-paper">{count > 9 ? '9+' : count}</span>
) : null);

/** Bell with the latest notifications. The browser's own popover closes it on Escape or an outside click. */
export default function Notifications({ items, unread, onRead }) {
  const panel = useRef(null);
  return (
    <>
      <button popoverTarget="notifications" className="btn-icon relative" aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'} title="Notifications">
        <FiBell size={19} /><Badge count={unread} />
      </button>
      <section
        ref={panel} id="notifications" popover="auto" aria-label="Notifications"
        onToggle={(e) => e.newState === 'closed' && onRead()}
        className="card inset-auto right-4 top-[4.5rem] m-0 w-[calc(100vw-2rem)] max-w-sm overflow-hidden p-0 text-ink shadow-[0_18px_44px_-10px_rgb(0_0_0/0.3)] open:animate-[rise_0.25s_cubic-bezier(0.16,1,0.3,1)]"
      >
        <h2 className="border-b border-line px-4 py-3 text-lg">Notifications</h2>
        {items.length === 0 ? <p className="px-4 py-8 text-center text-soft">You&apos;re up to date.</p> : (
          <ul className="max-h-[min(26rem,65dvh)] divide-y divide-line overflow-y-auto overscroll-contain">
            {items.map((item, i) => (
              <li key={item._id}>
                <Link to={item.link || '/'} onClick={() => panel.current.hidePopover()} className="flex gap-3 px-4 py-3 transition-colors hover:bg-sunken">
                  <span aria-hidden="true" className={`mt-2 size-2 shrink-0 rounded-full ${i < unread ? 'bg-mark' : 'bg-transparent'}`} />
                  <span><span className="block font-medium">{item.text}</span><span className="text-sm text-soft">{timeAgo(item.createdAt)}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
