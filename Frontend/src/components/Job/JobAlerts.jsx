import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { FiBell, FiTrash2 } from 'react-icons/fi';
import { Modal, Spinner } from '../ui';
import { formatSalary } from '../../lib';

const API = `${import.meta.env.VITE_API_URL}/api/alerts`;

/** The signed-in person's alerts; empty for visitors. */
// eslint-disable-next-line react-refresh/only-export-components
export function useAlerts() {
  const [alerts, setAlerts] = useState([]);
  useEffect(() => {
    if (localStorage.getItem('email')) axios.get(API).then((res) => setAlerts(res.data)).catch((err) => console.error(err));
  }, []);
  const add = useCallback(async (filters) => {
    try {
      const { data } = await axios.post(API, filters);
      setAlerts((prev) => [data, ...prev.filter((a) => a._id !== data._id)]);
      toast.success("We'll tell you when a new job fits");
    } catch (err) {
      toast.error(err.response?.data?.error || "The alert wasn't saved. Please try again.");
    }
  }, []);
  const remove = useCallback(async ({ _id }) => {
    try {
      await axios.delete(`${API}/${_id}`);
      setAlerts((prev) => prev.filter((a) => a._id !== _id));
    } catch (err) {
      console.error(err);
      toast.error("The alert wasn't deleted. Please try again.");
    }
  }, []);
  return { alerts, add, remove };
}

const describe = ({ search, location, company, minSalary }) => [
  search ? `“${search}”` : company ? `Jobs at ${company}` : 'Any job',
  location && `in ${location}`,
  minSalary > 0 && `from ${formatSalary(minSalary)}`,
].filter(Boolean).join(' ');

export default function JobAlerts({ open, onClose, filters, alerts, add, remove }) {
  const [busy, setBusy] = useState(false);
  const active = filters.search || filters.location || filters.minSalary;
  const create = async () => { setBusy(true); await add(filters); setBusy(false); };
  return (
    <Modal open={open} onClose={onClose} title="Job alerts" sub="Get a notification when a new job fits" size="sm">
      {active ? (
        <div className="rounded-xl bg-sunken p-4">
          <p className="font-medium">{describe(filters)}</p>
          <button onClick={create} disabled={busy} className="btn btn-mark mt-3 w-full">{busy ? <Spinner /> : <FiBell aria-hidden="true" />} Alert me about these</button>
        </div>
      ) : <p className="text-soft">Search for a title, city or salary first, then come back here to save it as an alert.</p>}
      {alerts.length > 0 && (
        <>
          <h3 className="mt-6 text-lg">Your alerts</h3>
          <ul className="mt-2 divide-y divide-line border-y border-line">
            {alerts.map((alert) => (
              <li key={alert._id} className="flex items-center justify-between gap-3 py-1.5">
                <span className="min-w-0 break-words">{describe(alert)}</span>
                <button onClick={() => remove(alert)} className="btn-icon" aria-label={`Delete alert: ${describe(alert)}`}><FiTrash2 size={18} /></button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  );
}
