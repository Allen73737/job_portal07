import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { FiBarChart2, FiPlus } from 'react-icons/fi';
import { Confirm, CountStrip, Empty, PageHeader, SkeletonRows, Spinner, StatusTag } from '../ui';
import { formatDate, formatSalary, isJobOpen, timeAgo } from '../../lib';

const jobIdOf = (app) => app.jobId?._id || app.jobId;

function HiringAdvice({ stats }) {
  const [analytics, setAnalytics] = useState(null);
  const [busy, setBusy] = useState(false);

  const generate = async () => {
    setBusy(true);
    try {
      const statsData = `Active Jobs: ${stats.jobs}, Total Applications: ${stats.applications}, Interviews Scheduled: ${stats.interviews}, Hires: ${stats.hires}`;
      const res = await axios.post(`${import.meta.env.VITE_API_URL}/api/ai/hiring-analytics`, { statsData });
      setAnalytics(res.data);
    } catch (err) {
      console.error('Failed to generate analytics', err);
      toast.error("We couldn't review your numbers. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card p-5">
      <h2 className="text-xl">Hiring advice</h2>
      <p className="mt-1 text-soft">An AI reading of your current numbers, with suggestions.</p>
      <button onClick={generate} disabled={busy} className="btn btn-quiet mt-4 w-full">{busy && <Spinner />} {analytics ? 'Review again' : 'Review my numbers'}</button>
      {analytics && (
        <div aria-live="polite" className="mt-5 space-y-4 border-t border-line pt-4">
          <p>{analytics.predictions}</p>
          {[['What stands out', analytics.insights], ['What to try', analytics.recommendations]].map(([title, items]) => (
            <div key={title}>
              <h3 className="text-base">{title}</h3>
              <ul className="mt-1.5 list-disc space-y-1.5 pl-5 text-soft">{items?.map((i) => <li key={i}>{i}</li>)}</ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function EmployerDashboard() {
  const [employer] = useState(() => JSON.parse(localStorage.getItem('employer')));
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [deleting, setDeleting] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/api/employer/dashboard-data?email=${employer.email}`);
      setData({ jobs: res.data.jobs || [], applications: res.data.applications || [] });
      setFailed(false);
    } catch (err) {
      console.error('Error loading dashboard data', err);
      setFailed(true);
    }
  }, [employer]);

  useEffect(() => { load(); }, [load]);

  const deleteJob = async () => {
    await axios.delete(`${import.meta.env.VITE_API_URL}/api/jobs/${deleting._id}`);
    toast.success('Job deleted');
    load();
  };

  const toggleClosed = async (job) => {
    const closed = isJobOpen(job);
    try {
      const { data: updated } = await axios.put(`${import.meta.env.VITE_API_URL}/api/jobs/${job._id}/closed`, { closed });
      setData((prev) => ({ ...prev, jobs: prev.jobs.map((j) => (j._id === job._id ? { ...j, ...updated } : j)) }));
      toast.success(closed ? 'Closed. You keep the applicants.' : 'Open for applications again');
    } catch (err) {
      console.error(err);
      toast.error("The job wasn't updated. Please try again.");
    }
  };

  const { jobs = [], applications = [] } = data || {};
  const stats = {
    jobs: jobs.filter(isJobOpen).length,
    applications: applications.length,
    interviews: applications.filter((a) => a.status === 'interview scheduled').length,
    hires: applications.filter((a) => a.status === 'hired').length,
  };
  const term = searchTerm.toLowerCase();
  const filteredJobs = jobs.filter((job) => `${job.title} ${job.company}`.toLowerCase().includes(term));
  const postButton = <Link to="/job-post" className="btn btn-primary"><FiPlus aria-hidden="true" /> Post a job</Link>;

  return (
    <div className="page">
      <PageHeader title={employer.company || 'Your dashboard'}><Link to="/employer/insights" className="btn btn-quiet"><FiBarChart2 aria-hidden="true" /> Insights</Link>{postButton}</PageHeader>

      <CountStrip label="Hiring overview" className="grid-cols-2 lg:grid-cols-4" items={[
        ['Open jobs', stats.jobs, '/employer/stats/jobs'],
        ['Applications', stats.applications, '/employer/stats/applications'],
        ['Interviews', stats.interviews, '/employer/stats/interviews'],
        ['Hires', stats.hires, '/employer/stats/hires'],
      ]} />

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section aria-labelledby="your-jobs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="your-jobs" className="text-2xl">Your jobs</h2>
            <input type="search" className="input sm:!w-64" aria-label="Search your jobs" placeholder="Search your jobs" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
          </div>
          {failed && !data ? (
            <Empty title="Your jobs didn't load" action={<button onClick={load} className="btn btn-primary">Try again</button>}>We couldn&apos;t reach the server.</Empty>
          ) : !data ? <div className="card"><SkeletonRows /></div> : filteredJobs.length === 0 ? (
            searchTerm
              ? <Empty title="No jobs match">Check the spelling or try a shorter search.</Empty>
              : <Empty title="Post your first job" action={postButton}>Applicants will show up here as they come in.</Empty>
          ) : (
            <ul className="card divide-y divide-line">
              {filteredJobs.map((job) => {
                const count = applications.filter((a) => jobIdOf(a) === job._id).length;
                return (
                  <li key={job._id} className="p-4 sm:p-5">
                    <h3 className="flex flex-wrap items-center gap-2 text-lg">{job.title} {!isJobOpen(job) && <span className="tag font-sans">Closed</span>}</h3>
                    <p className="text-soft">{job.location}, {formatSalary(job.salary)}</p>
                    {job.postedAt && <p className="text-sm text-soft">{['Posted ' + timeAgo(job.postedAt), job.deadline && isJobOpen(job) && `closes ${formatDate(job.deadline)}`, job.views > 0 && `${job.views} ${job.views === 1 ? 'view' : 'views'}`].filter(Boolean).join(', ')}</p>}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link to={`/applicant/${job._id}`} className="btn btn-primary">{count} {count === 1 ? 'applicant' : 'applicants'}</Link>
                      <Link to={`/job-post/${job._id}`} className="btn btn-quiet">Edit</Link>
                      <button onClick={() => toggleClosed(job)} className="btn btn-quiet">{isJobOpen(job) ? 'Close' : 'Reopen'}</button>
                      <button onClick={() => setDeleting(job)} className="btn btn-danger">Delete</button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="space-y-6">
          <section className="card">
            <h2 className="p-5 pb-3 text-xl">Recent applicants</h2>
            {applications.length === 0 ? <p className="px-5 pb-5 text-soft">{data ? 'No one has applied yet.' : 'Loading'}</p> : (
              <ul className="divide-y divide-line border-t border-line">
                {applications.slice(0, 6).map((app) => (
                  <li key={app._id}>
                    <Link to={`/applicant/${jobIdOf(app)}`} className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-sunken">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{app.seekerName || 'Applicant'}</span>
                        <span className="block truncate text-sm text-soft">{app.jobTitle}</span>
                      </span>
                      <StatusTag status={app.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <HiringAdvice stats={stats} />
        </aside>
      </div>

      <Confirm open={!!deleting} onClose={() => setDeleting(null)} title="Delete this job?" action="Delete job" onConfirm={deleteJob}>
        {deleting?.title} will be removed for everyone. This can&apos;t be undone.
      </Confirm>
    </div>
  );
}
