// Shared auth helpers: OTPs, sessions (refresh tokens), account status checks.
const crypto = require("crypto");
const jwt = require("jsonwebtoken");

const ACCESS_TTL = "15m";
const REFRESH_TTL_DAYS = 30;
const TEMP_2FA_TTL = "5m";
const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const MAX_SESSIONS = 10;
const MIN_PASSWORD_LENGTH = 8;

const secret = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
};

const sha256 = (value) => crypto.createHash("sha256").update(String(value)).digest("hex");

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

const signAccessToken = (id) => jwt.sign({ id: String(id) }, secret("JWT_SECRET"), { expiresIn: ACCESS_TTL });
const signRefreshToken = (id) =>
  jwt.sign({ id: String(id), jti: crypto.randomUUID() }, secret("JWT_REFRESH_SECRET"), { expiresIn: `${REFRESH_TTL_DAYS}d` });
const signTemp2FAToken = (id) =>
  jwt.sign({ id: String(id), require2FA: true }, secret("JWT_SECRET"), { expiresIn: TEMP_2FA_TTL });

// ─── OTP ─────────────────────────────────────────────────────────────────────

// Cryptographically random 6-digit code. Only its hash is stored.
const issueOtp = (user, purpose) => {
  const otp = String(crypto.randomInt(100000, 1000000));
  user.otpCode = sha256(otp);
  user.otpExpires = new Date(Date.now() + OTP_TTL_MS);
  user.otpPurpose = purpose;
  user.otpAttempts = 0;
  return otp;
};

const clearOtp = (user) => {
  user.otpCode = undefined;
  user.otpExpires = undefined;
  user.otpPurpose = undefined;
  user.otpAttempts = 0;
};

/**
 * Check an OTP. Counts failed attempts and burns the code after MAX_OTP_ATTEMPTS.
 * Saves the user. Returns true when valid (the code is then cleared).
 */
const verifyOtp = async (user, otp, purposes) => {
  const allowed = Array.isArray(purposes) ? purposes : [purposes];
  const usable =
    user.otpCode &&
    user.otpExpires && user.otpExpires.getTime() > Date.now() &&
    allowed.includes(user.otpPurpose) &&
    (user.otpAttempts || 0) < MAX_OTP_ATTEMPTS;

  if (usable && typeof otp === "string" && /^\d{6}$/.test(otp) && safeEqual(sha256(otp), user.otpCode)) {
    clearOtp(user);
    await user.save();
    return true;
  }
  if (user.otpCode) {
    user.otpAttempts = (user.otpAttempts || 0) + 1;
    if (user.otpAttempts >= MAX_OTP_ATTEMPTS) clearOtp(user);
    await user.save();
  }
  return false;
};

// ─── Account status ──────────────────────────────────────────────────────────

// Returns { status, message } when the account may not sign in, else null.
const accountBlock = (user) => {
  if (user.isBlocked) return { status: 403, message: "Your account has been blocked. Please contact support." };
  return null;
};

// ─── Sessions ────────────────────────────────────────────────────────────────

const deviceOf = (req) => req.headers["user-agent"]?.slice(0, 100) || "Unknown";

const pruneSessions = (user) => {
  const cutoff = Date.now() - REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000;
  user.refreshTokens = user.refreshTokens
    .filter((t) => new Date(t.createdAt).getTime() > cutoff)
    .sort((a, b) => new Date(b.lastUsed) - new Date(a.lastUsed))
    .slice(0, MAX_SESSIONS - 1);
};

/** Create tokens for a fully authenticated user and store the refresh token hash. Saves the user. */
const startSession = async (user, req, device = deviceOf(req)) => {
  const accessToken = signAccessToken(user._id);
  const refreshToken = signRefreshToken(user._id);
  pruneSessions(user);
  user.refreshTokens.push({ tokenHash: sha256(refreshToken), device, ip: req.ip, lastUsed: new Date() });
  // Signing in again reactivates a deactivated account.
  if (user.isActive === false) {
    user.isActive = true;
    user.deactivatedAt = undefined;
  }
  user.lastLoginIp = req.ip;
  user.lastLoginDevice = device;
  await user.save();
  return { accessToken, refreshToken };
};

// Find the stored session for a raw refresh token (hashed, or plaintext from before hashing).
const findSession = (user, refreshToken) => {
  const hash = sha256(refreshToken);
  return user.refreshTokens.find((t) => (t.tokenHash && safeEqual(t.tokenHash, hash)) || (t.token && safeEqual(t.token, refreshToken)));
};

/**
 * What the client may see about a user.
 */
const publicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  profilePicture: user.profilePicture,
  isEmailVerified: user.isEmailVerified,
  phone: user.phone,
  twoFactorEnabled: user.twoFactorEnabled,
  isPremium: user.isPremium,
});

/**
 * Finish a login: either ask for the 2FA code or start a session.
 * Every login path (password, OTP, Google) goes through here so 2FA can't be skipped.
 */
const completeLogin = async (user, req, device) => {
  if (user.twoFactorEnabled) return { require2FA: true, tempToken: signTemp2FAToken(user._id) };
  const tokens = await startSession(user, req, device);
  return { ...tokens, user: publicUser(user) };
};

const validatePassword = (password) => {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  if (password.length > 128) return "Password is too long";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Password must contain letters and numbers";
  return null;
};

const isEmail = (v) => typeof v === "string" && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const normalizeEmail = (v) => (typeof v === "string" ? v.trim().toLowerCase() : "");

module.exports = {
  sha256,
  safeEqual,
  signAccessToken,
  signRefreshToken,
  signTemp2FAToken,
  issueOtp,
  verifyOtp,
  clearOtp,
  accountBlock,
  startSession,
  findSession,
  completeLogin,
  publicUser,
  validatePassword,
  isEmail,
  normalizeEmail,
  deviceOf,
  MAX_OTP_ATTEMPTS,
};
