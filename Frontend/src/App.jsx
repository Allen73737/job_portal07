import React from 'react';
import { Toaster } from 'react-hot-toast';
import './App.css'
import JobPostPage from './components/Employer/JobPostPage'
import { Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import Employerlogin from './components/SignIn/Employerlogin'
import Jobseeker from './components/SignIn/Jobseeker'
import Job from './components/Job/Job'
import LandingPage from './components/SignIn/LandingPage'
import EmployerDashboard from './components/Employer/EmployerDashboard';
import Profile from './components/Job/Profile';
import EditProfile from './components/Job/EditProfile';
import AppliedJobs from './components/Job/AppliedJobs';
import AdminLogin from './components/Admin/Adminlogin';
import ApplicantListPage from './components/Employer/Applicantlistpage';
import AdminDashboard from './components/Admin/AdminDashboard';
import ProtectedRoute from './components/ProtectedRoute';
import AllJobs from './components/Job/AllJobs';
import AIResumeStudio from './components/Resume/AIResumeStudio';
import EmployerStatsPage from './components/Employer/EmployerStatsPage';
import GlobalLayout from './GlobalLayout';

function App() {
  const location = useLocation();
  return (
    <>
      <Toaster 
        position="top-center" 
        toastOptions={{
          style: {
            background: 'rgba(15, 23, 42, 0.8)',
            color: '#fff',
            backdropFilter: 'blur(10px)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '16px',
            boxShadow: '0 20px 40px rgba(0,0,0,0.4)',
            padding: '16px 24px',
            fontSize: '16px',
            fontWeight: '600',
            zIndex: 999999
          },
          success: { iconTheme: { primary: '#10b981', secondary: '#fff' } },
          error: { iconTheme: { primary: '#ef4444', secondary: '#fff' } }
        }} 
      />
      <GlobalLayout>
        <div className="w-full h-full">
          <Routes location={location} key={location.pathname}>
            <Route path='/editprofile' element={<ProtectedRoute role="seeker"><EditProfile/></ProtectedRoute>}/>
            <Route path='/d' element={<ProtectedRoute role="employer"><EmployerDashboard/></ProtectedRoute>}/>
            <Route path='/employer/stats/:type' element={<ProtectedRoute role="employer"><EmployerStatsPage/></ProtectedRoute>} />
            <Route path='/applicant' element={<ProtectedRoute role="employer"><ApplicantListPage/></ProtectedRoute>}/>
            <Route path="/applicant/:jobId" element={<ProtectedRoute role="employer"><ApplicantListPage /></ProtectedRoute>} />
            <Route path='/ap' element={<ProtectedRoute role="seeker"><AppliedJobs/></ProtectedRoute>}/>
            <Route path='/all-jobs' element={<AllJobs/>}/>
            <Route path='/profile' element={<ProtectedRoute role="seeker"><Profile/></ProtectedRoute>}/>
            <Route path='/resume-studio' element={<ProtectedRoute role="seeker"><AIResumeStudio/></ProtectedRoute>}/>
            <Route path='/' element={<LandingPage/>}/>
            <Route path="/job-post" element={<ProtectedRoute role="employer"><JobPostPage/></ProtectedRoute>}/>
            <Route path="/e" element={<Employerlogin/>}/>
            <Route path="/j" element={<Jobseeker/>}/>  
            <Route path="/job" element={<ProtectedRoute role="seeker"><Job/></ProtectedRoute>} /> 
            <Route path="/job-post/:jobId" element={<ProtectedRoute role="employer"><JobPostPage /></ProtectedRoute>} />
            <Route path="/adl" element={<AdminLogin/>} /> 
            <Route path="/adb" element={<ProtectedRoute role="admin"><AdminDashboard/></ProtectedRoute>} /> 
          </Routes>   
        </div>
      </GlobalLayout>
    </>
  )
}

export default App
