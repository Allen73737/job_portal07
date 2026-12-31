const express = require("express");
const mongoose = require("mongoose");
const { requireRole } = require("./middleware/auth");

const LIMIT = 20;
const schema = new mongoose.Schema({
  email: { type: String, required: true, index: true },
  search: { type: String, default: "", maxlength: 100 },
  location: { type: String, default: "", maxlength: 100 },
  company: { type: String, default: "", maxlength: 200 },
  minSalary: { type: Number, default: 0, min: 0 },
  createdAt: { type: Date, default: Date.now },
});
const Alert = mongoose.model("Alert", schema);

const lower = (value) => String(value || "").trim().toLowerCase();
// First number in the text, the same reading the job search uses
const salaryNumber = (value) => Number(String(value ?? "").match(/\d[\d,]*/)?.[0].replace(/,/g, "") || 0);

/** The same rules as the search on the jobs page. */
const matches = (alert, job) =>
  (!alert.search || lower(job.title).includes(lower(alert.search)) || lower(job.company).includes(lower(alert.search))) &&
  (!alert.location || lower(job.location).includes(lower(alert.location))) &&
  (!alert.company || lower(job.company) === lower(alert.company)) &&
  (!alert.minSalary || salaryNumber(job.salary) >= alert.minSalary);

module.exports = ({ enqueue }) => {
  const router = express.Router();
  router.use(requireRole("seeker"));
  router.get("/", async (req, res) => {
    res.json(await Alert.find({ email: req.user.email }).sort({ createdAt: -1 }).lean());
  });
  router.post("/", async (req, res) => {
    const { search, location, company, minSalary } = req.body;
    const alert = { email: req.user.email, search: lower(search), location: lower(location), company: String(company || "").trim(), minSalary: Math.max(0, Number(minSalary) || 0) };
    if (!alert.search && !alert.location && !alert.company && !alert.minSalary) return res.status(400).json({ error: "Choose at least one filter" });
    const existing = await Alert.findOne(alert);
    if (existing) return res.json(existing);
    if ((await Alert.countDocuments({ email: req.user.email })) >= LIMIT) return res.status(400).json({ error: `You can keep up to ${LIMIT} alerts. Delete one first.` });
    res.status(201).json(await Alert.create(alert));
  });
  router.delete("/:id", async (req, res) => {
    const deleted = await Alert.findOneAndDelete({ _id: String(req.params.id), email: req.user.email });
    res.status(deleted ? 200 : 404).json({ deleted: !!deleted });
  });

  /** Tells each person once about a new job, however many of their alerts it fits. */
  const announce = async (job) => {
    if (!job) return; // deleted before its turn came
    const people = new Set();
    for await (const alert of Alert.find().lean().cursor()) if (matches(alert, job)) people.add(alert.email);
    await enqueue("notify", ...[...people].map((email) => ({ role: "seeker", email, text: `New job for you: ${job.title} at ${job.company}`, link: `/all-jobs?job=${job._id}` })));
  };

  return { router, announce };
};
module.exports.matches = matches;
