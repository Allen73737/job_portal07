const test = require("node:test");
const assert = require("node:assert");
const express = require("express");
const { adminLogin, requireAdmin } = require("./middleware/adminAuth");

test("admin routes need a valid, current token", async (t) => {
  process.env.ADMIN_PASSWORD = "correct horse";
  delete process.env.ADMIN_EMAIL;
  const app = express().use(express.json());
  app.post("/login", adminLogin);
  app.get("/users", requireAdmin, (req, res) => res.json([]));
  const server = app.listen(0);
  t.after(() => server.close());
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const login = (password) => fetch(`${base}/login`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "admin@jobportal.com", password }),
  });
  const users = async (token) => (await fetch(`${base}/users`, token ? { headers: { Authorization: `Bearer ${token}` } } : {})).status;

  assert.equal((await login("admin123")).status, 401);
  assert.equal((await login(undefined)).status, 401);
  const { token } = await (await login("correct horse")).json();
  assert.equal(await users(token), 200);

  assert.equal(await users(), 401);
  assert.equal(await users("admin-auth-token"), 401); // the old fixed token
  const [expires, signature] = token.split(".");
  assert.equal(await users(`${Number(expires) + 1}.${signature}`), 401);

  const now = Date.now;
  Date.now = () => now() + 9 * 60 * 60 * 1000;
  assert.equal(await users(token), 401);
  Date.now = now;

  process.env.ADMIN_PASSWORD = "changed";
  assert.equal(await users(token), 401);
  delete process.env.ADMIN_PASSWORD;
  assert.equal(await users(token), 401);
  assert.equal((await login("admin123")).status, 503);
});
