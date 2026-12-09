require("./env");
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const { applySecurity, notFound, errorHandler, allowedOrigins, findUnsafeKey } = require("../middleware/security");

let server;
let base;

before(async () => {
  const app = express();
  applySecurity(app);
  app.post("/echo", (req, res) => res.json(req.body));
  app.get("/boom", (req, res) => res.status(500).json({ message: "MongoServerError: secret detail" }));
  app.get("/throw", () => {
    throw new Error("internal detail");
  });
  app.use(notFound);
  app.use(errorHandler);
  await new Promise((r) => (server = app.listen(0, r)));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

const post = (path, body, headers = {}) =>
  fetch(base + path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body });

test("rejects MongoDB operators in the body", async () => {
  const res = await post("/echo", JSON.stringify({ email: { $ne: null }, password: "x" }));
  assert.equal(res.status, 400);
});

test("rejects dotted keys and nested operators in arrays", () => {
  assert.equal(findUnsafeKey({ items: [{ product: { $gt: "" } }] }), "$gt");
  assert.equal(findUnsafeKey({ "a.b": 1 }), "a.b");
  assert.equal(findUnsafeKey({ ok: [1, { fine: true }] }), null);
});

test("passes normal JSON through", async () => {
  const res = await post("/echo", JSON.stringify({ email: "a@b.c" }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { email: "a@b.c" });
});

test("malformed JSON is a 400 with a JSON message", async () => {
  const res = await post("/echo", "{bad");
  assert.equal(res.status, 400);
  assert.equal((await res.json()).message, "Malformed JSON body");
});

test("oversized bodies are refused", async () => {
  const res = await post("/echo", JSON.stringify({ x: "a".repeat(200 * 1024) }));
  assert.equal(res.status, 413);
});

test("unknown routes return JSON 404", async () => {
  const res = await fetch(base + "/nope");
  assert.equal(res.status, 404);
  assert.equal((await res.json()).message, "Not found");
});

test("thrown errors do not leak details", async () => {
  const res = await fetch(base + "/throw");
  assert.equal(res.status, 500);
  assert.doesNotMatch((await res.json()).message, /internal detail/);
});

test("5xx messages are hidden in production", async () => {
  const prev = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  const orig = console.error;
  console.error = () => {};
  try {
    const res = await fetch(base + "/boom");
    assert.doesNotMatch((await res.json()).message, /secret detail/);
  } finally {
    process.env.NODE_ENV = prev;
    console.error = orig;
  }
});

test("security headers are set and x-powered-by is removed", async () => {
  const res = await fetch(base + "/nope");
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.ok(res.headers.get("content-security-policy"));
  assert.equal(res.headers.get("x-powered-by"), null);
});

test("production CORS allows only FRONTEND_URL", () => {
  const prev = { ...process.env };
  process.env.NODE_ENV = "production";
  process.env.FRONTEND_URL = "https://shop.example.com/, https://www.shop.example.com";
  try {
    assert.deepEqual(allowedOrigins(), ["https://shop.example.com", "https://www.shop.example.com"]);
    process.env.NODE_ENV = "development";
    assert.ok(allowedOrigins().includes("http://localhost:5173"));
  } finally {
    process.env.NODE_ENV = prev.NODE_ENV;
    process.env.FRONTEND_URL = prev.FRONTEND_URL;
    if (prev.NODE_ENV === undefined) delete process.env.NODE_ENV;
    if (prev.FRONTEND_URL === undefined) delete process.env.FRONTEND_URL;
  }
});

test("disallowed origins get no CORS header", async () => {
  const res = await fetch(base + "/nope", { headers: { origin: "https://evil.example" } });
  assert.equal(res.headers.get("access-control-allow-origin"), null);
  const ok = await fetch(base + "/nope", { headers: { origin: "http://localhost:5173" } });
  assert.equal(ok.headers.get("access-control-allow-origin"), "http://localhost:5173");
});
