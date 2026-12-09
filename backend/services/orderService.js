const crypto = require("crypto");
const Order = require("../models/Order");
const Product = require("../models/Product");
const Coupon = require("../models/Coupon");
const Counter = require("../models/Counter");
const Cart = require("../models/Cart");
const { quoteOrder, toMinorUnits, PricingError } = require("./pricingService");
const { getStripe } = require("./stripeClient");
const { getStore } = require("../config/store");

// Stripe wants lower-case ISO codes.
const stripeCurrency = () => getStore().currency.code.toLowerCase();

const generateOrderId = () =>
  `${crypto.randomInt(100, 1000)}-${crypto.randomInt(1e6, 1e7)}-${crypto.randomInt(1e6, 1e7)}`;

const ADDRESS_FIELDS = ["name", "phone", "street", "city", "state", "pincode", "landmark"];
const REQUIRED_ADDRESS_FIELDS = ["name", "phone", "street", "city", "state", "pincode"];

const sanitizeAddress = (addr) => {
  if (!addr || typeof addr !== "object") throw new PricingError("Shipping address is required");
  const out = {};
  for (const f of ADDRESS_FIELDS) {
    const v = addr[f];
    if (v !== undefined && v !== null && typeof v !== "string" && typeof v !== "number") {
      throw new PricingError(`Invalid address field: ${f}`);
    }
    out[f] = v === undefined || v === null ? "" : String(v).trim().slice(0, 200);
  }
  for (const f of REQUIRED_ADDRESS_FIELDS) {
    if (!out[f]) throw new PricingError(`Shipping address ${f} is required`);
  }
  return out;
};

const sanitizeGift = (gift) => ({
  isGift: gift?.isGift === true,
  giftMessage: gift?.isGift === true && typeof gift.giftMessage === "string" ? gift.giftMessage.slice(0, 300) : "",
});

const sanitizeSlot = (slot) => {
  if (!slot || typeof slot !== "object") return undefined;
  const date = slot.date ? new Date(slot.date) : undefined;
  return {
    date: date && !Number.isNaN(date.getTime()) ? date : undefined,
    slot: typeof slot.slot === "string" ? slot.slot.slice(0, 50) : undefined,
  };
};

// Decrement stock only where enough is left. Rolls back on any failure.
// Take (or with sign +1, give back) stock for one variant. The update is
// conditional on that array slot still holding the variant and enough stock, so
// it is atomic; the slot is looked up first because positional $elemMatch
// updates are not supported by every Mongo-compatible database.
const moveVariantStock = async (item, sign) => {
  for (let attempt = 0; attempt < 3; attempt++) {
    const product = await Product.findById(item.product).select("variants._id").lean();
    const i = product?.variants?.findIndex((v) => String(v._id) === String(item.variant)) ?? -1;
    if (i === -1) return null;
    const slot = `variants.${i}`;
    const filter = { _id: item.product, [`${slot}._id`]: item.variant };
    if (sign < 0) filter[`${slot}.stock`] = { $gte: item.quantity };
    const updated = await Product.findOneAndUpdate(
      filter,
      { $inc: { [`${slot}.stock`]: sign * item.quantity, stock: sign * item.quantity } },
      { returnDocument: "after" }
    );
    if (updated) return updated;
    // Either stock ran out or the variants were reordered meanwhile; re-read to tell which.
    const fresh = await Product.findById(item.product).select("variants").lean();
    const v = fresh?.variants?.find((x) => String(x._id) === String(item.variant));
    if (!v || (sign < 0 && v.stock < item.quantity)) return null;
  }
  return null;
};

const reserveStock = async (items) => {
  const reserved = [];
  try {
    for (const item of items) {
      const updated = item.variant
        ? await moveVariantStock(item, -1)
        : await Product.findOneAndUpdate(
            { _id: item.product, stock: { $gte: item.quantity } },
            { $inc: { stock: -item.quantity } },
            { returnDocument: "after" }
          );
      if (!updated) throw new PricingError(`Insufficient stock for ${item.name}${item.variantLabel ? ` (${item.variantLabel})` : ""}`, 409);
      reserved.push(item);
    }
  } catch (err) {
    await releaseStock(reserved);
    throw err;
  }
};

const releaseStock = (items) =>
  Promise.all(
    items.map((i) => (i.variant ? moveVariantStock(i, +1) : Product.updateOne({ _id: i.product }, { $inc: { stock: i.quantity } })))
  );

// Atomically consume one use of a coupon.
const claimCoupon = async (code) => {
  if (!code) return;
  // Compare-and-increment on the count we read, retried on a race. Same effect as
  // $expr: usedCount < usageLimit, which not every Mongo-compatible database supports.
  for (let attempt = 0; attempt < 5; attempt++) {
    const coupon = await Coupon.findOne({ code, isActive: true }).select("usedCount usageLimit").lean();
    if (!coupon || coupon.usedCount >= coupon.usageLimit) break;
    const claimed = await Coupon.findOneAndUpdate(
      { _id: coupon._id, isActive: true, usedCount: coupon.usedCount },
      { $inc: { usedCount: 1 } }
    );
    if (claimed) return;
  }
  throw new PricingError("Coupon usage limit reached");
};

const releaseCoupon = (code) =>
  code ? Coupon.updateOne({ code, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } }) : null;

// Confirm with Stripe that this PaymentIntent paid exactly this amount, for this user, and is unused.
const verifyPaymentIntent = async ({ paymentIntentId, userId, amount }) => {
  if (typeof paymentIntentId !== "string" || !paymentIntentId.startsWith("pi_")) {
    throw new PricingError("Card payment is missing");
  }
  const pi = await getStripe().paymentIntents.retrieve(paymentIntentId);
  if (pi.status !== "succeeded") throw new PricingError("Card payment has not completed", 402);
  if (pi.currency !== stripeCurrency() || pi.amount_received !== toMinorUnits(amount)) {
    throw new PricingError("Payment amount does not match the order total. Please try again.", 409);
  }
  if (pi.metadata?.userId !== String(userId)) throw new PricingError("Payment does not belong to this account", 403);
  if (await Order.exists({ stripePaymentIntentId: paymentIntentId })) {
    throw new PricingError("This payment has already been used for an order", 409);
  }
  return pi;
};

const refundPaymentIntent = async (paymentIntentId, reason = "requested_by_customer") => {
  try {
    await getStripe().refunds.create({ payment_intent: paymentIntentId, reason });
    return true;
  } catch (err) {
    console.error(`Refund failed for ${paymentIntentId}:`, err.message);
    return false;
  }
};

const createPaymentIntent = async ({ user, body }) => {
  if (!getStore().checkout.paymentMethods.includes("card")) throw new PricingError("Card payments are not available");
  const quote = await quoteOrder({ ...body, user });
  if (quote.totalPrice < getStore().checkout.cardMinimum) throw new PricingError("Order total is too low for card payment");
  const pi = await getStripe().paymentIntents.create({
    amount: toMinorUnits(quote.totalPrice),
    currency: stripeCurrency(),
    automatic_payment_methods: { enabled: true },
    metadata: { userId: String(user._id) },
  });
  return { clientSecret: pi.client_secret, paymentIntentId: pi.id, amount: quote.totalPrice, quote };
};

// Take the ordered lines out of the customer's saved cart. Never fails the order.
const clearOrderedFromCart = async (userId, items) => {
  try {
    const cart = await Cart.findOne({ userId: String(userId) });
    if (!cart) return;
    const ordered = new Set(items.map((i) => `${i.product}:${i.variant || ""}`));
    cart.items = cart.items.filter((line) => !ordered.has(`${line.product}:${line.variant || ""}`));
    await cart.save();
  } catch (err) {
    console.error("Could not clear the cart after an order:", err.message);
  }
};

const placeOrder = async ({ user, body }) => {
  const paymentMethod = body.paymentMethod;
  if (!getStore().checkout.paymentMethods.includes(paymentMethod)) throw new PricingError("Invalid payment method");

  const shippingAddress = sanitizeAddress(body.shippingAddress);
  // Tax depends on where the order ships, so price with the checked address.
  const quote = await quoteOrder({ ...body, shippingState: shippingAddress.state, user });

  const isCard = paymentMethod === "card";
  if (isCard) {
    await verifyPaymentIntent({
      paymentIntentId: body.stripePaymentIntentId,
      userId: user._id,
      amount: quote.totalPrice,
    });
  }

  try {
    await reserveStock(quote.items);
    try {
      await claimCoupon(quote.couponCode);
    } catch (err) {
      await releaseStock(quote.items);
      throw err;
    }

    try {
      // Taken last, just before saving, so a failed order rarely leaves a gap.
      const invoiceNumber = `${getStore().invoice.prefix}${String(await Counter.next("invoice")).padStart(6, "0")}`;
      const order = await Order.create({
        invoiceNumber,
        user: user._id,
        orderId: generateOrderId(),
        items: quote.items,
        shippingAddress,
        paymentMethod,
        subtotal: quote.subtotal,
        shippingCost: quote.shippingCost,
        giftWrapCost: quote.giftWrapCost,
        discount: quote.discount,
        couponCode: quote.couponCode,
        totalPrice: quote.totalPrice,
        currency: quote.currency,
        tax: quote.tax || undefined,
        shippingSpeed: quote.shippingSpeed,
        deliverySlot: getStore().features.deliverySlots ? sanitizeSlot(body.deliverySlot) : undefined,
        giftOptions: getStore().features.giftWrap ? sanitizeGift(body.giftOptions) : undefined,
        stripePaymentIntentId: isCard ? body.stripePaymentIntentId : undefined,
        paymentStatus: isCard ? "paid" : "pending",
        status: isCard ? "confirmed" : "pending",
        inventoryReserved: true,
      });
      await clearOrderedFromCart(user._id, quote.items);
      return order;
    } catch (err) {
      await Promise.all([releaseStock(quote.items), releaseCoupon(quote.couponCode)]);
      throw err;
    }
  } catch (err) {
    // Customer was charged but we could not create the order: give the money back.
    if (isCard) await refundPaymentIntent(body.stripePaymentIntentId);
    throw err;
  }
};

// Cancel an order and undo its side effects (stock, coupon, card charge).
const cancelOrder = async (order) => {
  if (order.inventoryReserved) {
    await releaseStock(order.items);
    order.inventoryReserved = false;
  }
  if (order.couponCode) await releaseCoupon(order.couponCode);
  if (order.paymentMethod === "card" && order.paymentStatus === "paid" && order.stripePaymentIntentId) {
    const refunded = await refundPaymentIntent(order.stripePaymentIntentId);
    order.paymentStatus = refunded ? "refunded" : order.paymentStatus;
    if (!refunded) order.refundPending = true;
  }
  order.status = "cancelled";
  await order.save();
  return order;
};

module.exports = {
  createPaymentIntent,
  placeOrder,
  cancelOrder,
  verifyPaymentIntent,
  sanitizeAddress,
  generateOrderId,
};
