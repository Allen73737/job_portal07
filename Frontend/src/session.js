import axios from 'axios';

const API = import.meta.env.VITE_API_URL;
const ROLES = {
  seeker: { user: 'email', token: 'seekerToken' },
  employer: { user: 'employer', token: 'employerToken' },
  admin: { user: 'adminToken', token: 'adminToken' },
};
const SEEKER_PATHS = ['messages', 'job', 'ap', 'resume-studio', 'profile', 'editprofile'];
const EMPLOYER_PATHS = ['d', 'job-post', 'applicant', 'employer'];

// Accounts signed in before sessions existed have no token and must sign in once more.
Object.values(ROLES).forEach(({ user, token }) => {
  if (!localStorage.getItem(token)) localStorage.removeItem(user);
});

/** One browser can hold several sign-ins, so the page decides which one is in use. */
export function currentRole(pathname) {
  const section = pathname.split('/')[1];
  const seeker = localStorage.getItem('email');
  const employer = localStorage.getItem('employer');
  if (section === 'adb' || section === 'adl') return 'admin';
  if (employer && EMPLOYER_PATHS.includes(section)) return 'employer';
  if (seeker && SEEKER_PATHS.includes(section)) return 'seeker';
  return seeker ? 'seeker' : employer ? 'employer' : 'visitor';
}

export function startSession(role, user, token) {
  localStorage.setItem(ROLES[role].user, user);
  localStorage.setItem(ROLES[role].token, token);
}

export function endSession(role) {
  localStorage.removeItem(ROLES[role].user);
  localStorage.removeItem(ROLES[role].token);
}

export const tokenFor = (role) => localStorage.getItem(ROLES[role].token);

axios.interceptors.request.use((config) => {
  const role = currentRole(window.location.pathname);
  const token = ROLES[role] && localStorage.getItem(ROLES[role].token);
  if (token && config.url.startsWith(`${API}/api/`) && !/\/(login|register)$/.test(config.url)) {
    config.headers.Authorization = `Bearer ${token}`;
    config.session = { role, token };
  }
  return config;
});

axios.interceptors.response.use(undefined, (err) => {
  const session = err.config?.session;
  // Several requests can fail together, or after a fresh sign-in: end only the session that was refused.
  if (err.response?.status === 401 && session && localStorage.getItem(ROLES[session.role].token) === session.token) {
    endSession(session.role);
    window.dispatchEvent(new Event('session-ended'));
  }
  return Promise.reject(err);
});
