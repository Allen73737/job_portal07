import { useEffect, useState } from 'react';

const KEY = 'savedJobs';
const read = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
};

/** Saved job ids, kept in this browser. */
export function useSavedJobs() {
  const [saved, setSaved] = useState(read);
  useEffect(() => {
    const sync = (e) => { if (e.key === KEY) setSaved(read()); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  const toggle = (id) => {
    const now = read();
    const next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
    localStorage.setItem(KEY, JSON.stringify(next));
    setSaved(next);
  };
  return [saved, toggle];
}
