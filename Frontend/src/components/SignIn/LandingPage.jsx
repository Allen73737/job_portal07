import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FiArrowRight, FiCheck, FiMapPin, FiSearch } from 'react-icons/fi';
import { CompanyMark, SkeletonRows, StatusTag } from '../ui';
import { formatSalary, timeAgo } from '../../lib';

function JobSearch() {
  const navigate = useNavigate();
  const submit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams([...new FormData(e.currentTarget)].filter(([, v]) => v.trim()));
    navigate(`/all-jobs?${params}`);
  };
  return (
    <form onSubmit={submit} role="search" className="flex flex-col rounded-xl bg-white p-1.5 text-[#16181a] shadow-[0_10px_30px_-12px_rgb(60_40_0/0.45)] sm:flex-row sm:items-center">
      <label className="flex min-h-12 flex-[1.3] items-center gap-3 px-3">
        <FiSearch className="shrink-0 text-[#555c60]" aria-hidden="true" />
        <input name="search" aria-label="Job title or company" placeholder="Job title or company" className="w-full bg-transparent outline-none placeholder:text-[#555c60]" />
      </label>
      <label className="flex min-h-12 flex-1 items-center gap-3 border-[#d9dddb] px-3 max-sm:border-t sm:border-l">
        <FiMapPin className="shrink-0 text-[#555c60]" aria-hidden="true" />
        <input name="location" aria-label="Location" placeholder="City or remote" className="w-full bg-transparent outline-none placeholder:text-[#555c60]" />
      </label>
      <button className="btn min-h-12 bg-[#16181a] px-6 text-white hover:bg-[#2c3033]">Search jobs</button>
    </form>
  );
}

const POPULAR = [
  ['Software Engineer', 'search=Software+Engineer'],
  ['Product Manager', 'search=Product+Manager'],
  ['Design', 'search=Design'],
  ['Remote', 'location=Remote'],
];

function OpeningsBoard({ jobs, failed }) {
  if (failed) return <p className="px-4 py-10 text-center text-soft">We couldn&apos;t load openings just now. Try searching, or refresh in a minute.</p>;
  if (!jobs) return <SkeletonRows rows={5} />;
  if (!jobs.length) return <p className="px-4 py-10 text-center text-soft">No roles are open right now. Check back soon.</p>;
  const latest = [...jobs].sort((a, b) => new Date(b.postedAt || 0) - new Date(a.postedAt || 0)).slice(0, 6);
  return (
    <ul className="divide-y divide-line">
      {latest.map((job, i) => (
        <li key={job._id} className="rise" style={{ animationDelay: `${i * 55}ms` }}>
          <Link to={`/all-jobs?job=${job._id}`} className="group grid grid-cols-[auto_1fr_auto] items-center gap-x-4 px-4 py-4 transition-colors hover:bg-sunken sm:px-5 md:grid-cols-[auto_2fr_1fr_1.1fr_7rem_auto]">
            <CompanyMark job={job} />
            <span className="min-w-0">
              <span className="block truncate font-display text-lg font-semibold leading-snug">{job.title}</span>
              <span className="block truncate text-sm text-soft">{job.company}<span className="md:hidden">, {job.location || 'Remote'}</span></span>
            </span>
            <span className="truncate text-soft max-md:hidden">{job.location || 'Remote'}</span>
            <span className="truncate font-medium max-md:hidden">{formatSalary(job.salary)}</span>
            <span className="text-sm text-soft first-letter:uppercase max-md:hidden">{timeAgo(job.postedAt)}</span>
            <FiArrowRight className="text-soft transition-transform group-hover:translate-x-1 group-hover:text-ink" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

const EXAMPLE = [
  ['Frontend developer', 'Interview on Tuesday, 11:00', 'interview scheduled'],
  ['QA engineer', 'Sent three days ago', 'applied'],
  ['Support lead', 'Sent last week', 'rejected'],
];

const Points = ({ items }) => (
  <ul className="mt-6 space-y-3">
    {items.map((text) => (
      <li key={text} className="flex gap-3"><FiCheck className="mt-1 shrink-0" aria-hidden="true" /> {text}</li>
    ))}
  </ul>
);

export default function LandingPage() {
  const [jobs, setJobs] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    axios.get(`${import.meta.env.VITE_API_URL}/api/jobs`)
      .then((res) => setJobs(Array.isArray(res.data) ? res.data : []))
      .catch(() => setFailed(true));
  }, []);

  const companies = jobs ? new Set(jobs.map((j) => j.company)).size : 0;

  return (
    <>
      <section className="bg-mark text-on-mark">
        <div className="mx-auto max-w-6xl px-4 pb-32 pt-12 sm:px-6 sm:pb-36 sm:pt-20">
          <h1 className="max-w-3xl text-5xl font-bold tracking-[-0.02em] sm:text-7xl">Find your next job. Know where you stand.</h1>
          <p className="mt-5 max-w-xl text-lg">Search open roles, apply with one profile, and follow every application from sent to interview.</p>
          <div className="mt-8 max-w-3xl"><JobSearch /></div>
          <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1">
            {POPULAR.map(([label, query]) => (
              <Link key={label} to={`/all-jobs?${query}`} className="py-1 font-medium underline decoration-1 underline-offset-4 hover:decoration-2">{label}</Link>
            ))}
          </p>
        </div>
      </section>

      <section aria-labelledby="latest" className="mx-auto -mt-20 max-w-6xl px-4 sm:px-6">
        <div className="card overflow-hidden shadow-[0_20px_44px_-24px_rgb(0_0_0/0.35)]">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-line px-4 py-4 sm:px-5">
            <h2 id="latest" className="text-2xl">Latest openings</h2>
            <Link to="/all-jobs" className="link">
              {jobs?.length ? `See all ${jobs.length} ${jobs.length === 1 ? 'role' : 'roles'} from ${companies} ${companies === 1 ? 'company' : 'companies'}` : 'See all jobs'}
            </Link>
          </div>
          <OpeningsBoard jobs={jobs} failed={failed} />
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:py-28">
        <div>
          <h2 className="text-4xl sm:text-5xl">No more wondering if anyone read it</h2>
          <p className="mt-4 max-w-prose text-lg text-soft">When an employer changes your status, you see it right away. Interview details arrive with the date, time and link in one place.</p>
          <Points items={['Build and check your resume in the resume studio', 'Draft a cover letter for a specific role', 'Practise interview questions and salary talks']} />
          <Link to="/j" className="btn btn-primary mt-8">Create your profile</Link>
        </div>
        <figure>
          <div className="card divide-y divide-line">
            {EXAMPLE.map(([title, detail, status]) => (
              <div key={title} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-5">
                <div>
                  <p className="font-display text-lg font-semibold">{title}</p>
                  <p className="text-soft">{detail}</p>
                </div>
                <StatusTag status={status} />
              </div>
            ))}
          </div>
          <figcaption className="mt-3 text-sm text-soft">Example of an applications list</figcaption>
        </figure>
      </section>

      <section className="bg-[#16181a] text-white dark:border-t dark:border-line">
        <div className="mx-auto grid max-w-6xl lg:grid-cols-2">
          <img
            src="https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&q=70&w=1000"
            alt="A team working together around a shared table"
            width="1000" height="667" loading="lazy" decoding="async"
            className="h-64 w-full object-cover lg:order-2 lg:h-full"
          />
          <div className="px-4 py-14 sm:px-6 lg:py-24 lg:pr-16">
            <h2 className="text-4xl sm:text-5xl">Hiring? Post it and get reading.</h2>
            <p className="mt-4 max-w-prose text-lg text-[#c3c9cc]">Write the role yourself or start from a generated draft. Every applicant lands in one list with their resume attached.</p>
            <Points items={['Search applicants in plain language', 'Score a resume against the job description', 'Schedule interviews and send the details']} />
            <Link to="/e" className="btn btn-mark mt-8">Post a job</Link>
          </div>
        </div>
      </section>
    </>
  );
}
