const { getStore } = require("../config/store");
const { saveImage } = require("../services/storageService");
const User = require("../models/User");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { OAuth2Client } = require("google-auth-library");
const emailService = require("../services/emailService");
const auth = require("../services/authSecurity");

const bcrypt = require("bcryptjs");

const googleClient = new OAuth2Client();
// Compared against when the email is unknown, so login timing doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString("hex"), 12);

const { getUserFromToken } = require("../config/jwt");

const fail = (res, err) => {
  console.error(err);
  res.status(500).json({ message: "Something went wrong. Please try again." });
};

const sendBlocked = (res, user) => {
  const block = auth.accountBlock(user);
  if (block) {
    res.status(block.status).json({ message: block.message });
    return true;
  }
  return false;
};

const SAFE_USER_FIELDS = "-password -otpCode -otpAttempts -twoFactorSecret -lastTotpStep -refreshTokens -passwordResetToken -passwordResetExpires";

// ─── REGISTER ────────────────────────────────────────────────────────────────
exports.register = async (req, res) => {
  try {
    const { name, password, phone } = req.body;
    const email = auth.normalizeEmail(req.body.email);
    if (typeof name !== "string" || !name.trim() || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }
    if (!auth.isEmail(email)) return res.status(400).json({ message: "Enter a valid email address" });
    const pwError = auth.validatePassword(password);
    if (pwError) return res.status(400).json({ message: pwError });

    const existing = await User.findOne({ email });
    if (existing?.isEmailVerified) return res.status(400).json({ message: "Email already registered" });

    // An unverified account can be claimed again (e.g. the first OTP email was lost).
    const user = existing || new User({ email });
    user.name = name.trim().slice(0, 80);
    user.password = password;
    user.phone = typeof phone === "string" ? phone.slice(0, 20) : "";
    const otp = auth.issueOtp(user, "register");
    await user.save();

    emailService.sendOTPEmail(email, otp).catch(() => {});
    res.status(201).json({ message: "OTP sent to email. Please verify.", userId: user._id });
  } catch (err) {
    fail(res, err);
  }
};

// ─── VERIFY OTP & COMPLETE REGISTRATION ──────────────────────────────────────
exports.verifyRegisterOTP = async (req, res) => {
  try {
    const { userId, otp } = req.body;
    const user = typeof userId === "string" ? await User.findById(userId).catch(() => null) : null;
    if (!user || !(await auth.verifyOtp(user, otp, "register"))) {
      return res.status(400).json({ message: "Invalid or expired OTP" });
    }
    if (sendBlocked(res, user)) return;

    user.isEmailVerified = true;
    await user.save();
    emailService.sendWelcomeEmail(user.email, user.name).catch(() => {});

    res.json(await auth.completeLogin(user, req));
  } catch (err) {
    fail(res, err);
  }
};

// ─── LOGIN ────────────────────────────────────────────────────────────────────
exports.login = async (req, res) => {
  try {
    const email = auth.normalizeEmail(req.body.email);
    const { password } = req.body;
    if (!email || typeof password !== "string" || !password) {
      return res.status(400).json({ message: "Email and password required" });
    }

    const user = await User.findOne({ email });
    if (!user) {
      // Spend similar time as a real check so response timing doesn't reveal which emails exist.
      await bcrypt.compare(password, DUMMY_HASH);
      return res.status(401).json({ message: "Invalid email or password" });
    }

    if (user.isLocked()) {
      const minutes = Math.ceil((user.lockUntil - Date.now()) / 60000);
      return res.status(423).json({ message: `Too many failed attempts. Try again in ${minutes} minutes.` });
    }

    if (!(await user.comparePassword(password))) {
      await user.incFailedAttempts();
      return res.status(401).json({ message: "Invalid email or password" });
    }
    if (sendBlocked(res, user)) return;
    await user.resetFailedAttempts();

    if (!user.isEmailVerified) {
      const otp = auth.issueOtp(user, "register");
      await user.save();
      emailService.sendOTPEmail(user.email, otp).catch(() => {});
      return res.status(403).json({
        message: "Please verify your email first. We've sent a code to it: use \"Login with OTP\" to sign in.",
        requireVerification: true,
        userId: user._id,
      });
    }

    const result = await auth.completeLogin(user, req);
    if (!result.require2FA) {
      emailService.sendLoginAlertEmail(user.email, {
        ip: req.ip,
        device: auth.deviceOf(req),
        time: new Date().toLocaleString(),
      }).catch(() => {});
    }
    res.json(result);
  } catch (err) {
    fail(res, err);
  }
};

// ─── SEND OTP (login) ─────────────────────────────────────────────────────────
exports.sendLoginOTP = async (req, res) => {
  try {
    const email = auth.normalizeEmail(req.body.email);
    if (!auth.isEmail(email)) return res.status(400).json({ message: "Enter a valid email address" });

    const user = await User.findOne({ email });
    if (user && !user.isBlocked) {
      const otp = auth.issueOtp(user, "login");
      await user.save();
      emailService.sendOTPEmail(email, otp).catch(() => {});
    }
    // Same answer whether or not the account exists.
    res.json({ message: "If an account exists for this email, we've sent a code to it." });
  } catch (err) {
    fail(res, err);
  }
};

// ─── LOGIN WITH OTP ───────────────────────────────────────────────────────────
exports.loginWithOTP = async (req, res) => {
  try {
    const email = auth.normalizeEmail(req.body.email);
    const user = email ? await User.findOne({ email }) : null;
    // A pending sign-up code also proves the user owns the email.
    if (!user || !(await auth.verifyOtp(user, req.body.otp, ["login", "register"]))) {
      return res.status(400).json({ message: "Invalid or expired OTP" });
    }
    if (sendBlocked(res, user)) return;
    if (!user.isEmailVerified) {
      user.isEmailVerified = true;
      await user.save();
    }
    res.json(await auth.completeLogin(user, req));
  } catch (err) {
    fail(res, err);
  }
};

// ─── GOOGLE LOGIN ─────────────────────────────────────────────────────────────
exports.googleLogin = async (req, res) => {
  let payload;
  try {
    if (!process.env.GOOGLE_CLIENT_ID) return res.status(503).json({ message: "Google sign-in is not configured" });
    if (typeof req.body.credential !== "string") return res.status(400).json({ message: "Missing Google credential" });
    const ticket = await googleClient.verifyIdToken({
      idToken: req.body.credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch {
    return res.status(401).json({ message: "Google authentication failed" });
  }

  try {
    const { name, picture, sub: googleId, email_verified: emailVerified } = payload;
    const email = auth.normalizeEmail(payload.email);
    // Linking by email is only safe when Google has verified that the user owns it.
    if (!email || emailVerified !== true) {
      return res.status(401).json({ message: "Your Google email address is not verified" });
    }

    let user = await User.findOne({ googleId });
    if (!user) user = await User.findOne({ email });
    if (!user) {
      user = new User({ name: name || email.split("@")[0], email, googleId, profilePicture: picture || "", isEmailVerified: true });
    } else {
      if (!user.googleId) user.googleId = googleId;
      if (!user.profilePicture && picture) user.profilePicture = picture;
      user.isEmailVerified = true;
    }
    if (sendBlocked(res, user)) return;
    await user.save();

    res.json(await auth.completeLogin(user, req, "Google OAuth"));
  } catch (err) {
    fail(res, err);
  }
};

// ─── FORGOT PASSWORD ──────────────────────────────────────────────────────────
exports.forgotPassword = async (req, res) => {
  const generic = { message: "If that email exists, a reset link was sent." };
  try {
    const email = auth.normalizeEmail(req.body.email);
    if (!auth.isEmail(email)) return res.status(400).json({ message: "Enter a valid email address" });
    const user = await User.findOne({ email });
    if (!user || user.isBlocked) return res.json(generic);

    const token = crypto.randomBytes(32).toString("hex");
    user.passwordResetToken = auth.sha256(token);
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1h
    await user.save();

    const frontend = (process.env.FRONTEND_URL || "http://localhost:5173").split(",")[0].trim();
    emailService.sendPasswordResetEmail(email, `${frontend}/reset-password?token=${token}`).catch(() => {});
    res.json(generic);
  } catch (err) {
    fail(res, err);
  }
};

// ─── RESET PASSWORD ───────────────────────────────────────────────────────────
exports.resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
      return res.status(400).json({ message: "Invalid or expired reset token" });
    }
    const pwError = auth.validatePassword(password);
    if (pwError) return res.status(400).json({ message: pwError });

    const user = await User.findOne({
      passwordResetToken: auth.sha256(token),
      passwordResetExpires: { $gt: Date.now() },
    });
    if (!user) return res.status(400).json({ message: "Invalid or expired reset token" });

    user.password = password;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    user.failedLoginAttempts = 0;
    user.lockUntil = undefined;
    user.refreshTokens = []; // logout all devices
    await user.save();

    res.json({ message: "Password reset successfully. Please login." });
  } catch (err) {
    fail(res, err);
  }
};

// ─── GET ME ───────────────────────────────────────────────────────────────────
exports.getMe = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });
    const user = await User.findById(decoded.id).select(SAFE_USER_FIELDS);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (sendBlocked(res, user)) return;
    res.json(user);
  } catch (err) {
    fail(res, err);
  }
};

// ─── REFRESH TOKEN ────────────────────────────────────────────────────────────
exports.refreshToken = async (req, res) => {
  const invalid = () => res.status(401).json({ message: "Invalid refresh token" });
  try {
    const { refreshToken } = req.body;
    if (typeof refreshToken !== "string" || !refreshToken) return invalid();

    let decoded;
    try {
      decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    } catch {
      return invalid();
    }
    const user = await User.findById(decoded.id);
    if (!user) return invalid();

    const session = auth.findSession(user, refreshToken);
    if (!session) return invalid();
    if (auth.accountBlock(user)) {
      user.refreshTokens = [];
      await user.save();
      return sendBlocked(res, user);
    }
    if (user.isActive === false) return invalid();

    // Upgrade sessions created before tokens were hashed.
    if (session.token) {
      session.tokenHash = auth.sha256(refreshToken);
      session.token = undefined;
    }
    session.lastUsed = new Date();
    await user.save();

    res.json({ accessToken: auth.signAccessToken(user._id) });
  } catch (err) {
    fail(res, err);
  }
};

// ─── GET SESSIONS ─────────────────────────────────────────────────────────────
exports.getSessions = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });
    const user = await User.findById(decoded.id);
    if (!user) return res.status(401).json({ message: "Unauthorized" });
    res.json(user.refreshTokens.map(({ device, ip, createdAt, lastUsed }) => ({ device, ip, createdAt, lastUsed })));
  } catch (err) {
    fail(res, err);
  }
};

// ─── LOGOUT ALL ───────────────────────────────────────────────────────────────
exports.logoutAll = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });
    await User.findByIdAndUpdate(decoded.id, { $set: { refreshTokens: [] } });
    res.json({ message: "Logged out from all devices" });
  } catch (err) {
    fail(res, err);
  }
};

// ─── UPDATE PROFILE ───────────────────────────────────────────────────────────
exports.updateProfile = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });

    const updates = {};
    const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);
    if (str(req.body.name, 80)) updates.name = str(req.body.name, 80);
    if (str(req.body.phone, 20) !== undefined) updates.phone = str(req.body.phone, 20);
    if (req.body.gender !== undefined) updates.gender = req.body.gender;
    if (req.body.birthday !== undefined) updates.birthday = req.body.birthday || undefined;
    if (str(req.body.language, 10)) updates.language = str(req.body.language, 10);
    if (str(req.body.currency, 3)) updates.currency = str(req.body.currency, 3).toUpperCase();

    // Multipart forms send nested objects as JSON strings.
    let prefs = req.body.notificationPreferences;
    if (typeof prefs === "string") {
      try { prefs = JSON.parse(prefs); } catch { prefs = undefined; }
    }
    if (prefs && typeof prefs === "object") {
      for (const k of ["email", "sms", "orderUpdates", "promotions"]) {
        if (typeof prefs[k] === "boolean") updates[`notificationPreferences.${k}`] = prefs[k];
      }
    }

    // Local files stay as /uploads/... paths (the app adds the API address); S3 gives a full URL.
    if (req.file) updates.profilePicture = await saveImage(req.file.buffer, { folder: "avatars" });

    const user = await User.findByIdAndUpdate(decoded.id, { $set: updates }, { returnDocument: "after", runValidators: true })
      .select(SAFE_USER_FIELDS);
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  } catch (err) {
    if (err.name === "ValidationError" || err.name === "CastError") {
      return res.status(400).json({ message: "Invalid profile data" });
    }
    if (err.status === 400) return res.status(400).json({ message: err.message });
    fail(res, err);
  }
};

// ─── CHANGE PASSWORD ──────────────────────────────────────────────────────────
exports.changePassword = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });

    const { currentPassword, newPassword } = req.body;
    const pwError = auth.validatePassword(newPassword);
    if (pwError) return res.status(400).json({ message: pwError });

    const user = await User.findById(decoded.id);
    if (!user) return res.status(401).json({ message: "Unauthorized" });
    // Accounts created with Google or OTP have no password yet and may set one.
    if (user.password && !(await user.comparePassword(String(currentPassword ?? "")))) {
      return res.status(401).json({ message: "Current password is incorrect" });
    }

    user.password = newPassword;
    // Sign out every other device; this one keeps working until its access token expires.
    user.refreshTokens = [];
    await user.save();
    const tokens = await auth.startSession(user, req);
    res.json({ message: "Password changed successfully", ...tokens });
  } catch (err) {
    fail(res, err);
  }
};

// ─── DEACTIVATE ACCOUNT ───────────────────────────────────────────────────────
exports.deactivateAccount = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });
    await User.findByIdAndUpdate(decoded.id, { isActive: false, deactivatedAt: new Date(), refreshTokens: [] });
    res.json({ message: "Account deactivated" });
  } catch (err) {
    fail(res, err);
  }
};

// ─── DELETE ACCOUNT ───────────────────────────────────────────────────────────
exports.deleteAccount = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });

    const Address = require("../models/Address");
    const Cart = require("../models/Cart");
    const Wishlist = require("../models/Wishlist");
    const Order = require("../models/Order");

    // Orders are kept for accounting and tax records, but personal details are removed.
    await Order.updateMany(
      { user: decoded.id },
      { $set: { "shippingAddress.name": "Deleted user", "shippingAddress.phone": "", "shippingAddress.street": "", "shippingAddress.landmark": "", "giftOptions.giftMessage": "" } }
    );
    await Promise.all([
      Address.deleteMany({ user: decoded.id }),
      Cart.deleteMany({ userId: String(decoded.id) }),
      Wishlist.deleteMany({ user: decoded.id }),
    ]);
    await User.findByIdAndDelete(decoded.id);
    res.json({ message: "Account permanently deleted" });
  } catch (err) {
    fail(res, err);
  }
};

// ─── DOWNLOAD PERSONAL DATA ───────────────────────────────────────────────────
exports.downloadData = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });

    const user = await User.findById(decoded.id).select(SAFE_USER_FIELDS);
    const Address = require("../models/Address");
    const Order = require("../models/Order");

    const addresses = await Address.find({ user: decoded.id });
    const orders = await Order.find({ user: decoded.id });

    const dataReport = {
      profile: user,
      addresses,
      orders,
      exportedAt: new Date(),
      message: `This is your full data report from ${getStore().name}.`
    };

    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", `attachment; filename=${getStore().shortName.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_data_${decoded.id}.json`);
    res.send(JSON.stringify(dataReport, null, 2));
  } catch (err) {
    fail(res, err);
  }
};
