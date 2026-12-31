import { onCLS, onFCP, onINP, onLCP, onTTFB } from 'web-vitals';

// Page speed on real devices. Sends the measurement and the page type, nothing about the person.
const queue = [];
const page = () => window.location.pathname.replace(/[0-9a-f]{24}/g, ':id').slice(0, 60);
const add = ({ name, value }) => queue.push({ name, value: Math.round(value * 1000) / 1000, page: landed, small: innerWidth < 640 });
const landed = page();

[onCLS, onFCP, onINP, onLCP, onTTFB].forEach((watch) => watch(add));
const send = () => {
  if (queue.length) navigator.sendBeacon(`${import.meta.env.VITE_API_URL}/api/vitals`, JSON.stringify(queue.splice(0)));
};
// Registered after web-vitals' own listeners, so its final numbers are in the queue by then
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') send(); });
