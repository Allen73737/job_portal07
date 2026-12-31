import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { tokenFor } from './session';

const API = import.meta.env.VITE_API_URL;
const EVENTS = ['application-updated', 'message', 'notification'];
const NOTHING = { items: [], notifications: 0, messages: 0 };

/** Runs the handler when the server reports something, e.g. useLiveEvent('message', reload). */
export function useLiveEvent(name, handler) {
  useEffect(() => {
    const run = (e) => handler(e.detail);
    window.addEventListener(`live:${name}`, run);
    return () => window.removeEventListener(`live:${name}`, run);
  });
}

/** Tells the header that a conversation was read. */
export const messagesRead = () => window.dispatchEvent(new CustomEvent('live:messages-read'));

/** One connection for the whole app: keeps the header counts fresh and passes events on to the open page. */
export function useLiveSession(role) {
  const [news, setNews] = useState(NOTHING);
  const signedIn = role === 'seeker' || role === 'employer';

  const refresh = useCallback(async () => {
    const [bell, mail] = await Promise.all([
      axios.get(`${API}/api/notifications`).catch(() => null),
      axios.get(`${API}/api/messages/unread`).catch(() => null),
    ]);
    setNews((prev) => ({
      items: bell?.data.items ?? prev.items,
      notifications: bell?.data.unread ?? prev.notifications,
      messages: mail?.data.unread ?? prev.messages,
    }));
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    let socket;
    let left = false;
    refresh();
    import('socket.io-client').then(({ io }) => {
      if (left) return;
      socket = io(API, { auth: { token: tokenFor(role) }, transports: ['websocket', 'polling'] });
      EVENTS.forEach((name) => socket.on(name, (detail) => window.dispatchEvent(new CustomEvent(`live:${name}`, { detail }))));
      socket.io.on('reconnect', refresh); // catch up on anything missed
    }).catch((err) => console.error(err));
    return () => {
      left = true;
      socket?.disconnect();
      setNews(NOTHING);
    };
  }, [role, signedIn, refresh]);

  useLiveEvent('notification', (item) => setNews((prev) => ({ ...prev, items: [item, ...prev.items].slice(0, 30), notifications: prev.notifications + 1 })));
  useLiveEvent('message', (m) => { if (m.from !== role) setNews((prev) => ({ ...prev, messages: prev.messages + 1 })); });
  useLiveEvent('messages-read', refresh);

  const markRead = () => {
    if (!news.notifications) return;
    setNews((prev) => ({ ...prev, notifications: 0 }));
    axios.put(`${API}/api/notifications/read`).catch((err) => console.error(err));
  };
  return { ...news, markRead };
}
