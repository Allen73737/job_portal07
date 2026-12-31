import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useSearchParams } from 'react-router-dom';
import { FiArrowLeft } from 'react-icons/fi';
import { Chat, Empty, PageHeader, SkeletonRows, Working } from './ui';
import { timeAgo } from '../lib';
import { messagesRead, useLiveEvent } from '../live';

const API = `${import.meta.env.VITE_API_URL}/api/messages`;
const clock = (at) => new Date(at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function Conversation({ role, jobId, email, onBack }) {
  const [thread, setThread] = useState(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => axios.get(API, { params: { jobId, email } })
    .then((res) => { setThread(res.data); setFailed(false); messagesRead(); })
    .catch((err) => { console.error(err); setFailed(true); }), [jobId, email]);
  useEffect(() => { load(); }, [load]);
  useLiveEvent('message', (m) => { if (m.jobId === jobId && (role === 'seeker' || m.seekerEmail === email)) load(); });

  const send = async (text) => {
    // Shown at once, and swapped for the stored copy, which may arrive over the live connection first
    const draft = { _id: `draft-${Date.now()}`, from: role, text, createdAt: new Date().toISOString() };
    const without = (list) => list.filter((m) => m._id !== draft._id);
    setThread((prev) => ({ ...prev, messages: [...prev.messages, draft] }));
    try {
      const { data } = await axios.post(API, { jobId, email, text });
      setThread((prev) => ({ ...prev, messages: [...without(prev.messages).filter((m) => m._id !== data._id), data] }));
    } catch (err) {
      console.error(err);
      setThread((prev) => ({ ...prev, messages: without(prev.messages) }));
      toast.error("Your message wasn't sent. Please try again.");
      return false;
    }
  };

  return (
    <section aria-label="Conversation" className="card flex h-[calc(100dvh-13rem)] min-h-96 flex-col overflow-hidden lg:h-[calc(100dvh-14rem)]">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <button onClick={onBack} className="btn-icon -ml-2 lg:hidden" aria-label="All conversations"><FiArrowLeft size={20} /></button>
        <div className="min-w-0">
          <h2 className="truncate text-xl">{thread ? (role === 'seeker' ? thread.company : thread.seekerName) : 'Conversation'}</h2>
          <p className="truncate text-sm text-soft">{thread?.title}</p>
        </div>
      </div>
      <div className="min-h-0 flex-1">
        {failed && !thread ? <div className="p-5"><Empty title="This conversation didn't load" action={<button onClick={load} className="btn btn-primary">Try again</button>}>It may have been removed, or the server can&apos;t be reached.</Empty></div>
          : !thread ? <Working>Opening</Working>
          : <Chat
              messages={thread.messages.map((m) => ({ role: m.from === role ? 'user' : 'assistant', content: m.text, at: clock(m.createdAt) }))}
              onSend={send} maxLength={4000} placeholder="Write a message"
              empty={thread.canSend ? `Say hello to ${role === 'seeker' ? thread.company : thread.seekerName}.` : 'No messages.'}
              closed={!thread.canSend && 'This application was withdrawn, so the conversation is closed.'}
            />}
      </div>
    </section>
  );
}

export default function Messages({ role }) {
  const [threads, setThreads] = useState(null);
  const [failed, setFailed] = useState(false);
  const [params, setParams] = useSearchParams();
  const jobId = params.get('job');
  const email = params.get('with') || undefined;

  const load = useCallback(() => axios.get(`${API}/threads`)
    .then((res) => { setThreads(res.data); setFailed(false); })
    .catch((err) => { console.error(err); setFailed(true); }), []);
  useEffect(() => { load(); }, [load]);
  useLiveEvent('message', load);
  useLiveEvent('messages-read', load);

  const isOpen = (t) => t.jobId === jobId && (role === 'seeker' || t.seekerEmail === email);

  return (
    <div className="page">
      <div className={jobId ? 'max-lg:sr-only' : ''}><PageHeader title="Messages" /></div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className={jobId ? 'max-lg:hidden' : ''}>
          {failed && !threads ? <Empty title="Messages didn't load" action={<button onClick={load} className="btn btn-primary">Try again</button>}>We couldn&apos;t reach the server.</Empty>
            : !threads ? <div className="card"><SkeletonRows /></div>
            : threads.length === 0 ? <Empty title="No conversations yet">{role === 'seeker' ? 'Open one of your applications and choose Message to write to the employer.' : 'Open an applicant and choose Message to write to them.'}</Empty>
            : (
              <ul className="card divide-y divide-line overflow-hidden">
                {threads.map((t) => (
                  <li key={t.jobId + t.seekerEmail}>
                    <button onClick={() => setParams({ job: t.jobId, ...(role === 'employer' && { with: t.seekerEmail }) })} aria-current={isOpen(t) || undefined} className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors ${isOpen(t) ? 'bg-mark-soft' : 'hover:bg-sunken'}`}>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3"><span className="truncate font-display text-lg font-semibold">{role === 'seeker' ? t.company : t.seekerName}</span><span className="shrink-0 text-sm text-soft">{timeAgo(t.at)}</span></span>
                        <span className="block truncate text-sm text-soft">{t.title}</span>
                        <span className={`block truncate ${t.unread ? 'font-semibold' : 'text-soft'}`}>{t.from === role && 'You: '}{t.text}</span>
                      </span>
                      {t.unread > 0 && <span className="tag mt-1 bg-mark text-on-mark" aria-label={`${t.unread} unread`}>{t.unread}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
        </div>
        {jobId ? <Conversation key={jobId + email} role={role} jobId={jobId} email={email} onBack={() => setParams({})} />
          : <p className="card grid min-h-96 place-items-center text-soft max-lg:hidden">Choose a conversation</p>}
      </div>
    </div>
  );
}
