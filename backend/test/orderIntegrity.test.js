require("./env");
// Payments and order integrity: pricing is server-side, card payments are verified
// with Stripe, stock is reserved atomically. Models and Stripe are stubbed; no DB needed.
const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const Product = require("../models/Product");
const Coupon = require("../models/Coupon");
const Order = require("../models/Order");
const Counter = require("../models/Counter");
const Cart = require("../models/Cart");
const stripeClient = require("../services/stripeClient");
const { quoteOrder, normalizeItems, computeCouponDiscount } = require("../services/pricingService");

const id = () => new mongoose.Types.ObjectId();
const P1 = id();
const P2 = id();
const USER = { _id: id(), email: "u@example.com", isPremium: false };
const ADDRESS = { name: "A", phone: "9999999999", street: "1 Road", city: "Pune", state: "MH", pincode: "411001" };

let products;
let stripe;
let created;
let refunds;

beforeEach(() => {
  products = new Map([
    [String(P1), { _id: P1, name: "Apple", price: 100, stock: 10, isApproved: true }],
    [String(P2), { _id: P2, name: "Mango", price: 300, stock: 1, isApproved: true }],
  ]);
  created = [];
  refunds = [];

  Product.find = (q) => ({
    select: () => ({ lean: async () => q._id.$in.map((x) => products.get(String(x))).filter(Boolean) }),
  });
  Product.findOneAndUpdate = async (q, u) => {
    const p = products.get(String(q._id));
    if (!p || p.stock < q.stock.$gte) return null;
    p.stock += u.$inc.stock;
    return p;
  };
  Product.updateOne = async (q, u) => {
    products.get(String(q._id)).stock += u.$inc.stock;
  };
  Coupon.findOne = async () => null;
  Coupon.findOneAndUpdate = async () => ({});
  Coupon.updateOne = async () => ({});
  Order.exists = async () => null;
  Cart.findOne = async () => null;
  let invoiceSeq = 0;
  Counter.next = async () => ++invoiceSeq;
  Order.create = async (doc) => {
    created.push(doc);
    return { _id: id(), ...doc };
  };

  stripe = {
    paymentIntents: {
      create: async (args) => ({ id: "pi_new", client_secret: "cs", ...args }),
      retrieve: async (pid) => ({
        id: pid, status: "succeeded", currency: "inr", amount_received: 24900, metadata: { userId: String(USER._id) },
      }),
    },
    refunds: { create: async (args) => refunds.push(args) },
  };
  stripeClient.getStripe = () => stripe;
  delete require.cache[require.resolve("../services/orderService")];
});

const orderService = () => require("../services/orderService");

test("ignores client prices and totals", async () => {
  const q = await quoteOrder({ items: [{ product: String(P1), quantity: 2, price: 1 }], totalPrice: 1, user: USER });
  assert.equal(q.subtotal, 200);
  assert.equal(q.shippingCost, 49);
  assert.equal(q.totalPrice, 249);
  assert.equal(q.items[0].price, 100);
});

test("rejects zero, negative, fractional and huge quantities", () => {
  for (const quantity of [0, -5, 1.5, "2", 51]) {
    assert.throws(() => normalizeItems([{ product: String(P1), quantity }]), /Quantity/);
  }
});

test("rejects operator objects as product ids", () => {
  assert.throws(() => normalizeItems([{ product: { $ne: null }, quantity: 1 }]), /Invalid product/);
});

test("uses live flash-sale price, free standard shipping over 499, gift wrap", async () => {
  const now = Date.now();
  products.get(String(P2)).flashSale = {
    isActive: true, discountPrice: 250, startTime: new Date(now - 1e5), endTime: new Date(now + 1e5),
  };
  products.get(String(P2)).stock = 5;
  const q = await quoteOrder({
    items: [{ product: String(P2), quantity: 2 }], giftOptions: { isGift: true }, user: USER,
  });
  assert.equal(q.subtotal, 500);
  assert.equal(q.shippingCost, 0);
  assert.equal(q.giftWrapCost, 50);
  assert.equal(q.totalPrice, 550);
});

test("coupon discount is capped and never exceeds the subtotal", () => {
  const base = { isActive: true, expiryDate: new Date(Date.now() + 1e6), usedCount: 0, usageLimit: 10, minPurchase: 0 };
  assert.equal(computeCouponDiscount({ ...base, discountType: "percentage", discountValue: 50, maxDiscount: 30 }, 200), 30);
  assert.equal(computeCouponDiscount({ ...base, discountType: "fixed", discountValue: 500 }, 200), 200);
  assert.throws(() => computeCouponDiscount({ ...base, usedCount: 10, discountType: "fixed", discountValue: 1 }, 200), /limit/);
  assert.throws(() => computeCouponDiscount({ ...base, expiryDate: new Date(0), discountType: "fixed", discountValue: 1 }, 200), /expired/);
});

test("card order without a payment intent is rejected", async () => {
  await assert.rejects(
    orderService().placeOrder({ user: USER, body: { items: [{ product: String(P1), quantity: 2 }], paymentMethod: "card", shippingAddress: ADDRESS } }),
    /payment is missing/
  );
  assert.equal(created.length, 0);
});

test("card order is rejected when Stripe received a different amount", async () => {
  stripe.paymentIntents.retrieve = async (pid) => ({
    id: pid, status: "succeeded", currency: "inr", amount_received: 100, metadata: { userId: String(USER._id) },
  });
  await assert.rejects(
    orderService().placeOrder({ user: USER, body: { items: [{ product: String(P1), quantity: 2 }], paymentMethod: "card", stripePaymentIntentId: "pi_1", shippingAddress: ADDRESS } }),
    /does not match/
  );
  assert.equal(created.length, 0);
});

test("card order is rejected for someone else's or an unpaid payment intent", async () => {
  stripe.paymentIntents.retrieve = async (pid) => ({ id: pid, status: "succeeded", currency: "inr", amount_received: 24900, metadata: { userId: "other" } });
  const body = { items: [{ product: String(P1), quantity: 2 }], paymentMethod: "card", stripePaymentIntentId: "pi_1", shippingAddress: ADDRESS };
  await assert.rejects(orderService().placeOrder({ user: USER, body }), /does not belong/);
  stripe.paymentIntents.retrieve = async (pid) => ({ id: pid, status: "requires_payment_method" });
  await assert.rejects(orderService().placeOrder({ user: USER, body }), /not completed/);
});

test("a payment intent cannot be reused", async () => {
  Order.exists = async () => ({ _id: id() });
  await assert.rejects(
    orderService().placeOrder({ user: USER, body: { items: [{ product: String(P1), quantity: 2 }], paymentMethod: "card", stripePaymentIntentId: "pi_1", shippingAddress: ADDRESS } }),
    /already been used/
  );
});

test("verified card order stores server prices and is paid", async () => {
  const order = await orderService().placeOrder({
    user: USER,
    body: { items: [{ product: String(P1), quantity: 2, price: 1 }], totalPrice: 1, paymentMethod: "card", stripePaymentIntentId: "pi_1", shippingAddress: ADDRESS },
  });
  assert.equal(order.totalPrice, 249);
  assert.equal(order.paymentStatus, "paid");
  assert.equal(order.items[0].price, 100);
  assert.equal(String(order.user), String(USER._id));
  assert.equal(products.get(String(P1)).stock, 8);
});

test("COD order is pending, never paid", async () => {
  const order = await orderService().placeOrder({
    user: USER, body: { items: [{ product: String(P1), quantity: 1 }], paymentMethod: "cod", paymentStatus: "paid", shippingAddress: ADDRESS },
  });
  assert.equal(order.paymentStatus, "pending");
});

test("stock is rolled back and the card refunded when a later item is out of stock", async () => {
  stripe.paymentIntents.retrieve = async (pid) => ({
    id: pid, status: "succeeded", currency: "inr", amount_received: 44900, metadata: { userId: String(USER._id) },
  });
  // Quote passes (stock 1), then another buyer takes the last Mango before we reserve it.
  const origFind = Product.findOneAndUpdate;
  Product.findOneAndUpdate = async (q, u) => {
    if (String(q._id) === String(P2)) products.get(String(P2)).stock = 0;
    return origFind(q, u);
  };
  await assert.rejects(
    orderService().placeOrder({
      user: USER,
      body: { items: [{ product: String(P1), quantity: 1 }, { product: String(P2), quantity: 1 }], paymentMethod: "card", stripePaymentIntentId: "pi_9", shippingAddress: ADDRESS },
    }),
    /Insufficient stock/
  );
  assert.equal(products.get(String(P1)).stock, 10);
  assert.deepEqual(refunds, [{ payment_intent: "pi_9", reason: "requested_by_customer" }]);
  assert.equal(created.length, 0);
});

test("missing shipping address fields are rejected", async () => {
  await assert.rejects(
    orderService().placeOrder({ user: USER, body: { items: [{ product: String(P1), quantity: 1 }], paymentMethod: "cod", shippingAddress: { name: "A" } } }),
    /phone is required/
  );
});

test("cancelling a paid card order restores stock and refunds", async () => {
  let saved = false;
  const order = {
    items: [{ product: P1, quantity: 3 }], inventoryReserved: true, paymentMethod: "card",
    paymentStatus: "paid", stripePaymentIntentId: "pi_5", save: async () => { saved = true; },
  };
  await orderService().cancelOrder(order);
  assert.equal(products.get(String(P1)).stock, 13);
  assert.equal(order.paymentStatus, "refunded");
  assert.equal(order.status, "cancelled");
  assert.equal(refunds.length, 1);
  assert.ok(saved);
});

test("payment intent amount comes from the server quote", async () => {
  let args;
  stripe.paymentIntents.create = async (a) => { args = a; return { id: "pi_x", client_secret: "cs" }; };
  const r = await orderService().createPaymentIntent({ user: USER, body: { items: [{ product: String(P1), quantity: 2 }], amount: 1 } });
  assert.equal(args.amount, 24900);
  assert.equal(args.metadata.userId, String(USER._id));
  assert.equal(r.amount, 249);
});

test("ordered lines are removed from the saved cart, other lines stay", async () => {
  const saved = [];
  const cart = {
    items: [{ product: P1, variant: undefined }, { product: P2, variant: undefined }],
    save: async () => saved.push(cart.items.map((i) => String(i.product))),
  };
  Cart.findOne = async () => cart;
  await orderService().placeOrder({ user: USER, body: { items: [{ product: String(P1), quantity: 1 }], paymentMethod: "cod", shippingAddress: ADDRESS } });
  assert.deepEqual(saved, [[String(P2)]]);
});
