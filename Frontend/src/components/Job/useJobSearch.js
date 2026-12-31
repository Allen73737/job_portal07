import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';

const JOBS = `${import.meta.env.VITE_API_URL}/api/jobs`;

/** Search results a page at a time. The current list stays up while the next one loads. */
export function useJobSearch(filters) {
  const query = JSON.stringify(filters);
  const [state, setState] = useState({ items: [], total: 0, pages: 0, page: 0, status: 'loading' });
  const request = useRef(null);

  const load = useCallback(async (page) => {
    request.current?.abort();
    const { signal } = (request.current = new AbortController());
    setState((prev) => ({ ...prev, status: prev.page ? (page > 1 ? 'more' : 'refreshing') : 'loading' }));
    try {
      const { data } = await axios.get(JOBS, { signal, params: { ...JSON.parse(query), page } });
      setState((prev) => ({
        ...data, status: 'ready',
        // A job posted meanwhile can push one onto the next page as well
        items: page > 1 ? [...prev.items, ...data.items.filter((j) => !prev.items.some((p) => p._id === j._id))] : data.items,
      }));
    } catch (err) {
      if (signal.aborted) return;
      console.error(err);
      setState((prev) => ({ ...prev, status: 'failed' }));
    }
  }, [query]);

  useEffect(() => {
    load(1);
    return () => request.current?.abort();
  }, [load]);

  return { ...state, more: () => load(state.page + 1), retry: () => load(1) };
}

/** A whole job, its description included, and others like it. */
export function useJobDetail(id) {
  const [found, setFound] = useState({});
  const [similar, setSimilar] = useState({});
  useEffect(() => {
    if (!id) return;
    axios.get(`${JOBS}/${id}`).then(({ data }) => setFound((prev) => ({ ...prev, [id]: data }))).catch((err) => { console.error(err); setFound((prev) => ({ ...prev, [id]: prev[id] || 'missing' })); });
    axios.get(`${JOBS}/${id}/similar`).then(({ data }) => setSimilar((prev) => ({ ...prev, [id]: data }))).catch(() => {});
  }, [id]);
  return { detail: found[id], similar: similar[id] || [] };
}
