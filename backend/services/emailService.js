// Customer emails. Wording comes from the store config's `emails.templates`
// (with {{placeholders}}), the look from the store theme, and delivery from
// emailTransport (SMTP, Resend, SendGrid, Postmark, or the console).
const { getStore } = require("../config/store");
const transport = require("./emailTransport");

const escapeHtml = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// FRONTEND_URL may list several origins; links use the first.
const frontendUrl = () => (process.env.FRONTEND_URL || "http://localhost:5173").split(",")[0].trim().replace(/\/$/, "");

// Replace {{key}} with vars[key]. Unknown keys become empty. Values are escaped for HTML when asked.
const fill = (template, vars, { html = false } = {}) =>
  String(template || "").replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => {
    const v = vars[k] ?? "";
    return html ? escapeHtml(v) : String(v);
  });

// Subjects and headers must stay on one line.
const oneLine = (s) => s.replace(/[\r\n]+/g, " ").trim();

const baseVars = (store) => ({
  storeName: store.name,
  shortName: store.shortName,
  supportEmail: store.contact.email,
});

const sender = (store, env = process.env) => {
  const parsed = transport.parseAddress(transport.fromAddress(env));
  return {
    from: { name: store.emails.fromName || parsed.name || store.name, email: parsed.email },
    replyTo: store.emails.replyTo || store.contact.email || undefined,
  };
};

// The shared frame, in the store's colours. `blocks` are already-safe HTML.
const layout = (store, { heading, intro, blocks = [], button, footer }) => {
  const brand = store.theme.primary[700];
  const logo = store.logoUrl
    ? `<img src="${escapeHtml(store.logoUrl)}" alt="${escapeHtml(store.name)}" style="max-height:48px">`
    : `<span style="background:${brand};color:white;padding:8px 20px;border-radius:999px;font-weight:700;font-size:18px">${escapeHtml(store.logoEmoji)} ${escapeHtml(store.shortName)}</span>`;
  return `<!DOCTYPE html><html><body style="margin:0;background:#f3f4f6">
  <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:auto;padding:32px;background:#ffffff;border-radius:16px">
    <div style="text-align:center;margin-bottom:24px">${logo}</div>
    ${heading ? `<h2 style="color:#111827;margin:0 0 12px">${heading}</h2>` : ""}
    ${intro ? `<p style="color:#374151;line-height:1.5">${intro}</p>` : ""}
    ${blocks.join("\n")}
    ${button ? `<a href="${escapeHtml(button.href)}" style="display:inline-block;background:${brand};color:white;padding:14px 28px;border-radius:12px;text-decoration:none;font-weight:700;margin:16px 0">${button.label}</a>` : ""}
    ${footer ? `<p style="color:#9ca3af;font-size:12px;border-top:1px solid #e5e7eb;padding-top:16px;margin-top:24px">${footer}</p>` : ""}
  </div></body></html>`;
};

/**
 * Build a message from a template. Returns null when the template is switched off.
 * @param {string} key  template name in store.emails.templates
 * @param {object} vars placeholder values
 * @param {{ blocks?: {html,text}[], href?: string }} extra
 */
const compose = (key, vars, { blocks = [], href } = {}, store = getStore()) => {
  const t = store.emails.templates[key];
  if (t.enabled === false) return null;
  const all = { ...baseVars(store), ...vars };
  const h = (s) => fill(s, all, { html: true });
  const p = (s) => fill(s, all);
  const html = layout(store, {
    heading: h(t.heading),
    intro: h(t.intro),
    blocks: blocks.map((b) => b.html),
    button: href && t.button ? { href, label: h(t.button) } : null,
    footer: h(store.emails.footer),
  });
  const text = [p(t.heading), p(t.intro), ...blocks.map((b) => b.text), href ? `${p(t.button || "Open")}: ${href}` : "", p(store.emails.footer)]
    .filter(Boolean)
    .join("\n\n");
  return { subject: oneLine(p(t.subject)), html, text };
};

// Send, logging rather than throwing: an email problem must never fail a sign-in or an order.
const send = async (to, message, { env = process.env, store = getStore(), fetchImpl } = {}) => {
  if (!message || !to) return false;
  try {
    await transport.deliver({ to, ...sender(store, env), ...message }, { env, fetchImpl });
    return true;
  } catch (err) {
    console.error(`Email send error (${transport.providerName(env)}):`, err.message);
    return false;
  }
};

const money = (store, amount, currency) =>
  new Intl.NumberFormat(store.currency.locale, { style: "currency", currency: currency || store.currency.code }).format(Number(amount) || 0);

const statusLabel = (status) => String(status || "").replace(/_/g, " ");

// ---- the emails ----

const OTP_MINUTES = 10;
const RESET_MINUTES = 60;

exports.sendOTPEmail = (to, otp) => {
  const store = getStore();
  const brand = store.theme.primary[700];
  return send(
    to,
    compose(
      "otp",
      { code: otp, minutes: OTP_MINUTES },
      {
        blocks: [
          {
            html: `<div style="background:#f9fafb;border-radius:12px;padding:24px;text-align:center;margin:24px 0;border:2px solid ${store.theme.primary[100]}"><span style="font-size:40px;font-weight:800;letter-spacing:12px;color:${brand}">${escapeHtml(otp)}</span></div>
<p style="color:#9ca3af;font-size:12px">If you didn't ask for this, ignore this email. Never share this code.</p>`,
            text: `Your code: ${otp}\n\nIf you didn't ask for this, ignore this email. Never share this code.`,
          },
        ],
      },
      store
    )
  );
};

exports.sendPasswordResetEmail = (to, resetUrl) =>
  send(
    to,
    compose("passwordReset", { minutes: RESET_MINUTES }, {
      href: resetUrl,
      blocks: [{ html: `<p style="color:#9ca3af;font-size:12px">If you didn't ask for this, ignore this email.</p>`, text: "If you didn't ask for this, ignore this email." }],
    })
  );

exports.sendWelcomeEmail = (to, name) => {
  const store = getStore();
  const extra = store.copy.welcomeEmail;
  return send(
    to,
    compose(
      "welcome",
      { name },
      { href: `${frontendUrl()}/products`, blocks: extra ? [{ html: `<p style="color:#374151">${escapeHtml(extra)}</p>`, text: extra }] : [] },
      store
    )
  );
};

// Item list and totals, shared by the confirmation email.
const orderSummary = (store, order) => {
  const m = (n) => money(store, n, order.currency);
  const rows = (order.items || []).map((i) => ({ label: `${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ""} × ${i.quantity}`, value: m(i.price * i.quantity) }));
  const totals = [];
  if (order.subtotal !== undefined) totals.push({ label: "Subtotal", value: m(order.subtotal) });
  if (order.shippingCost !== undefined) totals.push({ label: "Shipping", value: order.shippingCost ? m(order.shippingCost) : "Free" });
  if (order.giftWrapCost > 0) totals.push({ label: "Gift wrap", value: m(order.giftWrapCost) });
  if (order.discount > 0) totals.push({ label: "Discount", value: `-${m(order.discount)}` });
  if (order.tax?.mode === "exclusive") for (const b of order.tax.breakdown || []) totals.push({ label: b.name, value: m(b.amount) });
  totals.push({ label: "Total", value: m(order.totalPrice), strong: true });
  if (order.tax?.mode === "inclusive" && order.tax.total > 0) {
    totals.push({ label: `Includes ${(order.tax.breakdown || []).map((b) => `${b.name} ${m(b.amount)}`).join(" + ")}`, value: "" });
  }
  const tr = (r) =>
    `<tr><td style="padding:6px 0;color:#374151${r.strong ? ";font-weight:700" : ""}">${escapeHtml(r.label)}</td><td style="padding:6px 0;text-align:right;color:#111827${r.strong ? ";font-weight:700" : ""}">${escapeHtml(r.value)}</td></tr>`;
  return {
    html: `<table style="width:100%;border-collapse:collapse;margin:16px 0">${rows.map(tr).join("")}<tr><td colspan="2" style="border-top:1px solid #e5e7eb"></td></tr>${totals.map(tr).join("")}</table>`,
    text: [...rows, ...totals].map((r) => (r.value ? `${r.label}: ${r.value}` : r.label)).join("\n"),
  };
};

exports.sendOrderConfirmationEmail = (to, order) => {
  const store = getStore();
  const ref = order.orderId || order._id;
  return send(
    to,
    compose(
      "orderConfirmation",
      {
        orderId: ref,
        total: money(store, order.totalPrice, order.currency),
        invoiceNumber: order.invoiceNumber || "",
        deliveryEstimate: store.shipping.deliveryEstimate,
        name: order.shippingAddress?.name,
      },
      { href: `${frontendUrl()}/order/${order._id}`, blocks: [orderSummary(store, order)] },
      store
    )
  );
};

exports.sendOrderStatusEmail = (to, order) => {
  const store = getStore();
  if (!store.emails.templates.orderStatus.statuses.includes(order.status)) return Promise.resolve(false);
  return send(
    to,
    compose(
      "orderStatus",
      { orderId: order.orderId || order._id, status: statusLabel(order.status), name: order.shippingAddress?.name },
      { href: `${frontendUrl()}/order/${order._id}` },
      store
    )
  );
};

exports.sendLoginAlertEmail = (to, { ip, device, time }) =>
  send(
    to,
    compose("loginAlert", { ip, device, time }, {
      href: `${frontendUrl()}/profile`,
      blocks: [
        {
          html: `<ul style="color:#374151"><li>Time: ${escapeHtml(time)}</li><li>IP: ${escapeHtml(ip)}</li><li>Device: ${escapeHtml(device)}</li></ul>`,
          text: `Time: ${time}\nIP: ${ip}\nDevice: ${device}`,
        },
      ],
    })
  );

// For the admin "send a test email" button. Unlike the others, this reports failures.
exports.sendTestEmail = async (to, { env = process.env, store = getStore(), fetchImpl } = {}) => {
  const message = {
    subject: `Test email from ${store.name}`,
    html: layout(store, {
      heading: "Email is working",
      intro: escapeHtml(`This test was sent through ${transport.providerName(env)}. Customer emails from ${store.name} will look like this.`),
    }),
    text: `Email is working. This test was sent through ${transport.providerName(env)}.`,
  };
  await transport.deliver({ to, ...sender(store, env), ...message }, { env, fetchImpl });
  return { provider: transport.providerName(env) };
};

// Exposed for tests and for previewing templates.
exports.compose = compose;
exports.fill = fill;
exports.emailStatus = (env = process.env, store = getStore()) => {
  const s = sender(store, env);
  return {
    provider: transport.providerName(env),
    from: s.from.email ? transport.formatAddress(s.from) : "",
    replyTo: s.replyTo || "",
    problems: transport.checkEmailEnv(env),
  };
};
