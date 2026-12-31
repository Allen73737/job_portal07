import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FiArrowRight, FiCheck, FiMapPin, FiPlus, FiSearch } from 'react-icons/fi';
import JobBoard from '../Landing/JobBoard';
import StatusStory from '../Landing/StatusStory';
import Toolbox from '../Landing/Toolbox';
import Words from '../Landing/Words';

function JobSearch() {
  const navigate = useNavigate();
  const submit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams([...new FormData(e.currentTarget)].filter(([, v]) => v.trim()));
    navigate(`/all-jobs?${params}`);
  };
  return (
    <form onSubmit={submit} role="search" className="flex flex-col rounded-xl bg-white p-1.5 text-[#16181a] shadow-[0_10px_30px_-12px_rgb(60_40_0/0.45)] sm:flex-row sm:items-center">
      <label className="flex min-h-14 flex-[1.3] items-center gap-3 px-3">
        <FiSearch className="shrink-0 text-[#555c60]" aria-hidden="true" />
        <input name="search" aria-label="Job title or company" placeholder="Job title or company" className="w-full bg-transparent text-lg outline-none placeholder:text-[#555c60]" />
      </label>
      <label className="flex min-h-14 flex-1 items-center gap-3 border-[#d9dddb] px-3 max-sm:border-t sm:border-l">
        <FiMapPin className="shrink-0 text-[#555c60]" aria-hidden="true" />
        <input name="location" aria-label="Location" placeholder="City or remote" className="w-full bg-transparent text-lg outline-none placeholder:text-[#555c60]" />
      </label>
      <button className="btn min-h-14 bg-[#16181a] px-7 text-lg text-white hover:bg-[#2c3033]">Search jobs</button>
    </form>
  );
}

const POPULAR = [
  ['Software Engineer', 'search=Software+Engineer'],
  ['Product Manager', 'search=Product+Manager'],
  ['Design', 'search=Design'],
  ['Remote', 'location=Remote'],
];

/** Places with the most openings, counted from the live list. */
function Places({ jobs }) {
  const places = useMemo(() => {
    const counts = new Map();
    (jobs || []).forEach(({ location }) => {
      const name = String(location || 'Remote').split(',')[0].trim();
      const key = name.toLowerCase();
      counts.set(key, { name: counts.get(key)?.name || name, count: (counts.get(key)?.count || 0) + 1 });
    });
    return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 6);
  }, [jobs]);
  if (!places.length) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 pt-24 sm:px-6 lg:pt-36">
      <h2 data-reveal="words" className="text-5xl font-bold tracking-[-0.02em] sm:text-7xl"><Words>Where do you want to work?</Words></h2>
      <ul className="mt-10 border-t border-line">
        {places.map(({ name, count }) => (
          <li key={name} data-reveal className="border-b border-line">
            <Link to={`/all-jobs?location=${encodeURIComponent(name)}`} className="group relative flex items-center justify-between gap-4 overflow-hidden px-2 py-5 sm:px-4">
              <span aria-hidden="true" className="absolute inset-0 origin-bottom scale-y-0 bg-mark transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-y-100 group-focus-visible:scale-y-100" />
              <span className="relative min-w-0 truncate font-display text-3xl font-semibold leading-normal transition-[color,transform] duration-300 group-hover:translate-x-3 group-hover:text-on-mark group-focus-visible:text-on-mark sm:text-5xl">{name}</span>
              <span className="relative flex shrink-0 items-center gap-4 text-lg text-soft transition-colors group-hover:text-on-mark group-focus-visible:text-on-mark">{count} {count === 1 ? 'job' : 'jobs'} <FiArrowRight size={24} aria-hidden="true" /></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const PROMPTS = ['How do I explain a career gap?', 'What should I ask at the end of an interview?', 'Which skills help me move into data?'];

function AskAssistant() {
  const [question, setQuestion] = useState('');
  const ask = (text) => {
    if (!text.trim()) return;
    window.dispatchEvent(new CustomEvent('ask-assistant', { detail: text.trim() }));
    setQuestion('');
  };
  return (
    <section className="bg-sunken">
      <div className="mx-auto max-w-4xl px-4 py-24 text-center sm:px-6 lg:py-32">
        <h2 data-reveal="words" className="text-5xl font-bold tracking-[-0.02em] sm:text-7xl"><Words>Stuck? Ask right here.</Words></h2>
        <p data-reveal className="mx-auto mt-5 max-w-xl text-lg text-soft">The career assistant answers questions about roles, resumes and interviews. You don&apos;t need an account.</p>
        <form data-reveal onSubmit={(e) => { e.preventDefault(); ask(question); }} className="mx-auto mt-8 flex max-w-2xl gap-2">
          <input className="input min-h-14 text-lg" value={question} onChange={(e) => setQuestion(e.target.value)} aria-label="Your question" placeholder="Ask about your job search" />
          <button className="btn btn-mark px-6 text-lg">Ask</button>
        </form>
        <div data-reveal className="mt-5 flex flex-wrap justify-center gap-2">
          {PROMPTS.map((p) => <button key={p} onClick={() => ask(p)} className="btn btn-quiet font-medium">{p}</button>)}
        </div>
      </div>
    </section>
  );
}

const QUESTIONS = [
  ['Does it cost anything to apply?', 'No. You can create a profile and apply without paying.'],
  ['Who can see my resume?', 'Only the employers whose jobs you apply for. Other visitors and other employers can’t open it.'],
  ['Can I take an application back?', 'Yes. Choose Withdraw next to the job on your applications page and the employer no longer sees it.'],
  ['What happens to text I give the AI tools?', 'It is sent to an AI provider, which writes the reply. Check anything it writes before you send it to an employer.'],
  ['Can employers use this too?', 'Yes. Create an employer account to post jobs, review applicants and schedule interviews.'],
];

export default function LandingPage() {
  const [jobs, setJobs] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    axios.get(`${import.meta.env.VITE_API_URL}/api/jobs`)
      .then((res) => setJobs(Array.isArray(res.data) ? res.data : []))
      .catch(() => setFailed(true));
  }, []);

  return (
    <>
      <section className="bg-mark text-on-mark">
        <div className="hero-out mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6 sm:pt-16">
          <h1 data-reveal="words" className="text-[clamp(3.1rem,9.2vw,7.6rem)] font-bold leading-[0.95] tracking-[-0.025em]"><Words>Find your next job. Know where you stand.</Words></h1>
          <div className="mt-8 grid items-end gap-x-12 gap-y-6 lg:grid-cols-[2fr_1fr]">
            <div data-reveal><JobSearch /></div>
            <p data-reveal className="max-w-md text-lg max-lg:-order-1">Search open roles, apply with one profile, and follow every application to an answer.</p>
          </div>
          <p data-reveal className="mt-4 flex flex-wrap gap-x-5 gap-y-1">
            {POPULAR.map(([label, query]) => (
              <Link key={label} to={`/all-jobs?${query}`} className="py-1 font-medium underline decoration-1 underline-offset-4 hover:decoration-2">{label}</Link>
            ))}
          </p>
        </div>
        <div className="checker" aria-hidden="true" />
      </section>

      <div className="bg-[linear-gradient(#16181a_50%,transparent_50%)]">
        <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6"><JobBoard jobs={jobs} failed={failed} /></div>
      </div>

      <StatusStory />
      <Places jobs={jobs} />
      <Toolbox />
      <AskAssistant />

      <section className="overflow-hidden bg-[#16181a] text-white">
        <div className="checker [--check:#ffc21a]" aria-hidden="true" />
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:py-28">
          <div>
            <h2 data-reveal="words" className="text-5xl font-bold tracking-[-0.02em] sm:text-7xl"><Words>Hiring? Post it and get reading.</Words></h2>
            <p data-reveal className="mt-5 max-w-prose text-lg text-[#c3c9cc]">Write the role yourself or start from a generated draft. Every applicant lands in one list with their resume attached.</p>
            <ul className="mt-6 space-y-3 text-lg">
              {['Search applicants in plain language', 'Score a resume against the job description', 'Schedule interviews and send the details'].map((text) => (
                <li key={text} data-reveal="left" className="flex gap-3"><FiCheck className="mt-1.5 shrink-0 text-mark" aria-hidden="true" /> {text}</li>
              ))}
            </ul>
            <div data-reveal className="mt-9"><Link to="/e" className="btn btn-mark min-h-14 px-7 text-lg">Post a job</Link></div>
          </div>
          <div data-reveal="wipe" className="overflow-hidden rounded-xl">
            <img
              src="https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&q=70&w=1000"
              alt="A team working together around a shared table"
              width="1000" height="1100" loading="lazy" decoding="async"
              className="drift aspect-[4/3] w-full object-cover lg:aspect-[10/11]"
            />
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-24 sm:px-6 lg:grid-cols-[1fr_1.5fr] lg:py-32">
        <h2 data-reveal="words" className="text-5xl font-bold tracking-[-0.02em] sm:text-6xl"><Words>Before you sign up</Words></h2>
        <div className="border-t border-line">
          {QUESTIONS.map(([q, a]) => (
            <details key={q} data-reveal name="faq" className="group border-b border-line">
              <summary className="flex min-h-16 list-none items-center justify-between gap-4 py-4 font-display text-xl font-semibold [&::-webkit-details-marker]:hidden">
                {q} <FiPlus size={22} className="shrink-0 transition-transform duration-300 group-open:rotate-45" aria-hidden="true" />
              </summary>
              <p className="rise max-w-prose pb-6 text-lg text-soft">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="overflow-hidden bg-mark text-on-mark">
        <div className="checker" aria-hidden="true" />
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
          <h2 data-reveal="words" className="text-[clamp(3.1rem,9.2vw,7.6rem)] font-bold leading-[0.95] tracking-[-0.025em]"><Words>Your next job is on the board.</Words></h2>
          <div data-reveal className="mt-9 flex flex-wrap gap-3">
            <Link to="/j" className="btn min-h-14 bg-[#16181a] px-7 text-lg text-white hover:bg-[#2c3033]">Create your profile</Link>
            <Link to="/all-jobs" className="btn min-h-14 border-2 border-[#16181a] px-7 text-lg hover:bg-[#16181a] hover:text-white">Browse jobs</Link>
          </div>
        </div>
      </section>
    </>
  );
}
