import { useState } from 'react';
import { FiUpload } from 'react-icons/fi';
import toast from 'react-hot-toast';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import AuthLayout from './AuthLayout';
import { startSession } from '../../session';
import { ErrorNote, Field, PasswordField, Spinner } from '../ui';

const STEPS = ['About you', 'Your background', 'Sign-in details'];
const BLANK = { name: '', email: '', password: '', age: '', location: '', linkedin: '', bio: '', resume: null };

export default function JobSeekerLogin() {
  const [mode, setMode] = useState('login');
  const [step, setStep] = useState(0);
  const [formData, setFormData] = useState(BLANK);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    setFormData((prev) => ({ ...prev, [name]: files ? files[0] : value }));
  };
  const bind = (name) => ({ name, value: formData[name], onChange: handleChange });

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await axios.post(`${import.meta.env.VITE_API_URL}/api/seeker/login`, { email: formData.email, password: formData.password });
      startSession('seeker', data.email, data.token);
      toast.success('Signed in');
      navigate('/job');
    } catch (err) {
      setError(err.response?.data?.error || "We couldn't reach the server. Check your connection and try again.");
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (step < 2) return setStep(step + 1);
    setLoading(true);
    setError('');
    try {
      const form = new FormData();
      Object.keys(formData).forEach((key) => { if (formData[key]) form.append(key, formData[key]); });
      const { data } = await axios.post(`${import.meta.env.VITE_API_URL}/api/seeker/register`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
      startSession('seeker', data.email, data.token);
      toast.success('Account created');
      navigate('/job');
    } catch (err) {
      setError(err.response?.data?.error || "We couldn't create your account. Please try again.");
      setLoading(false);
    }
  };

  const switchMode = (next) => {
    setMode(next);
    setStep(0);
    setError('');
    setFormData(BLANK);
  };

  return (
    <AuthLayout
      headline="One profile for every application."
      text="Apply in a click, then watch each application move."
      image="https://images.unsplash.com/photo-1573164713988-8665fc963095?auto=format&fit=crop&q=70&w=1000"
    >
      {mode === 'login' ? (
        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <h1 className="text-4xl">Sign in</h1>
            <p className="mt-2 text-soft">New here? <button type="button" onClick={() => switchMode('register')} className="link">Create an account</button></p>
          </div>
          <ErrorNote>{error}</ErrorNote>
          <Field label="Email" type="email" autoComplete="email" required {...bind('email')} />
          <PasswordField autoComplete="current-password" required {...bind('password')} />
          <button className="btn btn-primary w-full" disabled={loading}>{loading && <Spinner />} Sign in</button>
        </form>
      ) : (
        <form onSubmit={handleRegister} className="space-y-5">
          <div>
            <h1 className="text-4xl">Create your account</h1>
            <p className="mt-2 text-soft">Already registered? <button type="button" onClick={() => switchMode('login')} className="link">Sign in</button></p>
          </div>
          <div>
            <p className="text-sm font-medium" aria-live="polite">Step {step + 1} of 3: {STEPS[step]}</p>
            <div className="mt-2 grid grid-cols-3 gap-1.5" aria-hidden="true">
              {STEPS.map((s, i) => <span key={s} className={`h-1.5 rounded-full transition-colors ${i <= step ? 'bg-mark' : 'bg-sunken'}`} />)}
            </div>
          </div>
          <ErrorNote>{error}</ErrorNote>
          {step === 0 && (
            <>
              <Field label="Full name" autoComplete="name" required {...bind('name')} />
              <div className="grid grid-cols-[1fr_2fr] gap-4">
                <Field label="Age" type="number" min="14" max="100" required {...bind('age')} />
                <Field label="City, country" required {...bind('location')} />
              </div>
            </>
          )}
          {step === 1 && (
            <>
              <Field label="LinkedIn (optional)" placeholder="https://linkedin.com/in/you" {...bind('linkedin')} />
              <Field label="Short bio (optional)" as="textarea" rows={4} hint="A sentence or two on what you do best." {...bind('bio')} />
              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-soft p-4 focus-within:outline-2 focus-within:outline-ink hover:bg-sunken">
                <FiUpload size={20} aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{formData.resume?.name || 'Add your resume'}</span>
                  <span className="text-sm text-soft">PDF, DOC or DOCX</span>
                </span>
                <input type="file" name="resume" accept=".pdf,.doc,.docx" onChange={handleChange} required={!formData.resume} className="sr-only" />
              </label>
            </>
          )}
          {step === 2 && (
            <>
              <Field label="Email" type="email" autoComplete="email" required {...bind('email')} />
              <PasswordField autoComplete="new-password" required {...bind('password')} />
            </>
          )}
          <div className="flex gap-3">
            {step > 0 && <button type="button" onClick={() => setStep(step - 1)} className="btn btn-quiet">Back</button>}
            <button className="btn btn-primary flex-1" disabled={loading}>{loading && <Spinner />} {step < 2 ? 'Continue' : 'Create account'}</button>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
