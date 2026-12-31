import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { FiBriefcase, FiCalendar, FiFileText, FiGrid, FiLogOut, FiMoon, FiPlusCircle, FiSearch, FiSend, FiSun, FiUser, FiUsers } from 'react-icons/fi';
import AIHeadhunter from './components/Job/AIHeadhunter';

const NAV = {
  visitor: [
    { to: '/all-jobs', label: 'Find jobs' },
    { to: '/j', label: 'Sign in' },
    { to: '/e', label: 'Employers' },
  ],
  seeker: [
    { to: '/job', label: 'Dashboard', short: 'Home', icon: FiGrid },
    { to: '/all-jobs', label: 'Find jobs', short: 'Jobs', icon: FiSearch },
    { to: '/ap', label: 'Applications', short: 'Applied', icon: FiSend },
    { to: '/resume-studio', label: 'Resume studio', short: 'Resume', icon: FiFileText },
    { to: '/profile', label: 'Profile', short: 'Profile', icon: FiUser },
  ],
  employer: [
    { to: '/d', label: 'Dashboard', short: 'Home', icon: FiGrid },
    { to: '/job-post', label: 'Post a job', short: 'Post', icon: FiPlusCircle },
    { to: '/employer/stats/applications', label: 'Applicants', short: 'Applicants', icon: FiUsers },
    { to: '/employer/stats/interviews', label: 'Interviews', short: 'Interviews', icon: FiCalendar },
  ],
  admin: [],
};

const SEEKER_PATHS = ['job', 'ap', 'resume-studio', 'profile', 'editprofile'];
const EMPLOYER_PATHS = ['d', 'job-post', 'applicant', 'employer'];

function currentRole(pathname) {
  const section = pathname.split('/')[1];
  const seeker = localStorage.getItem('email');
  const employer = localStorage.getItem('employer');
  if (section === 'adb' || section === 'adl') return 'admin';
  if (employer && EMPLOYER_PATHS.includes(section)) return 'employer';
  if (seeker && SEEKER_PATHS.includes(section)) return 'seeker';
  return seeker ? 'seeker' : employer ? 'employer' : 'visitor';
}

export default function GlobalLayout({ children }) {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const role = currentRole(pathname);
  const items = NAV[role];
  const signedIn = role === 'seeker' || role === 'employer';

  useEffect(() => window.scrollTo(0, 0), [pathname]);

  const toggleTheme = () => {
    document.documentElement.classList.toggle('dark', !dark);
    localStorage.setItem('theme', dark ? 'light' : 'dark');
    setDark(!dark);
  };

  const signOut = () => {
    localStorage.removeItem(role === 'seeker' ? 'email' : 'employer');
    sessionStorage.clear();
    navigate('/');
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="btn btn-primary fixed left-4 top-2 z-50 -translate-y-20 focus:translate-y-0">Skip to content</a>

      <header className="sticky top-0 z-30 border-b border-line bg-paper">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
          <Link to="/" className="mr-auto flex items-center gap-2.5 font-display text-xl font-bold" aria-label="JobPortal home">
            <span className="grid size-9 place-items-center rounded-lg bg-mark text-on-mark"><FiBriefcase aria-hidden="true" /></span>
            <span className={role === 'visitor' ? 'max-[419px]:hidden' : ''}>JobPortal</span>
          </Link>

          <nav aria-label="Main" className={`h-full items-center gap-1 ${signedIn ? 'hidden md:flex' : 'flex'}`}>
            {items.map(({ to, label }) => (
              <NavLink key={to} to={to} className={({ isActive }) => `flex h-full items-center border-y-3 border-t-transparent px-2 text-[0.95rem] font-medium transition-colors sm:px-3 ${isActive ? 'border-b-mark text-ink' : 'border-b-transparent text-soft hover:text-ink'}`}>
                {label}
              </NavLink>
            ))}
          </nav>

          <button onClick={toggleTheme} className="btn-icon" aria-label={dark ? 'Use light theme' : 'Use dark theme'}>
            {dark ? <FiSun size={19} /> : <FiMoon size={19} />}
          </button>
          {signedIn && <button onClick={signOut} className="btn-icon" aria-label="Sign out" title="Sign out"><FiLogOut size={19} /></button>}
        </div>
      </header>

      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <div key={pathname} className="page-in">{children}</div>
      </main>

      <footer className={`border-t border-line text-sm text-soft ${signedIn ? 'max-md:pb-20' : ''}`}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 py-6 sm:px-6">
          <p>&copy; {new Date().getFullYear()} JobPortal</p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            {[['/all-jobs', 'Find jobs'], ['/j', 'Job seekers'], ['/e', 'Employers'], ['/adl', 'Admin']].map(([to, label]) => (
              <Link key={to} to={to} className="py-1 hover:text-ink">{label}</Link>
            ))}
          </nav>
        </div>
      </footer>

      {signedIn && (
        <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] md:hidden">
          {items.map(({ to, short, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `flex min-h-16 flex-1 flex-col items-center justify-center gap-1 border-t-3 text-xs font-medium ${isActive ? 'border-mark text-ink' : 'border-transparent text-soft'}`}>
              <Icon size={20} aria-hidden="true" /> {short}
            </NavLink>
          ))}
        </nav>
      )}

      {role !== 'admin' && <AIHeadhunter aboveTabs={signedIn} />}
    </div>
  );
}
