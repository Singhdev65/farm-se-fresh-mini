// Server-side pricing. The client only ever sends product ids and quantities;
// every amount that is charged or stored is computed here from the database.
const mongoose = require("mongoose");
const Product = require("../models/Product");
const Coupon = require("../models/Coupon");
const { getStore, formatMoney, currencyDigits } = require("../config/store");
const { computeTax } = require("./taxService");

// Shipping rates, the free-shipping rule and fees come from the store config.
const shippingSpeed = (id, store = getStore()) => store.shipping.speeds.find((s) => s.id === id);

const MAX_QTY_PER_ITEM = 50;
const MAX_LINES = 100;

class PricingError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// Round to the store currency's smallest unit (2 decimals for INR/USD, 0 for JPY).
const round2 = (n) => {
  const f = 10 ** currencyDigits();
  return Math.round(n * f) / f;
};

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

// "8 / Black" for a variant.
const variantLabel = (variant) => (variant?.options || []).join(" / ");

// Validate and merge [{ product, variant?, quantity }] from the request.
const normalizeItems = (items) => {
  if (!Array.isArray(items) || items.length === 0) throw new PricingError("Your cart is empty");
  if (items.length > MAX_LINES) throw new PricingError("Too many items in one order");

  const merged = new Map();
  for (const item of items) {
    const id = String(item?.product ?? "");
    const variant = item?.variant === undefined || item?.variant === null || item?.variant === "" ? null : String(item.variant);
    const qty = item?.quantity;
    if (!mongoose.Types.ObjectId.isValid(id)) throw new PricingError("Invalid product in cart");
    if (variant !== null && !mongoose.Types.ObjectId.isValid(variant)) throw new PricingError("Invalid product option in cart");
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY_PER_ITEM) {
      throw new PricingError(`Quantity must be a whole number between 1 and ${MAX_QTY_PER_ITEM}`);
    }
    const key = `${id}:${variant || ""}`;
    const line = merged.get(key) || { product: id, ...(variant && { variant }), quantity: 0 };
    line.quantity += qty;
    merged.set(key, line);
  }
  for (const line of merged.values()) {
    if (line.quantity > MAX_QTY_PER_ITEM) throw new PricingError(`Quantity must be at most ${MAX_QTY_PER_ITEM}`);
  }
  return [...merged.values()];
};

const computeCouponDiscount = (coupon, subtotal, now = new Date()) => {
  if (!coupon || !coupon.isActive) throw new PricingError("Invalid or expired coupon code");
  if (coupon.expiryDate && now > coupon.expiryDate) throw new PricingError("Coupon has expired");
  if (subtotal < (coupon.minPurchase || 0)) {
    throw new PricingError(`Minimum purchase of ${formatMoney(coupon.minPurchase)} required`);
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
const quoteOrder = async ({ items, shippingSpeed: speedId, giftOptions, couponCode, user, shippingState, shippingAddress }) => {
  const store = getStore();
  const lines = normalizeItems(items);
  const speed = speedId === undefined ? store.shipping.speeds[0] : shippingSpeed(String(speedId), store);
  if (!speed) throw new PricingError("Invalid shipping speed");

  const products = await Product.find({ _id: { $in: [...new Set(lines.map((l) => l.product))] } })
    .select("name sku price stock flashSale isApproved archived taxRate hsnCode variants")
    .lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const now = new Date();
  const pricedItems = lines.map(({ product, variant: variantId, quantity }) => {
    const p = byId.get(product);
    if (!p || p.isApproved === false || p.archived === true) throw new PricingError("A product in your cart is no longer available");
    const base = { product: p._id, name: p.name, quantity, taxRate: p.taxRate, hsnCode: p.hsnCode };
    if (p.variants?.length) {
      if (!variantId) throw new PricingError(`Choose ${p.name} options before checking out`);
      const v = p.variants.find((x) => String(x._id) === variantId);
      if (!v) throw new PricingError(`The option you chose for ${p.name} is no longer available`);
      const label = variantLabel(v);
      if (v.stock < quantity) throw new PricingError(`Insufficient stock for ${p.name} (${label})`, 409);
      // A live flash sale prices every variant; otherwise a variant's own price wins.
      const price = isFlashSaleLive(p, now) ? p.flashSale.discountPrice : typeof v.price === "number" ? v.price : p.price;
      return { ...base, variant: v._id, variantLabel: label, sku: v.sku || p.sku || undefined, price: round2(price) };
    }
    if (variantId) throw new PricingError(`${p.name} has no options to choose`);
    if (p.stock < quantity) throw new PricingError(`Insufficient stock for ${p.name}`, 409);
    return { ...base, sku: p.sku || undefined, price: round2(unitPrice(p, now)) };
  });

  const subtotal = round2(pricedItems.reduce((s, i) => s + i.price * i.quantity, 0));
  const { freeShippingThreshold, freeShippingSpeeds } = store.shipping;
  const freeShipping =
    (store.features.premiumMembership && user?.isPremium) ||
    (freeShippingThreshold !== null && freeShippingSpeeds.includes(speed.id) && subtotal > freeShippingThreshold);
  const shippingCost = freeShipping ? 0 : speed.price;
  const giftWrapCost = store.features.giftWrap && giftOptions?.isGift === true ? store.checkout.giftWrapFee : 0;

  let discount = 0;
  let appliedCode = null;
  if (couponCode) {
    if (typeof couponCode !== "string") throw new PricingError("Invalid coupon code");
    const coupon = await Coupon.findOne({ code: couponCode.trim().toUpperCase() });
    discount = computeCouponDiscount(coupon, subtotal, now);
    appliedCode = coupon.code;
  }

  const state = typeof shippingState === "string" ? shippingState : shippingAddress?.state;
  const taxed = computeTax({
    items: pricedItems,
    subtotal,
    shippingCost,
    giftWrapCost,
    discount,
    shippingState: typeof state === "string" ? state.slice(0, 60) : undefined,
    store,
  });
  const itemsOut = pricedItems.map(({ taxRate, hsnCode, ...item }, i) =>
    taxed.tax ? { ...item, hsnCode: hsnCode || undefined, ...taxed.items[i] } : item
  );

  const totalPrice = round2(subtotal + shippingCost + giftWrapCost - discount + taxed.extra);
  return {
    items: itemsOut,
    tax: taxed.tax,
    subtotal,
    shippingCost,
    giftWrapCost,
    discount,
    couponCode: appliedCode,
    totalPrice,
    shippingSpeed: speed.id,
    currency: store.currency.code,
  };
};

// Stripe amounts are in the smallest currency unit (paise for INR, cents for USD, yen for JPY).
const toMinorUnits = (amount) => Math.round(amount * 10 ** currencyDigits());

module.exports = {
  PricingError,
  quoteOrder,
  normalizeItems,
  computeCouponDiscount,
  isFlashSaleLive,
  toMinorUnits,
  variantLabel,
};
