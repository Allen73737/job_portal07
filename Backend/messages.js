const express = require("express");
const mongoose = require("mongoose");
const { requireRole } = require("./middleware/auth");
const Job = require("./jobmodel");
const Seeker = require("./Seeker");
const AppliedJob = require("./appliedJobModel");

const MAX_LENGTH = 4000;
const schema = new mongoose.Schema({
  jobId: { type: mongoose.Schema.Types.ObjectId, ref: "Job", required: true },
  seekerEmail: { type: String, required: true },
  from: { type: String, enum: ["seeker", "employer"], required: true },
  text: { type: String, required: true, maxlength: MAX_LENGTH },
  read: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});
schema.index({ seekerEmail: 1, jobId: 1, createdAt: 1 });
schema.index({ jobId: 1, createdAt: 1 });
const Message = mongoose.model("Message", schema);

const other = (role) => (role === "seeker" ? "employer" : "seeker");

/** One conversation per application, between the applicant and whoever posted the job. */
module.exports = (io) => {
  const router = express.Router();
  router.use(requireRole("seeker", "employer"));

  // Every message the signed-in person may see
  const mine = async ({ role, email }) => (role === "seeker"
    ? { seekerEmail: email }
    : { jobId: { $in: await Job.find({ postedBy: email }).distinct("_id") } });

  // Resolves the conversation, or null when it isn't this person's
  const open = async ({ role, email }, jobId, seekerEmail) => {
    if (!mongoose.isValidObjectId(jobId)) return null;
    const job = await Job.findById(String(jobId)).select("title company postedBy").lean();
    if (!job || (role === "employer" && job.postedBy !== email)) return null;
    const applicant = role === "seeker" ? email : String(seekerEmail || "");
    return applicant ? { job, applicant } : null;
  };

  router.get("/threads", async (req, res) => {
    const rows = await Message.aggregate([
      { $match: await mine(req.user) },
      { $sort: { createdAt: -1 } },
      { $group: {
        _id: { jobId: "$jobId", seekerEmail: "$seekerEmail" },
        text: { $first: "$text" }, from: { $first: "$from" }, at: { $first: "$createdAt" },
        unread: { $sum: { $cond: [{ $and: [{ $eq: ["$read", false] }, { $eq: ["$from", other(req.user.role)] }] }, 1, 0] } },
      } },
      { $sort: { at: -1 } },
      { $limit: 200 },
    ]);
    const [jobs, seekers] = await Promise.all([
      Job.find({ _id: { $in: rows.map((r) => r._id.jobId) } }).select("title company").lean(),
      Seeker.find({ email: { $in: rows.map((r) => r._id.seekerEmail) } }).select("name email").lean(),
    ]);
    res.json(rows.map(({ _id, ...row }) => {
      const job = jobs.find((j) => j._id.equals(_id.jobId));
      return job && { ...row, ..._id, title: job.title, company: job.company, seekerName: seekers.find((s) => s.email === _id.seekerEmail)?.name || _id.seekerEmail };
    }).filter(Boolean));
  });

  router.get("/unread", async (req, res) => {
    res.json({ unread: await Message.countDocuments({ ...(await mine(req.user)), from: other(req.user.role), read: false }) });
  });

  router.get("/", async (req, res) => {
    const thread = await open(req.user, req.query.jobId, req.query.email);
    if (!thread) return res.status(404).json({ error: "Conversation not found" });
    const where = { jobId: thread.job._id, seekerEmail: thread.applicant };
    await Message.updateMany({ ...where, from: other(req.user.role), read: false }, { read: true });
    const [messages, seeker, canSend] = await Promise.all([
      Message.find(where).sort({ createdAt: -1 }).limit(200).lean(),
      Seeker.findOne({ email: thread.applicant }).select("name").lean(),
      AppliedJob.exists({ jobId: thread.job._id, userEmail: thread.applicant }),
    ]);
    res.json({ messages: messages.reverse(), title: thread.job.title, company: thread.job.company, seekerName: seeker?.name || thread.applicant, canSend: !!canSend });
  });

  router.post("/", async (req, res) => {
    const text = String(req.body.text || "").trim();
    if (!text || text.length > MAX_LENGTH) return res.status(400).json({ error: `Write between 1 and ${MAX_LENGTH} characters` });
    const thread = await open(req.user, req.body.jobId, req.body.email);
    // Only applicants and the employer they applied to can write to each other
    if (!thread || !(await AppliedJob.exists({ jobId: thread.job._id, userEmail: thread.applicant }))) return res.status(404).json({ error: "Conversation not found" });
    const message = await Message.create({ jobId: thread.job._id, seekerEmail: thread.applicant, from: req.user.role, text });
    io.to(`seeker:${thread.applicant}`).to(`employer:${thread.job.postedBy}`).emit("message", message);
    res.status(201).json(message);
  });

  return router;
};
