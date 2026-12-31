import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Link, NavLink, useParams } from 'react-router-dom';
import { Confirm, Empty, PageHeader, SkeletonRows, StatusTag } from '../ui';
import { formatSalary, jobType, timeAgo } from '../../lib';

const VIEWS = {
  jobs: ['Open jobs', 'Jobs you post are listed here.'],
  applications: ['Applicants', 'People who apply to your jobs are listed here.'],
  interviews: ['Interviews', 'Schedule an interview from an applicant list and it shows up here.'],
  hires: ['Hires', 'Applicants you mark as hired are listed here.'],
};
const STATUS_FOR = { interviews: 'interview scheduled', hires: 'hired' };
const jobIdOf = (app) => app.jobId?._id || app.jobId;

export default function EmployerStatsPage() {
  const { type } = useParams();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(null); // job to delete or application to reject

  const load = useCallback(async () => {
    try {
      const { email } = JSON.parse(localStorage.getItem('employer'));
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/api/employer/dashboard-data?email=${email}`);
      setData({ jobs: res.data.jobs || [], applications: res.data.applications || [] });
      setFailed(false);
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
      setFailed(true);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const confirmPending = async () => {
    if (type === 'jobs') {
      await axios.delete(`${import.meta.env.VITE_API_URL}/api/jobs/${pending._id}`);
      setData((prev) => ({ ...prev, jobs: prev.jobs.filter((j) => j._id !== pending._id) }));
      toast.success('Job deleted');
    } else {
      // This endpoint marks the application rejected and notifies the applicant.
      await axios.delete(`${import.meta.env.VITE_API_URL}/api/applicant`, { params: { jobId: jobIdOf(pending), email: pending.seekerEmail } });
      setData((prev) => ({ ...prev, applications: prev.applications.map((a) => (a._id === pending._id ? { ...a, status: 'rejected' } : a)) }));
      toast.success('Applicant rejected');
    }
  };

  const [title, hint] = VIEWS[type] || VIEWS.applications;
  const items = !data ? [] : type === 'jobs' ? data.jobs : data.applications.filter((a) => !STATUS_FOR[type] || a.status === STATUS_FOR[type]);

  return (
    <div className="page">
      <PageHeader title={title} back="/d" />
      <nav aria-label="Hiring lists" className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
        {Object.entries(VIEWS).map(([key, [label]]) => (
          <NavLink key={key} to={`/employer/stats/${key}`} className={({ isActive }) => `flex min-h-12 shrink-0 items-center border-b-3 px-3 font-semibold ${isActive ? 'border-mark text-ink' : 'border-transparent text-soft hover:text-ink'}`}>{label}</NavLink>
        ))}
      </nav>

      {failed && !data ? (
        <Empty title="This list didn't load" action={<button onClick={load} className="btn btn-primary">Try again</button>}>We couldn&apos;t reach the server.</Empty>
      ) : !data ? <div className="card"><SkeletonRows /></div> : items.length === 0 ? <Empty title="Nothing here yet">{hint}</Empty> : (
        <ul className="card divide-y divide-line">
          {items.map((item) => (
            <li key={item._id} className="flex flex-col gap-4 p-4 sm:p-5 md:flex-row md:items-center">
              {type === 'jobs' ? (
                <>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg">{item.title}</h2>
                    <p className="text-soft">{item.location}, {formatSalary(item.salary)}</p>
                    <p className="text-sm text-soft">{jobType(item)}{item.postedAt && `, posted ${timeAgo(item.postedAt)}`}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link to={`/applicant/${item._id}`} className="btn btn-primary">View applicants</Link>
                    <button onClick={() => setPending(item)} className="btn btn-danger">Delete</button>
                  </div>
                </>
              ) : (
                <>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg">{item.seekerName}</h2>
                    <p className="text-soft">{item.jobTitle}</p>
                    <p className="break-words text-sm text-soft">{item.seekerEmail}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusTag status={item.status} />
                    <Link to={`/applicant/${jobIdOf(item)}`} className="btn btn-primary">Review</Link>
                    {!['rejected', 'hired'].includes(item.status) && <button onClick={() => setPending(item)} className="btn btn-danger">Reject</button>}
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <Confirm open={!!pending} onClose={() => setPending(null)} title={type === 'jobs' ? 'Delete this job?' : 'Reject this applicant?'} action={type === 'jobs' ? 'Delete job' : 'Reject'} onConfirm={confirmPending}>
        {type === 'jobs' ? `${pending?.title} will be removed for everyone. This can't be undone.` : `${pending?.seekerName} will see that they weren't selected for ${pending?.jobTitle}.`}
      </Confirm>
    </div>
  );
}
