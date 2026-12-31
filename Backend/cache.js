const { createClient } = require("redis");

/**
 * Small cache for answers many people ask for. Uses Redis when REDIS_URL is set, so every
 * server instance shares it, and this process's memory otherwise. A cache problem never fails a request.
 */
const MAX_ENTRIES = 500;
const memory = new Map(); // key -> { value, expires }
const loading = new Map(); // key -> promise, so a burst of the same question is answered once
const versions = new Map();

let redis = null;
if (process.env.REDIS_URL) {
  redis = createClient({ url: process.env.REDIS_URL });
  redis.on("error", (err) => console.error("Redis:", err.message));
  redis.connect().catch(() => {}); // it keeps retrying, and errors are logged above
}
const viaRedis = async (run) => {
  if (!redis?.isReady) return undefined;
  try {
    return await run(redis);
  } catch (err) {
    console.error("Redis:", err.message);
    return undefined;
  }
};

const version = async (group) => (await viaRedis((r) => r.get(`v:${group}`))) ?? versions.get(group) ?? 0;

/** Returns the cached answer, or runs load() and keeps the result for `seconds`. */
async function remember(group, key, seconds, load) {
  const id = `${group}:${await version(group)}:${key}`;
  const stored = await viaRedis((r) => r.get(id));
  if (stored) return JSON.parse(stored);
  const local = memory.get(id);
  if (!redis && local?.expires > Date.now()) return local.value;
  if (loading.has(id)) return loading.get(id);

  const promise = (async () => {
    const value = await load();
    if (redis) await viaRedis((r) => r.set(id, JSON.stringify(value), { EX: seconds }));
    else {
      if (memory.size >= MAX_ENTRIES) memory.delete(memory.keys().next().value);
      memory.set(id, { value, expires: Date.now() + seconds * 1000 });
    }
    return value;
  })().finally(() => loading.delete(id));
  loading.set(id, promise);
  return promise;
}

/** Forgets every answer in the group, on all instances. */
async function forget(group) {
  versions.set(group, (versions.get(group) || 0) + 1);
  await viaRedis((r) => r.incr(`v:${group}`));
}

module.exports = { remember, forget, redis };
