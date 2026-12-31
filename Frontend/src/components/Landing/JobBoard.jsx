import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { introDone, prefersReducedMotion } from '../../motion';
import { formatSalary } from '../../lib';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const ROWS = 6;
const fit = (text, size) => {
  const t = String(text || '').toUpperCase();
  return (t.length > size ? `${t.slice(0, size - 1).trimEnd()}…` : t).padEnd(size);
};

/** One line of split-flap cells. Letters spin, then settle from left to right. */
function Flap({ text, size, className = '', delay = 0 }) {
  const target = fit(text, size);
  const [shown, setShown] = useState(' '.repeat(size));

  useEffect(() => {
    if (prefersReducedMotion()) return setShown(target);
    let step = -Math.round(delay / 45);
    const timer = setInterval(() => {
      step += 1;
      if (step < 0) return;
      setShown([...target].map((ch, i) => (step >= 5 + i * 0.7 || (ch === ' ' && step > 3) ? ch : LETTERS[Math.floor(Math.random() * LETTERS.length)])).join(''));
      if (step >= 5 + size * 0.7) clearInterval(timer);
    }, 45);
    return () => clearInterval(timer);
  }, [target, size, delay]);

  return <span aria-hidden="true" className={`flap ${className}`}>{[...shown].map((ch, i) => <span key={i}>{ch}</span>)}</span>;
}

/** Live openings as a departures board. Turns to the next set every few seconds unless someone is using it. */
export default function JobBoard({ jobs, failed }) {
  const [started, setStarted] = useState(false);
  const [page, setPage] = useState(0);
  const boardRef = useRef(null);
  const latest = [...(jobs || [])].sort((a, b) => new Date(b.postedAt || 0) - new Date(a.postedAt || 0)).slice(0, ROWS * 4);
  const pages = Math.ceil(latest.length / ROWS);

  useEffect(() => { introDone.then(() => setStarted(true)); }, []);

  useEffect(() => {
    if (pages < 2 || prefersReducedMotion()) return;
    const timer = setInterval(() => {
      const board = boardRef.current;
      if (!board) return; // the page is being left
      const { top, bottom } = board.getBoundingClientRect();
      const busy = document.hidden || bottom < 0 || top > innerHeight || board.matches(':hover, :focus-within');
      if (!busy) setPage((p) => (p + 1) % pages);
    }, 7000);
    return () => clearInterval(timer);
  }, [pages]);

  // The last set borrows from the first, so the board is never left half empty.
  const rows = Array.from({ length: Math.min(ROWS, latest.length) }, (_, i) => latest[(page * ROWS + i) % latest.length]);
  const message = failed ? 'Board offline' : !jobs ? 'Loading openings' : !latest.length ? 'No openings yet' : null;

  return (
    <div ref={boardRef} className="overflow-hidden rounded-xl bg-[#101213] p-3 text-[#f3f1ea] shadow-[0_28px_60px_-24px_rgb(0_0_0/0.6)] [--cell:clamp(0.6rem,calc((100vw-6.5rem)/20),1.15rem)] sm:p-5 lg:[--cell:clamp(0.85rem,1.17vw,1.05rem)]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-1 pb-3">
        <h2 className="text-2xl text-[#ffc21a]">Now hiring</h2>
        <Link to="/all-jobs" className="py-1 font-semibold underline decoration-[#ffc21a] decoration-2 underline-offset-4">{latest.length ? `See all ${jobs.length} openings` : 'Search jobs'}</Link>
      </div>
      <ul className="space-y-1.5" aria-label="Latest openings">
        {Array.from({ length: ROWS }, (_, i) => {
          const job = rows[i];
          const cells = (
            <>
              <Flap text={started ? message && i === 2 ? message : job?.title : ''} size={20} delay={i * 110} />
              <Flap text={started && job ? job.company : ''} size={14} delay={i * 110 + 120} className="max-lg:hidden" />
              <Flap text={started && job ? job.location || 'Remote' : ''} size={10} delay={i * 110 + 200} className="max-md:hidden" />
              <Flap text={started && job ? formatSalary(job.salary).replace('Salary not listed', 'Ask') : ''} size={10} delay={i * 110 + 280} className="text-[#ffc21a] max-lg:hidden" />
            </>
          );
          return (
            <li key={i}>
              {job ? (
                <Link to={`/all-jobs?job=${job._id}`} aria-label={`${job.title}, ${job.company}, ${job.location || 'Remote'}, ${formatSalary(job.salary)}`} className="flex justify-between gap-4 rounded-md p-1 transition-colors hover:bg-[#ffc21a]/25 focus-visible:outline-[#ffc21a]">{cells}</Link>
              ) : <div className="flex justify-between gap-4 p-1">{cells}</div>}
            </li>
          );
        })}
      </ul>
      {message && <p role="status" className="sr-only">{message}</p>}
    </div>
  );
}
