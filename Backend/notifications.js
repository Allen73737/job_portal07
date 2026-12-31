const express = require("express");
const mongoose = require("mongoose");
const { requireRole } = require("./middleware/auth");

const schema = new mongoose.Schema({
  role: { type: String, required: true },
  email: { type: String, required: true },
  text: { type: String, required: true },
  link: String,
  read: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now, expires: "60d" },
});
schema.index({ role: 1, email: 1, createdAt: -1 });
const Notification = mongoose.model("Notification", schema);

module.exports = (io) => {
  /** Stores a notification and shows it live. Never throws: the action that caused it has already succeeded. */
  const notify = async (role, email, text, link) => {
    try {
      const doc = await Notification.create({ role, email, text, link });
      io.to(`${role}:${email}`).emit("notification", doc);
    } catch (err) {
      console.error("Notification failed:", err);
    }
  };

  const router = express.Router();
  router.use(requireRole("seeker", "employer"));
  router.get("/", async (req, res) => {
    const mine = { role: req.user.role, email: req.user.email };
    const [items, unread] = await Promise.all([
      Notification.find(mine).sort({ createdAt: -1 }).limit(30).lean(),
      Notification.countDocuments({ ...mine, read: false }),
    ]);
    res.json({ items, unread });
  });
  router.put("/read", async (req, res) => {
    await Notification.updateMany({ role: req.user.role, email: req.user.email, read: false }, { read: true });
    res.json({ unread: 0 });
  });

  return { notify, router };
};
