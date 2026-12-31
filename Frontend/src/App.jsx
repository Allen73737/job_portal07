import { lazy, Suspense, useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Toaster } from 'react-hot-toast';
import { Route, Routes, useLocation } from 'react-router-dom';
import LandingPage from './components/SignIn/LandingPage';
import ProtectedRoute from './components/ProtectedRoute';
import GlobalLayout from './GlobalLayout';
import { SkeletonRows } from './components/ui';
import { prefersReducedMotion } from './motion';

// Each screen loads on demand, so a visitor never downloads the dashboards.
const JobPostPage = lazy(() => import('./components/Employer/JobPostPage'));
const Employerlogin = lazy(() => import('./components/SignIn/Employerlogin'));
const Jobseeker = lazy(() => import('./components/SignIn/Jobseeker'));
const Job = lazy(() => import('./components/Job/Job'));
const EmployerDashboard = lazy(() => import('./components/Employer/EmployerDashboard'));
const Profile = lazy(() => import('./components/Job/Profile'));
const EditProfile = lazy(() => import('./components/Job/EditProfile'));
const AppliedJobs = lazy(() => import('./components/Job/AppliedJobs'));
const AdminLogin = lazy(() => import('./components/Admin/Adminlogin'));
const ApplicantListPage = lazy(() => import('./components/Employer/Applicantlistpage'));
const AdminDashboard = lazy(() => import('./components/Admin/AdminDashboard'));
const AllJobs = lazy(() => import('./components/Job/AllJobs'));
const AIResumeStudio = lazy(() => import('./components/Resume/AIResumeStudio'));
const Insights = lazy(() => import('./components/Employer/Insights'));
const Messages = lazy(() => import('./components/Messages'));
const EmployerStatsPage = lazy(() => import('./components/Employer/EmployerStatsPage'));

const guard = (role, page) => <ProtectedRoute role={role}>{page}</ProtectedRoute>;

/** Keeps the old page up long enough for the browser to animate from it to the new one. */
function usePageTransition() {
  const location = useLocation();
  const [shown, setShown] = useState(location);
  const samePage = location.pathname === shown.pathname;

  useLayoutEffect(() => {
    if (samePage) return;
    const swap = () => {
      setShown(location);
      window.scrollTo(0, 0);
    };
    if (!document.startViewTransition || prefersReducedMotion()) return swap();
    // Rejects when a newer navigation overtakes this one, which is fine.
    document.startViewTransition(() => flushSync(swap)).ready.catch(() => {});
  }, [location, samePage]);

  return samePage ? location : shown;
}

function App() {
  const location = usePageTransition();
  return (
    <>
      <Toaster
        position="top-center"
        containerStyle={{ top: 76 }}
        toastOptions={{
          style: { background: 'var(--raised)', color: 'var(--ink)', border: '1px solid var(--line)', borderRadius: 10, fontWeight: 500, boxShadow: '0 10px 28px -8px rgb(0 0 0 / 0.3)' },
          success: { iconTheme: { primary: 'var(--good)', secondary: 'var(--raised)' } },
          error: { iconTheme: { primary: 'var(--bad)', secondary: 'var(--raised)' } },
        }}
      />
      <GlobalLayout>
        <Suspense fallback={<div className="page min-h-dvh"><SkeletonRows /></div>}>
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/all-jobs" element={<AllJobs />} />
            <Route path="/j" element={<Jobseeker />} />
            <Route path="/job" element={guard('seeker', <Job />)} />
            <Route path="/profile" element={guard('seeker', <Profile />)} />
            <Route path="/editprofile" element={guard('seeker', <EditProfile />)} />
            <Route path="/ap" element={guard('seeker', <AppliedJobs />)} />
            <Route path="/resume-studio" element={guard('seeker', <AIResumeStudio />)} />
            <Route path="/messages" element={guard('seeker', <Messages role="seeker" />)} />
            <Route path="/employer/insights" element={guard('employer', <Insights />)} />
            <Route path="/employer/messages" element={guard('employer', <Messages role="employer" />)} />
            <Route path="/e" element={<Employerlogin />} />
            <Route path="/d" element={guard('employer', <EmployerDashboard />)} />
            <Route path="/employer/stats/:type" element={guard('employer', <EmployerStatsPage />)} />
            <Route path="/applicant" element={guard('employer', <ApplicantListPage />)} />
            <Route path="/applicant/:jobId" element={guard('employer', <ApplicantListPage />)} />
            <Route path="/job-post" element={guard('employer', <JobPostPage />)} />
            <Route path="/job-post/:jobId" element={guard('employer', <JobPostPage />)} />
            <Route path="/adl" element={<AdminLogin />} />
            <Route path="/adb" element={guard('admin', <AdminDashboard />)} />
          </Routes>
        </Suspense>
      </GlobalLayout>
    </>
  );
}

export default App;
