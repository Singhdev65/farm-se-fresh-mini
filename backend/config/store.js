// Store settings: everything that changes from one vendor to the next.
//
// Defaults below describe the original Farm-se-Fresh store. A vendor overrides
// any of them in a JSON file (STORE_CONFIG_PATH, or backend/store.config.json
// if it exists). The file is deep-merged over the defaults and validated at
// startup, so a typo fails fast instead of reaching a customer.
const fs = require("fs");
const path = require("path");
const { z } = require("zod");

const DEFAULTS = {
  name: "Farm-se-Fresh",
  shortName: "FarmFresh",
  tagline: "Fresh organic groceries delivered",
  description:
    "Farm-se-Fresh delivers fresh organic vegetables, fruits, dairy, grains and more straight from local farms to your door.",
  logoUrl: "",
  logoEmoji: "🌿",
  contact: {
    email: "support@farmfresh.com",
    phone: "+1 (800) 123-4567",
    address: "123 Farm Lane, Green Valley",
  },
  // Shown as the seller on invoices.
  legal: {
    name: "Farm Fresh Logistics",
    address: "123 Harvest Lane, Green Valley, Maharashtra - 400001",
  },
  social: { facebook: "", instagram: "", twitter: "", youtube: "" },
  // Hex colours. primary/secondary each take a full 50 to 900 palette.
  theme: {
    primary: {
      50: "#f0fdf4", 100: "#dcfce7", 200: "#bbf7d0", 300: "#86efac", 400: "#4ade80",
      500: "#22c55e", 600: "#16a34a", 700: "#15803d", 800: "#166534", 900: "#14532d",
    },
    secondary: {
      50: "#fefce8", 100: "#fef9c3", 200: "#fef08a", 300: "#fde047", 400: "#facc15",
      500: "#eab308", 600: "#ca8a04", 700: "#a16207", 800: "#854d0e", 900: "#713f12",
    },
  },
  currency: { code: "INR", locale: "en-IN" },
  shipping: {
    speeds: [
      { id: "standard", label: "Standard Delivery", price: 49, days: "3-5 days" },
      { id: "express", label: "Express Delivery", price: 99, days: "1-2 days" },
      { id: "priority", label: "Priority Delivery", price: 149, days: "Same day" },
    ],
    // Orders above this subtotal ship free on the speeds listed. null turns free shipping off.
    freeShippingThreshold: 499,
    freeShippingSpeeds: ["standard"],
    deliveryEstimate: "24–48 hours",
  },
  checkout: {
    giftWrapFee: 50,
    deliverySlots: ["08:00 AM - 12:00 PM", "12:00 PM - 04:00 PM", "04:00 PM - 08:00 PM"],
    // Any of "cod", "upi", "card".
    paymentMethods: ["card", "upi", "cod"],
    // Smallest order total accepted for card payments, in the store currency.
    cardMinimum: 50,
  },
  // Sales tax / GST. Off by default, so prices and totals stay as they are.
  tax: {
    enabled: false,
    label: "GST",
    // "inclusive": catalog prices already include tax (usual in India); the
    // invoice shows the tax inside them. "exclusive": tax is added at checkout.
    mode: "inclusive",
    // Rate in percent for products that don't set their own.
    defaultRate: 0,
    // Rate for shipping and gift wrap. null = use defaultRate.
    shippingRate: null,
    // Seller's tax number, shown on invoices (GSTIN in India).
    registrationLabel: "GSTIN",
    registrationNumber: "",
    // India: same-state orders split into CGST + SGST, other states pay IGST.
    // Leave splitByState off for a single tax line.
    splitByState: false,
    sellerState: "",
  },
  invoice: {
    // Invoice numbers are sequential: prefix + 6 digits (INV-000001).
    prefix: "INV-",
  },
  features: {
    giftWrap: true,
    deliverySlots: true,
    flashSales: true,
    premiumMembership: true,
  },
  // Storefront wording. Any key left out keeps the default.
  copy: {
    heroBadge: "Fresh Harvest, Daily Delivered",
    heroTitle: "Farm-Fresh",
    heroHighlight: "Goodness",
    heroTitleEnd: "at Your Door",
    heroSubtitle: "Organic vegetables, seasonal fruits, and wholesome dairy — straight from the farmers who grow them.",
    socialProof: "Loved by 10,000+ customers",
    perk2Title: "100% Organic",
    perk2Text: "Directly from farms",
    perk3Title: "Quality Assured",
    perk3Text: "Freshness guaranteed",
    ctaTitle: "Start Your Fresh Journey Today",
    ctaText: "Sign up and get 15% off your first order. Quality, freshness, and convenience guaranteed.",
    footerAbout:
      "From our farms directly to your table. We deliver the freshest organic produce, dairy, and groceries with a commitment to quality and sustainability.",
    newsletterPrompt: "Get seasonal offers in your inbox",
    searchPlaceholder: "Search fresh produce...",
    reviewPlaceholder: "How was the freshness?",
    stateLabel: "State",
    postalCodeLabel: "PIN code",
    welcomeEmail: "Explore our fresh organic produce and get 15% off your first order!",
    checkoutNote: "Your produce is harvested fresh only after payment. Delivered within your selected slot.",
  },
  // How products are described. Suggestions appear in the admin product form.
  catalog: {
    optionSuggestions: ["Weight", "Pack size"], // e.g. ["Size", "Colour"] for clothes and shoes
    attributeSuggestions: ["Origin", "Shelf life", "Storage"], // e.g. ["Author", "ISBN", "Publisher"] for books
    showUnit: true, // show the "unit" field (1 kg, 250 g) next to prices
  },
  // Customer emails. Text may use {{placeholders}}: every email has {{storeName}},
  // {{shortName}}, {{supportEmail}} and {{name}} (the customer's name, when known);
  // each template lists its own extras. The sending provider and its keys are set
  // with EMAIL_* environment variables, not here.
  emails: {
    fromName: "", // display name on the from address; empty uses the store name
    replyTo: "", // where customer replies go; empty uses contact.email
    footer: "You are receiving this email because you have an account at {{storeName}}.",
    templates: {
      // Sign-in and password emails cannot be switched off. Extras: {{code}}, {{minutes}}
      otp: {
        subject: "Your {{shortName}} verification code",
        heading: "Verification code",
        intro: "Use this code to verify your account. It expires in {{minutes}} minutes.",
      },
      // Extras: {{minutes}}
      passwordReset: {
        subject: "Reset your {{shortName}} password",
        heading: "Reset your password",
        intro: "Use the button below to choose a new password. The link expires in {{minutes}} minutes.",
        button: "Reset password",
      },
      welcome: {
        enabled: true,
        subject: "Welcome to {{storeName}}",
        heading: "Welcome, {{name}}!",
        intro: "Thank you for joining {{storeName}}.",
        button: "Start shopping",
      },
      // Extras: {{orderId}}, {{total}}, {{invoiceNumber}}, {{deliveryEstimate}}
      orderConfirmation: {
        enabled: true,
        subject: "Order confirmed: #{{orderId}}",
        heading: "Thank you for your order",
        intro: "We have received order #{{orderId}} and will let you know when it ships.",
        button: "View your order",
      },
      // Sent when an admin moves an order to one of `statuses`. Extras: {{orderId}}, {{status}}
      orderStatus: {
        enabled: true,
        statuses: ["shipped", "out_for_delivery", "delivered", "cancelled"],
        subject: "Order #{{orderId}}: {{status}}",
        heading: "Your order is {{status}}",
        intro: "Order #{{orderId}} is now {{status}}.",
        button: "Track your order",
      },
      // Extras: {{time}}, {{ip}}, {{device}}
      loginAlert: {
        enabled: true,
        subject: "New sign-in to your {{shortName}} account",
        heading: "New sign-in",
        intro: "Your account was just signed in to. If this was you, there is nothing to do.",
        button: "Secure your account",
      },
    },
  },
  heroImages: [
    "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=400",
    "https://images.unsplash.com/photo-1490885578174-acda8905c2c6?w=400",
    "https://images.unsplash.com/photo-1550583724-b2692b85b150?w=400",
    "https://images.unsplash.com/photo-1597362925123-77861d3fbac7?w=400",
  ],
  // Up to 12 categories to feature on the home page and footer. Leave empty to
  // list whatever categories the catalog has.
  featuredCategories: [
    { name: "Vegetables", emoji: "🥦" },
    { name: "Fruits", emoji: "🍓" },
    { name: "Dairy", emoji: "🥛" },
    { name: "Grains", emoji: "🌾" },
  ],
};

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "must be a #rrggbb colour");
const palette = z.object(
  Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((k) => [k, hex]))
);
const money = z.number().finite().nonnegative();
const PAYMENT_METHODS = ["cod", "upi", "card"];
// Kept in step with the Order model's status enum (checked by a test).
const ORDER_STATUSES = ["pending", "confirmed", "packed", "shipped", "out_for_delivery", "delivered", "cancelled", "returned_requested", "returned"];
const emailText = z.object({
  subject: z.string().min(1).max(200),
  heading: z.string().max(200),
  intro: z.string().max(1000),
});

const schema = z.object({
  name: z.string().min(1).max(80),
  shortName: z.string().min(1).max(40),
  tagline: z.string().max(160),
  description: z.string().max(400),
  logoUrl: z.string().max(500),
  logoEmoji: z.string().max(8),
  contact: z.object({ email: z.string().max(200), phone: z.string().max(40), address: z.string().max(300) }),
  legal: z.object({ name: z.string().min(1).max(120), address: z.string().max(400) }),
  social: z.record(z.string(), z.string().max(300)),
  theme: z.object({ primary: palette, secondary: palette }),
  currency: z.object({
    code: z.string().regex(/^[A-Z]{3}$/, "must be an ISO 4217 code such as INR or USD"),
    locale: z.string().min(2).max(20),
  }),
  shipping: z.object({
    speeds: z
      .array(
        z.object({
          id: z.string().regex(/^[a-z0-9_-]{1,30}$/),
          label: z.string().min(1).max(60),
          price: money,
          days: z.string().max(40),
        })
      )
      .min(1),
    freeShippingThreshold: money.nullable(),
    freeShippingSpeeds: z.array(z.string()),
    deliveryEstimate: z.string().max(80),
  }),
  checkout: z.object({
    giftWrapFee: money,
    deliverySlots: z.array(z.string().min(1).max(50)),
    paymentMethods: z.array(z.enum(PAYMENT_METHODS)).min(1),
    cardMinimum: money,
  }),
  tax: z.object({
    enabled: z.boolean(),
    label: z.string().min(1).max(20),
    mode: z.enum(["inclusive", "exclusive"]),
    defaultRate: z.number().min(0).max(100),
    shippingRate: z.number().min(0).max(100).nullable(),
    registrationLabel: z.string().max(20),
    registrationNumber: z.string().max(30),
    splitByState: z.boolean(),
    sellerState: z.string().max(60),
  }),
  invoice: z.object({ prefix: z.string().regex(/^[A-Za-z0-9/_-]{0,10}$/, "up to 10 letters, numbers, / - or _") }),
  features: z.object({
    giftWrap: z.boolean(),
    deliverySlots: z.boolean(),
    flashSales: z.boolean(),
    premiumMembership: z.boolean(),
  }),
  copy: z.record(z.string(), z.string().max(500)),
  catalog: z.object({
    optionSuggestions: z.array(z.string().min(1).max(30)).max(20),
    attributeSuggestions: z.array(z.string().min(1).max(40)).max(30),
    showUnit: z.boolean(),
  }),
  emails: z.object({
    fromName: z.string().max(80),
    replyTo: z.union([z.literal(""), z.string().email()]),
    footer: z.string().max(500),
    templates: z.object({
      otp: emailText,
      passwordReset: emailText.extend({ button: z.string().max(40) }),
      welcome: emailText.extend({ enabled: z.boolean(), button: z.string().max(40) }),
      orderConfirmation: emailText.extend({ enabled: z.boolean(), button: z.string().max(40) }),
      orderStatus: emailText.extend({
        enabled: z.boolean(),
        statuses: z.array(z.enum(ORDER_STATUSES)),
        button: z.string().max(40),
      }),
      loginAlert: emailText.extend({ enabled: z.boolean(), button: z.string().max(40) }),
    }),
  }),
  heroImages: z.array(z.string().max(500)).max(4),
  featuredCategories: z.array(z.object({ name: z.string().min(1).max(50), emoji: z.string().max(8).optional() })).max(12),
});

const isPlainObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

// Objects merge key by key; arrays and scalars replace.
const deepMerge = (base, override) => {
  if (!isPlainObject(base) || !isPlainObject(override)) return override === undefined ? base : override;
  const out = { ...base };
  for (const [k, v] of Object.entries(override)) out[k] = deepMerge(base[k], v);
  return out;
};

const deepFreeze = (obj) => {
  Object.values(obj).forEach((v) => v && typeof v === "object" && deepFreeze(v));
  return Object.freeze(obj);
};

const resolveConfigPath = (env) => {
  if (env.STORE_CONFIG_PATH) return path.resolve(env.STORE_CONFIG_PATH);
  const fallback = path.join(__dirname, "..", "store.config.json");
  return fs.existsSync(fallback) ? fallback : null;
};

// Returns { config, errors }. Never throws, so startup can report every problem at once.
const loadStoreConfig = (env = process.env) => {
  const file = resolveConfigPath(env);
  let overrides = {};
  if (file) {
    try {
      overrides = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch (err) {
      return { config: deepFreeze(structuredClone(DEFAULTS)), errors: [`Store config ${file}: ${err.message}`] };
    }
  }
  const merged = deepMerge(structuredClone(DEFAULTS), overrides);
  const parsed = schema.safeParse(merged);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((i) => `Store config ${i.path.join(".") || "(root)"}: ${i.message}`);
    return { config: deepFreeze(structuredClone(DEFAULTS)), errors };
  }
  const config = parsed.data;
  const ids = config.shipping.speeds.map((s) => s.id);
  const errors = [];
  if (config.tax.enabled && config.tax.splitByState && !config.tax.sellerState) {
    errors.push("Store config tax.sellerState: required when tax.splitByState is on");
  }
  if (new Set(ids).size !== ids.length) errors.push("Store config shipping.speeds: ids must be unique");
  for (const id of config.shipping.freeShippingSpeeds) {
    if (!ids.includes(id)) errors.push(`Store config shipping.freeShippingSpeeds: unknown speed "${id}"`);
  }
  try {
    new Intl.NumberFormat(config.currency.locale, { style: "currency", currency: config.currency.code });
  } catch {
    errors.push(`Store config currency: "${config.currency.locale}" / "${config.currency.code}" is not supported`);
  }
  return { config: deepFreeze(config), errors };
};

let current = loadStoreConfig().config;

const getStore = () => current;
// For tests and for re-reading the file after a change.
const setStore = (config) => {
  current = config;
  return current;
};

// Digits after the decimal point for the store currency (2 for INR/USD, 0 for JPY).
const currencyDigits = (code = current.currency.code) =>
  new Intl.NumberFormat("en", { style: "currency", currency: code }).resolvedOptions().maximumFractionDigits;

const formatMoney = (amount, store = current) =>
  new Intl.NumberFormat(store.currency.locale, { style: "currency", currency: store.currency.code }).format(
    Number(amount) || 0
  );

// What the storefront needs. Everything here is safe to show to anyone.
const publicStore = (store = current) => ({
  name: store.name,
  shortName: store.shortName,
  tagline: store.tagline,
  description: store.description,
  logoUrl: store.logoUrl,
  logoEmoji: store.logoEmoji,
  contact: store.contact,
  legal: store.legal,
  social: store.social,
  theme: store.theme,
  currency: { ...store.currency, digits: currencyDigits(store.currency.code) },
  shipping: store.shipping,
  checkout: {
    giftWrapFee: store.features.giftWrap ? store.checkout.giftWrapFee : 0,
    deliverySlots: store.features.deliverySlots ? store.checkout.deliverySlots : [],
    paymentMethods: store.checkout.paymentMethods,
    cardMinimum: store.checkout.cardMinimum,
  },
  features: store.features,
  tax: {
    enabled: store.tax.enabled,
    label: store.tax.label,
    mode: store.tax.mode,
    defaultRate: store.tax.defaultRate,
    registrationLabel: store.tax.registrationLabel,
    registrationNumber: store.tax.registrationNumber,
  },
  catalog: store.catalog,
  copy: store.copy,
  heroImages: store.heroImages,
  featuredCategories: store.featuredCategories,
});

module.exports = { ORDER_STATUSES, DEFAULTS, loadStoreConfig, getStore, setStore, publicStore, formatMoney, currencyDigits, deepMerge };
