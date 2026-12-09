const User = require("../models/User");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { OAuth2Client } = require("google-auth-library");
const emailService = require("../services/emailService");

const JWT_SECRET = process.env.JWT_SECRET || "farmfresh_jwt_secret_2024";
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || "farmfresh_refresh_secret_2024";

const signAccessToken = (id) =>
  jwt.sign({ id }, JWT_SECRET, { expiresIn: "15m" });

const signRefreshToken = (id) =>
  jwt.sign({ id }, JWT_REFRESH_SECRET, { expiresIn: "30d" });

const getUserFromToken = (req) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) return null;
    return jwt.verify(header.split(" ")[1], JWT_SECRET);
  } catch { return null; }
};

// ─── REGISTER ────────────────────────────────────────────────────────────────
exports.register = async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;
    if (!name || !email || !password) return res.status(400).json({ message: "All fields are required" });

    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ message: "Email already registered" });

    // Generate OTP for verification
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    const user = await User.create({
      name, email, password, phone: phone || "",
      otpCode: otp,
      otpExpires: new Date(Date.now() + 10 * 60 * 1000),
      otpPurpose: "register",
    });

    await emailService.sendOTPEmail(email, otp);
    await emailService.sendWelcomeEmail(email, name);

    res.status(201).json({ message: "OTP sent to email. Please verify.", userId: user._id });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── VERIFY OTP & COMPLETE REGISTRATION ──────────────────────────────────────
exports.verifyRegisterOTP = async (req, res) => {
  try {
    const { userId, otp } = req.body;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (user.otpCode !== otp || user.otpExpires < Date.now()) {
      return res.status(400).json({ message: "Invalid or expired OTP" });
    }

    user.isEmailVerified = true;
    user.otpCode = undefined;
    user.otpExpires = undefined;
    user.otpPurpose = undefined;
    await user.save();

    const accessToken = signAccessToken(user._id);
    const refreshToken = signRefreshToken(user._id);
    const device = req.headers["user-agent"]?.slice(0, 100) || "Unknown";
    user.refreshTokens.push({ token: refreshToken, device, ip: req.ip });
    await user.save();

    res.json({
      accessToken,
      refreshToken,
      user: { _id: user._id, name: user.name, email: user.email, role: user.role, isEmailVerified: true },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── LOGIN ────────────────────────────────────────────────────────────────────
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: "Email and password required" });

    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    if (user.isLocked()) {
      const minutes = Math.ceil((user.lockUntil - Date.now()) / 60000);
      return res.status(423).json({ message: `Account locked. Try again in ${minutes} minutes.` });
    }

    const valid = await user.comparePassword(password);
    if (!valid) {
      await user.incFailedAttempts();
      const remaining = 5 - user.failedLoginAttempts;
      return res.status(401).json({
        message: remaining > 0
          ? `Invalid credentials. ${remaining} attempt(s) remaining.`
          : "Account locked for 30 minutes due to too many failed attempts."
      });
    }

    await user.resetFailedAttempts();

    // If 2FA enabled, return partial token
    if (user.twoFactorEnabled) {
      const tempToken = jwt.sign({ id: user._id, require2FA: true }, JWT_SECRET, { expiresIn: "5m" });
      return res.json({ require2FA: true, tempToken });
    }

    const accessToken = signAccessToken(user._id);
    const refreshToken = signRefreshToken(user._id);
    const device = req.headers["user-agent"]?.slice(0, 100) || "Unknown";
    user.refreshTokens.push({ token: refreshToken, device, ip: req.ip, lastUsed: new Date() });
    await user.save();

    // Send login alert
    emailService.sendLoginAlertEmail(user.email, {
      ip: req.ip,
      device,
      time: new Date().toLocaleString(),
    }).catch(() => {});

    // Update security metadata
    user.lastLoginIp = req.ip;
    user.lastLoginDevice = device;
    await user.save();

    res.json({
      accessToken,
      refreshToken,
      user: { _id: user._id, name: user.name, email: user.email, role: user.role, profilePicture: user.profilePicture, isEmailVerified: user.isEmailVerified, phone: user.phone, twoFactorEnabled: user.twoFactorEnabled, isPremium: user.isPremium },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── SEND OTP (login/phone verify) ───────────────────────────────────────────
exports.sendLoginOTP = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: "No account found with this email" });

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    user.otpCode = otp;
    user.otpExpires = new Date(Date.now() + 10 * 60 * 1000);
    user.otpPurpose = "login";
    await user.save();

    await emailService.sendOTPEmail(email, otp);
    res.json({ message: "OTP sent to email" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── LOGIN WITH OTP ───────────────────────────────────────────────────────────
exports.loginWithOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: "User not found" });
    if (user.otpCode !== otp || user.otpExpires < Date.now()) {
      return res.status(400).json({ message: "Invalid or expired OTP" });
    }

    user.otpCode = undefined;
    user.otpExpires = undefined;
    user.otpPurpose = undefined;
    user.isEmailVerified = true;
    await user.save();

    const accessToken = signAccessToken(user._id);
    const refreshToken = signRefreshToken(user._id);
    user.refreshTokens.push({ token: refreshToken, device: req.headers["user-agent"]?.slice(0, 100) || "Unknown", ip: req.ip });
    await user.save();

    res.json({
      accessToken,
      refreshToken,
      user: { _id: user._id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── GOOGLE LOGIN ─────────────────────────────────────────────────────────────
exports.googleLogin = async (req, res) => {
  try {
    const { credential } = req.body;
    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const { name, email, picture, sub: googleId } = ticket.getPayload();

    let user = await User.findOne({ $or: [{ googleId }, { email }] });
    if (!user) {
      user = await User.create({ name, email, googleId, profilePicture: picture, isEmailVerified: true });
    } else if (!user.googleId) {
      user.googleId = googleId;
      if (!user.profilePicture) user.profilePicture = picture;
      await user.save();
    }

    const accessToken = signAccessToken(user._id);
    const refreshToken = signRefreshToken(user._id);
    user.refreshTokens.push({ token: refreshToken, device: "Google OAuth", ip: req.ip });
    await user.save();

    res.json({
      accessToken,
      refreshToken,
      user: { _id: user._id, name: user.name, email: user.email, role: user.role, profilePicture: user.profilePicture },
    });
  } catch (err) {
    res.status(401).json({ message: "Google authentication failed: " + err.message });
  }
};

// ─── FORGOT PASSWORD ──────────────────────────────────────────────────────────
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.json({ message: "If that email exists, a reset link was sent." });

    const token = crypto.randomBytes(32).toString("hex");
    user.passwordResetToken = crypto.createHash("sha256").update(token).digest("hex");
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1h
    await user.save();

    const resetUrl = `${process.env.FRONTEND_URL || "http://localhost:5173"}/reset-password?token=${token}`;
    await emailService.sendPasswordResetEmail(email, resetUrl);

    res.json({ message: "Password reset link sent to your email." });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── RESET PASSWORD ───────────────────────────────────────────────────────────
exports.resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() },
    });
    if (!user) return res.status(400).json({ message: "Invalid or expired reset token" });

    user.password = password;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    user.refreshTokens = []; // logout all devices
    await user.save();

    res.json({ message: "Password reset successfully. Please login." });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── GET ME ───────────────────────────────────────────────────────────────────
exports.getMe = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });
    const user = await User.findById(decoded.id).select("-password -otpCode -twoFactorSecret -refreshTokens -passwordResetToken");
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  } catch (err) {
    res.status(401).json({ message: "Invalid token" });
  }
};

// ─── REFRESH TOKEN ────────────────────────────────────────────────────────────
exports.refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(401).json({ message: "Refresh token required" });

    const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET);
    const user = await User.findById(decoded.id);
    if (!user) return res.status(401).json({ message: "User not found" });

    const tokenEntry = user.refreshTokens.find((t) => t.token === refreshToken);
    if (!tokenEntry) return res.status(401).json({ message: "Invalid refresh token" });

    tokenEntry.lastUsed = new Date();
    await user.save();

    const newAccessToken = signAccessToken(user._id);
    res.json({ accessToken: newAccessToken });
  } catch {
    res.status(401).json({ message: "Invalid refresh token" });
  }
};

// ─── GET SESSIONS ─────────────────────────────────────────────────────────────
exports.getSessions = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });
    const user = await User.findById(decoded.id);
    res.json(user.refreshTokens.map(({ device, ip, createdAt, lastUsed }) => ({ device, ip, createdAt, lastUsed })));
  } catch (err) {
    res.status(500).json({ message: err.message });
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
    res.status(500).json({ message: err.message });
  }
};

// ─── UPDATE PROFILE ───────────────────────────────────────────────────────────
exports.updateProfile = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });

    const allowed = ["name", "phone", "gender", "birthday", "language", "currency", "notificationPreferences"];
    const updates = {};
    allowed.forEach((k) => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });

    if (req.file) updates.profilePicture = `/uploads/${req.file.filename}`;

    const user = await User.findByIdAndUpdate(decoded.id, updates, { returnDocument: "after" }).select("-password -otpCode -twoFactorSecret -refreshTokens");
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── CHANGE PASSWORD ──────────────────────────────────────────────────────────
exports.changePassword = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });

    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(decoded.id);

    if (!(await user.comparePassword(currentPassword))) {
      return res.status(401).json({ message: "Current password is incorrect" });
    }

    user.password = newPassword;
    await user.save();
    res.json({ message: "Password changed successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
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
    res.status(500).json({ message: err.message });
  }
};

// ─── DELETE ACCOUNT ───────────────────────────────────────────────────────────
exports.deleteAccount = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });
    await User.findByIdAndDelete(decoded.id);
    res.json({ message: "Account permanently deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
// ─── DOWNLOAD PERSONAL DATA ───────────────────────────────────────────────────
exports.downloadData = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });

    const user = await User.findById(decoded.id).select("-password -otpCode -twoFactorSecret");
    const Address = require("../models/Address");
    const Order = require("../models/Order");
    
    const addresses = await Address.find({ user: decoded.id });
    const orders = await Order.find({ user: decoded.id });

    const dataReport = {
      profile: user,
      addresses,
      orders,
      exportedAt: new Date(),
      message: "This is your full data report from FarmFresh."
    };

    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", `attachment; filename=farmfresh_data_${decoded.id}.json`);
    res.send(JSON.stringify(dataReport, null, 2));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
