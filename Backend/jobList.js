const express = require("express");
const mongoose = require("mongoose");
const Job = require("./jobmodel");
const { remember } = require("./cache");

// Jobs people can still apply for
const today = () => new Date().toISOString().slice(0, 10);
const openJobs = () => ({ closed: { $ne: true }, $or: [{ deadline: { $in: [null, ""] } }, { deadline: { $gte: today() } }] });
const isOpen = (job) => !job.closed && (!job.deadline || job.deadline >= today());

const CARD = "title company location type salary postedAt deadline"; // what a list shows; no description
const SORTS = { newest: { postedAt: -1, _id: -1 }, salary: { salaryMin: -1, _id: -1 }, company: { company: 1, _id: 1 } };
const contains = (text) => ({ $regex: String(text).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" });
const clamp = (value, min, max, fallback) => Math.min(max, Math.max(min, Math.floor(Number(value)) || fallback));

const router = express.Router();

/** One page of open jobs. Without ?page it leaves the request to the older full list. */
router.get("/", async (req, res, next) => {
  if (!req.query.page) return next();
  const q = req.query;
  const page = clamp(q.page, 1, 1000, 1);
  const limit = clamp(q.limit, 1, 50, 20);
  const sort = Object.hasOwn(SORTS, q.sort) ? q.sort : "newest";
  const where = [openJobs()];
  if (q.search) where.push({ $or: [{ title: contains(q.search) }, { company: contains(q.search) }] });
  if (q.location) where.push({ location: contains(q.location) });
  if (Number(q.minSalary) > 0) where.push({ salaryMin: { $gte: Number(q.minSalary) } });
  if (q.ids !== undefined) where.push({ _id: { $in: String(q.ids).split(",").filter(mongoose.isValidObjectId).slice(0, 200) } });

  const key = JSON.stringify([page, limit, sort, q.full === "1", where]);
  res.json(await remember("jobs", key, 60, async () => {
    const filter = { $and: where };
    const [items, total] = await Promise.all([
      Job.find(filter).sort(SORTS[sort]).collation({ locale: "en" }).skip((page - 1) * limit).limit(limit).select(q.full === "1" ? `${CARD} description` : CARD).lean(),
      Job.countDocuments(filter),
    ]);
    return { items, total, page, pages: Math.ceil(total / limit) };
  }));
});

/** Everything the landing page shows about jobs. */
router.get("/summary", async (req, res) => {
  res.json(await remember("jobs", "summary", 60, async () => {
    const [total, latest, places] = await Promise.all([
      Job.countDocuments(openJobs()),
      Job.find(openJobs()).sort(SORTS.newest).limit(24).select(CARD).lean(),
      Job.aggregate([
        { $match: openJobs() },
        { $project: { name: { $trim: { input: { $first: { $split: ["$location", ","] } } } } } },
        { $group: { _id: { $toLower: "$name" }, name: { $first: "$name" }, count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $limit: 6 },
        { $project: { _id: 0 } },
      ]),
    ]);
    return { total, latest, places };
  }));
});

/** Open jobs with words of the title in common, same city first. */
router.get("/:id/similar", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.json([]);
  res.json(await remember("jobs", `similar:${req.params.id}`, 300, async () => {
    const job = await Job.findById(req.params.id).select("title location").lean();
    const words = [...new Set(String(job?.title || "").toLowerCase().match(/[a-z]{3,}/g))];
    if (!words.length) return [];
    const found = await Job.find({ $and: [openJobs(), { _id: { $ne: job._id } }, { $or: words.map((w) => ({ title: contains(w) })) }] }).sort(SORTS.newest).limit(50).select(CARD).lean();
    const score = (j) => words.filter((w) => j.title.toLowerCase().includes(w)).length * 2 + (j.location === job.location ? 1 : 0);
    return found.sort((a, b) => score(b) - score(a)).slice(0, 3);
  }));
});

module.exports = { router, openJobs, isOpen };
