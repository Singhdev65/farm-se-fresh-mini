require("./env");
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { validateEnv } = require("../config/env");

const good = {
  MONGO_URI: "mongodb://localhost/test",
  JWT_SECRET: "a".repeat(40),
  JWT_REFRESH_SECRET: "b".repeat(40),
  GOOGLE_CLIENT_ID: "x",
};

test("env: required keys must be set", () => {
  const { errors } = validateEnv({});
  assert.ok(errors.some((e) => e.startsWith("MONGO_URI")));
  assert.ok(errors.some((e) => e.startsWith("JWT_SECRET")));
  assert.deepEqual(validateEnv({ ...good }).errors, []);
});

test("env: production also needs Stripe, email and FRONTEND_URL, and long secrets", () => {
  const { errors } = validateEnv({ ...good, NODE_ENV: "production", JWT_SECRET: "short" });
  for (const k of ["FRONTEND_URL", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "Email is not set up", "JWT_SECRET should"]) {
    assert.ok(errors.some((e) => e.startsWith(k)), k);
  }
});

test("env: example values and identical JWT secrets are rejected", () => {
  const { errors } = validateEnv({ ...good, JWT_SECRET: "your_jwt_secret", JWT_REFRESH_SECRET: "your_jwt_secret" });
  assert.ok(errors.some((e) => e.includes("example value")));
  assert.ok(errors.some((e) => e.includes("must be different")));
});

test("env: MONGODB_URI is accepted as an alias", () => {
  const env = { ...good, MONGO_URI: undefined, MONGODB_URI: "mongodb://x" };
  delete env.MONGO_URI;
  assert.deepEqual(validateEnv(env).errors, []);
  assert.equal(env.MONGO_URI, "mongodb://x");
});

let server;
let base;
before(async () => {
  process.env.NODE_ENV = "test";
  const app = require("../app");
  await new Promise((r) => (server = app.listen(0, r)));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server?.close());

test("liveness is up and readiness reports the database is down", async () => {
  const live = await fetch(`${base}/healthz`);
  assert.equal(live.status, 200);
  const ready = await fetch(`${base}/readyz`);
  assert.equal(ready.status, 503);
  assert.equal((await ready.json()).db, "down");
});

test("responses carry a request id", async () => {
  const res = await fetch(`${base}/healthz`, { headers: { "x-request-id": "abc-123" } });
  assert.equal(res.headers.get("x-request-id"), "abc-123");
});

test("order routes need a login", async () => {
  const res = await fetch(`${base}/orders/my`);
  assert.equal(res.status, 401);
});
