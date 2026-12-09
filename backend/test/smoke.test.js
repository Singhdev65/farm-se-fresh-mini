require("./env");
// API smoke tests. These run without MongoDB: they only hit paths that
// answer before touching the database (auth checks, input validation, 404s).
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

// Fail fast instead of buffering for 10s if a route unexpectedly queries the DB.
mongoose.set("bufferCommands", false);

const app = require("../app");

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

const request = (path, { method = "GET", body, headers = {} } = {}) =>
  fetch(baseUrl + path, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

test("unknown route returns 404", async () => {
  const res = await request("/definitely-not-a-route");
  assert.equal(res.status, 404);
});

test("GET /auth/me without a token returns 401", async () => {
  const res = await request("/auth/me");
  assert.equal(res.status, 401);
  // /auth/me is behind protect(), which explains how to get access.
  assert.match((await res.json()).message, /not logged in/i);
});

test("GET /auth/me with an invalid token returns 401", async () => {
  const res = await request("/auth/me", { headers: { Authorization: "Bearer not-a-jwt" } });
  assert.equal(res.status, 401);
});

test("GET /orders/my without a token returns 401", async () => {
  const res = await request("/orders/my");
  assert.equal(res.status, 401);
});

test("GET /wishlist without a token returns 401", async () => {
  const res = await request("/wishlist");
  assert.equal(res.status, 401);
});

test("admin routes reject requests without a token", async () => {
  const res = await request("/admin/dashboard");
  assert.equal(res.status, 401);
});

test("POST /auth/register with missing fields returns 400", async () => {
  const res = await request("/auth/register", { method: "POST", body: { email: "a@example.com" } });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).message, "All fields are required");
});

// The amount is now priced on the server from the cart, so the endpoint needs a login
// and no longer takes an amount from the client.
test("POST /payment/create-intent without a token returns 401", async () => {
  const res = await request("/payment/create-intent", { method: "POST", body: { amount: 1 } });
  assert.equal(res.status, 401);
});

test("CORS allows the local frontend origin", async () => {
  const res = await request("/auth/me", { headers: { Origin: "http://localhost:5173" } });
  assert.equal(res.headers.get("access-control-allow-origin"), "http://localhost:5173");
});
