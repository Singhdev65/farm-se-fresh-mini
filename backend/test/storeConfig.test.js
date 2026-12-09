require("./env");
// Store config: defaults, vendor overrides, validation, and that pricing and the
// public /store endpoint follow it. No DB needed.
const { test, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const mongoose = require("mongoose");

const store = require("../config/store");
const Product = require("../models/Product");
const { quoteOrder, toMinorUnits } = require("../services/pricingService");

const defaults = store.loadStoreConfig({}).config;
afterEach(() => store.setStore(defaults));

const writeConfig = (obj) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "store-")), "store.json");
  fs.writeFileSync(file, typeof obj === "string" ? obj : JSON.stringify(obj));
  return file;
};

const withOverrides = (obj) => {
  const { config, errors } = store.loadStoreConfig({ STORE_CONFIG_PATH: writeConfig(obj) });
  assert.deepEqual(errors, []);
  return store.setStore(config);
};

const P = new mongoose.Types.ObjectId();
const stubProduct = (price) => {
  Product.find = () => ({ select: () => ({ lean: async () => [{ _id: P, name: "Item", price, stock: 99, isApproved: true }] }) });
};

test("defaults are valid and match the original store", () => {
  const { config, errors } = store.loadStoreConfig({});
  assert.deepEqual(errors, []);
  assert.equal(config.currency.code, "INR");
  assert.deepEqual(config.shipping.speeds.map((s) => s.price), [49, 99, 149]);
  assert.equal(config.shipping.freeShippingThreshold, 499);
  assert.equal(config.checkout.giftWrapFee, 50);
});

test("a vendor file overrides only the keys it sets", () => {
  const cfg = withOverrides({ name: "Acme Books", theme: { primary: { 700: "#1d4ed8" } }, copy: { heroTitle: "Read more" } });
  assert.equal(cfg.name, "Acme Books");
  assert.equal(cfg.theme.primary[700], "#1d4ed8");
  assert.equal(cfg.theme.primary[50], defaults.theme.primary[50]);
  assert.equal(cfg.copy.heroTitle, "Read more");
  assert.equal(cfg.copy.heroBadge, defaults.copy.heroBadge);
  assert.equal(cfg.currency.code, "INR");
});

test("invalid config is reported, not silently used", () => {
  const bad = store.loadStoreConfig({
    STORE_CONFIG_PATH: writeConfig({ currency: { code: "rupees" }, theme: { primary: { 700: "green" } }, checkout: { paymentMethods: ["bitcoin"] } }),
  });
  assert.ok(bad.errors.some((e) => e.includes("currency.code")));
  assert.ok(bad.errors.some((e) => e.includes("theme.primary.700")));
  assert.ok(bad.errors.some((e) => e.includes("checkout.paymentMethods")));

  const broken = store.loadStoreConfig({ STORE_CONFIG_PATH: writeConfig("{ not json") });
  assert.equal(broken.errors.length, 1);

  const unknownSpeed = store.loadStoreConfig({ STORE_CONFIG_PATH: writeConfig({ shipping: { freeShippingSpeeds: ["drone"] } }) });
  assert.ok(unknownSpeed.errors.some((e) => e.includes('"drone"')));
});

test("pricing uses the configured shipping, threshold and fees", async () => {
  withOverrides({
    currency: { code: "USD", locale: "en-US" },
    shipping: { speeds: [{ id: "ground", label: "Ground", price: 5.99, days: "5 days" }], freeShippingThreshold: 50, freeShippingSpeeds: ["ground"] },
    checkout: { giftWrapFee: 3 },
  });
  stubProduct(10);
  const small = await quoteOrder({ items: [{ product: String(P), quantity: 2 }], giftOptions: { isGift: true } });
  assert.equal(small.shippingSpeed, "ground");
  assert.equal(small.shippingCost, 5.99);
  assert.equal(small.giftWrapCost, 3);
  assert.equal(small.totalPrice, 28.99);
  assert.equal(small.currency, "USD");

  const big = await quoteOrder({ items: [{ product: String(P), quantity: 6 }], shippingSpeed: "ground" });
  assert.equal(big.shippingCost, 0);

  await assert.rejects(quoteOrder({ items: [{ product: String(P), quantity: 1 }], shippingSpeed: "standard" }), /Invalid shipping speed/);
});

test("turning features off removes their charges", async () => {
  withOverrides({ features: { giftWrap: false, premiumMembership: false }, shipping: { freeShippingThreshold: null } });
  stubProduct(1000);
  const q = await quoteOrder({ items: [{ product: String(P), quantity: 1 }], giftOptions: { isGift: true }, user: { isPremium: true } });
  assert.equal(q.giftWrapCost, 0);
  assert.equal(q.shippingCost, 49);
});

test("minor units follow the currency", () => {
  assert.equal(toMinorUnits(249), 24900);
  withOverrides({ currency: { code: "JPY", locale: "ja-JP" } });
  assert.equal(toMinorUnits(1500), 1500);
});

test("GET /store returns public settings only", async () => {
  const app = require("../app");
  const server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/store`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.name, defaults.name);
    assert.equal(body.currency.digits, 2);
    assert.ok(Array.isArray(body.shipping.speeds));
    assert.equal(JSON.stringify(body).includes("MONGO"), false);
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test("POST /orders/quote needs a signed-in user", async () => {
  const app = require("../app");
  const server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/orders/quote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    assert.equal(res.status, 401);
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test("the example vendor config is valid", () => {
  const { errors } = store.loadStoreConfig({ STORE_CONFIG_PATH: path.join(__dirname, "..", "store.config.example.json") });
  assert.deepEqual(errors, []);
});
