const express = require("express");
const mongoose = require("mongoose");

// Page speed as visitors really experience it. No account, address or device details are stored.
const METRICS = ["LCP", "INP", "CLS", "FCP", "TTFB"];
const schema = new mongoose.Schema({
  name: { type: String, enum: METRICS, required: true },
  value: { type: Number, required: true, min: 0, max: 600000 },
  page: { type: String, required: true, maxlength: 60 },
  small: Boolean,
  at: { type: Date, default: Date.now, expires: "30d" },
});
schema.index({ at: 1, name: 1 });
const Vital = mongoose.model("Vital", schema);

/** Browsers send these with sendBeacon as plain text, which needs no permission round trip. */
const collect = [express.text({ limit: "4kb" }), async (req, res) => {
  res.status(204).end();
  try {
    const sent = JSON.parse(req.body);
    if (Array.isArray(sent)) await Vital.insertMany(sent.slice(0, 10).map(({ name, value, page, small }) => ({ name, value, page: String(page), small: !!small })), { ordered: false });
  } catch {
    // Malformed reports are not worth an error
  }
}];

/** The value three quarters of visits beat, per metric and page, over the last week. */
const report = async (req, res) => {
  const rows = await Vital.aggregate([
    { $match: { at: { $gte: new Date(Date.now() - 7 * 86400000) } } },
    { $sort: { value: 1 } },
    { $group: { _id: { name: "$name", page: "$page" }, values: { $push: "$value" }, count: { $sum: 1 } } },
    { $project: { _id: 0, name: "$_id.name", page: "$_id.page", count: 1, p75: { $arrayElemAt: ["$values", { $floor: { $multiply: [0.75, { $subtract: ["$count", 1] }] } }] } } },
    { $sort: { count: -1 } },
    { $limit: 200 },
  ]);
  res.json(rows);
};

module.exports = { collect, report };
