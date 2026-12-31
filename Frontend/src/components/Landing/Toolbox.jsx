import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight, FiCheck } from 'react-icons/fi';
import { prefersReducedMotion } from '../../motion';
import Words from './Words';

/** Types out text at reading pace. The full text is always available to screen readers. */
function Typed({ text }) {
  const [count, setCount] = useState(() => (prefersReducedMotion() ? text.length : 0));
  const done = count >= text.length;
  useEffect(() => {
    if (done) return;
    const timer = setInterval(() => setCount((c) => c + 2), 24);
    return () => clearInterval(timer);
  }, [done]);
  return (
    <p className="max-w-[60ch] whitespace-pre-wrap text-lg leading-relaxed">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{text.slice(0, count)}<span className={`ml-0.5 inline-block h-[1em] w-[3px] translate-y-[0.15em] bg-mark ${done ? 'opacity-0' : ''}`} /></span>
    </p>
  );
}

function ScoreDemo() {
  const [score, setScore] = useState(0);
  useEffect(() => { const t = setTimeout(() => setScore(82), 120); return () => clearTimeout(t); }, []);
  return (
    <div className="grid items-center gap-8 sm:grid-cols-[auto_1fr]">
      <div className="relative size-40">
        <svg viewBox="0 0 100 100" className="-rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r="42" fill="none" stroke="var(--sunken)" strokeWidth="12" />
          <circle cx="50" cy="50" r="42" fill="none" stroke="var(--mark)" strokeWidth="12" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - score} className="transition-[stroke-dashoffset] duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)]" />
        </svg>
        <p className="absolute inset-0 grid place-items-center font-display text-4xl font-bold">82%</p>
      </div>
      <div>
        <p className="font-semibold">Already in your resume</p>
        <p className="mt-2 flex flex-wrap gap-1.5">{['React', 'Accessibility', 'Design systems'].map((k, i) => <span key={k} className="tag rise bg-good-soft text-good" style={{ animationDelay: `${250 + i * 90}ms` }}><FiCheck aria-hidden="true" /> {k}</span>)}</p>
        <p className="mt-5 font-semibold">Worth adding</p>
        <p className="mt-2 flex flex-wrap gap-1.5">{['GraphQL', 'Testing'].map((k, i) => <span key={k} className="tag rise" style={{ animationDelay: `${600 + i * 90}ms` }}>{k}</span>)}</p>
      </div>
    </div>
  );
}

const Bubbles = ({ lines }) => (
  <div className="space-y-3">
    {lines.map(([who, text], i) => (
      <p key={text} className={`rise w-fit max-w-[85%] rounded-xl px-4 py-3 ${who === 'you' ? 'ml-auto bg-mark text-on-mark' : 'bg-sunken'}`} style={{ animationDelay: `${200 + i * 550}ms` }}>{text}</p>
    ))}
  </div>
);

const TOOLS = [
  { id: 'score', name: 'Check a resume', text: 'Compare your resume with a job description and see which words are missing.', to: '/resume-studio', demo: <ScoreDemo /> },
  { id: 'letter', name: 'Write a cover letter', text: 'Get a first draft for one specific role, then edit it into your own voice.', to: '/resume-studio', demo: <Typed text={'Dear Oakline team,\n\nYour frontend role asks for someone who cares about speed. In my last job I cut our checkout page from six seconds to two, and I would like to do the same for you.'} /> },
  { id: 'interview', name: 'Practise an interview', text: 'Questions based on the job you applied for, with a note on what each one is testing.', to: '/ap', demo: <Bubbles lines={[['them', 'Tell me about a page you made faster.'], ['you', 'Our checkout took six seconds. I measured it first, then removed two large scripts.'], ['them', 'What would you have done with another week?']]} /> },
  { id: 'salary', name: 'Rehearse the salary talk', text: 'Negotiate with an AI hiring manager before you face the real one.', to: '/job', demo: <Bubbles lines={[['them', 'We can offer 11 lakh.'], ['you', 'Thank you. Based on the role I was expecting 13.'], ['them', 'We could meet at 12.5 with a review in six months.']]} /> },
];

export default function Toolbox() {
  const [open, setOpen] = useState(0);
  const tabs = useRef([]);
  const tool = TOOLS[open];
  const onKeyDown = (e) => {
    const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    const next = (open + move + TOOLS.length) % TOOLS.length;
    setOpen(next);
    tabs.current[next].focus();
  };
  return (
    <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:py-32">
      <h2 data-reveal="words" className="max-w-4xl text-5xl font-bold tracking-[-0.02em] sm:text-7xl"><Words>Turn up better prepared</Words></h2>
      <div className="mt-12 grid items-start gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
        <div role="tablist" aria-label="Preparation tools" aria-orientation="vertical" onKeyDown={onKeyDown} data-reveal="left" className="border-t border-line">
          {TOOLS.map((t, i) => (
            <button key={t.id} ref={(el) => { tabs.current[i] = el; }} role="tab" id={`tool-${t.id}`} aria-controls="tool-panel" aria-selected={i === open} tabIndex={i === open ? 0 : -1} onClick={() => setOpen(i)} className="block w-full border-b border-line py-4 text-left">
              <span className={`block font-display text-2xl font-semibold transition-[color,transform] duration-300 sm:text-3xl ${i === open ? 'translate-x-3 text-ink' : 'text-soft hover:translate-x-1.5 hover:text-ink'}`}>{t.name}</span>
              <span className={`grid transition-[grid-template-rows,opacity] duration-300 ${i === open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr] opacity-0'}`}>
                <span className="overflow-hidden"><span className="block max-w-md pl-3 pt-2 text-soft">{t.text}</span></span>
              </span>
            </button>
          ))}
        </div>
        <div data-reveal="right">
          <div role="tabpanel" id="tool-panel" aria-labelledby={`tool-${tool.id}`} className="card flex min-h-96 flex-col p-6 shadow-[0_24px_50px_-28px_rgb(0_0_0/0.45)] sm:p-8">
            <div key={tool.id} className="flex-1">{tool.demo}</div>
            <p className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
              <span className="text-sm text-soft">Example</span>
              <Link to={tool.to} className="btn btn-primary">Try it <FiArrowRight aria-hidden="true" /></Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
