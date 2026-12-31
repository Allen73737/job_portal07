import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { FiCornerUpLeft, FiCornerUpRight, FiEdit2, FiTrash2 } from 'react-icons/fi';
import { Confirm, Empty, ErrorNote, Field, Modal, PageHeader, SkeletonRows, Spinner } from '../ui';

const API = import.meta.env.VITE_API_URL;
const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem('adminToken')}` } });
const has = (text, query) => (text || '').toLowerCase().includes(query.toLowerCase());

function Table({ heads, children }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-left">
        <thead className="border-b border-line bg-sunken text-sm">
          <tr>{heads.map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold last:text-right">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

function PostingsByMonth({ jobs }) {
  const months = useMemo(() => {
    const counts = {};
    jobs.forEach((job) => {
      const d = new Date(job.createdAt || job.postedAt);
      if (isNaN(d)) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      counts[key] = (counts[key] || 0) + 1;
    });
    return Object.entries(counts).sort().slice(-12);
  }, [jobs]);
  if (!months.length) return <Empty title="Nothing to chart yet">Job postings are counted here by month.</Empty>;
  const max = Math.max(...months.map(([, n]) => n));
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="text-xl">Jobs posted by month</h2>
      <dl className="mt-5 space-y-3">
        {months.map(([key, count]) => (
          <div key={key} className="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-3">
            <dt className="text-sm text-soft">{new Date(`${key}-15`).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}</dt>
            <dd aria-hidden="true" className="h-6 rounded-sm bg-mark" style={{ width: `${(count / max) * 100}%` }} />
            <dd className="text-right font-semibold tabular-nums">{count}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function EditJob({ job, onClose, onSave }) {
  const [form, setForm] = useState({ title: job.title, company: job.company });
  const [state, setState] = useState('');
  const submit = (e) => {
    e.preventDefault();
    setState('busy');
    onSave(form).then(onClose).catch((err) => { console.error(err); setState('failed'); });
  };
  return (
    <Modal open onClose={onClose} title="Edit job" size="sm">
      <form onSubmit={submit} className="space-y-4">
        {state === 'failed' && <ErrorNote>The change wasn&apos;t saved. Please try again.</ErrorNote>}
        <Field label="Job title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
        <Field label="Company" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} required />
        <button disabled={state === 'busy'} className="btn btn-primary w-full">{state === 'busy' && <Spinner />} Save changes</button>
      </form>
    </Modal>
  );
}

export default function AdminDashboard() {
  const [section, setSection] = useState('users');
  const [users, setUsers] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [status, setStatus] = useState('loading');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('All');
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null); // { type, data }
  // Job edits only: a deleted record can't be restored through the API.
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    // An expired or invalid session goes back to the sign-in page.
    const id = axios.interceptors.response.use(undefined, (err) => {
      if (err.response?.status === 401) {
        localStorage.removeItem('adminToken');
        toast.error('Your admin session has ended. Sign in again.', { id: 'auth-toast' });
        navigate('/adl');
      }
      return Promise.reject(err);
    });
    Promise.all([axios.get(`${API}/api/admin/users`, auth()), axios.get(`${API}/api/jobs`)])
      .then(([usersRes, jobsRes]) => { setUsers(usersRes.data); setJobs(jobsRes.data); setStatus('ready'); })
      .catch((err) => { console.error(err); setStatus('failed'); });
    return () => axios.interceptors.response.eject(id);
  }, [navigate]);

  const saveJob = async (id, { title, company }) => {
    const { data } = await axios.put(`${API}/api/jobs/${id}`, { title, company });
    setJobs((prev) => prev.map((j) => (j._id === id ? data : j)));
  };

  const saveEdit = async (form) => {
    await saveJob(editing._id, form);
    setUndoStack((s) => [...s, { id: editing._id, before: { title: editing.title, company: editing.company }, after: form }]);
    setRedoStack([]);
    toast.success('Job updated');
  };

  const step = async (from, setFrom, setTo, side, message) => {
    const last = from[from.length - 1];
    try {
      await saveJob(last.id, last[side]);
      setFrom((s) => s.slice(0, -1));
      setTo((s) => [...s, last]);
      toast.success(message);
    } catch {
      toast.error("That change couldn't be saved. Please try again.");
    }
  };

  const confirmDelete = async () => {
    const { type, data } = deleting;
    if (type === 'user') {
      await axios.delete(`${API}/api/admin/users/${encodeURIComponent(data.email)}`, auth());
      setUsers((prev) => prev.filter((u) => u.email !== data.email));
      toast.success('User deleted');
    } else {
      await axios.delete(`${API}/api/admin/jobs/${data._id}`, auth());
      setJobs((prev) => prev.filter((j) => j._id !== data._id));
      const others = (s) => s.filter((e) => e.id !== data._id);
      setUndoStack(others);
      setRedoStack(others);
      toast.success('Job deleted');
    }
  };

  const shownUsers = users.filter((u) => (role === 'All' || role === u.type) && (has(u.name, search) || has(u.email, search)));
  const shownJobs = jobs.filter((j) => has(j.title, search) || has(j.company, search));

  return (
    <div className="page">
      <PageHeader title="Administration">
        <button onClick={() => step(undoStack, setUndoStack, setRedoStack, 'before', 'Edit undone')} disabled={!undoStack.length} className="btn btn-quiet"><FiCornerUpLeft aria-hidden="true" /> Undo edit</button>
        <button onClick={() => step(redoStack, setRedoStack, setUndoStack, 'after', 'Edit restored')} disabled={!redoStack.length} className="btn btn-quiet"><FiCornerUpRight aria-hidden="true" /> Redo</button>
        <button onClick={() => { localStorage.removeItem('adminToken'); navigate('/adl'); }} className="btn btn-quiet">Sign out</button>
      </PageHeader>

      <div role="tablist" aria-label="Admin sections" className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
        {[['users', `Users (${users.length})`], ['jobs', `Jobs (${jobs.length})`], ['analytics', 'Postings']].map(([id, label]) => (
          <button key={id} role="tab" aria-selected={section === id} onClick={() => { setSection(id); setSearch(''); }} className={`min-h-12 shrink-0 border-b-3 px-3 font-semibold ${section === id ? 'border-mark text-ink' : 'border-transparent text-soft hover:text-ink'}`}>{label}</button>
        ))}
      </div>

      {status === 'loading' ? <div className="card"><SkeletonRows rows={6} /></div>
        : status === 'failed' ? <Empty title="Records didn't load" action={<button onClick={() => window.location.reload()} className="btn btn-primary">Try again</button>}>We couldn&apos;t reach the server.</Empty>
        : section === 'analytics' ? <PostingsByMonth jobs={jobs} /> : (
          <>
            <div className="mb-4 flex flex-wrap gap-3">
              <input type="search" className="input sm:!w-80" aria-label="Search" placeholder={section === 'users' ? 'Name or email' : 'Title or company'} value={search} onChange={(e) => setSearch(e.target.value)} />
              {section === 'users' && (
                <select className="input !w-auto" aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="All">All roles</option><option value="Employer">Employers</option><option value="Job Seeker">Job seekers</option>
                </select>
              )}
            </div>
            {section === 'users' ? (
              shownUsers.length === 0 ? <Empty title="No users found">Try another name, email or role.</Empty> : (
                <Table heads={['Name', 'Email', 'Role', 'Actions']}>
                  {shownUsers.map((u) => (
                    <tr key={`${u.type}-${u.email}`}>
                      <td className="px-4 py-2 font-semibold">{u.name}</td>
                      <td className="px-4 py-2 text-soft">{u.email}</td>
                      <td className="whitespace-nowrap px-4 py-2">{u.type}</td>
                      <td className="px-4 py-1 text-right"><button onClick={() => setDeleting({ type: 'user', data: u })} className="btn-icon hover:!text-bad" aria-label={`Delete ${u.name}`}><FiTrash2 /></button></td>
                    </tr>
                  ))}
                </Table>
              )
            ) : shownJobs.length === 0 ? <Empty title="No jobs found">Try another title or company.</Empty> : (
              <Table heads={['Job title', 'Company', 'Actions']}>
                {shownJobs.map((j) => (
                  <tr key={j._id}>
                    <td className="px-4 py-2 font-semibold">{j.title}</td>
                    <td className="px-4 py-2 text-soft">{j.company}</td>
                    <td className="whitespace-nowrap px-4 py-1 text-right">
                      <button onClick={() => setEditing(j)} className="btn-icon" aria-label={`Edit ${j.title}`}><FiEdit2 /></button>
                      <button onClick={() => setDeleting({ type: 'job', data: j })} className="btn-icon hover:!text-bad" aria-label={`Delete ${j.title}`}><FiTrash2 /></button>
                    </td>
                  </tr>
                ))}
              </Table>
            )}
          </>
        )}

      {editing && <EditJob job={editing} onClose={() => setEditing(null)} onSave={saveEdit} />}
      <Confirm open={!!deleting} onClose={() => setDeleting(null)} title={`Delete this ${deleting?.type}?`} action="Delete" onConfirm={confirmDelete}>
        {deleting?.data.name || deleting?.data.title} will be deleted permanently. This can&apos;t be undone.
      </Confirm>
    </div>
  );
}
