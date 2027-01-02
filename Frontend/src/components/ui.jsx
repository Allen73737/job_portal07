import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiEye, FiEyeOff, FiLoader, FiSend, FiX } from 'react-icons/fi';
import Logo from './Logo';

export const Spinner = () => <FiLoader className="animate-spin" aria-hidden="true" />;

export function PageHeader({ title, sub, back, children }) {
  const navigate = useNavigate();
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {back && (
          <button onClick={() => navigate(back)} className="mb-3 inline-flex min-h-8 items-center gap-1.5 text-sm font-medium text-soft hover:text-ink">
            <FiArrowLeft aria-hidden="true" /> Back
          </button>
        )}
        <h1 className="text-3xl sm:text-4xl">{title}</h1>
        {sub && <p className="mt-2 max-w-prose text-soft">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2 max-sm:w-full">{children}</div>}
    </header>
  );
}

export function Field({ label, as: Control = 'input', hint, className = '', children, ...props }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      <Control id={id} className="input" aria-describedby={hint ? `${id}-hint` : undefined} {...props}>{children}</Control>
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-sm text-soft">{hint}</p>}
    </div>
  );
}

export function PasswordField({ label = 'Password', ...props }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      <div className="relative">
        <input id={id} type={visible ? 'text' : 'password'} className="input pr-12" {...props} />
        <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Hide password' : 'Show password'} className="btn-icon absolute right-0 top-0">
          {visible ? <FiEyeOff /> : <FiEye />}
        </button>
      </div>
    </div>
  );
}

const WIDTHS = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', full: 'max-w-none h-[calc(100dvh-2rem)] !max-h-none' };

function Dialog({ onClose, title, sub, size = 'md', actions, footer, children }) {
  const ref = useRef(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={`modal ${WIDTHS[size]}`}
      // "close" also fires from StrictMode's remount, when the dialog is already open again.
      onClose={(e) => e.target === ref.current && !ref.current.open && onClose()}
      onMouseDown={(e) => e.target === ref.current && onClose()}
    >
      <div className="flex h-full max-h-[inherit] flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-line py-3 pl-5 pr-3">
          <div className="min-w-0 py-1.5">
            <h2 id={titleId} className="text-xl">{title}</h2>
            {sub && <p className="mt-1 text-sm text-soft">{sub}</p>}
          </div>
          <div className="flex shrink-0">
            {actions}
            <button onClick={onClose} className="btn-icon" aria-label="Close"><FiX size={20} /></button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line p-4">{footer}</div>}
      </div>
    </dialog>
  );
}

/** Native <dialog>: focus trapping, Escape and top-layer stacking come from the browser. */
export const Modal = ({ open, ...props }) => (open ? <Dialog {...props} /> : null);

export const ErrorNote = ({ children }) =>
  children ? <p role="alert" className="rounded-lg bg-bad-soft px-4 py-3 font-medium text-bad">{children}</p> : null;

/** Confirmation step; stays open with an error if onConfirm throws. */
export function Confirm({ open, onClose, title, action, tone = 'btn-danger', onConfirm, children }) {
  const [state, setState] = useState('');
  const close = () => { setState(''); onClose(); };
  const run = async () => {
    setState('busy');
    try {
      await onConfirm();
      close();
    } catch (err) {
      console.error(err);
      setState('failed');
    }
  };
  return (
    <Modal open={open} onClose={close} title={title} size="sm" footer={<>
      <button className="btn btn-quiet" onClick={close}>Cancel</button>
      <button className={`btn ${tone}`} onClick={run} disabled={state === 'busy'}>{state === 'busy' && <Spinner />} {action}</button>
    </>}>
      <div className="space-y-4">
        <p>{children}</p>
        {state === 'failed' && <ErrorNote>That didn&apos;t go through. Please try again.</ErrorNote>}
      </div>
    </Modal>
  );
}

export const Working = ({ children }) => (
  <p role="status" className="flex items-center justify-center gap-3 py-12 text-soft"><Logo busy className="size-8" /> {children}</p>
);

export function Empty({ title, children, action }) {
  return (
    <div className="rounded-xl border border-dashed border-line px-6 py-14 text-center">
      <h2 className="text-xl">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-soft">{children}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Rows shaped like the list that is loading. */
export function SkeletonRows({ rows = 4 }) {
  return (
    <div role="status" aria-label="Loading" className="divide-y divide-line">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-4">
          <div className="skeleton size-11 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-4 w-2/5" />
            <div className="skeleton h-3 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CompanyMark({ job }) {
  return (
    <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-sunken font-display text-lg font-semibold">
      {job.companyLogo
        ? <img src={`data:${job.companyLogo.contentType};base64,${job.companyLogo.data}`} alt="" className="size-full object-contain" />
        : (job.company || '?').charAt(0).toUpperCase()}
    </span>
  );
}

const STATUS = {
  hired: ['Hired', 'bg-good-soft text-good'],
  'interview scheduled': ['Interview scheduled', 'bg-good-soft text-good'],
  shortlisted: ['Shortlisted', 'bg-mark-soft text-on-mark-soft'],
  rejected: ['Not selected', 'bg-bad-soft text-bad'],
};
export function StatusTag({ status }) {
  const [label, tone] = STATUS[status] || ['Applied', 'bg-sunken text-ink'];
  return <span className={`tag ${tone}`}>{label}</span>;
}

/** Message list and composer shared by the assistant and the negotiation practice. */
export function Chat({ messages, busy, onSend, placeholder, empty, closed, maxLength }) {
  const [input, setInput] = useState('');
  const listRef = useRef(null);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, busy]);

  const submit = (e) => {
    e.preventDefault();
    if (!input.trim() || busy) return;
    const text = input.trim();
    setInput('');
    // A sender that reports failure gets its text back
    Promise.resolve(onSend(text)).then((sent) => { if (sent === false) setInput((now) => now || text); });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div ref={listRef} aria-live="polite" className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex max-w-[85%] flex-col ${m.role === 'user' ? 'ml-auto items-end' : 'items-start'}`}>
            <p className={`max-w-full whitespace-pre-wrap break-words rounded-xl px-3.5 py-2.5 ${m.role === 'user' ? 'bg-mark text-on-mark' : 'bg-sunken'}`}>{m.content}</p>
            {m.at && <time className="mt-1 text-xs text-soft">{m.at}</time>}
          </div>
        ))}
        {!messages.length && empty && <p className="py-10 text-center text-soft">{empty}</p>}
        {busy && messages.at(-1)?.role !== 'assistant' && <p className="flex items-center gap-2 text-sm text-soft"><Logo busy className="size-5" /> Writing a reply</p>}
      </div>
      {closed ? <p className="border-t border-line p-4 text-center text-soft">{closed}</p> : <form onSubmit={submit} className="flex gap-2 border-t border-line p-3">
        <input className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder={placeholder} aria-label={placeholder} maxLength={maxLength} />
        <button className="btn btn-primary" disabled={busy || !input.trim()} aria-label="Send"><FiSend /></button>
      </form>}
    </div>
  );
}

/** Applicant score with the same thresholds everywhere. */
export function Score({ value }) {
  const tone = value >= 80 ? 'bg-good-soft text-good' : value >= 60 ? 'bg-mark-soft text-on-mark-soft' : 'bg-bad-soft text-bad';
  return <p className={`w-fit rounded-lg px-3 py-1 font-display text-4xl font-bold tabular-nums ${tone}`}>{value}%</p>;
}

/** Joined row of linked counts used at the top of both dashboards. */
export function CountStrip({ label, items, className = '' }) {
  return (
    <nav aria-label={label} className={`card mb-10 grid gap-px overflow-hidden bg-line ${className}`}>
      {items.map(([name, value, to]) => (
        <Link key={name} to={to} className="flex flex-col gap-x-2 bg-raised px-3 py-4 transition-colors hover:bg-sunken sm:flex-row sm:items-baseline sm:px-5">
          <span className="font-display text-2xl font-semibold tabular-nums">{value}</span>
          <span className="text-soft max-sm:text-sm">{name}</span>
        </Link>
      ))}
    </nav>
  );
}
