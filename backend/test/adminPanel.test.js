require("./env");
// Endpoints the admin panel relies on: coupons, paged lists, flash sale rules.
const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

const User = require("../models/User");
const Coupon = require("../models/Coupon");
const Order = require("../models/Order");
const catalog = require("../services/catalogService");
const { signAccessToken } = require("../services/authSecurity");

const users = { admin1: { _id: "admin1", role: "admin" }, shopper1: { _id: "shopper1", role: "user" } };
let server;
let base;

before(async () => {
  User.findById = async (id) => users[id] || null;
  const app = require("../app");
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((r) => server.close(r)));

const call = (path, { method = "GET", as = "admin1", body } = {}) =>
  fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${signAccessToken(as)}` },
    body: body && JSON.stringify(body),
  });

let created;
beforeEach(() => {
  created = null;
  Coupon.create = async (doc) => (created = { _id: "c1", ...doc });
});

test("coupon create validates and normalises input", async () => {
  assert.equal((await call("/admin/coupons", { method: "POST", as: "shopper1", body: {} })).status, 403);

  const ok = await call("/admin/coupons", {
    method: "POST",
    body: { code: "summer-10", discountType: "percentage", discountValue: "10", expiryDate: "2030-01-01", maxDiscount: "" },
  });
  assert.equal(ok.status, 201);
  assert.equal(created.code, "SUMMER-10");
  assert.equal(created.discountValue, 10);
  assert.equal(created.maxDiscount, undefined);

  const tooMuch = await call("/admin/coupons", { method: "POST", body: { code: "BIG", discountType: "percentage", discountValue: 150, expiryDate: "2030-01-01" } });
  assert.equal(tooMuch.status, 400);
  const badCode = await call("/admin/coupons", { method: "POST", body: { code: "no spaces!", discountType: "fixed", discountValue: 5, expiryDate: "2030-01-01" } });
  assert.equal(badCode.status, 400);
  const extra = await call("/admin/coupons", { method: "POST", body: { code: "OK1", discountType: "fixed", discountValue: 5, expiryDate: "2030-01-01", usedCount: 0 } });
  assert.equal(extra.status, 400);
});

test("a used coupon is switched off instead of deleted", async () => {
  const coupon = { _id: "c1", usedCount: 3, isActive: true, save: async () => {}, deleteOne: async () => assert.fail("should not delete") };
  Coupon.findById = async () => coupon;
  const res = await call("/admin/coupons/64b000000000000000000001", { method: "DELETE" });
  assert.equal(res.status, 200);
  assert.equal(coupon.isActive, false);
});

test("admin order list filters by status and reports the total", async () => {
  let filter;
  Order.find = (f) => {
    filter = f;
    const q = { populate: () => q, sort: () => q, skip: () => q, limit: () => q, lean: async () => [{ _id: "o1" }] };
    return q;
  };
  Order.countDocuments = async () => 42;
  const res = await call("/admin/orders?status=shipped&paymentStatus=bogus&page=2&limit=10");
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-total-count"), "42");
  assert.deepEqual(filter, { status: "shipped" });
});

test("the total count header is readable from the browser", async () => {
  const res = await fetch(`${base}/store`, { headers: { Origin: "http://localhost:5173" } });
  assert.match(res.headers.get("access-control-expose-headers") || "", /X-Total-Count/i);
});

test("flash sales need a price and a window that ends after it starts", () => {
  const ok = catalog.validateProduct(
    { flashSale: { isActive: true, discountPrice: "99", startTime: "2030-01-01T10:00:00Z", endTime: "2030-01-02T10:00:00Z" } },
    { partial: true }
  );
  assert.equal(ok.flashSale.discountPrice, 99);
  assert.ok(ok.flashSale.endTime instanceof Date);
  assert.doesNotThrow(() => catalog.validateProduct({ flashSale: { isActive: false } }, { partial: true }));
  assert.throws(() => catalog.validateProduct({ flashSale: { isActive: true } }, { partial: true }), /needs a price/);
  assert.throws(
    () => catalog.validateProduct({ flashSale: { isActive: true, discountPrice: 1, startTime: "2030-01-02", endTime: "2030-01-01" } }, { partial: true }),
    /end after/
  );
});
