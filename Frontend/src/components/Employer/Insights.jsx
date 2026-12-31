import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { Empty, PageHeader, SkeletonRows } from '../ui';

const DAYS = 30;
const jobIdOf = (app) => app.jobId?._id || app.jobId;
const percent = (part, whole) => (whole ? `${Math.round((part / whole) * 100)}%` : '–');
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const INTERVIEWED = ['interview scheduled', 'hired'];

/** Applications per day. One series, so the title names it and there is no legend. */
function DailyChart({ applications }) {
  const [picked, setPicked] = useState(null);
  const days = useMemo(() => {
    const counts = {};
    applications.forEach((a) => { const key = dayKey(new Date(a.appliedAt)); counts[key] = (counts[key] || 0) + 1; });
    return Array.from({ length: DAYS }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (DAYS - 1 - i));
      return { label: date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), count: counts[dayKey(date)] || 0 };
    });
  }, [applications]);
  const top = Math.max(1, ...days.map((d) => d.count));
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const day = days[picked];

  return (
    <section className="card p-5 sm:p-6">
      <h2 className="text-xl">Applications in the last {DAYS} days</h2>
      <p className="mt-1 text-soft" aria-live="polite">{day ? `${day.label}: ${day.count} ${day.count === 1 ? 'application' : 'applications'}` : `${total} in total, ${top === 1 && !total ? 0 : top} on the busiest day`}</p>
      <div className="mt-5 flex h-44 items-stretch border-b border-line" onMouseLeave={() => setPicked(null)}>
        {days.map(({ label, count }, i) => (
          <button key={label} onMouseEnter={() => setPicked(i)} onFocus={() => setPicked(i)} onBlur={() => setPicked(null)} aria-label={`${label}: ${count}`} className="flex min-w-0 flex-1 items-end px-px">
            <span className={`block w-full rounded-t-sm transition-colors ${picked === i ? 'bg-mark' : 'bg-ink'}`} style={{ height: `${(count / top) * 100}%` }} />
          </button>
        ))}
      </div>
      <p className="mt-2 flex justify-between text-sm text-soft" aria-hidden="true"><span>{days[0].label}</span><span>{days.at(-1).label}</span></p>
    </section>
  );
}

function Funnel({ steps }) {
  const top = Math.max(1, steps[0][1]);
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="text-xl">From application to hire</h2>
      <p className="mt-1 text-soft">How many people got at least this far. Rejected applicants count in the first row only.</p>
      <dl className="mt-5 space-y-4">
        {steps.map(([name, count], i) => (
          <div key={name}>
            <div className="flex justify-between gap-4"><dt className="font-medium">{name}</dt><dd className="tabular-nums"><span className="font-semibold">{count}</span>{i > 0 && <span className="ml-2 text-soft">{percent(count, steps[0][1])}</span>}</dd></div>
            <div className="mt-1.5 h-3 rounded-r-sm bg-sunken" aria-hidden="true"><div className="h-full origin-left rounded-r-sm bg-ink transition-transform duration-700" style={{ width: `${(count / top) * 100}%` }} /></div>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function Insights() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => axios.get(`${import.meta.env.VITE_API_URL}/api/employer/dashboard-data`)
    .then((res) => { setData(res.data); setFailed(false); })
    .catch((err) => { console.error(err); setFailed(true); }), []);
  useEffect(() => { load(); }, [load]);

  const { jobs = [], applications = [] } = data || {};
  const reached = (list, statuses) => list.filter((a) => statuses.includes(a.status)).length;

  return (
    <div className="page">
      <PageHeader title="Hiring insights" sub="How your jobs are doing, from views to hires." back="/d" />
      {failed && !data ? <Empty title="Insights didn't load" action={<button onClick={load} className="btn btn-primary">Try again</button>}>We couldn&apos;t reach the server.</Empty>
        : !data ? <div className="card"><SkeletonRows /></div>
        : !jobs.length ? <Empty title="Nothing to measure yet" action={<Link to="/job-post" className="btn btn-primary">Post a job</Link>}>Post a job and its numbers appear here.</Empty>
        : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div data-reveal className="grid"><DailyChart applications={applications} /></div>
              <div data-reveal className="grid"><Funnel steps={[
                ['Applied', applications.length],
                ['Shortlisted', reached(applications, ['shortlisted', ...INTERVIEWED])],
                ['Interview', reached(applications, INTERVIEWED)],
                ['Hired', reached(applications, ['hired'])],
              ]} /></div>
            </div>
            <section data-reveal className="card overflow-hidden">
              <h2 className="p-5 pb-1 text-xl sm:px-6">Job by job</h2>
              <p className="px-5 pb-4 text-soft sm:px-6">Views are counted once per visit, starting from January 2027.</p>
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Job by job">
                <table className="w-full min-w-xl text-left">
                  <thead className="border-y border-line text-sm text-soft"><tr>{['Job', 'Views', 'Applied', 'Interview', 'Hired', 'Views that applied'].map((h, i) => <th key={h} scope="col" className={`px-5 py-2.5 font-medium sm:px-6 ${i ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-line">
                    {jobs.map((job) => {
                      const mine = applications.filter((a) => jobIdOf(a) === job._id);
                      const views = job.views || 0;
                      return (
                        <tr key={job._id}>
                          <th scope="row" className="px-5 py-3 font-semibold sm:px-6"><Link to={`/applicant/${job._id}`} className="hover:underline">{job.title}</Link></th>
                          {/* Older applications came before views were counted, so the share can't be worked out */}
                          {[views, mine.length, reached(mine, INTERVIEWED), reached(mine, ['hired']), views >= mine.length ? percent(mine.length, views) : '–'].map((v, i) => <td key={i} className="px-5 py-3 text-right tabular-nums sm:px-6">{v}</td>)}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
    </div>
  );
}
