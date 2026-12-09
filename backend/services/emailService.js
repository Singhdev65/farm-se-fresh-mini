const nodemailer = require("nodemailer");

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

const sendEmail = async ({ to, subject, html }) => {
  try {
    await transporter.sendMail({
      from: `"FarmFresh 🌿" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html,
    });
  } catch (err) {
    console.error("Email send error:", err.message);
  }
};

exports.sendOTPEmail = (to, otp) =>
  sendEmail({
    to,
    subject: "Your FarmFresh OTP Code",
    html: `
      <div style="font-family:Inter,sans-serif;max-width:480px;margin:auto;padding:32px;background:#f9fafb;border-radius:16px">
        <div style="text-align:center;margin-bottom:24px">
          <span style="background:#15803d;color:white;padding:8px 20px;border-radius:999px;font-weight:700;font-size:18px">🌿 FarmFresh</span>
        </div>
        <h2 style="text-align:center;color:#111827">Verification Code</h2>
        <p style="color:#6b7280;text-align:center">Use the code below to verify your account. It expires in <strong>10 minutes</strong>.</p>
        <div style="background:white;border-radius:12px;padding:24px;text-align:center;margin:24px 0;border:2px solid #dcfce7">
          <span style="font-size:40px;font-weight:800;letter-spacing:12px;color:#15803d">${otp}</span>
        </div>
        <p style="color:#9ca3af;font-size:12px;text-align:center">If you didn't request this, please ignore this email. Never share this code.</p>
      </div>
    `,
  });

exports.sendPasswordResetEmail = (to, resetUrl) =>
  sendEmail({
    to,
    subject: "Reset your FarmFresh password",
    html: `
      <div style="font-family:Inter,sans-serif;max-width:480px;margin:auto;padding:32px;background:#f9fafb;border-radius:16px">
        <h2 style="color:#111827">Reset your password</h2>
        <p style="color:#6b7280">Click the button below to reset your password. This link expires in <strong>1 hour</strong>.</p>
        <a href="${resetUrl}" style="display:inline-block;background:#15803d;color:white;padding:14px 28px;border-radius:12px;text-decoration:none;font-weight:700;margin:16px 0">Reset Password</a>
        <p style="color:#9ca3af;font-size:12px">If you didn't request this, please ignore this email.</p>
      </div>
    `,
  });

exports.sendOrderConfirmationEmail = (to, order) =>
  sendEmail({
    to,
    subject: `Order Confirmed! #${order._id}`,
    html: `
      <div style="font-family:Inter,sans-serif;max-width:520px;margin:auto;padding:32px;background:#f9fafb;border-radius:16px">
        <h2 style="color:#15803d">🎉 Order Confirmed!</h2>
        <p style="color:#374151">Thank you! Your order <strong>#${order._id}</strong> has been placed successfully.</p>
        <p style="color:#374151">Total: <strong>₹${order.totalPrice?.toFixed(2)}</strong></p>
        <p style="color:#6b7280">Expected delivery: <strong>24–48 hours</strong></p>
      </div>
    `,
  });

exports.sendWelcomeEmail = (to, name) =>
  sendEmail({
    to,
    subject: "Welcome to FarmFresh! 🌿",
    html: `
      <div style="font-family:Inter,sans-serif;max-width:480px;margin:auto;padding:32px;background:#f9fafb;border-radius:16px">
        <h2 style="color:#15803d">Welcome, ${escapeHtml(name)}! 🌿</h2>
        <p style="color:#374151">Thank you for joining FarmFresh. Explore our fresh organic produce and get 15% off your first order!</p>
        <a href="${frontendUrl()}/products" style="display:inline-block;background:#15803d;color:white;padding:14px 28px;border-radius:12px;text-decoration:none;font-weight:700;margin:16px 0">Start Shopping</a>
      </div>
    `,
  });

exports.sendLoginAlertEmail = (to, { ip, device, time }) =>
  sendEmail({
    to,
    subject: "New Login to Your FarmFresh Account",
    html: `
      <div style="font-family:Inter,sans-serif;max-width:480px;margin:auto;padding:32px;background:#f9fafb;border-radius:16px">
        <h2 style="color:#111827">🔐 New Login Detected</h2>
        <p style="color:#374151">A new login was detected on your account:</p>
        <ul style="color:#374151">
          <li>Time: ${escapeHtml(time)}</li>
          <li>IP: ${escapeHtml(ip)}</li>
          <li>Device: ${escapeHtml(device)}</li>
        </ul>
        <p style="color:#9ca3af;font-size:12px">If this was you, no action needed. Otherwise, <a href="${frontendUrl()}/profile">secure your account</a>.</p>
      </div>
    `,
  });
