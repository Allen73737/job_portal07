import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { FiCheck, FiEdit2, FiFileText, FiLinkedin, FiMapPin } from 'react-icons/fi';
import ResumeModal from './ResumeModal';
import { Field, SkeletonRows, Spinner } from '../ui';

/** What employers look for, and what is still missing. */
function ProfileStrength({ user }) {
  const parts = [
    ['Resume', user.resume?.fileName, 'a resume'],
    ['Photo', user.profilePhoto?.data, 'a photo'],
    ['Bio', (user.bio || '').trim().length >= 80, 'a bio of a few sentences'],
    ['Location', user.location, 'your location'],
    ['LinkedIn', user.linkedin, 'your LinkedIn'],
  ];
  const done = parts.filter(([, ok]) => ok).length;
  return (
    <section className="card p-5">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-xl">Profile strength</h2>
        <span className="font-semibold tabular-nums">{done} of {parts.length}</span>
      </div>
      <div className="mt-3 flex gap-1" aria-hidden="true">
        {parts.map(([label], i) => <span key={label} className={`h-2 flex-1 rounded-sm ${i < done ? 'bg-mark' : 'bg-sunken'}`} />)}
      </div>
      {done === parts.length ? <p className="mt-3 text-soft">Everything employers look for is here.</p> : (
        <ul className="mt-3 space-y-1">
          {parts.map(([label, ok, add]) => (
            <li key={label} className={`flex min-h-8 items-center gap-2 ${ok ? 'text-soft' : ''}`}>
              {ok ? <><FiCheck className="shrink-0 text-good" aria-label="Done" /> {label}</> : <Link to="/editprofile" className="link">Add {add}</Link>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function UserProfile() {
  const [user, setUser] = useState(null);
  const [resumeData, setResumeData] = useState(null);
  const [isOpening, setIsOpening] = useState(false);
  const [open, setOpen] = useState(false);
  const [insights, setInsights] = useState({ totalApps: 0, shortlists: 0, conversionRate: 0 });
  const [bullet, setBullet] = useState('');
  const [bulletResult, setBulletResult] = useState('');
  const [isImproving, setIsImproving] = useState(false);
  const [isGeneratingBio, setIsGeneratingBio] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const email = localStorage.getItem('email');
    axios.get(`${import.meta.env.VITE_API_URL}/api/seeker/profile?email=${email}`)
      .then((res) => {
        setUser(res.data);
      })
      .catch(() => {
        toast.error("Your profile didn't load. Please try again.");
        navigate('/');
      });

    axios.get(`${import.meta.env.VITE_API_URL}/api/applied-jobs?email=${email}`)
      .then((res) => {
        const totalApps = res.data.length;
        const shortlists = res.data.filter((j) => ['shortlisted', 'interview scheduled'].includes(j.status)).length;
        setInsights({ totalApps, shortlists, conversionRate: totalApps ? Math.round((shortlists / totalApps) * 100) : 0 });
      })
      .catch((err) => console.error(err));
  }, [navigate]);

  const resumeFileName = user?.resume?.fileName;
  // The file is only downloaded when someone wants to see it
  const viewResume = async () => {
    setIsOpening(true);
    try {
      if (!resumeData) {
        const { data } = await axios.get(`${import.meta.env.VITE_API_URL}/api/seeker/resume`, { responseType: 'arraybuffer' });
        setResumeData(new Uint8Array(data));
      }
      setOpen(true);
    } catch (err) {
      console.error(err);
      toast.error("Your resume didn't open. Please try again.");
    } finally {
      setIsOpening(false);
    }
  };

  const handleGenerateBio = async () => {
    setIsGeneratingBio(true);
    try {
      const safeProfile = { ...user };
      delete safeProfile.resume;
      delete safeProfile.profilePhoto;
      const { data } = await axios.post(`${import.meta.env.VITE_API_URL}/api/ai/bio`, { userProfile: safeProfile });

      const formData = new FormData();
      formData.append('bio', data.bio);
      ['email', 'name', 'age', 'location', 'linkedin'].forEach((key) => formData.append(key, user[key] ?? ''));
      await axios.put(`${import.meta.env.VITE_API_URL}/api/seeker/profile`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      // The saved record comes back with the photo in another encoding, so only take the bio.
      setUser((prev) => ({ ...prev, bio: data.bio }));
      toast.success('New bio saved');
    } catch {
      toast.error("We couldn't write a bio just now. Please try again.");
    } finally {
      setIsGeneratingBio(false);
    }
  };

  const improveBullet = async (e) => {
    e.preventDefault();
    if (!bullet.trim()) return;
    setIsImproving(true);
    try {
      const res = await axios.post(`${import.meta.env.VITE_API_URL}/api/ai/resume`, { bulletPoint: bullet });
      setBulletResult(res.data.analysis);
    } catch {
      toast.error("We couldn't review that line. Please try again.");
    } finally {
      setIsImproving(false);
    }
  };

  if (!user) return <div className="page"><SkeletonRows /></div>;

  return (
    <div className="page">
      <header className="flex flex-wrap items-center gap-5">
        <span className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-mark font-display text-4xl font-bold text-on-mark">
          {user.profilePhoto?.data
            ? <img src={`data:${user.profilePhoto.contentType};base64,${user.profilePhoto.data}`} alt="" className="size-full object-cover" />
            : (user.name || '?').charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="break-words text-3xl sm:text-4xl">{user.name}</h1>
          <p className="mt-1 break-words text-soft">{user.email}</p>
          <p className="mt-2 flex flex-wrap items-center gap-2">
            {user.location && <span className="tag"><FiMapPin aria-hidden="true" /> {user.location}</span>}
            {user.age && <span className="tag">{user.age} years old</span>}
            {user.linkedin && <a href={user.linkedin} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1.5 py-1 text-sm"><FiLinkedin aria-hidden="true" /> LinkedIn</a>}
          </p>
        </div>
        <Link to="/editprofile" className="btn btn-primary"><FiEdit2 aria-hidden="true" /> Edit profile</Link>
      </header>

      <div className="mt-10 grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-10">
          <section>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl">About</h2>
              <button onClick={handleGenerateBio} disabled={isGeneratingBio} className="btn btn-quiet">{isGeneratingBio && <Spinner />} {user.bio ? 'Rewrite with AI' : 'Write with AI'}</button>
            </div>
            <p className="mt-3 max-w-[70ch] whitespace-pre-wrap leading-relaxed text-soft">{user.bio || 'No bio yet. A few sentences about your work help employers place you.'}</p>
          </section>

          <section className="border-t border-line pt-8">
            <h2 className="text-2xl">Sharpen a resume line</h2>
            <p className="mt-1 text-soft">Paste one bullet point to get feedback and a stronger version.</p>
            <form onSubmit={improveBullet} className="mt-4 space-y-3">
              <Field label="Bullet point" as="textarea" rows={3} value={bullet} onChange={(e) => setBullet(e.target.value)} placeholder="Helped make the website faster and fixed some bugs." disabled={isImproving} />
              <button disabled={isImproving || !bullet.trim()} className="btn btn-primary">{isImproving && <Spinner />} Review this line</button>
            </form>
            {bulletResult && <p aria-live="polite" className="mt-5 max-w-[70ch] whitespace-pre-wrap rounded-xl bg-sunken p-5 leading-relaxed">{bulletResult}</p>}
          </section>
        </div>

        <aside className="space-y-6">
          <ProfileStrength user={user} />
          <section className="card p-5">
            <h2 className="text-xl">Resume</h2>
            {resumeFileName ? (
              <>
                <p className="mt-2 flex items-center gap-2 text-soft"><FiFileText className="shrink-0" aria-hidden="true" /> <span className="truncate">{resumeFileName}</span></p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button onClick={viewResume} disabled={isOpening} className="btn btn-quiet">{isOpening && <Spinner />} View</button>
                  <Link to="/resume-studio" className="btn btn-quiet">Improve</Link>
                </div>
              </>
            ) : (
              <>
                <p className="mt-2 text-soft">Employers can&apos;t see a resume from you yet.</p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Link to="/editprofile" className="btn btn-primary">Upload</Link>
                  <Link to="/resume-studio" className="btn btn-quiet">Build one</Link>
                </div>
              </>
            )}
          </section>

          <section className="card p-5">
            <h2 className="text-xl">Your activity</h2>
            <dl className="mt-3 divide-y divide-line">
              {[['Applications sent', insights.totalApps], ['Interviews and shortlists', insights.shortlists], ['Reached that stage', `${insights.conversionRate}%`]].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-2.5"><dt className="text-soft">{label}</dt><dd className="font-semibold tabular-nums">{value}</dd></div>
              ))}
            </dl>
          </section>
        </aside>
      </div>

      <ResumeModal open={open} onClose={() => setOpen(false)} resumeData={resumeData} resumeFileName={resumeFileName} />
    </div>
  );
}
