import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { FiBarChart2, FiBookmark, FiBriefcase, FiCalendar, FiFileText, FiGrid, FiLogOut, FiMail, FiMoon, FiPlusCircle, FiSearch, FiSend, FiSun, FiUser, FiUsers } from 'react-icons/fi';
import toast from 'react-hot-toast';
import AIHeadhunter from './components/Job/AIHeadhunter';
import { useScrollReveal } from './motion';
import Notifications, { Badge } from './components/Notifications';
import { useLiveEvent, useLiveSession } from './live';
import { currentRole, endSession } from './session';

const QuickSearch = lazy(() => import('./components/QuickSearch'));
const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);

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
    { to: '/employer/insights', label: 'Insights', short: 'Insights', icon: FiBarChart2 },
  ],
  admin: [],
};

export default function GlobalLayout({ children }) {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const role = currentRole(pathname);
  const items = NAV[role];
  const signedIn = role === 'seeker' || role === 'employer';

  const news = useLiveSession(role);
  const inbox = role === 'employer' ? '/employer/messages' : '/messages';
  useLiveEvent('notification', (item) => toast(item.text));
  useLiveEvent('message', (m) => { if (m.from !== role && pathname !== inbox) toast('You have a new message.', { id: 'new-message' }); });

  const mainRef = useRef(null);
  useScrollReveal(mainRef);

  // Refresh the current page: guarded ones then redirect to sign-in, public ones stay put.
  useEffect(() => {
    const onEnd = () => {
      toast.error('Your session has ended. Please sign in again.', { id: 'auth-toast' });
      navigate(window.location.pathname + window.location.search, { replace: true });
    };
    window.addEventListener('session-ended', onEnd);
    return () => window.removeEventListener('session-ended', onEnd);
  }, [navigate]);

  const [searching, setSearching] = useState(false);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key?.toLowerCase() !== 'k' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (!document.querySelector('dialog[open]')) setSearching(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleTheme = () => {
    document.documentElement.classList.toggle('dark', !dark);
    localStorage.setItem('theme', dark ? 'light' : 'dark');
    setDark(!dark);
  };

  const signOut = () => {
    endSession(role);
    sessionStorage.clear();
    navigate('/');
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="btn btn-primary fixed left-4 top-2 z-50 -translate-y-20 focus:translate-y-0">Skip to content</a>

      <header className="site-header sticky top-0 z-30 border-b border-line bg-paper">
        <span aria-hidden="true" className="read-bar absolute inset-x-0 -bottom-px h-0.5 bg-mark" />
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
          <Link to="/" className="mr-auto flex items-center gap-2.5 font-display text-xl font-bold" aria-label="JobPortal home">
            <span className="grid size-9 place-items-center rounded-lg bg-mark text-on-mark"><FiBriefcase aria-hidden="true" /></span>
            <span className={role === 'visitor' ? 'max-[419px]:hidden' : 'max-sm:hidden'}>JobPortal</span>
          </Link>

          <nav aria-label="Main" className={`h-full items-center gap-1 ${signedIn ? 'hidden lg:flex' : 'flex'}`}>
            {items.map(({ to, label }) => (
              <NavLink key={to} to={to} className={({ isActive }) => `flex h-full items-center border-y-3 border-t-transparent px-2 text-[0.95rem] font-medium transition-colors sm:px-3 ${isActive ? 'border-b-mark text-ink' : 'border-b-transparent text-soft hover:text-ink'}`}>
                {label}
              </NavLink>
            ))}
          </nav>

          <button onClick={() => setSearching(true)} className={`btn-icon ${signedIn ? '' : 'max-[419px]:hidden'}`} aria-label="Quick search" title={`Quick search (${isMac ? '⌘' : 'Ctrl+'}K)`}><FiSearch size={19} /></button>
          {signedIn && <>
            <Link to={inbox} className="btn-icon relative" aria-label={news.messages ? `Messages, ${news.messages} unread` : 'Messages'} title="Messages"><FiMail size={19} /><Badge count={news.messages} /></Link>
            <Notifications items={news.items} unread={news.notifications} onRead={news.markRead} />
          </>}
          <button onClick={toggleTheme} className="btn-icon" aria-label={dark ? 'Use light theme' : 'Use dark theme'}>
            {dark ? <FiSun size={19} /> : <FiMoon size={19} />}
          </button>
          {signedIn && <button onClick={signOut} className="btn-icon" aria-label="Sign out" title="Sign out"><FiLogOut size={19} /></button>}
        </div>
      </header>

      <main id="main" ref={mainRef} tabIndex={-1} className="flex-1 overflow-x-clip outline-none">
        {children}
      </main>

      <footer className={`border-t border-line text-sm text-soft ${signedIn ? 'max-lg:pb-20' : ''}`}>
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
        <nav aria-label="Quick navigation" className="site-tabs fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] lg:hidden">
          {items.map(({ to, short, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `flex min-h-16 flex-1 flex-col items-center justify-center gap-1 border-t-3 text-xs font-medium ${isActive ? 'border-mark text-ink' : 'border-transparent text-soft'}`}>
              <Icon size={20} aria-hidden="true" /> {short}
            </NavLink>
          ))}
        </nav>
      )}

      {searching && (
        <Suspense fallback={null}>
          <QuickSearch onClose={() => setSearching(false)} actions={[
            ...items,
            ...(signedIn ? [{ to: inbox, label: 'Messages', icon: FiMail }] : []),
            ...(role === 'seeker' ? [{ to: '/all-jobs?saved=1', label: 'Saved jobs', icon: FiBookmark }, { to: '/editprofile', label: 'Edit profile', icon: FiUser }] : []),
            { label: dark ? 'Use light theme' : 'Use dark theme', icon: dark ? FiSun : FiMoon, run: toggleTheme },
            ...(signedIn ? [{ label: 'Sign out', icon: FiLogOut, run: signOut }] : []),
          ]} />
        </Suspense>
      )}
      {role !== 'admin' && <AIHeadhunter key={role} role={role} aboveTabs={signedIn} />}
    </div>
  );
}
