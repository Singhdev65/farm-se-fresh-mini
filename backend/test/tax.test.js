require("./env");
// GST / sales tax: computeTax, quotes with tax, invoice numbering and the tax invoice.
// Models are stubbed; no DB needed.
const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const fs = require("fs");
const os = require("os");
const path = require("path");

const storeConfig = require("../config/store");
const { computeTax } = require("../services/taxService");
const { renderInvoice } = require("../services/invoiceService");
const Product = require("../models/Product");
const Coupon = require("../models/Coupon");
const Order = require("../models/Order");
const Counter = require("../models/Counter");
const Cart = require("../models/Cart");

const original = storeConfig.getStore();
const withTax = (tax) => {
  const merged = storeConfig.deepMerge(JSON.parse(JSON.stringify(original)), { tax: { enabled: true, ...tax } });
  return storeConfig.setStore(merged);
};
afterEach(() => storeConfig.setStore(original));

const base = { subtotal: 0, shippingCost: 0, giftWrapCost: 0, discount: 0 };

test("disabled tax changes nothing", () => {
  const r = computeTax({ ...base, items: [{ price: 100, quantity: 1 }], subtotal: 100, store: original });
  assert.equal(r.tax, null);
  assert.equal(r.extra, 0);
});

test("inclusive tax is extracted from the price and not added", () => {
  const store = withTax({ mode: "inclusive", defaultRate: 5 });
  const r = computeTax({ ...base, items: [{ price: 105, quantity: 2 }], subtotal: 210, store });
  assert.equal(r.extra, 0);
  assert.equal(r.items[0].taxRate, 5);
  assert.equal(r.items[0].taxAmount, 10);
  assert.equal(r.tax.total, 10);
  assert.deepEqual(r.tax.rates, [{ rate: 5, taxable: 200, amount: 10 }]);
  assert.deepEqual(r.tax.breakdown, [{ name: "GST", amount: 10 }]);
});

test("exclusive tax is added on top, per-product rates win over the default", () => {
  const store = withTax({ mode: "exclusive", defaultRate: 5 });
  const r = computeTax({
    ...base,
    items: [{ price: 100, quantity: 1 }, { price: 200, quantity: 1, taxRate: 18 }],
    subtotal: 300,
    store,
  });
  assert.equal(r.items[0].taxAmount, 5);
  assert.equal(r.items[1].taxAmount, 36);
  assert.equal(r.extra, 41);
  assert.deepEqual(r.tax.rates.map((x) => x.rate), [5, 18]);
});

test("coupon discount is spread across items before tax", () => {
  const store = withTax({ mode: "exclusive", defaultRate: 10 });
  const r = computeTax({ ...base, items: [{ price: 100, quantity: 2 }], subtotal: 200, discount: 50, store });
  assert.equal(r.tax.total, 15);
});

test("shipping and gift wrap use the shipping rate", () => {
  const store = withTax({ mode: "exclusive", defaultRate: 5, shippingRate: 18 });
  const r = computeTax({ ...base, items: [{ price: 100, quantity: 1 }], subtotal: 100, shippingCost: 40, giftWrapCost: 10, store });
  assert.equal(r.tax.total, 5 + 9);
});

test("same state splits into CGST + SGST, other states get IGST", () => {
  const store = withTax({ mode: "exclusive", defaultRate: 18, splitByState: true, sellerState: "Maharashtra" });
  const args = { ...base, items: [{ price: 100, quantity: 1 }], subtotal: 100, store };
  const local = computeTax({ ...args, shippingState: " maharashtra " });
  assert.deepEqual(local.tax.breakdown, [{ name: "CGST", amount: 9 }, { name: "SGST", amount: 9 }]);
  const other = computeTax({ ...args, shippingState: "Karnataka" });
  assert.deepEqual(other.tax.breakdown, [{ name: "IGST", amount: 18 }]);
  assert.equal(other.tax.placeOfSupply, "Karnataka");
});

test("splitByState without a seller state is a config error", () => {
  const file = path.join(os.tmpdir(), `store-tax-${process.pid}.json`);
  fs.writeFileSync(file, JSON.stringify({ tax: { enabled: true, splitByState: true } }));
  const { errors } = storeConfig.loadStoreConfig({ STORE_CONFIG_PATH: file });
  fs.unlinkSync(file);
  assert.ok(errors.some((e) => /sellerState/.test(e)), errors.join("; "));
});

test("public store exposes tax display settings only", () => {
  const store = withTax({ mode: "exclusive", defaultRate: 5, sellerState: "MH", registrationNumber: "27ABCDE1234F1Z5" });
  const pub = storeConfig.publicStore(store);
  assert.equal(pub.tax.enabled, true);
  assert.equal(pub.tax.registrationNumber, "27ABCDE1234F1Z5");
  assert.equal(pub.tax.sellerState, undefined);
});

// ---- quotes and orders with tax ----
const P1 = new mongoose.Types.ObjectId();
const USER = { _id: new mongoose.Types.ObjectId(), email: "u@example.com", isPremium: false };
const ADDRESS = { name: "A", phone: "9999999999", street: "1 Road", city: "Pune", state: "Karnataka", pincode: "411001" };
let created;

beforeEach(() => {
  created = [];
  const product = { _id: P1, name: "Ghee", price: 1000, stock: 10, isApproved: true, taxRate: 12, hsnCode: "0405" };
  Product.find = () => ({ select: () => ({ lean: async () => [product] }) });
  Product.findOneAndUpdate = async () => product;
  Product.updateOne = async () => ({});
  Coupon.findOne = async () => null;
  Order.exists = async () => null;
  Cart.findOne = async () => null;
  let seq = 41;
  Counter.next = async () => ++seq;
  Order.create = async (doc) => {
    created.push(doc);
    return { _id: new mongoose.Types.ObjectId(), ...doc };
  };
  delete require.cache[require.resolve("../services/pricingService")];
  delete require.cache[require.resolve("../services/orderService")];
});

test("exclusive quote adds tax to the total and records HSN per item", async () => {
  withTax({ mode: "exclusive", defaultRate: 5, shippingRate: 0, splitByState: true, sellerState: "Maharashtra" });
  const { quoteOrder } = require("../services/pricingService");
  const q = await quoteOrder({ items: [{ product: String(P1), quantity: 1 }], shippingState: "Karnataka", user: USER });
  assert.equal(q.tax.total, 120);
  assert.equal(q.totalPrice, q.subtotal + q.shippingCost + 120);
  assert.equal(q.items[0].hsnCode, "0405");
  assert.equal(q.items[0].taxRate, 12);
  assert.deepEqual(q.tax.breakdown, [{ name: "IGST", amount: 120 }]);
});

test("quote without tax has no tax fields", async () => {
  const { quoteOrder } = require("../services/pricingService");
  const q = await quoteOrder({ items: [{ product: String(P1), quantity: 1 }], user: USER });
  assert.equal(q.tax, null);
  assert.equal(q.items[0].taxRate, undefined);
});

test("placed orders get a sequential invoice number with the store prefix and keep the tax", async () => {
  withTax({ mode: "inclusive", defaultRate: 5 });
  const { placeOrder } = require("../services/orderService");
  const body = { items: [{ product: String(P1), quantity: 1 }], paymentMethod: "cod", shippingAddress: ADDRESS };
  await placeOrder({ user: USER, body });
  await placeOrder({ user: USER, body });
  assert.deepEqual(created.map((o) => o.invoiceNumber), ["INV-000042", "INV-000043"]);
  assert.equal(created[0].tax.mode, "inclusive");
  assert.equal(created[0].tax.placeOfSupply, "Karnataka");
});

// ---- invoice HTML ----
const order = (extra = {}) => ({
  _id: "o1",
  createdAt: new Date("2026-01-02"),
  currency: "INR",
  invoiceNumber: "INV-000007",
  items: [{ name: "Ghee <b>", quantity: 1, price: 1000, hsnCode: "0405", taxRate: 12, taxAmount: 120 }],
  subtotal: 1000,
  shippingCost: 0,
  totalPrice: 1120,
  paymentMethod: "cod",
  shippingAddress: ADDRESS,
  ...extra,
});

test("tax invoice shows GSTIN, HSN, CGST/SGST and escapes text", () => {
  const store = withTax({ mode: "exclusive", registrationNumber: "27ABCDE1234F1Z5", splitByState: true, sellerState: "Karnataka" });
  const html = renderInvoice(
    order({
      tax: {
        label: "GST", mode: "exclusive", total: 120,
        rates: [{ rate: 12, taxable: 1000, amount: 120 }],
        breakdown: [{ name: "CGST", amount: 60 }, { name: "SGST", amount: 60 }],
        placeOfSupply: "Karnataka", registrationLabel: "GSTIN", registrationNumber: "27ABCDE1234F1Z5",
      },
    }),
    store
  );
  assert.match(html, /TAX INVOICE/i);
  assert.match(html, /INV-000007/);
  assert.match(html, /27ABCDE1234F1Z5/);
  assert.match(html, /0405/);
  assert.match(html, /CGST/);
  assert.match(html, /Karnataka/);
  assert.ok(!html.includes("Ghee <b>"));
  assert.match(html, /Ghee &lt;b&gt;/);
});

test("untaxed (older) orders render a plain invoice", () => {
  const html = renderInvoice(order({ invoiceNumber: undefined, items: [{ name: "Apple", quantity: 2, price: 50 }] }), original);
  assert.doesNotMatch(html, /TAX INVOICE/i);
  assert.doesNotMatch(html, /HSN/);
  assert.match(html, /Apple/);
});

test("product tax fields: blank rate means default, HSN is letters and digits", () => {
  const catalog = require("../services/catalogService");
  assert.equal(catalog.validateProduct({ taxRate: "" }, { partial: true }).taxRate, null);
  assert.deepEqual(catalog.validateProduct({ taxRate: "12", hsnCode: "0405" }, { partial: true }), { taxRate: 12, hsnCode: "0405" });
  assert.throws(() => catalog.validateProduct({ hsnCode: "04-05" }, { partial: true }), /hsnCode/);
  assert.throws(() => catalog.validateProduct({ taxRate: 120 }, { partial: true }), /taxRate/);
});
