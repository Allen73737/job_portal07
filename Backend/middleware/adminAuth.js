const crypto = require("crypto");

const SESSION_MS = 8 * 60 * 60 * 1000;
const hash = (value) => crypto.createHash("sha256").update(String(value)).digest();
const same = (a, b) => crypto.timingSafeEqual(hash(a), hash(b));
// Keyed by the password, so changing ADMIN_PASSWORD signs every admin out.
const sign = (expires) => crypto.createHmac("sha256", process.env.ADMIN_PASSWORD).update(`admin:${expires}`).digest("hex");

function adminLogin(req, res) {
  // No built-in password: without one configured, nobody can sign in as admin.
  if (!process.env.ADMIN_PASSWORD) {
    return res.status(503).json({ error: "Admin sign-in is off. Set ADMIN_PASSWORD on the server." });
  }
  const { email, password } = req.body || {};
  const validEmail = same(email, process.env.ADMIN_EMAIL || "admin@jobportal.com");
  const validPassword = same(password, process.env.ADMIN_PASSWORD);
  if (!validEmail || !validPassword) return res.status(401).json({ error: "Invalid admin credentials" });

  const expires = Date.now() + SESSION_MS;
  res.json({ message: "Admin login successful", token: `${expires}.${sign(expires)}` });
}

function requireAdmin(req, res, next) {
  const [expires, signature] = (req.get("authorization") || "").replace(/^Bearer /, "").split(".");
  if (process.env.ADMIN_PASSWORD && signature && Number(expires) > Date.now() && same(signature, sign(expires))) return next();
  res.status(401).json({ error: "Admin sign-in required" });
}

module.exports = { adminLogin, requireAdmin };
