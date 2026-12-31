import { memo, useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FiArrowLeft, FiBell, FiBookmark, FiCheck, FiCopy, FiEdit3, FiHelpCircle, FiLink, FiMail, FiMapPin } from 'react-icons/fi';
import { CompanyMark, Empty, Modal, SkeletonRows, Spinner } from '../ui';
import JobAlerts, { useAlerts } from './JobAlerts';
import { useJobDetail, useJobSearch } from './useJobSearch';
import { formatDate, formatSalary, isJobOpen, jobType, timeAgo } from '../../lib';
import { useDebounced } from '../../hooks';
import { useSavedJobs } from '../../saved';

const PER_PAGE = 20;

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  return (
    <button className="btn btn-primary" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true))}>
      {copied ? <><FiCheck /> Copied</> : <><FiCopy /> Copy text</>}
    </button>
  );
}

// Each job counts as viewed once per visit
const viewed = new Set();

const DescriptionSkeleton = () => (
  <div role="status" aria-label="Loading the description" className="space-y-3">
    {['w-2/5 h-6', 'w-full h-4', 'w-11/12 h-4', 'w-4/5 h-4', 'w-full h-4', 'w-3/5 h-4'].map((size) => <div key={size} className={`skeleton ${size}`} />)}
  </div>
);

/** Text box that reports what was typed once typing pauses. */
function FilterInput({ value, onCommit, ...props }) {
  const [text, setText] = useState(value);
  const settled = useDebounced(text);
  useEffect(() => { setText(value); }, [value]);
  // Only typing may commit: a change from outside updates the box instead
  useEffect(() => { if (settled === text && settled !== value) onCommit(settled); }, [settled]); // eslint-disable-line react-hooks/exhaustive-deps
  return <input className="input" type="search" value={text} onChange={(e) => setText(e.target.value)} {...props} />;
}

const JobRow = memo(function JobRow({ job, isSelected, isSaved, isApplied, onOpen }) {
  return (
    <li>
      <button onClick={() => onOpen(job._id)} aria-current={isSelected || undefined} className={`flex w-full items-start gap-4 px-4 py-4 text-left transition-colors ${isSelected ? 'lg:bg-mark-soft' : 'hover:bg-sunken'}`}>
        <CompanyMark job={job} />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-lg font-semibold leading-snug">{job.title}</span>
          <span className="block text-soft">{job.company}, {job.location || 'Remote'}</span>
          <span className="mt-1 block text-sm font-medium">{formatSalary(job.salary)}</span>
        </span>
        {isSaved && <FiBookmark size={18} className="mt-1 shrink-0 fill-mark text-ink" aria-label="Saved" />}
        {isApplied && <span className="tag bg-good-soft text-good">Applied</span>}
      </button>
    </li>
  );
});

function JobDetail({ job, isLoading, similar, onOpen, isFollowing, onFollow, isApplied, isSaved, onSave, busy, onApply, onAi, onBack }) {
  const tool = (kind, label, Icon) => (
    <button onClick={() => onAi(kind, job)} disabled={!!busy} className="btn btn-quiet">
      {busy === kind ? <Spinner /> : <Icon aria-hidden="true" />} {label}
    </button>
  );
  const copyLink = () => navigator.clipboard.writeText(`${window.location.origin}/all-jobs?job=${job._id}`)
    .then(() => toast.success('Link copied'), () => toast.error("The link couldn't be copied."));
  return (
    <article className="card p-5 sm:p-7">
      <button onClick={onBack} className="mb-4 inline-flex min-h-8 items-center gap-1.5 text-sm font-medium text-soft lg:hidden"><FiArrowLeft /> All results</button>
      <div className="flex items-start gap-4">
        <CompanyMark job={job} />
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl sm:text-3xl">{job.title}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 text-soft">{job.company} <button onClick={() => onFollow(job)} aria-pressed={isFollowing} className="link min-h-8 text-sm">{isFollowing ? 'Following' : 'Follow'}</button></p>
        </div>
        <div className="-mr-2 -mt-1 flex shrink-0">
          <button onClick={copyLink} className="btn-icon" aria-label="Copy link to this job" title="Copy link"><FiLink size={19} /></button>
          <button onClick={() => onSave(job._id)} aria-pressed={isSaved} className="btn-icon" aria-label="Save this job" title={isSaved ? 'Remove from saved' : 'Save'}><FiBookmark size={20} className={`transition-transform duration-300 ${isSaved ? 'scale-115 fill-mark text-ink' : ''}`} /></button>
        </div>
      </div>
      <p className="mt-5 flex flex-wrap items-center gap-2">
        <span className="tag"><FiMapPin aria-hidden="true" /> {job.location || 'Remote'}</span>
        <span className="tag">{formatSalary(job.salary)}</span>
        <span className="tag">{jobType(job)}</span>
        {job.postedAt && <span className="text-sm text-soft">Posted {timeAgo(job.postedAt)}</span>}
        {job.deadline && <span className="text-sm font-medium">Apply by {formatDate(job.deadline)}</span>}
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <button onClick={() => onApply(job._id)} disabled={isApplied || !isJobOpen(job)} className="btn btn-mark px-8 max-sm:w-full">
          {isApplied ? <><FiCheck /> Applied</> : isJobOpen(job) ? 'Apply' : 'Closed'}
        </button>
        {isApplied
          ? tool('prep', 'Interview questions', FiHelpCircle)
          : <>{tool('pitch', 'Write a pitch', FiEdit3)}{tool('letter', 'Write a cover letter', FiMail)}</>}
      </div>
      <div className="prose mt-7 max-w-[70ch] border-t border-line pt-6 text-ink dark:prose-invert">
        {isLoading ? <DescriptionSkeleton /> : job.description ? <ReactMarkdown>{job.description}</ReactMarkdown> : <p className="text-soft">The employer hasn&apos;t added a description.</p>}
      </div>
      {similar.length > 0 && (
        <section className="mt-7 border-t border-line pt-6">
          <h3 className="text-xl">Similar jobs</h3>
          <ul className="mt-2 divide-y divide-line">
            {similar.map((j) => (
              <li key={j._id}><button onClick={() => onOpen(j._id)} className="flex w-full items-baseline justify-between gap-4 py-3 text-left hover:underline"><span className="font-semibold">{j.title}</span><span className="text-right text-soft">{j.company}, {j.location}</span></button></li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

export default function AllJobs() {
  const [params, setParams] = useSearchParams();
  const [appliedJobIds, setAppliedJobIds] = useState([]);
  const [userProfile, setUserProfile] = useState(null);
  const [busy, setBusy] = useState(null); // which AI tool is running
  const [result, setResult] = useState(null); // { title, sub, text } or { title, sub, questions }
  const [alertsOpen, setAlertsOpen] = useState(false);
  const { alerts, add: addAlert, remove: removeAlert } = useAlerts();
  const navigate = useNavigate();

  const search = params.get('search') || '';
  const locationFilter = params.get('location') || '';
  const minSalary = params.get('minSalary') || '';
  const openId = params.get('job');
  const onlySaved = params.has('saved');
  const [sort, setSort] = useState('newest');
  const [saved, toggleSaved] = useSavedJobs();

  const setParam = useCallback((key, value, options = { replace: true }) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value); else next.delete(key);
      if (key !== 'job') next.delete('job');
      return next;
    }, options);
  }, [setParams]);

  useEffect(() => {
    const userEmail = localStorage.getItem('email');
    if (userEmail) {
      axios.get(`${import.meta.env.VITE_API_URL}/api/applied-jobs?email=${userEmail}`)
        .then((res) => setAppliedJobIds(res.data.map((j) => j._id)))
        .catch((err) => console.error(err));
      axios.get(`${import.meta.env.VITE_API_URL}/api/seeker/profile?light=1`)
        .then((res) => { if (res.data) setUserProfile(res.data); })
        .catch((err) => console.error(err));
    }
  }, []);

  const requireLogin = (message) => {
    const email = localStorage.getItem('email');
    if (!email) {
      toast(message);
      navigate('/j');
    }
    return email;
  };

  useEffect(() => {
    if (!openId || viewed.has(openId)) return;
    viewed.add(openId);
    axios.post(`${import.meta.env.VITE_API_URL}/api/jobs/${openId}/view`).catch(() => {});
  }, [openId]);

  const followOf = (job) => alerts.find((a) => a.company?.toLowerCase() === job.company.toLowerCase() && !a.search && !a.location);
  const handleFollow = (job) => {
    if (!requireLogin('Sign in to follow a company.')) return;
    const following = followOf(job);
    if (following) removeAlert(following); else addAlert({ company: job.company });
  };

  const handleApply = (jobId, coverNote) => {
    const userEmail = requireLogin('Sign in to apply for this job.');
    if (!userEmail) return;
    // Shown as applied at once, and taken back if the server refuses
    setAppliedJobIds((prev) => [...prev, jobId]);
    axios.post(`${import.meta.env.VITE_API_URL}/api/apply`, { jobId, userEmail, coverNote })
      .then(() => {
        setResult(null);
        toast.success(coverNote ? 'Application sent with your letter' : 'Application sent');
      })
      .catch((err) => {
        if (err.response?.status === 409) return toast('You already applied for this job.');
        setAppliedJobIds((prev) => prev.filter((id) => id !== jobId));
        toast.error(err.response?.status === 410 ? 'This job is no longer taking applications.' : "Your application didn't go through. Please try again.");
      });
  };

  const handleAi = async (kind, job) => {
    if (!requireLogin('Sign in to use the writing tools.')) return;
    setBusy(kind);
    const post = (path, body) => axios.post(`${import.meta.env.VITE_API_URL}/api/ai/${path}`, body).then((r) => r.data);
    try {
      if (kind === 'pitch') {
        const { pitch } = await post('pitch', { userProfile, job });
        setResult({ title: 'Your pitch', sub: job.company, text: pitch });
      } else if (kind === 'letter') {
        const { coverLetter } = await post('cover-letter', {
          resumeText: `Bio: ${userProfile?.bio || 'I am a driven professional.'}\nSkills: ${userProfile?.skills?.join(', ') || ''}`,
          jobTitle: job.title,
          company: job.company,
          jobDescription: job.description || job.title
        });
        setResult({ title: 'Your cover letter', sub: `${job.title} at ${job.company}`, text: coverLetter, letterFor: job._id });
      } else {
        const { questions } = await post('interview-prep', { userProfile, job });
        setResult({ title: 'Interview questions', sub: `${job.title} at ${job.company}`, questions });
      }
    } catch {
      toast.error("The writing tools aren't responding. Please try again shortly.");
    } finally {
      setBusy(null);
    }
  };

  const { items, total, pages, page, status, more, retry } = useJobSearch({ search, location: locationFilter, minSalary, sort, limit: PER_PAGE, ...(onlySaved && { ids: saved.join(',') }) });
  const hasFilters = search || locationFilter || minSalary || onlySaved;

  const isOpenNow = !!openId;
  const openJob = useCallback((id) => {
    setParam('job', id, { replace: isOpenNow });
    // On small screens the details replace the list, so start at the top of them.
    if (window.matchMedia('(max-width: 1023px)').matches) window.scrollTo(0, 0);
  }, [setParam, isOpenNow]);

  const selectedId = openId || items[0]?._id;
  const { detail, similar } = useJobDetail(selectedId);
  // The list already has the title and pay, so show those while the description loads
  const listed = items.find((j) => j._id === selectedId);
  const selected = typeof detail === 'object' ? detail : listed;

  return (
    <div className="page">
      <h1 className="text-3xl sm:text-4xl">Find jobs</h1>

      <search className={`mt-6 grid gap-3 sm:grid-cols-[2fr_1.4fr_1fr] ${openId ? 'max-lg:hidden' : ''}`}>
        <FilterInput aria-label="Job title or company" placeholder="Job title or company" value={search} onCommit={(v) => setParam('search', v)} />
        <FilterInput aria-label="Location" placeholder="City or remote" value={locationFilter} onCommit={(v) => setParam('location', v)} />
        <FilterInput type="number" min="0" aria-label="Minimum salary" placeholder="Minimum salary" value={minSalary} onCommit={(v) => setParam('minSalary', v)} />
      </search>

      <div className={`my-5 flex flex-wrap items-center gap-2 ${openId ? 'max-lg:hidden' : ''}`}>
        <p className="mr-auto text-soft" aria-live="polite">{page > 0 && `${total} ${total === 1 ? 'job' : 'jobs'}`}</p>
        <button onClick={() => requireLogin('Sign in to get job alerts.') && setAlertsOpen(true)} className="btn btn-quiet"><FiBell aria-hidden="true" /> Alerts</button>
        <button aria-pressed={onlySaved} onClick={() => setParam('saved', onlySaved ? '' : '1')} className={`btn ${onlySaved ? 'btn-mark' : 'btn-quiet'}`}><FiBookmark aria-hidden="true" /> Saved</button>
        <select className="input !w-auto" aria-label="Sort jobs" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="newest">Newest first</option>
          <option value="salary">Highest salary</option>
          <option value="company">Company, A to Z</option>
        </select>
      </div>

      {status === 'loading' && !openId ? <div className="card"><SkeletonRows rows={6} /></div>
        : status === 'failed' && !items.length ? <Empty title="Jobs didn't load" action={<button className="btn btn-primary" onClick={retry}>Try again</button>}>We couldn&apos;t reach the server.</Empty>
        : detail === 'missing' && openId ? <Empty title="This job has closed" action={<button className="btn btn-primary" onClick={() => setParam('job', '')}>See open jobs</button>}>It was filled or taken down by the employer.</Empty>
        : page > 0 && !items.length && !openId ? (
          onlySaved && !saved.length ? <Empty title="Nothing saved yet" action={<button className="btn btn-primary" onClick={() => setParam('saved', '')}>Browse jobs</button>}>Tap the bookmark on a job to keep it here. Saved jobs stay on this device.</Empty>
          : <Empty title={hasFilters ? 'No jobs match' : 'Nothing open right now'} action={hasFilters && <button className="btn btn-quiet" onClick={() => setParams({})}>Clear filters</button>}>{hasFilters ? 'Try a broader title, another city, or a lower minimum salary.' : 'New roles show up here as soon as employers post them.'}</Empty>
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div className={openId ? 'max-lg:hidden' : ''} aria-busy={status !== 'ready'}>
              {status === 'loading' ? <div className="card"><SkeletonRows rows={6} /></div> : (
                <ul className={`card long-list divide-y divide-line overflow-hidden transition-opacity ${status === 'refreshing' ? 'opacity-60' : ''}`}>
                  {items.map((job) => <JobRow key={job._id} job={job} isSelected={job._id === selectedId} isSaved={saved.includes(job._id)} isApplied={appliedJobIds.includes(job._id)} onOpen={openJob} />)}
                </ul>
              )}
              {page < pages && <button onClick={more} disabled={status === 'more'} className="btn btn-quiet mt-4 w-full">{status === 'more' && <Spinner />} Show more</button>}
            </div>
            <div className={`lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto ${openId ? '' : 'max-lg:hidden'}`}>
              {selected
                ? <JobDetail key={selectedId} job={selected} isLoading={!detail} similar={similar} onOpen={openJob} isFollowing={!!followOf(selected)} onFollow={handleFollow} isApplied={appliedJobIds.includes(selectedId)} isSaved={saved.includes(selectedId)} onSave={toggleSaved} busy={busy} onApply={handleApply} onAi={handleAi} onBack={() => setParam('job', '')} />
                : <div className="card p-7"><div className="skeleton mb-6 h-9 w-3/5" /><DescriptionSkeleton /></div>}
            </div>
          </div>
        )}

      <JobAlerts open={alertsOpen} onClose={() => setAlertsOpen(false)} filters={{ search, location: locationFilter, minSalary: Number(minSalary) || 0 }} alerts={alerts} add={addAlert} remove={removeAlert} />
      <Modal open={!!result} onClose={() => setResult(null)} title={result?.title} sub={result?.sub} size="lg" footer={result?.text && <>{result.letterFor && !appliedJobIds.includes(result.letterFor) && <button onClick={() => handleApply(result.letterFor, result.text)} className="btn btn-mark">Apply with this letter</button>}<CopyButton text={result.text} /></>}>
        {result?.text && <p className="max-w-[70ch] whitespace-pre-wrap leading-relaxed">{result.text}</p>}
        {result?.questions && (
          <ol className="space-y-6">
            {result.questions.map((item, i) => (
              <li key={i}>
                <h3 className="text-lg">{item.question}</h3>
                <p className="mt-1.5 max-w-[70ch] text-soft">{item.tip}</p>
              </li>
            ))}
          </ol>
        )}
      </Modal>
    </div>
  );
}
