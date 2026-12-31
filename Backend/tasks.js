const mongoose = require("mongoose");

/**
 * Background work kept in the database, so it survives restarts, retries on failure,
 * and is shared out when several server instances run.
 */
const LOCK_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;
const schema = new mongoose.Schema({
  type: { type: String, required: true },
  payload: mongoose.Schema.Types.Mixed,
  attempts: { type: Number, default: 0 },
  runAt: { type: Date, default: Date.now },
  createdAt: { type: Date, default: Date.now, expires: "7d" },
});
schema.index({ runAt: 1 });
const Task = mongoose.model("Task", schema);

const handlers = {};
const handle = (type, run) => { handlers[type] = run; };

let working = false;
async function work() {
  if (working || mongoose.connection.readyState !== 1) return;
  working = true;
  try {
    for (;;) {
      // Taking a task pushes its time forward: if this process dies, another picks it up after the lock
      const task = await Task.findOneAndUpdate(
        { runAt: { $lte: new Date() }, attempts: { $lt: MAX_ATTEMPTS } },
        { $set: { runAt: new Date(Date.now() + LOCK_MS) }, $inc: { attempts: 1 } },
        { sort: { runAt: 1 }, new: true }
      ).lean();
      if (!task) return;
      try {
        await handlers[task.type](task.payload);
        await Task.deleteOne({ _id: task._id });
      } catch (err) {
        console.error(`Task ${task.type} failed (attempt ${task.attempts}):`, err.message);
        await Task.updateOne({ _id: task._id }, { runAt: new Date(Date.now() + 5000 * 4 ** task.attempts) });
      }
    }
  } catch (err) {
    console.error("Task worker:", err.message);
  } finally {
    working = false;
  }
}
setInterval(work, 10000).unref();

/** Stores one task per payload and starts on them straight away. */
async function enqueue(type, ...payloads) {
  if (!payloads.length) return;
  await Task.insertMany(payloads.map((payload) => ({ type, payload })));
  setImmediate(work);
}

module.exports = { enqueue, handle };
