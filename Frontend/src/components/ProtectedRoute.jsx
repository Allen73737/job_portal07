import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';

const GATES = {
  seeker: { key: 'email', login: '/j', message: 'Sign in to continue.' },
  employer: { key: 'employer', login: '/e', message: 'Sign in with an employer account to continue.' },
  admin: { key: 'adminToken', login: '/adl', message: 'Sign in as an administrator to continue.' },
};

function Redirect({ gate }) {
  const location = useLocation();
  useEffect(() => { toast.error(gate.message, { id: 'auth-toast' }); }, [gate]);
  return <Navigate to={gate.login} state={{ from: location }} replace />;
}

export default function ProtectedRoute({ children, role }) {
  const gate = GATES[role];
  return localStorage.getItem(gate.key) ? children : <Redirect gate={gate} />;
}
