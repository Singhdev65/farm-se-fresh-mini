// Sales tax / GST on an order, from the store config's `tax` settings.
//
// Each line is taxed at its product's rate (or the default). A coupon discount
// is spread over the items in proportion to their value before tax is worked
// out, so tax is charged on what the customer actually pays. Shipping and gift
// wrap use tax.shippingRate (or the default rate).
//
// inclusive mode: prices already contain tax. The total does not change; the
//   tax inside it is shown. Tax in a gross amount g at rate r is g * r / (100 + r).
// exclusive mode: tax is added on top of the total.
const { currencyDigits } = require("../config/store");

const round = (n) => {
  const f = 10 ** currencyDigits();
  return Math.round(n * f) / f;
};

const sameState = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

/**
 * @param {object} p
 * @param {{ price, quantity, taxRate? }[]} p.items  items with their unit price and the product's own rate (if any)
 * @param {number} p.subtotal, p.shippingCost, p.giftWrapCost, p.discount
 * @param {string} [p.shippingState] state the order ships to (for CGST/SGST vs IGST)
 * @param {object} p.store store config
 * @returns {{ items: { taxRate, taxAmount }[], tax: object|null, extra: number }}
 *   extra is what to add to the total (0 in inclusive mode).
 */
const computeTax = ({ items, subtotal, shippingCost, giftWrapCost, discount, shippingState, store }) => {
  const cfg = store.tax;
  if (!cfg.enabled) return { items: items.map(() => ({})), tax: null, extra: 0 };

  const inclusive = cfg.mode === "inclusive";
  const taxOn = (amount, rate) => (inclusive ? (amount * rate) / (100 + rate) : (amount * rate) / 100);
  const share = subtotal > 0 ? discount / subtotal : 0;

  const byRate = new Map();
  const add = (rate, taxable, amount) => {
    const r = byRate.get(rate) || { rate, taxable: 0, amount: 0 };
    r.taxable += taxable;
    r.amount += amount;
    byRate.set(rate, r);
  };

  const lineTax = items.map((item) => {
    const rate = typeof item.taxRate === "number" ? item.taxRate : cfg.defaultRate;
    const net = item.price * item.quantity * (1 - share);
    const amount = round(taxOn(net, rate));
    add(rate, inclusive ? net - amount : net, amount);
    return { taxRate: rate, taxAmount: amount };
  });

  const chargeRate = cfg.shippingRate ?? cfg.defaultRate;
  const charges = shippingCost + giftWrapCost;
  if (charges > 0) {
    const amount = round(taxOn(charges, chargeRate));
    add(chargeRate, inclusive ? charges - amount : charges, amount);
  }

  const total = round([...byRate.values()].reduce((s, r) => s + r.amount, 0));
  const interState = cfg.splitByState && shippingState && !sameState(shippingState, cfg.sellerState);
  const split = cfg.splitByState && !interState;

  // One row per rate. Split rows halve the rate and amount (CGST + SGST).
  const rates = [...byRate.values()]
    .filter((r) => r.rate > 0)
    .sort((a, b) => a.rate - b.rate)
    .map((r) => ({ rate: r.rate, taxable: round(r.taxable), amount: round(r.amount) }));

  let breakdown;
  if (split) {
    const cgst = round(total / 2);
    breakdown = [
      { name: "CGST", amount: cgst },
      { name: "SGST", amount: round(total - cgst) },
    ];
  } else {
    breakdown = [{ name: cfg.splitByState ? "IGST" : cfg.label, amount: total }];
  }

  return {
    items: lineTax,
    extra: inclusive ? 0 : total,
    tax: {
      label: cfg.label,
      mode: cfg.mode,
      total,
      rates,
      breakdown: total > 0 ? breakdown : [],
      placeOfSupply: shippingState || undefined,
      registrationLabel: cfg.registrationLabel,
      registrationNumber: cfg.registrationNumber || undefined,
    },
  };
};

module.exports = { computeTax };
