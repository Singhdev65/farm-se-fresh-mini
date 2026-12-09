// Build-time settings, read once. Everything vendor-specific comes from GET /store instead.
export const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";
export const STRIPE_KEY = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || "";
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
export const GOOGLE_ENABLED = Boolean(GOOGLE_CLIENT_ID);

/** Absolute URL for an uploaded file: API paths like /uploads/x.jpg get the API host. */
export const assetUrl = (path) => (!path || /^(https?:|data:|blob:)/.test(path) ? path : `${API_BASE}${path}`);
