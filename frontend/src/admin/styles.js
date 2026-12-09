// Shared class names and labels for the admin panel.
export const inputClass =
  "w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 disabled:bg-gray-50";

export const buttonClass = {
  primary: "inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-primary-700 hover:bg-primary-600 text-white text-sm font-semibold disabled:opacity-50 transition-colors",
  secondary: "inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-sm font-semibold disabled:opacity-50 transition-colors",
  danger: "inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-sm font-semibold disabled:opacity-50 transition-colors",
};

export const ORDER_STATUSES = ["pending", "confirmed", "packed", "shipped", "out_for_delivery", "delivered", "cancelled", "returned_requested", "returned"];
export const statusLabel = (s) => s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
export const statusColor = (s) =>
  ({ delivered: "green", cancelled: "red", returned: "gray", returned_requested: "amber", pending: "amber", shipped: "blue", out_for_delivery: "blue" })[s] || "purple";
export const paymentColor = (s) => ({ paid: "green", failed: "red", refunded: "gray" })[s] || "amber";
