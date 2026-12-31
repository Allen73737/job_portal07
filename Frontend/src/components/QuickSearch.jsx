import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { FiArrowRight, FiBriefcase, FiSearch } from 'react-icons/fi';
import { useDebounced } from '../hooks';
import { formatSalary } from '../lib';

/** Search box over the whole app: type to reach a page, an action or a live job. */
export default function QuickSearch({ actions, onClose }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [jobs, setJobs] = useState(null); // null while loading, false if it failed
  const dialogRef = useRef(null);
  const listRef = useRef(null);
  const navigate = useNavigate();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const settled = useDebounced(query.trim(), 200);
  useEffect(() => {
    if (!settled) return setJobs(null);
    const request = new AbortController();
    axios.get(`${import.meta.env.VITE_API_URL}/api/jobs`, { signal: request.signal, params: { page: 1, limit: 7, search: settled } })
      .then((res) => setJobs(res.data.items))
      .catch(() => { if (!request.signal.aborted) setJobs(false); });
    return () => request.abort();
  }, [settled]);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const pages = actions.filter((a) => words.every((w) => a.label.toLowerCase().includes(w)));
  const found = words.length && jobs ? jobs : [];
  const results = [
    ...pages.map((a) => ({ key: a.label, title: a.label, icon: a.icon || FiArrowRight, run: a.run || (() => navigate(a.to)) })),
    ...found.map((j) => ({ key: j._id, title: j.title, sub: `${j.company}, ${j.location || 'Remote'}, ${formatSalary(j.salary)}`, icon: FiBriefcase, run: () => navigate(`/all-jobs?job=${j._id}`) })),
    ...(words.length ? [{ key: 'all', title: `Search all jobs for “${query.trim()}”`, icon: FiSearch, run: () => navigate(`/all-jobs?search=${encodeURIComponent(query.trim())}`) }] : []),
  ];
  const current = Math.min(active, results.length - 1);

  useEffect(() => { listRef.current?.children[current]?.scrollIntoView({ block: 'nearest' }); }, [current]);

  const choose = (item) => { onClose(); item?.run(); };
  const onKeyDown = (e) => {
    const move = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (move) {
      e.preventDefault();
      setActive((current + move + results.length) % results.length);
    } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      choose(results[current]);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="Quick search"
      className="modal !mt-[12vh] max-w-xl"
      onClose={() => !dialogRef.current?.open && onClose()}
      onMouseDown={(e) => e.target === dialogRef.current && onClose()}
    >
      <div className="flex items-center gap-3 border-b border-line px-4">
        <FiSearch size={20} className="shrink-0 text-soft" aria-hidden="true" />
        <input
          autoFocus
          role="combobox" aria-expanded="true" aria-controls="quick-results" aria-activedescendant={results.length ? `quick-${current}` : undefined}
          aria-label="Search jobs and pages" placeholder="Search jobs and pages"
          className="h-15 min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-soft"
          value={query} onChange={(e) => { setQuery(e.target.value); setActive(0); }} onKeyDown={onKeyDown}
        />
        <kbd className="tag max-sm:hidden">Esc</kbd>
      </div>
      <ul ref={listRef} id="quick-results" role="listbox" aria-label="Results" className="max-h-[min(24rem,55dvh)] overflow-y-auto overscroll-contain p-2">
        {results.map(({ key, title, sub, icon: Icon, ...item }, i) => (
          <li
            key={key} id={`quick-${i}`} role="option" aria-selected={i === current}
            onMouseMove={() => i !== current && setActive(i)} onClick={() => choose(item)}
            className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 ${i === current ? 'bg-mark text-on-mark' : ''}`}
          >
            <Icon size={18} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block truncate font-medium">{title}</span>
              {sub && <span className={`block truncate text-sm ${i === current ? '' : 'text-soft'}`}>{sub}</span>}
            </span>
          </li>
        ))}
      </ul>
      {!!words.length && !found.length && <p role="status" className="border-t border-line px-5 py-3 text-sm text-soft">{jobs === null ? 'Loading jobs' : jobs === false ? 'Live jobs didn’t load.' : 'No job matches those words.'}</p>}
    </dialog>
  );
}
