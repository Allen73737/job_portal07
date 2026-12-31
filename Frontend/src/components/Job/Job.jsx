import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import { FiMessageSquare, FiSearch } from 'react-icons/fi';
import { Chat, CompanyMark, CountStrip, Empty, Field, Modal, PageHeader, SkeletonRows, Spinner } from '../ui';
import { formatSalary } from '../../lib';
import { streamChat } from '../../api';
import { useLiveEvent } from '../../live';

const withoutFiles = (profile) => {
  const safe = { ...profile };
  delete safe.resume;
  delete safe.profilePhoto;
  return safe;
};

function SkillGap({ userProfile }) {
  const [targetRole, setTargetRole] = useState('Senior Software Engineer');
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  const analyze = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await axios.post(`${import.meta.env.VITE_API_URL}/api/ai/skill-gap`, { currentSkills: userProfile?.skills || [], targetRole });
      setData(res.data);
    } catch (err) {
      console.error(err);
      toast.error("The skills check didn't finish. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card p-5">
      <h2 className="text-xl">Check your skills</h2>
      <p className="mt-1 text-soft">See what a role usually asks for that your profile is missing.</p>
      <form onSubmit={analyze} className="mt-4 space-y-3">
        <Field label="Role you want" value={targetRole} onChange={(e) => setTargetRole(e.target.value)} required />
        <button className="btn btn-quiet w-full" disabled={busy || !userProfile}>{busy && <Spinner />} {data ? 'Check again' : 'Check skills'}</button>
      </form>
      {data && (
        <div className="mt-5 space-y-4 border-t border-line pt-4" aria-live="polite">
          <div>
            <h3 className="text-base">Skills to add</h3>
            <p className="mt-2 flex flex-wrap gap-1.5">{data.missingSkills?.map((s) => <span key={s} className="tag">{s}</span>)}</p>
          </div>
          <div>
            <h3 className="text-base">Certifications to consider</h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-soft">{data.recommendedCertifications?.map((c) => <li key={c}>{c}</li>)}</ul>
          </div>
        </div>
      )}
    </section>
  );
}

function Negotiator({ open, onClose, userProfile }) {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: "Hi, I'm playing the hiring manager. We'd like to make you an offer. What salary are you looking for?" }
  ]);
  const [busy, setBusy] = useState(false);

  const send = async (content) => {
    const next = [...messages, { role: 'user', content }];
    setMessages(next);
    setBusy(true);
    try {
      const systemPrompt = `You are an HR Manager negotiating a salary with a candidate. 
The candidate's profile details: ${userProfile ? JSON.stringify(withoutFiles(userProfile)) : 'Standard professional'}.
Be realistic, slightly tough, but professional. Keep your responses short (max 2 sentences). Start by offering slightly less than they want if they ask high, or accepting if reasonable. Do not use placeholders, be direct.`;
      await streamChat(next, systemPrompt, (content) => setMessages([...next, { role: 'assistant', content }]));
    } catch {
      setMessages([...next, { role: 'assistant', content: "(The practice session lost its connection. Send your message again to continue.)" }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Salary negotiation practice" sub="A rehearsal with an AI hiring manager">
      <div className="-m-5 h-[60dvh]"><Chat messages={messages} busy={busy} onSend={send} placeholder="Type your reply" /></div>
    </Modal>
  );
}

export default function JobSeekerDashboard() {
  const [jobs, setJobs] = useState(null);
  const [openCount, setOpenCount] = useState(0);
  const [userProfile, setUserProfile] = useState(null);
  const [appliedJobIds, setAppliedJobIds] = useState([]);
  const [interviewCount, setInterviewCount] = useState(0);
  const [nextInterview, setNextInterview] = useState(null);
  const [aiMatches, setAiMatches] = useState([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isNegotiatorOpen, setIsNegotiatorOpen] = useState(false);
  const navigate = useNavigate();

  const loadApplications = useCallback(async () => {
    const email = localStorage.getItem('email');
    try {
      const [appliedRes, interviewsRes] = await Promise.all([
        axios.get(`${import.meta.env.VITE_API_URL}/api/applied-jobs?email=${email}`),
        axios.get(`${import.meta.env.VITE_API_URL}/api/interviews?email=${email}`).catch(() => ({ data: [] })),
      ]);
      setAppliedJobIds(appliedRes.data.map((j) => j._id));
      const now = Date.now();
      const live = appliedRes.data.filter((j) => !['hired', 'rejected'].includes(j.status)).map((j) => j._id);
      setNextInterview(interviewsRes.data
        .map((inv) => ({ ...inv, starts: new Date(`${String(inv.interviewDate).slice(0, 10)}T${inv.interviewTime}`) }))
        .filter((inv) => live.includes(inv.jobId?._id) && inv.starts.getTime() > now - 3600000)
        .sort((a, b) => a.starts - b.starts)[0] || null);
      setInterviewCount(appliedRes.data.filter((job) =>
        interviewsRes.data.some((inv) => inv.jobId?._id === job._id) || job.status === 'interview scheduled'
      ).length);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    const email = localStorage.getItem('email');

    const loadJobs = async () => {
      const [jobsRes, profileRes] = await Promise.all([
        axios.get(`${import.meta.env.VITE_API_URL}/api/jobs`, { params: { page: 1, limit: 6, full: 1 } }).catch(() => ({ data: { items: [], total: 0 } })),
        axios.get(`${import.meta.env.VITE_API_URL}/api/seeker/profile?light=1`).catch(() => ({ data: null })),
      ]);
      const { items, total } = jobsRes.data;
      setJobs(items);
      setOpenCount(total);
      setUserProfile(profileRes.data);
      if (!profileRes.data || !items.length) return;

      // jobIndex in the reply refers to this same slice, so score exactly what is listed.
      setIsAnalyzing(true);
      axios.post(`${import.meta.env.VITE_API_URL}/api/ai/match`, {
        userProfile: withoutFiles(profileRes.data),
        jobs: items.map(({ title, company, location, description }) => ({ title, company, location, description })),
        email
      })
        .then((res) => setAiMatches(res.data.matches || []))
        .catch((err) => console.error('AI match error:', err))
        .finally(() => setIsAnalyzing(false));
    };

    loadJobs();
    loadApplications();
  }, [loadApplications]);
  useLiveEvent('application-updated', loadApplications);

  const handleApply = (jobId) => {
    setAppliedJobIds((prev) => [...prev, jobId]); // shown at once, taken back if the server refuses
    axios.post(`${import.meta.env.VITE_API_URL}/api/apply`, { jobId, userEmail: localStorage.getItem('email') })
      .then(() => toast.success('Application sent'))
      .catch((err) => {
        if (err.response?.status === 409) return toast('You already applied for this job.');
        setAppliedJobIds((prev) => prev.filter((id) => id !== jobId));
        toast.error("Your application didn't go through. Please try again.");
      });
  };

  const handleSearch = (e) => {
    e.preventDefault();
    navigate(`/all-jobs?${new URLSearchParams(new FormData(e.currentTarget))}`);
  };

  const counts = [
    ['Open jobs', openCount, '/all-jobs'],
    ['Applications', appliedJobIds.length, '/ap'],
    ['Interviews', interviewCount, '/ap?filter=shortlisted'],
  ];

  return (
    <div className="page">
      <PageHeader title={userProfile?.name ? `Hello, ${userProfile.name.split(' ')[0]}` : 'Your dashboard'}>
        <form onSubmit={handleSearch} role="search" className="flex w-full gap-2 sm:w-96">
          <input name="search" className="input" aria-label="Job title or company" placeholder="Job title or company" />
          <button className="btn btn-primary" aria-label="Search"><FiSearch /></button>
        </form>
      </PageHeader>

      <CountStrip label="Your activity" items={counts} className="grid-cols-3" />

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section aria-labelledby="matches">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="matches" className="text-2xl">Jobs for you</h2>
            {isAnalyzing
              ? <span role="status" className="flex items-center gap-2 text-sm text-soft"><Spinner /> Comparing with your profile</span>
              : <Link to="/all-jobs" className="link">See all jobs</Link>}
          </div>
          {!jobs ? <div className="card"><SkeletonRows /></div> : jobs.length === 0 ? (
            <Empty title="Nothing open right now">New roles show up here as soon as employers post them.</Empty>
          ) : (
            <ul className="card divide-y divide-line">
              {jobs.map((job, i) => {
                const match = aiMatches.find((m) => m.jobIndex === i);
                const isApplied = appliedJobIds.includes(job._id);
                return (
                  <li key={job._id} className="flex flex-wrap items-start gap-4 p-4 sm:flex-nowrap sm:p-5">
                    <CompanyMark job={job} />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-lg"><Link to={`/all-jobs?job=${job._id}`} className="hover:underline">{job.title}</Link></h3>
                      <p className="text-soft">{job.company}, {job.location || 'Remote'}</p>
                      <p className="mt-1 text-sm font-medium">{formatSalary(job.salary)}</p>
                      {match && (
                        <p className="mt-2 max-w-prose text-sm text-soft">
                          <span className={`tag mr-1.5 ${match.matchScore >= 80 ? 'bg-good-soft text-good' : ''}`}>{match.matchScore}% match</span>{match.reason}
                        </p>
                      )}
                    </div>
                    <button onClick={() => handleApply(job._id)} disabled={isApplied} className="btn btn-quiet max-sm:w-full">{isApplied ? 'Applied' : 'Apply'}</button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="space-y-6">
          {nextInterview && (
            <section className="rounded-xl bg-mark p-5 text-on-mark">
              <h2 className="text-xl">Your next interview</h2>
              <p className="mt-3 font-display text-3xl font-bold">{nextInterview.starts.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}, {nextInterview.interviewTime}</p>
              <p className="mt-1 font-medium">{nextInterview.jobId.title} at {nextInterview.jobId.company}</p>
              <p>{nextInterview.mode}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {nextInterview.link && <a href={nextInterview.link} target="_blank" rel="noopener noreferrer" className="btn bg-[#16181a] text-white">Join</a>}
                <Link to={`/messages?job=${nextInterview.jobId._id}`} className="btn border border-[#16181a]">Message employer</Link>
              </div>
            </section>
          )}
          <SkillGap userProfile={userProfile} />
          <section className="card p-5">
            <h2 className="text-xl">Practise the salary talk</h2>
            <p className="mt-1 text-soft">Rehearse with an AI hiring manager before the real one.</p>
            <button onClick={() => setIsNegotiatorOpen(true)} className="btn btn-quiet mt-4 w-full"><FiMessageSquare aria-hidden="true" /> Start practising</button>
          </section>
        </aside>
      </div>

      <Negotiator open={isNegotiatorOpen} onClose={() => setIsNegotiatorOpen(false)} userProfile={userProfile} />
    </div>
  );
}
