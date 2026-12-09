const nodemailer = require("nodemailer");
const { getStore } = require("../config/store");

const transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE || "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

const escapeHtml = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// FRONTEND_URL may list several origins; links use the first.
const frontendUrl = () => (process.env.FRONTEND_URL || "http://localhost:5173").split(",")[0].trim().replace(/\/$/, "");

// Strip characters that could break out of the quoted display name.
const fromName = () => getStore().name.replace(/["\r\n<>]/g, "");

const sendEmail = async ({ to, subject, html }) => {
  try {
    await transporter.sendMail({
      from: `"${fromName()}" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html,
    });
  } catch (err) {
    console.error("Email send error:", err.message);
  }
};

// Shared look for every email, in the store's colours.
const layout = (body, { width = 480 } = {}) => {
  const s = getStore();
  const brand = s.theme.primary[700];
  return `
      <div style="font-family:Inter,sans-serif;max-width:${width}px;margin:auto;padding:32px;background:#f9fafb;border-radius:16px">
        <div style="text-align:center;margin-bottom:24px">
          <span style="background:${brand};color:white;padding:8px 20px;border-radius:999px;font-weight:700;font-size:18px">${escapeHtml(s.logoEmoji)} ${escapeHtml(s.shortName)}</span>
        </div>
        ${body}
      </div>
    `;
};

const button = (href, label) =>
  `<a href="${href}" style="display:inline-block;background:${getStore().theme.primary[700]};color:white;padding:14px 28px;border-radius:12px;text-decoration:none;font-weight:700;margin:16px 0">${escapeHtml(label)}</a>`;

exports.sendOTPEmail = (to, otp) =>
  sendEmail({
    to,
    subject: `Your ${getStore().shortName} OTP Code`,
    html: layout(`
        <h2 style="text-align:center;color:#111827">Verification Code</h2>
        <p style="color:#6b7280;text-align:center">Use the code below to verify your account. It expires in <strong>10 minutes</strong>.</p>
        <div style="background:white;border-radius:12px;padding:24px;text-align:center;margin:24px 0;border:2px solid ${getStore().theme.primary[100]}">
          <span style="font-size:40px;font-weight:800;letter-spacing:12px;color:${getStore().theme.primary[700]}">${escapeHtml(otp)}</span>
        </div>
        <p style="color:#9ca3af;font-size:12px;text-align:center">If you didn't request this, please ignore this email. Never share this code.</p>
    `),
  });

exports.sendPasswordResetEmail = (to, resetUrl) =>
  sendEmail({
    to,
    subject: `Reset your ${getStore().shortName} password`,
    html: layout(`
        <h2 style="color:#111827">Reset your password</h2>
        <p style="color:#6b7280">Click the button below to reset your password. This link expires in <strong>1 hour</strong>.</p>
        ${button(resetUrl, "Reset Password")}
        <p style="color:#9ca3af;font-size:12px">If you didn't request this, please ignore this email.</p>
    `),
  });

exports.sendOrderConfirmationEmail = (to, order) => {
  const s = getStore();
  const total = new Intl.NumberFormat(s.currency.locale, { style: "currency", currency: order.currency || s.currency.code })
    .format(order.totalPrice || 0);
  const ref = order.orderId || order._id;
  return sendEmail({
    to,
    subject: `Order Confirmed! #${ref}`,
    html: layout(
      `
        <h2 style="color:${s.theme.primary[700]}">🎉 Order Confirmed!</h2>
        <p style="color:#374151">Thank you! Your order <strong>#${escapeHtml(ref)}</strong> has been placed successfully.</p>
        <p style="color:#374151">Total: <strong>${escapeHtml(total)}</strong></p>
        ${s.shipping.deliveryEstimate ? `<p style="color:#6b7280">Expected delivery: <strong>${escapeHtml(s.shipping.deliveryEstimate)}</strong></p>` : ""}
        ${button(`${frontendUrl()}/orders`, "View your orders")}
    `,
      { width: 520 }
    ),
  });
};

exports.sendWelcomeEmail = (to, name) => {
  const s = getStore();
  return sendEmail({
    to,
    subject: `Welcome to ${s.name}! ${s.logoEmoji}`.trim(),
    html: layout(`
        <h2 style="color:${s.theme.primary[700]}">Welcome, ${escapeHtml(name)}!</h2>
        <p style="color:#374151">Thank you for joining ${escapeHtml(s.name)}. ${escapeHtml(s.copy.welcomeEmail || "")}</p>
        ${button(`${frontendUrl()}/products`, "Start Shopping")}
    `),
  });
};

exports.sendLoginAlertEmail = (to, { ip, device, time }) =>
  sendEmail({
    to,
    subject: `New Login to Your ${getStore().shortName} Account`,
    html: layout(`
        <h2 style="color:#111827">🔐 New Login Detected</h2>
        <p style="color:#374151">A new login was detected on your account:</p>
        <ul style="color:#374151">
          <li>Time: ${escapeHtml(time)}</li>
          <li>IP: ${escapeHtml(ip)}</li>
          <li>Device: ${escapeHtml(device)}</li>
        </ul>
        <p style="color:#9ca3af;font-size:12px">If this was you, no action needed. Otherwise, <a href="${frontendUrl()}/profile">secure your account</a>.</p>
    `),
  });

