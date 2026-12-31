import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Link, useSearchParams } from 'react-router-dom';
import io from 'socket.io-client';
import { FiCalendar, FiExternalLink, FiFileText } from 'react-icons/fi';
import ResumeModal from './ResumeModal';
import { CompanyMark, Confirm, Empty, Modal, PageHeader, SkeletonRows, StatusTag } from '../ui';
import { formatDate, formatSalary } from '../../lib';
import { seekerToken } from '../../session';

const isShortlisted = (job) => ['interview scheduled', 'shortlisted'].includes(job.status);

function getGoogleCalendarLink({ interviewDate, interviewTime, link, message }) {
  // Dates are stored as text and may carry a time part; keep only the date.
  const start = new Date(`${String(interviewDate).slice(0, 10)}T${interviewTime}`);
  if (isNaN(start)) return null;
  const stamp = (d) => d.toISOString().replace(/-|:|\.\d\d\d/g, '');
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const details = encodeURIComponent([message, link].filter(Boolean).join('\n'));
  return `https://calendar.google.com/calendar/r/eventedit?text=Interview&dates=${stamp(start)}/${stamp(end)}&details=${details}`;
}

function InterviewModal({ details, onClose }) {
  const calendar = details && getGoogleCalendarLink(details);
  return (
    <Modal open={!!details} onClose={onClose} title="Interview details" footer={calendar && (
      <a href={calendar} target="_blank" rel="noopener noreferrer" className="btn btn-primary"><FiCalendar /> Add to Google Calendar</a>
    )}>
      {details && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-3">
          <dt className="text-soft">Date</dt><dd className="font-semibold">{formatDate(details.interviewDate)}</dd>
          <dt className="text-soft">Time</dt><dd className="font-semibold">{details.interviewTime || 'Not set'}</dd>
          <dt className="text-soft">Mode</dt><dd className="font-semibold">{details.mode || 'Not set'}</dd>
          {details.link && <><dt className="text-soft">Link</dt><dd><a href={details.link} target="_blank" rel="noopener noreferrer" className="link break-all">{details.link}</a></dd></>}
          {details.message && <><dt className="text-soft">Message</dt><dd className="whitespace-pre-wrap">{details.message}</dd></>}
        </dl>
      )}
    </Modal>
  );
}

export default function AppliedJobs() {
  const [jobs, setJobs] = useState(null);
  const [failed, setFailed] = useState(false);
  const [interview, setInterview] = useState(null);
  const [sortBy, setSortBy] = useState('appliedAt');
  const [resume, setResume] = useState(null);
  const [withdrawing, setWithdrawing] = useState(null);
  const [params, setParams] = useSearchParams();
  const onlyShortlisted = params.get('filter') === 'shortlisted';
  const email = localStorage.getItem('email');

  const fetchApplications = useCallback(async () => {
    try {
      const [jobsRes, interviewsRes] = await Promise.all([
        axios.get(`${import.meta.env.VITE_API_URL}/api/applied-jobs?email=${email}`),
        axios.get(`${import.meta.env.VITE_API_URL}/api/interviews?email=${email}`).catch(() => ({ data: [] })),
      ]);
      setJobs(jobsRes.data.map((job) => {
        const found = interviewsRes.data.find((inv) => inv.jobId?._id === job._id);
        const decided = job.status === 'hired' || job.status === 'rejected';
        return { ...job, status: found && !decided ? 'interview scheduled' : job.status, interviewDetails: found || job.interviewDetails };
      }));
      setFailed(false);
    } catch (err) {
      console.error('Failed to fetch applied jobs', err);
      setFailed(true);
    }
  }, [email]);

  useEffect(() => {
    fetchApplications();
    const socket = io(import.meta.env.VITE_API_URL, { auth: { token: seekerToken() } });
    socket.on('application-updated', (data) => { if (data.email === email) fetchApplications(); });
    return () => socket.disconnect();
  }, [fetchApplications, email]);

  const confirmWithdraw = async () => {
    await axios.delete(`${import.meta.env.VITE_API_URL}/api/withdraw-application`, { data: { jobId: withdrawing._id, email } });
    setJobs((prev) => prev.filter((job) => job._id !== withdrawing._id));
    toast.success('Application withdrawn');
  };

  const downloadResume = () => {
    const url = URL.createObjectURL(new Blob([Uint8Array.from(resume.data.data)], { type: resume.contentType }));
    const a = document.createElement('a');
    a.href = url;
    a.download = resume.fileName || 'resume.pdf';
    a.click();
    URL.revokeObjectURL(url);
  };

  const visible = useMemo(() => {
    const list = (jobs || []).filter((job) => !onlyShortlisted || isShortlisted(job));
    return list.sort((a, b) => {
      if (sortBy === 'interview') return isShortlisted(b) - isShortlisted(a);
      if (sortBy === 'company') return (a.company || '').localeCompare(b.company || '');
      return new Date(b.appliedAt) - new Date(a.appliedAt);
    });
  }, [jobs, sortBy, onlyShortlisted]);

  return (
    <div className="page">
      <PageHeader title="Your applications" sub={jobs && `${jobs.length} sent`}>
        <button aria-pressed={onlyShortlisted} onClick={() => setParams(onlyShortlisted ? {} : { filter: 'shortlisted' }, { replace: true })} className={`btn ${onlyShortlisted ? 'btn-mark' : 'btn-quiet'}`}>Interviews only</button>
        <select className="input !w-auto" aria-label="Sort applications" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="appliedAt">Newest first</option>
          <option value="interview">Interviews first</option>
          <option value="company">Company, A to Z</option>
        </select>
      </PageHeader>

      {failed && !jobs ? (
        <Empty title="Applications didn't load" action={<button className="btn btn-primary" onClick={fetchApplications}>Try again</button>}>We couldn&apos;t reach the server.</Empty>
      ) : !jobs ? <div className="card"><SkeletonRows /></div> : visible.length === 0 ? (
        <Empty title={onlyShortlisted ? 'No interviews yet' : 'No applications yet'} action={<Link to="/all-jobs" className="btn btn-primary">Find jobs</Link>}>
          {onlyShortlisted ? 'When an employer schedules an interview, it appears here.' : 'Jobs you apply for appear here, along with their status.'}
        </Empty>
      ) : (
        <ul className="card divide-y divide-line">
          {visible.map((job) => (
            <li key={job._id} className="flex flex-col gap-4 p-4 sm:p-5 md:flex-row md:items-center">
              <div className="flex min-w-0 flex-1 items-start gap-4">
                <CompanyMark job={job} />
                <div className="min-w-0">
                  <h2 className="text-lg">{job.title}</h2>
                  <p className="text-soft">{job.company}, {job.location}</p>
                  <p className="mt-1 text-sm text-soft">{formatSalary(job.salary)}. Applied {formatDate(job.appliedAt)}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusTag status={job.status} />
                {job.interviewDetails && job.status === 'interview scheduled' && <button onClick={() => setInterview(job.interviewDetails)} className="btn btn-primary"><FiCalendar /> View interview</button>}
                {job.resume?.data && <button onClick={() => setResume(job.resume)} className="btn btn-quiet"><FiFileText /> Resume</button>}
                {job.companyWebsite && <a href={job.companyWebsite} target="_blank" rel="noopener noreferrer" className="btn btn-quiet"><FiExternalLink /> Website</a>}
                <button onClick={() => setWithdrawing(job)} className="btn btn-danger">Withdraw</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <InterviewModal details={interview} onClose={() => setInterview(null)} />
      <Confirm open={!!withdrawing} onClose={() => setWithdrawing(null)} title="Withdraw this application?" action="Withdraw" onConfirm={confirmWithdraw}>
        {withdrawing?.company} will no longer see your application for {withdrawing?.title}.
      </Confirm>
      <ResumeModal open={!!resume} onClose={() => setResume(null)} resumeData={resume?.data?.data} resumeFileName={resume?.fileName || 'Resume'} onDownload={downloadResume} />
    </div>
  );
}
