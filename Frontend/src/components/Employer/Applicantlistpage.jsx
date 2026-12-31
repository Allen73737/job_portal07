import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Link, useParams } from 'react-router-dom';
import { FiDownload, FiFileText, FiLinkedin, FiMail, FiMaximize2, FiMinimize2, FiSearch, FiStar } from 'react-icons/fi';
import ResumeModal from '../Job/ResumeModal';
import { Confirm, Empty, ErrorNote, Field, Modal, PageHeader, Score, SkeletonRows, Spinner, StatusTag, Working } from '../ui';
import HiringBoard from './HiringBoard';
import { STATUS_NAMES, statusOf } from './statuses';
import { formatDate } from '../../lib';

const API = import.meta.env.VITE_API_URL;
const post = (path, body) => axios.post(`${API}/api/ai/${path}`, body).then((r) => r.data);

async function fetchQuestions(applicant, job) {
  const prompt = `You are an elite technical interviewer hiring for the role of "${job?.title || 'Job'}" at "${job?.company || 'Company'}". 
Based on this applicant's profile (Bio: ${applicant.bio || 'N/A'}, Experience: ${applicant.experience || 'N/A'}), generate 3 highly targeted interview questions to evaluate them.
Return strictly as JSON format: { "questions": [ { "q": "Question text...", "tip": "What to look for in their answer..." } ] }`;
  const { reply } = await post('chat', { messages: [{ role: 'user', content: prompt }], systemPrompt: 'You are an AI Interview Guide. Output JSON only.' });
  return JSON.parse(reply.match(/\{[\s\S]*\}/)[0]);
}

const REPORTS = {
  guide: { title: 'Interview guide', wait: 'Writing questions', load: fetchQuestions },
  summary: {
    title: 'Candidate summary', wait: 'Reading the profile',
    load: (a) => post('candidate-summary', { candidateData: `Bio: ${a.bio}\nExperience: ${a.experience}\nSkills: ${a.skills}` }),
  },
  score: {
    title: 'Match with this job', wait: 'Comparing profile and job',
    load: (a, job) => post('ats-analyze', {
      resumeText: `Bio: ${a.bio}\nExperience: ${a.experience}\nLocation: ${a.location}`,
      jobDescription: `${job?.title} at ${job?.company}. ${job?.description}`,
    }),
  },
};

const List = ({ title, items }) => (
  <section>
    <h3 className="text-lg">{title}</h3>
    {items?.length ? <ul className="mt-2 list-disc space-y-1.5 pl-5">{items.map((i) => <li key={i}>{i}</li>)}</ul> : <p className="mt-1 text-soft">Nothing found</p>}
  </section>
);
const Tags = ({ title, items }) => (
  <section>
    <h3 className="text-lg">{title}</h3>
    <p className="mt-2 flex flex-wrap gap-1.5">{items?.length ? items.map((i) => <span key={i} className="tag">{i}</span>) : 'None found'}</p>
  </section>
);

function ReportBody({ kind, data }) {
  if (kind === 'guide') return (
    <ol className="space-y-6">
      {data.questions?.map((q, i) => (
        <li key={i}><h3 className="text-lg">{q.q || q.question}</h3><p className="mt-1.5 max-w-[70ch] text-soft">{q.tip}</p></li>
      ))}
    </ol>
  );
  if (kind === 'summary') return (
    <div className="space-y-6">
      <p className="max-w-[70ch] text-lg">{data.overallSuitability}</p>
      <List title="Highlights" items={data.summary} />
      <Tags title="Top skills" items={data.topSkills} />
    </div>
  );
  return (
    <div className="space-y-6">
      <Score value={data.matchScore} />
      <div className="grid gap-6 sm:grid-cols-2">
        <List title="Strengths" items={data.strengths} />
        <Tags title="Missing keywords" items={data.missingKeywords} />
      </div>
      <List title="Suggestions" items={data.improvementSuggestions} />
    </div>
  );
}

/** One dialog for the three AI reports; loads when opened. */
function ReportModal({ kind, applicant, job, onClose }) {
  const report = REPORTS[kind];
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [full, setFull] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    report.load(applicant, job).then(setData).catch((err) => { console.error(err); setFailed(true); });
  }, [report, applicant, job]);
  useEffect(() => { load(); }, [load]);

  return (
    <Modal open onClose={onClose} title={report.title} sub={applicant.name} size={full ? 'full' : 'lg'} actions={
      <button onClick={() => setFull(!full)} className="btn-icon max-sm:hidden" aria-label={full ? 'Exit full screen' : 'Full screen'}>{full ? <FiMinimize2 size={18} /> : <FiMaximize2 size={18} />}</button>
    }>
      {data ? <ReportBody kind={kind} data={data} /> : failed ? (
        <div className="space-y-4"><ErrorNote>This report didn&apos;t finish.</ErrorNote><button onClick={load} className="btn btn-quiet">Try again</button></div>
      ) : <Working>{report.wait}</Working>}
    </Modal>
  );
}


/** Rating and notes only the employer sees. */
function Review({ applicant, jobId, onSaved }) {
  const [notes, setNotes] = useState(applicant.notes || '');
  const [busy, setBusy] = useState(false);
  const save = async (change) => {
    setBusy(true);
    onSaved({ ...change }); // show it at once
    try {
      await axios.put(`${API}/api/applicant/review`, { jobId, email: applicant.email, rating: applicant.rating, notes: applicant.notes, ...change });
      if ('notes' in change) toast.success('Notes saved');
    } catch (err) {
      console.error(err);
      onSaved({ rating: applicant.rating, notes: applicant.notes });
      toast.error("That wasn't saved. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-4 flex flex-wrap items-start gap-x-4 gap-y-1">
      <div role="group" aria-label={`Your rating for ${applicant.name}`} className="-ml-2 flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} onClick={() => save({ rating: n === applicant.rating ? 0 : n })} disabled={busy} aria-pressed={n === applicant.rating} aria-label={`${n} of 5`} className="grid size-9 place-items-center"><FiStar size={20} className={`transition-colors ${n <= applicant.rating ? 'fill-mark' : 'text-soft'}`} /></button>
        ))}
      </div>
      <details className="min-w-0 flex-1 basis-60">
        <summary className="link w-fit py-1.5">{applicant.notes ? 'Private notes' : 'Add private notes'}</summary>
        <Field label={`Notes about ${applicant.name}`} as="textarea" rows={3} maxLength={4000} hint="Only you can see these." className="mt-2" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <button onClick={() => save({ notes })} disabled={busy || notes === (applicant.notes || '')} className="btn btn-quiet mt-2">Save notes</button>
      </details>
    </div>
  );
}

function downloadCsv(applicants, job) {
  const cell = (value) => {
    const text = String(value ?? '');
    // A leading = + - or @ would run as a formula when the file is opened in a spreadsheet.
    return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
  };
  const rows = applicants.map((a) => [a.name, a.email, a.location, STATUS_NAMES[statusOf(a)], formatDate(a.appliedAt), a.interviewDetails ? `${formatDate(a.interviewDetails.interviewDate)} ${a.interviewDetails.interviewTime}` : '', a.linkedin, a.bio, a.rating || '', a.notes]);
  const csv = [['Name', 'Email', 'Location', 'Status', 'Applied', 'Interview', 'LinkedIn', 'Bio', 'Rating', 'Notes'], ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `applicants-${(job?.title || 'job').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv` });
  a.click();
  URL.revokeObjectURL(url);
}

function InterviewForm({ applicant, jobId, onClose, onSaved }) {
  // An existing record means we are changing the interview, not creating another.
  const existing = applicant.interviewDetails;
  const [form, setForm] = useState({
    interviewDate: String(existing?.interviewDate || '').slice(0, 10),
    interviewTime: existing?.interviewTime || '',
    mode: existing?.mode || '',
    link: existing?.link || '',
    message: existing?.message || '',
  });
  const [state, setState] = useState('');
  const bind = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });

  const submit = async (e) => {
    e.preventDefault();
    setState('busy');
    try {
      if (existing?._id) await axios.put(`${API}/api/interviews/${existing._id}`, form);
      else await axios.post(`${API}/api/interviews`, { jobId, seekerEmail: applicant.email, ...form });
      toast.success(existing ? 'Interview updated' : 'Interview scheduled');
      onSaved();
    } catch (err) {
      console.error(err);
      setState('failed');
    }
  };

  return (
    <Modal open onClose={onClose} title={existing ? 'Change interview' : 'Schedule interview'} sub={applicant.name} size="sm">
      <form onSubmit={submit} className="space-y-4">
        {state === 'failed' && <ErrorNote>The interview wasn&apos;t saved. Please try again.</ErrorNote>}
        <div className="grid grid-cols-2 gap-4">
          <Field label="Date" type="date" required {...bind('interviewDate')} />
          <Field label="Time" type="time" required {...bind('interviewTime')} />
        </div>
        <Field label="Mode" placeholder="Online or in person" required {...bind('mode')} />
        <Field label="Meeting link (optional)" type="url" placeholder="https://" {...bind('link')} />
        <Field label="Notes for the applicant (optional)" as="textarea" rows={3} {...bind('message')} />
        <button disabled={state === 'busy'} className="btn btn-primary w-full">{state === 'busy' && <Spinner />} {existing ? 'Save changes' : 'Schedule interview'}</button>
      </form>
    </Modal>
  );
}

export default function ApplicantListPage() {
  const { jobId } = useParams();
  const [applicants, setApplicants] = useState(null);
  const [job, setJob] = useState(null);
  const [failed, setFailed] = useState(false);
  const [dialog, setDialog] = useState(null); // { kind, applicant }
  const [resume, setResume] = useState(null);
  const [opening, setOpening] = useState(''); // whose resume is loading
  const [searchQuery, setSearchQuery] = useState('');
  const [matches, setMatches] = useState(null); // { [email]: reason }
  const [isSearching, setIsSearching] = useState(false);
  const [only, setOnly] = useState('');
  const [board, setBoard] = useState(false);
  const close = () => setDialog(null);

  const load = useCallback(async () => {
    try {
      const [appRes, interviewRes, jobRes] = await Promise.all([
        axios.get(`${API}/api/applicant?jobId=${jobId}`),
        axios.get(`${API}/api/interviews/job/${jobId}`),
        axios.get(`${API}/api/jobs/${jobId}`)
      ]);
      const interviews = Object.fromEntries(interviewRes.data.map((i) => [i.seekerEmail, i]));
      setJob(jobRes.data);
      setApplicants(appRes.data.map((app) => ({ ...app, interviewDetails: interviews[app.email] || null })));
      setFailed(false);
    } catch (error) {
      console.error('Error loading data', error);
      setFailed(true);
    }
  }, [jobId]);
  useEffect(() => { if (jobId) load(); }, [jobId, load]);

  const patch = (applicant, change) => setApplicants((prev) => prev.map((a) => (a.email === applicant.email ? { ...a, ...change } : a)));
  const setStatus = (applicant, status) => patch(applicant, { status });

  const reject = async () => {
    // This endpoint marks the application rejected and notifies the applicant.
    await axios.delete(`${API}/api/applicant`, { params: { jobId, email: dialog.applicant.email } });
    setStatus(dialog.applicant, 'rejected');
    toast.success(`${dialog.applicant.name} was rejected`);
  };

  const hire = async () => {
    await axios.put(`${API}/api/applicant/status`, { jobId, email: dialog.applicant.email, status: 'hired' });
    setStatus(dialog.applicant, 'hired');
    toast.success(`${dialog.applicant.name} is hired`);
  };

  const shortlist = async (applicant, status = 'shortlisted') => {
    setStatus(applicant, status); // move the card at once, and back if the server refuses
    try {
      await axios.put(`${API}/api/applicant/status`, { jobId, email: applicant.email, status });
      toast.success(status === 'shortlisted' ? `${applicant.name} is on the shortlist` : `${applicant.name} is off the shortlist`);
    } catch (err) {
      console.error(err);
      setStatus(applicant, applicant.status);
      toast.error("The shortlist wasn't updated. Please try again.");
    }
  };

  const openResume = async (applicant) => {
    setOpening(applicant.email);
    try {
      const { data } = await axios.get(`${API}/api/applicant/resume`, { params: { jobId, email: applicant.email }, responseType: 'arraybuffer' });
      setResume({ bytes: new Uint8Array(data), fileName: applicant.resumeName });
    } catch (err) {
      console.error(err);
      toast.error("The resume didn't open. Please try again.");
    } finally {
      setOpening('');
    }
  };

  // Steps the applicant hears about ask for details or a confirmation first
  const move = (applicant, status) => {
    const kind = { 'interview scheduled': 'interview', hired: 'hire', rejected: 'reject' }[status];
    if (kind) setDialog({ kind, applicant }); else shortlist(applicant, status);
  };

  const search = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return setMatches(null);
    setIsSearching(true);
    try {
      // Applicants have no id of their own here, so the email stands in; private notes stay here.
      const candidates = applicants.map((a) => ({ name: a.name, bio: a.bio, experience: a.experience, location: a.location, _id: a.email }));
      const { matchReasons } = await post('semantic-search', { query: searchQuery, candidates });
      setMatches(matchReasons || {});
    } catch {
      toast.error("The search didn't finish. Please try again.");
    } finally {
      setIsSearching(false);
    }
  };

  const shown = applicants?.filter((a) => (!matches || matches[a.email]) && (!only || statusOf(a) === only));

  return (
    <div className="page">
      <PageHeader title="Applicants" sub={job && `${job.title}, ${job.location}`} back="/d">
        {!!applicants?.length && (
          <form onSubmit={search} role="search" className="flex w-full gap-2 sm:w-96">
            <input type="search" className="input" aria-label="Describe who you're looking for" placeholder="Knows React and Node" value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); if (!e.target.value) setMatches(null); }} />
            <button disabled={isSearching} aria-label="Search applicants" className="btn btn-primary">{isSearching ? <Spinner /> : <FiSearch />}</button>
          </form>
        )}
      </PageHeader>

      {!!applicants?.length && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <div role="group" aria-label="View" className="flex rounded-lg border border-line p-0.5">
            {[['List', false], ['Board', true]].map(([label, value]) => <button key={label} aria-pressed={board === value} onClick={() => { setBoard(value); setOnly(''); }} className={`min-h-10 rounded-md px-3 font-semibold ${board === value ? 'bg-sunken' : 'text-soft hover:text-ink'}`}>{label}</button>)}
          </div>
          <div role="group" aria-label="Filter by status" hidden={board} className="mr-auto flex flex-wrap gap-2">
            {['', ...Object.keys(STATUS_NAMES)].map((key) => {
              const count = key ? applicants.filter((a) => statusOf(a) === key).length : applicants.length;
              return (!key || count > 0 || only === key) && <button key={key} aria-pressed={only === key} onClick={() => setOnly(key)} className={`btn ${only === key ? 'btn-mark' : 'btn-quiet'}`}>{STATUS_NAMES[key] || 'All'} <span className="tabular-nums">{count}</span></button>;
            })}
          </div>
          <button onClick={() => downloadCsv(shown, job)} disabled={!shown.length} className="btn btn-quiet ml-auto"><FiDownload aria-hidden="true" /> Download list</button>
        </div>
      )}

      {!jobId ? <Empty title="Choose a job first">Open a job from your dashboard to see who applied.</Empty>
        : failed && !applicants ? <Empty title="Applicants didn't load" action={<button onClick={load} className="btn btn-primary">Try again</button>}>We couldn&apos;t reach the server.</Empty>
        : !applicants ? <div className="card"><SkeletonRows /></div>
        : shown.length === 0 ? <Empty title={applicants.length ? 'No one matches' : 'No applicants yet'}>{applicants.length ? 'Try another status, or describe the person in fewer words.' : 'People who apply for this job appear here.'}</Empty>
        : board ? <HiringBoard applicants={shown} onMove={move} />
        : (
          <ul className="card long-list divide-y divide-line">
            {shown.map((app) => {
              const interview = app.interviewDetails;
              const open = !['hired', 'rejected'].includes(app.status);
              const ask = (kind) => () => setDialog({ kind, applicant: app });
              return (
                <li key={app.email} className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_13rem]">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <h2 className="text-xl">{app.name}</h2>
                      <StatusTag status={app.status} />
                    </div>
                    <p className="mt-1 break-words text-sm text-soft">{[app.email, app.location, `applied ${formatDate(app.appliedAt)}`].filter(Boolean).join(', ')}</p>
                    {app.bio && <p className="mt-3 max-w-[70ch]">{app.bio}</p>}
                    {app.experience && <p className="mt-2 text-soft">Experience: {app.experience}</p>}
                    {matches?.[app.email] && <p className="mt-3 w-fit rounded-lg bg-mark-soft px-3 py-2 text-on-mark-soft">{matches[app.email]}</p>}
                    {app.status === 'interview scheduled' && interview && (
                      <p className="mt-3 w-fit rounded-lg bg-good-soft px-3 py-2 font-medium text-good">
                        {formatDate(interview.interviewDate)} at {interview.interviewTime}, {interview.mode}
                        {interview.link && <> <a href={interview.link} target="_blank" rel="noopener noreferrer" className="ml-1 underline underline-offset-4">Meeting link</a></>}
                      </p>
                    )}
                    {app.coverNote && <details className="mt-3"><summary className="link w-fit py-1">Read their cover letter</summary><p className="mt-2 max-w-[70ch] whitespace-pre-wrap rounded-xl bg-sunken p-4">{app.coverNote}</p></details>}
                    <Review applicant={app} jobId={jobId} onSaved={(change) => patch(app, change)} />
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link to={`/employer/messages?job=${jobId}&with=${encodeURIComponent(app.email)}`} className="btn btn-quiet"><FiMail aria-hidden="true" /> Message</Link>
                      {app.resumeName && <button onClick={() => openResume(app)} disabled={opening === app.email} className="btn btn-quiet">{opening === app.email ? <Spinner /> : <FiFileText aria-hidden="true" />} Resume</button>}
                      <button onClick={ask('summary')} className="btn btn-quiet">Summary</button>
                      <button onClick={ask('score')} className="btn btn-quiet">Match score</button>
                      <button onClick={ask('guide')} className="btn btn-quiet">Interview guide</button>
                      {app.linkedin && <a href={app.linkedin} target="_blank" rel="noopener noreferrer" className="btn btn-quiet"><FiLinkedin aria-hidden="true" /> LinkedIn</a>}
                    </div>
                  </div>
                  {open && (
                    <div className="flex flex-wrap content-start gap-2 lg:flex-col lg:flex-nowrap">
                      {app.status === 'interview scheduled' ? (
                        <>
                          <button onClick={ask('hire')} className="btn btn-primary">Mark as hired</button>
                          <button onClick={ask('interview')} className="btn btn-quiet">Change interview</button>
                        </>
                      ) : (
                        <>
                          <button onClick={ask('interview')} className="btn btn-primary">Schedule interview</button>
                          {app.status !== 'shortlisted' && <button onClick={() => shortlist(app)} className="btn btn-quiet">Shortlist</button>}
                        </>
                      )}
                      <button onClick={ask('reject')} className="btn btn-danger">Reject</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

      {REPORTS[dialog?.kind] && <ReportModal kind={dialog.kind} applicant={dialog.applicant} job={job} onClose={close} />}
      {dialog?.kind === 'interview' && <InterviewForm applicant={dialog.applicant} jobId={jobId} onClose={close} onSaved={() => { close(); load(); }} />}
      <Confirm open={dialog?.kind === 'reject'} onClose={close} title="Reject this applicant?" action="Reject" onConfirm={reject}>
        {dialog?.applicant.name} will see that they weren&apos;t selected.
      </Confirm>
      <Confirm open={dialog?.kind === 'hire'} onClose={close} title="Mark as hired?" action="Mark as hired" tone="btn-primary" onConfirm={hire}>
        {dialog?.applicant.name} will see their status change to hired.
      </Confirm>
      <ResumeModal open={!!resume} onClose={() => setResume(null)} resumeData={resume?.bytes} resumeFileName={resume?.fileName || 'Resume'} />
    </div>
  );
}
