import { createContext, useCallback, useContext } from "react";

// Minimal settings used only if the API cannot be reached.
export const FALLBACK_SITE = {
  name: "Store",
  shortName: "Store",
  tagline: "",
  description: "",
  logoUrl: "",
  logoEmoji: "",
  contact: { email: "", phone: "", address: "" },
  legal: { name: "", address: "" },
  social: {},
  theme: null,
  currency: { code: "INR", locale: "en-IN", digits: 2 },
  shipping: { speeds: [], freeShippingThreshold: null, freeShippingSpeeds: [], deliveryEstimate: "" },
  checkout: { giftWrapFee: 0, deliverySlots: [], paymentMethods: ["cod"], cardMinimum: 0 },
  features: { giftWrap: false, deliverySlots: false, flashSales: false, premiumMembership: false },
  catalog: { optionSuggestions: [], attributeSuggestions: [], showUnit: false },
  tax: { enabled: false, label: "Tax", mode: "inclusive", defaultRate: 0, registrationLabel: "", registrationNumber: "" },
  copy: {},
  heroImages: [],
  featuredCategories: [],
};

export const SiteContext = createContext(FALLBACK_SITE);

/** Store settings from GET /store: name, theme, currency, shipping, copy and feature toggles. */
export const useSite = () => useContext(SiteContext);

const formatters = new Map();

/** Format an amount in the store currency, e.g. ₹499, ₹49.50 or $5.99. */
export const formatPrice = (site, amount, currency = site.currency.code) => {
  const key = `${site.currency.locale}|${currency}`;
  if (!formatters.has(key)) {
    let fmt;
    try {
      fmt = new Intl.NumberFormat(site.currency.locale, { style: "currency", currency, trailingZeroDisplay: "stripIfInteger" });
    } catch {
      fmt = new Intl.NumberFormat(undefined, { style: "currency", currency: "INR" });
    }
    formatters.set(key, fmt);
  }
  return formatters.get(key).format(Number(amount) || 0);
};

/** Hook form: const price = usePrice(); price(499). Stable between renders, so memoized children don't re-render. */
export const usePrice = () => {
  const site = useSite();
  return useCallback((amount, currency) => formatPrice(site, amount, currency), [site]);
};

/** Shipping cost the server will charge for a subtotal and speed (for display before checkout). */
export const shippingFor = (site, { subtotal, speedId, isPremium }) => {
  const speed = site.shipping.speeds.find((s) => s.id === speedId) || site.shipping.speeds[0];
  if (!speed) return 0;
  if (site.features.premiumMembership && isPremium) return 0;
  const { freeShippingThreshold, freeShippingSpeeds } = site.shipping;
  if (freeShippingThreshold !== null && freeShippingSpeeds.includes(speed.id) && subtotal > freeShippingThreshold) return 0;
  return speed.price;
};
