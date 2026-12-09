const speakeasy = require("speakeasy");
const QRCode = require("qrcode");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const auth = require("../services/authSecurity");

const TOTP_STEP = 30;
const TOTP_WINDOW = 1; // accept the previous, current and next 30-second code

const getUserFromToken = (req) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) return null;
    const decoded = jwt.verify(header.split(" ")[1], process.env.JWT_SECRET);
    if (decoded.require2FA) return null; // a 2FA temp token is not a login
    return decoded;
  } catch { return null; }
};

const fail = (res, err) => {
  console.error(err);
  res.status(500).json({ message: "Something went wrong. Please try again." });
};

/**
 * Verify a TOTP code and reject reuse of a code that was already accepted.
 * Records the accepted time step on the user (caller saves).
 */
const checkTotp = (user, code) => {
  if (!user?.twoFactorSecret || typeof code !== "string" || !/^\d{6}$/.test(code)) return false;
  const delta = speakeasy.totp.verifyDelta({
    secret: user.twoFactorSecret,
    encoding: "base32",
    token: code,
    window: TOTP_WINDOW,
    step: TOTP_STEP,
  });
  if (!delta) return false;
  const step = Math.floor(Date.now() / 1000 / TOTP_STEP) + delta.delta;
  if (user.lastTotpStep !== undefined && step <= user.lastTotpStep) return false;
  user.lastTotpStep = step;
  return true;
};

exports.checkTotp = checkTotp;

// Setup 2FA — generate secret + QR code
exports.setup2FA = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });

    const user = await User.findById(decoded.id);
    if (!user) return res.status(401).json({ message: "Unauthorized" });
    if (user.twoFactorEnabled) return res.status(400).json({ message: "2FA is already enabled. Disable it first." });

    const secret = speakeasy.generateSecret({ name: `FarmFresh (${user.email})`, length: 20 });
    user.twoFactorSecret = secret.base32;
    user.lastTotpStep = undefined;
    await user.save();

    const qrCodeDataURL = await QRCode.toDataURL(secret.otpauth_url);
    res.json({ secret: secret.base32, qrCode: qrCodeDataURL });
  } catch (err) {
    fail(res, err);
  }
};

// Verify TOTP and enable 2FA
exports.verify2FA = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });

    const user = await User.findById(decoded.id);
    if (!user || !checkTotp(user, req.body.token)) return res.status(400).json({ message: "Invalid 2FA code" });

    user.twoFactorEnabled = true;
    await user.save();
    res.json({ message: "2FA enabled successfully" });
  } catch (err) {
    fail(res, err);
  }
};

// Disable 2FA
exports.disable2FA = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });

    const user = await User.findById(decoded.id);
    if (!user || !user.twoFactorEnabled || !checkTotp(user, req.body.token)) {
      return res.status(400).json({ message: "Invalid 2FA code" });
    }

    user.twoFactorEnabled = false;
    user.twoFactorSecret = undefined;
    user.lastTotpStep = undefined;
    await user.save();
    res.json({ message: "2FA disabled" });
  } catch (err) {
    fail(res, err);
  }
};

// Validate 2FA code during login (uses the temp token from any login path)
exports.validateLogin2FA = async (req, res) => {
  let decoded;
  try {
    decoded = jwt.verify(String(req.body.tempToken ?? ""), process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: "Your sign-in expired. Please log in again." });
  }
  if (!decoded.require2FA) return res.status(400).json({ message: "Invalid temp token" });

  try {
    const user = await User.findById(decoded.id);
    if (!user || !user.twoFactorEnabled) return res.status(401).json({ message: "Your sign-in expired. Please log in again." });
    const block = auth.accountBlock(user);
    if (block) return res.status(block.status).json({ message: block.message });

    if (user.isLocked()) return res.status(423).json({ message: "Too many failed attempts. Try again later." });
    if (!checkTotp(user, req.body.code)) {
      await user.incFailedAttempts();
      return res.status(400).json({ message: "Invalid 2FA code" });
    }
    user.failedLoginAttempts = 0;
    user.lockUntil = undefined;

    const tokens = await auth.startSession(user, req);
    res.json({ ...tokens, user: auth.publicUser(user) });
  } catch (err) {
    fail(res, err);
  }
};
