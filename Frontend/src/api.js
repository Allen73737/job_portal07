import axios from 'axios';
import { currentRole, tokenFor } from './session';

axios.defaults.timeout = 60000; // long enough for a server that has to wake up first

// Parts of a page that ask for the same thing at the same moment share one request.
const inFlight = new Map();
const get = axios.get.bind(axios);
axios.get = (url, config = {}) => {
  if (config.signal) return get(url, config); // one caller cancelling must not affect another
  const role = currentRole(window.location.pathname);
  const key = JSON.stringify([url, config.params, config.responseType, role !== 'visitor' && tokenFor(role)]);
  if (!inFlight.has(key)) inFlight.set(key, get(url, config).finally(() => inFlight.delete(key)));
  return inFlight.get(key);
};

/** Sends a chat and calls onText with the reply so far, as it is written. Resolves with the full reply. */
export async function streamChat(messages, systemPrompt, onText) {
  const res = await fetch(`${import.meta.env.VITE_API_URL}/api/ai/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: messages.map(({ role, content }) => ({ role, content })), systemPrompt }),
    signal: AbortSignal.timeout(90000),
  });
  if (!res.ok) throw new Error(`Chat failed: ${res.status}`);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += value;
    onText(text);
  }
  if (!text) throw new Error('Empty reply');
  return text;
}
