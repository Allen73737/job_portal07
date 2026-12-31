import { useState } from 'react';
import toast from 'react-hot-toast';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import AuthLayout from './AuthLayout';
import { startSession } from '../../session';
import { ErrorNote, Field, PasswordField, Spinner } from '../ui';

const BLANK = { email: '', password: '', company: '' };

export default function Employer() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [formData, setFormData] = useState(BLANK);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const toggleMode = () => {
    setIsSignUp(!isSignUp);
    setFormData(BLANK);
    setError('');
  };
  const bind = (name) => ({ name, value: formData[name], onChange: (e) => setFormData({ ...formData, [name]: e.target.value }) });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await axios.post(`${import.meta.env.VITE_API_URL}/api/employer/${isSignUp ? 'register' : 'login'}`, formData);
      startSession('employer', JSON.stringify(data.employer), data.token);
      toast.success(data.message);
      navigate('/d');
    } catch (err) {
      setError(err.response?.data?.error || "We couldn't reach the server. Check your connection and try again.");
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      headline="Post the role. Meet the people."
      text="Applicants, resumes and interviews in one list."
      image="https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&q=70&w=1000"
    >
      <form key={isSignUp} onSubmit={handleSubmit} className="space-y-5">
        <div>
          <h1 className="text-4xl">{isSignUp ? 'Create an employer account' : 'Employer sign in'}</h1>
          <p className="mt-2 text-soft">
            {isSignUp ? 'Already registered? ' : 'New to JobPortal? '}
            <button type="button" onClick={toggleMode} className="link">{isSignUp ? 'Sign in' : 'Create an account'}</button>
          </p>
        </div>
        <ErrorNote>{error}</ErrorNote>
        {isSignUp && <Field label="Company name" autoComplete="organization" required {...bind('company')} />}
        <Field label="Work email" type="email" autoComplete="email" required {...bind('email')} />
        <PasswordField autoComplete={isSignUp ? 'new-password' : 'current-password'} required {...bind('password')} />
        <button className="btn btn-primary w-full" disabled={loading}>{loading && <Spinner />} {isSignUp ? 'Create account' : 'Sign in'}</button>
      </form>
    </AuthLayout>
  );
}
