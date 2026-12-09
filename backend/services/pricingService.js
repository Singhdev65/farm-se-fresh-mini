// Server-side pricing. The client only ever sends product ids and quantities;
// every amount that is charged or stored is computed here from the database.
const mongoose = require("mongoose");
const Product = require("../models/Product");
const Coupon = require("../models/Coupon");

const SHIPPING_RATES = { standard: 49, express: 99, priority: 149 };
const FREE_SHIPPING_THRESHOLD = 499;
const GIFT_WRAP_FEE = 50;
const MAX_QTY_PER_ITEM = 50;
const MAX_LINES = 100;

class PricingError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const round2 = (n) => Math.round(n * 100) / 100;

const isFlashSaleLive = (product, now = new Date()) => {
  const fs = product.flashSale;
  return Boolean(
    fs?.isActive &&
      typeof fs.discountPrice === "number" &&
      fs.startTime && fs.startTime <= now &&
      fs.endTime && fs.endTime >= now
  );
};

const unitPrice = (product, now) =>
  isFlashSaleLive(product, now) ? product.flashSale.discountPrice : product.price;

// Validate and merge [{ product, quantity }] from the request.
const normalizeItems = (items) => {
  if (!Array.isArray(items) || items.length === 0) throw new PricingError("Your cart is empty");
  if (items.length > MAX_LINES) throw new PricingError("Too many items in one order");

  const merged = new Map();
  for (const item of items) {
    const id = String(item?.product ?? "");
    const qty = item?.quantity;
    if (!mongoose.Types.ObjectId.isValid(id)) throw new PricingError("Invalid product in cart");
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY_PER_ITEM) {
      throw new PricingError(`Quantity must be a whole number between 1 and ${MAX_QTY_PER_ITEM}`);
    }
    merged.set(id, (merged.get(id) || 0) + qty);
  }
  for (const qty of merged.values()) {
    if (qty > MAX_QTY_PER_ITEM) throw new PricingError(`Quantity must be at most ${MAX_QTY_PER_ITEM}`);
  }
  return [...merged].map(([product, quantity]) => ({ product, quantity }));
};

const computeCouponDiscount = (coupon, subtotal, now = new Date()) => {
  if (!coupon || !coupon.isActive) throw new PricingError("Invalid or expired coupon code");
  if (coupon.expiryDate && now > coupon.expiryDate) throw new PricingError("Coupon has expired");
  if (subtotal < (coupon.minPurchase || 0)) {
    throw new PricingError(`Minimum purchase of ₹${coupon.minPurchase} required`);
  }
  if (coupon.usedCount >= coupon.usageLimit) throw new PricingError("Coupon usage limit reached");

  let discount =
    coupon.discountType === "percentage"
      ? (subtotal * coupon.discountValue) / 100
      : coupon.discountValue;
  if (coupon.discountType === "percentage" && coupon.maxDiscount) {
    discount = Math.min(discount, coupon.maxDiscount);
  }
  return round2(Math.max(0, Math.min(discount, subtotal)));
};

/**
 * Price an order from the database.
 * @returns {{ items, subtotal, shippingCost, giftWrapCost, discount, couponCode, totalPrice, shippingSpeed }}
 */
const quoteOrder = async ({ items, shippingSpeed = "standard", giftOptions, couponCode, user }) => {
  const lines = normalizeItems(items);
  if (!Object.hasOwn(SHIPPING_RATES, shippingSpeed)) throw new PricingError("Invalid shipping speed");

  const products = await Product.find({ _id: { $in: lines.map((l) => l.product) } })
    .select("name price stock flashSale isApproved")
    .lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const now = new Date();
  const pricedItems = lines.map(({ product, quantity }) => {
    const p = byId.get(product);
    if (!p || p.isApproved === false) throw new PricingError("A product in your cart is no longer available");
    if (p.stock < quantity) throw new PricingError(`Insufficient stock for ${p.name}`, 409);
    return { product: p._id, name: p.name, price: round2(unitPrice(p, now)), quantity };
  });

  const subtotal = round2(pricedItems.reduce((s, i) => s + i.price * i.quantity, 0));
  const freeShipping =
    user?.isPremium || (shippingSpeed === "standard" && subtotal > FREE_SHIPPING_THRESHOLD);
  const shippingCost = freeShipping ? 0 : SHIPPING_RATES[shippingSpeed];
  const giftWrapCost = giftOptions?.isGift === true ? GIFT_WRAP_FEE : 0;

  let discount = 0;
  let appliedCode = null;
  if (couponCode) {
    if (typeof couponCode !== "string") throw new PricingError("Invalid coupon code");
    const coupon = await Coupon.findOne({ code: couponCode.trim().toUpperCase() });
    discount = computeCouponDiscount(coupon, subtotal, now);
    appliedCode = coupon.code;
  }

  const totalPrice = round2(subtotal + shippingCost + giftWrapCost - discount);
  return {
    items: pricedItems,
    subtotal,
    shippingCost,
    giftWrapCost,
    discount,
    couponCode: appliedCode,
    totalPrice,
    shippingSpeed,
  };
};

// Stripe amounts are in the smallest currency unit (paise for INR).
const toMinorUnits = (amount) => Math.round(amount * 100);

module.exports = {
  PricingError,
  quoteOrder,
  normalizeItems,
  computeCouponDiscount,
  isFlashSaleLive,
  toMinorUnits,
  SHIPPING_RATES,
};
