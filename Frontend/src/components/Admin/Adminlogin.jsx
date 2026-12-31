import { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import AuthLayout from '../SignIn/AuthLayout';
import { startSession } from '../../session';
import { ErrorNote, Field, PasswordField, Spinner } from '../ui';

export default function AdminLogin() {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const bind = (name) => ({ name, value: formData[name], onChange: (e) => setFormData({ ...formData, [name]: e.target.value }) });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      // Trim and lowercase to catch accidental spaces or auto-capitalization.
      const { data } = await axios.post(`${import.meta.env.VITE_API_URL}/api/admin/login`, {
        email: formData.email.trim().toLowerCase(),
        password: formData.password.trim()
      });
      startSession('admin', data.token, data.token);
      navigate('/adb');
    } catch (err) {
      setError(err.response?.data?.error || "We couldn't reach the server. Check your connection and try again.");
      setLoading(false);
    }
  };

  return (
    <AuthLayout headline="Administration" text="Manage user accounts and job postings.">
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <h1 className="text-4xl">Admin sign in</h1>
          <p className="mt-2 text-soft">For JobPortal administrators only.</p>
        </div>
        <ErrorNote>{error}</ErrorNote>
        <Field label="Email" type="email" autoComplete="username" required {...bind('email')} />
        <PasswordField autoComplete="current-password" required {...bind('password')} />
        <button className="btn btn-primary w-full" disabled={loading}>{loading && <Spinner />} Sign in</button>
      </form>
    </AuthLayout>
  );
}
