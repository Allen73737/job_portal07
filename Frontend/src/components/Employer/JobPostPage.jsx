import { useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useNavigate, useParams } from 'react-router-dom';
import { FiEdit3 } from 'react-icons/fi';
import { ErrorNote, Field, Modal, PageHeader, Spinner } from '../ui';

const TYPES = ['Full Time', 'Part Time', 'Internship', 'Contract', 'Remote'];

export default function JobPostPage() {
  const { jobId } = useParams();
  const isEdit = Boolean(jobId);
  const [employer] = useState(() => JSON.parse(localStorage.getItem('employer')));
  const [form, setForm] = useState({ title: '', company: isEdit ? '' : employer.company || '', location: '', type: 'Full Time', salary: '', deadline: '', description: '' });
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiForm, setAiForm] = useState({ skills: '', experience: '' });
  const [errorMsg, setErrorMsg] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (!isEdit) return;
    axios.get(`${import.meta.env.VITE_API_URL}/api/jobs/${jobId}`)
      .then((res) => setForm(res.data))
      .catch((err) => {
        console.error('Error loading job:', err);
        setErrorMsg("This job didn't load. Go back and open it again before editing.");
      });
  }, [jobId, isEdit]);

  const bind = (name) => ({ name, value: form[name] ?? '', onChange: (e) => { setForm((prev) => ({ ...prev, [name]: e.target.value })); setErrorMsg(''); } });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (step === 1) return setStep(2);
    setLoading(true);
    try {
      if (isEdit) await axios.put(`${import.meta.env.VITE_API_URL}/api/jobs/${jobId}`, form);
      else await axios.post(`${import.meta.env.VITE_API_URL}/api/jobs`, { ...form, postedBy: employer.email });
      toast.success(isEdit ? 'Job updated' : 'Job posted');
      navigate('/d');
    } catch {
      setErrorMsg("The job wasn't saved. Please try again.");
      setLoading(false);
    }
  };

  const generateJobDescription = async (e) => {
    e.preventDefault();
    setGenerating(true);
    setErrorMsg('');
    setShowAiModal(false);
    try {
      const prompt = `Write a professional, compelling, ATS-friendly job description for the role of "${form.title}" at "${form.company}". 
Job Type: ${form.type}. 
Required Skills: ${aiForm.skills || 'Not specified'}. 
Experience Level: ${aiForm.experience || 'Not specified'}.

Include strictly professional sections for:
1. About the Role
2. Key Responsibilities
3. Qualifications & Skills
4. Benefits & Perks
Do not include any conversational filler. Keep it well-formatted with markdown or bullet points.`;
      const res = await axios.post(`${import.meta.env.VITE_API_URL}/api/ai/chat`, {
        messages: [{ role: 'user', content: prompt }],
        systemPrompt: 'You are an expert technical recruiter and copywriter. Generate only the job description content without any conversational filler.'
      });
      setForm((prev) => ({ ...prev, description: res.data.reply }));
    } catch {
      setErrorMsg("We couldn't draft a description. Please try again, or write your own.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="page !max-w-3xl">
      <PageHeader title={isEdit ? 'Edit job' : 'Post a job'} back="/d" />
      <p className="text-sm font-medium" aria-live="polite">Step {step} of 2: {step === 1 ? 'The basics' : 'Pay and description'}</p>
      <div className="mb-8 mt-2 grid grid-cols-2 gap-1.5" aria-hidden="true">
        {[1, 2].map((n) => <span key={n} className={`h-1.5 rounded-full transition-colors ${n <= step ? 'bg-mark' : 'bg-sunken'}`} />)}
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <ErrorNote>{errorMsg}</ErrorNote>
        {step === 1 ? (
          <>
            <Field label="Job title" placeholder="Senior frontend engineer" required {...bind('title')} />
            <Field label="Company" required {...bind('company')} />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Location" placeholder="Bengaluru, or Remote" required {...bind('location')} />
              <Field label="Job type" as="select" {...bind('type')}>{TYPES.map((t) => <option key={t}>{t}</option>)}</Field>
            </div>
          </>
        ) : (
          <>
            <Field label="Salary" placeholder="12,00,000 a year" hint="Shown in rupees unless you include another currency." required {...bind('salary')} />
            <Field label="Last day to apply (optional)" type="date" hint="The job closes by itself after this day." {...bind('deadline')} />
            <Field label="Description" as="textarea" rows={14} hint="Markdown headings and lists are supported." disabled={generating} required {...bind('description')} />
            <button type="button" onClick={() => setShowAiModal(true)} disabled={generating} className="btn btn-quiet">
              {generating ? <Spinner /> : <FiEdit3 aria-hidden="true" />} {generating ? 'Drafting' : 'Draft it with AI'}
            </button>
          </>
        )}
        <div className="flex justify-end gap-2 border-t border-line pt-5">
          {step === 2 && <button type="button" onClick={() => { setErrorMsg(''); setStep(1); }} className="btn btn-quiet">Back</button>}
          <button disabled={loading || generating} className="btn btn-primary">{loading && <Spinner />} {step === 1 ? 'Continue' : isEdit ? 'Save changes' : 'Post job'}</button>
        </div>
      </form>

      <Modal open={showAiModal} onClose={() => setShowAiModal(false)} title="Draft a description" sub={form.description ? 'This replaces the description you have now.' : 'Add a little detail for a closer first draft.'} size="sm">
        <form onSubmit={generateJobDescription} className="space-y-5">
          <Field label="Skills needed" placeholder="React, Node.js, AWS" value={aiForm.skills} onChange={(e) => setAiForm({ ...aiForm, skills: e.target.value })} />
          <Field label="Experience" placeholder="3 to 5 years" value={aiForm.experience} onChange={(e) => setAiForm({ ...aiForm, experience: e.target.value })} />
          <button className="btn btn-primary w-full">Write draft</button>
        </form>
      </Modal>
    </div>
  );
}
