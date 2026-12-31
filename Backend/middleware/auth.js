const crypto = require("crypto");
const mongoose = require("mongoose");
const Seeker = require("../Seeker");
const Employer = require("../employermodel");

const DAY = 24 * 60 * 60 * 1000;
const LIFETIME = { seeker: 7 * DAY, employer: 7 * DAY, admin: DAY / 3 };
const ACCOUNTS = { seeker: Seeker, employer: Employer };

// The signing secret is created once and kept in the database, so sessions
// survive restarts and are shared by every server instance.
const Secret = mongoose.model("Secret", new mongoose.Schema({ _id: String, value: String }));
let secret;
function getSecret() {
  secret ??= Secret.findByIdAndUpdate(
    "session",
    { $setOnInsert: { value: crypto.randomBytes(32).toString("hex") } },
    { upsert: true, new: true }
  ).then((doc) => doc.value).catch((err) => {
    secret = undefined; // try again on the next request
    throw err;
  });
  return secret;
}

const hash = (value) => crypto.createHash("sha256").update(String(value)).digest();
const same = (a, b) => crypto.timingSafeEqual(hash(a), hash(b));

async function sign(payload, role) {
  // Admin sessions also depend on the password, so changing it signs every admin out.
  const extra = role === "admin" ? process.env.ADMIN_PASSWORD : "";
  return crypto.createHmac("sha256", `${await getSecret()}:${extra}`).update(payload).digest("base64url");
}

async function createToken(role, email) {
  const payload = Buffer.from(JSON.stringify({ role, email, expires: Date.now() + LIFETIME[role] })).toString("base64url");
  return `${payload}.${await sign(payload, role)}`;
}

/** Returns { role, email } for a valid token whose account still exists, otherwise null. */
async function readToken(token) {
  const [payload, signature] = String(token || "").split(".");
  if (!payload || !signature) return null;
  let user;
  try {
    user = JSON.parse(Buffer.from(payload, "base64url").toString());
  } catch {
    return null;
  }
  const { role, email, expires } = user || {};
  if (!Object.hasOwn(LIFETIME, role) || (role === "admin" && !process.env.ADMIN_PASSWORD)) return null;
  if (!same(signature, await sign(payload, role)) || !(expires > Date.now())) return null;
  if (ACCOUNTS[role] && !(await ACCOUNTS[role].exists({ email }))) return null;
  return { role, email };
}

/** Allows the listed roles through and sets req.user. Routes must use req.user.email, never an email sent by the client. */
const requireRole = (...roles) => async (req, res, next) => {
  try {
    const user = await readToken((req.get("authorization") || "").replace(/^Bearer /, ""));
    if (!user) return res.status(401).json({ error: "Please sign in again" });
    if (!roles.includes(user.role)) return res.status(403).json({ error: "Your account can't do this" });
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};

async function adminLogin(req, res) {
  // No built-in password: without one configured, nobody can sign in as admin.
  if (!process.env.ADMIN_PASSWORD) {
    return res.status(503).json({ error: "Admin sign-in is off. Set ADMIN_PASSWORD on the server." });
  }
  const { email, password } = req.body || {};
  const adminEmail = process.env.ADMIN_EMAIL || "admin@jobportal.com";
  const validEmail = same(email, adminEmail);
  const validPassword = same(password, process.env.ADMIN_PASSWORD);
  if (!validEmail || !validPassword) return res.status(401).json({ error: "Invalid admin credentials" });
  res.json({ message: "Admin login successful", token: await createToken("admin", adminEmail) });
}

module.exports = { adminLogin, createToken, readToken, requireRole, Secret };
