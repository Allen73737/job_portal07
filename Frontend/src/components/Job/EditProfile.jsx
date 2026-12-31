import { useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { FiCamera, FiUpload } from 'react-icons/fi';
import { ErrorNote, Field, PageHeader, SkeletonRows, Spinner } from '../ui';
import { shrinkPhoto } from '../../lib';

const FIELDS = ['email', 'name', 'age', 'location', 'linkedin', 'bio'];

export default function EditProfile() {
  const [profile, setProfile] = useState(null);
  const [resumeFile, setResumeFile] = useState(null);
  const [photoFile, setPhotoFile] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();
  const userEmail = localStorage.getItem('email');

  useEffect(() => {
    axios.get(`${import.meta.env.VITE_API_URL}/api/seeker/profile?email=${userEmail}`)
      .then(({ data }) => {
        setProfile(data);
        if (data.profilePhoto?.data) setPhoto(`data:${data.profilePhoto.contentType};base64,${data.profilePhoto.data}`);
      })
      .catch(() => setError("Your profile didn't load. Refresh the page to try again."));
  }, [userEmail]);

  const bind = (name) => ({ name, value: profile[name] ?? '', onChange: (e) => setProfile({ ...profile, [name]: e.target.value }) });

  const handleResumeChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.type !== 'application/pdf') return toast.error('Resumes need to be PDF files.');
    setResumeFile(file);
  };

  const handlePhotoChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Choose an image file for your photo.');
    try {
      const small = await shrinkPhoto(file);
      setPhotoFile(small);
      setPhoto(URL.createObjectURL(small));
    } catch (err) {
      console.error(err);
      toast.error("That image can't be opened. Try a JPG or PNG.");
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');
    const formData = new FormData();
    FIELDS.forEach((key) => formData.append(key, profile[key] ?? ''));
    if (resumeFile) formData.append('resume', resumeFile);
    if (photoFile) formData.append('profilePhoto', photoFile);
    try {
      await axios.put(`${import.meta.env.VITE_API_URL}/api/seeker/profile`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Profile saved');
      navigate('/profile');
    } catch {
      setError("Your changes weren't saved. Please try again.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="page !max-w-3xl">
      <PageHeader title="Edit profile" back="/profile" />
      <ErrorNote>{error}</ErrorNote>
      {!profile ? !error && <SkeletonRows /> : (
        <form onSubmit={handleUpdate} className="mt-4 space-y-6">
          <label className="flex w-fit cursor-pointer items-center gap-4 rounded-xl focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-ink">
            <span className="grid size-20 place-items-center overflow-hidden rounded-xl bg-mark font-display text-3xl font-bold text-on-mark">
              {photo ? <img src={photo} alt="" className="size-full object-cover" /> : (profile.name || '?').charAt(0).toUpperCase()}
            </span>
            <span className="btn btn-quiet"><FiCamera aria-hidden="true" /> {photo ? 'Change photo' : 'Add a photo'}</span>
            <input type="file" accept="image/*" className="sr-only" onChange={handlePhotoChange} />
          </label>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Full name" autoComplete="name" required {...bind('name')} />
            <Field label="Email" type="email" disabled hint="Your email can't be changed." {...bind('email')} />
            <Field label="Age" type="number" min="14" max="100" {...bind('age')} />
            <Field label="Location" placeholder="City, country" {...bind('location')} />
            <Field label="LinkedIn" type="url" placeholder="https://linkedin.com/in/you" className="sm:col-span-2" {...bind('linkedin')} />
            <Field label="Bio" as="textarea" rows={5} className="sm:col-span-2" {...bind('bio')} />
          </div>

          <label className="flex cursor-pointer items-center gap-4 rounded-xl border border-dashed border-soft p-5 transition-colors focus-within:outline-2 focus-within:outline-ink hover:bg-sunken">
            <FiUpload size={20} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block truncate font-semibold">{resumeFile?.name || 'Replace your resume'}</span>
              <span className="text-sm text-soft">{resumeFile ? 'Uploads when you save' : `PDF only.${profile.resume?.fileName ? ` Current file: ${profile.resume.fileName}` : ''}`}</span>
            </span>
            <input type="file" accept="application/pdf" className="sr-only" onChange={handleResumeChange} />
          </label>

          <div className="flex justify-end gap-2 border-t border-line pt-5">
            <button type="button" onClick={() => navigate('/profile')} disabled={isSubmitting} className="btn btn-quiet">Cancel</button>
            <button disabled={isSubmitting} className="btn btn-primary">{isSubmitting && <Spinner />} Save changes</button>
          </div>
        </form>
      )}
    </div>
  );
}
