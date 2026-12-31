const test = require("node:test");
const assert = require("node:assert");
const Seeker = require("./Seeker");
const { createToken, readToken, requireRole, adminLogin, Secret } = require("./middleware/auth");

Secret.findByIdAndUpdate = async () => ({ value: "test-secret" });
let accountExists = true;
Seeker.exists = async () => accountExists;

const call = async (handler, req) => {
  const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  let passed = false;
  await handler({ get: () => req.token && `Bearer ${req.token}`, body: req.body }, res, () => { passed = true; });
  return passed ? "passed" : res;
};

test("a valid session is limited to its own role", async () => {
  const token = await createToken("seeker", "a@x.test");
  assert.deepEqual(await readToken(token), { role: "seeker", email: "a@x.test" });
  assert.equal(await call(requireRole("seeker"), { token }), "passed");
  assert.equal((await call(requireRole("employer", "admin"), { token })).code, 403);
  assert.equal((await call(requireRole("seeker"), {})).code, 401);
});

test("tampered, expired and orphaned sessions are refused", async () => {
  const token = await createToken("seeker", "a@x.test");
  const signature = token.split(".")[1];
  const forge = (data) => `${Buffer.from(JSON.stringify(data)).toString("base64url")}.${signature}`;
  const expires = Date.now() + 1e6;
  for (const bad of ["", "x", "x.y", "admin-auth-token", forge({ role: "seeker", email: "b@x.test", expires }), forge({ role: "admin", expires }), forge({ role: "constructor", expires }), forge(null)]) {
    assert.equal(await readToken(bad), null, bad);
  }
  const now = Date.now;
  Date.now = () => now() + 8 * 24 * 60 * 60 * 1000;
  assert.equal(await readToken(token), null);
  Date.now = now;
  accountExists = false;
  assert.equal(await readToken(token), null);
  accountExists = true;
});

test("admin sign-in needs the configured password", async () => {
  delete process.env.ADMIN_EMAIL;
  process.env.ADMIN_PASSWORD = "correct horse";
  const login = (password) => call(adminLogin, { body: { email: "admin@jobportal.com", password } });
  assert.equal((await login("admin123")).code, 401);
  assert.equal((await login(undefined)).code, 401);
  const { token } = (await login("correct horse")).body;
  assert.equal((await readToken(token)).role, "admin");
  process.env.ADMIN_PASSWORD = "changed";
  assert.equal(await readToken(token), null);
  delete process.env.ADMIN_PASSWORD;
  assert.equal(await readToken(token), null);
  assert.equal((await login("admin123")).code, 503);
});
