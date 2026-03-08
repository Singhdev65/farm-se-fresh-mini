const speakeasy = require("speakeasy");
const QRCode = require("qrcode");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const JWT_SECRET = process.env.JWT_SECRET || "farmfresh_jwt_secret_2024";

const getUserFromToken = (req) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) return null;
    return jwt.verify(header.split(" ")[1], JWT_SECRET);
  } catch { return null; }
};

// Setup 2FA — generate secret + QR code
exports.setup2FA = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });

    const user = await User.findById(decoded.id);
    const secret = speakeasy.generateSecret({ name: `FarmFresh (${user.email})`, length: 20 });

    user.twoFactorSecret = secret.base32;
    await user.save();

    const qrCodeDataURL = await QRCode.toDataURL(secret.otpauth_url);
    res.json({ secret: secret.base32, qrCode: qrCodeDataURL });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Verify TOTP and enable 2FA
exports.verify2FA = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });

    const { token } = req.body;
    const user = await User.findById(decoded.id);

    const valid = speakeasy.totp.verify({
      secret: user.twoFactorSecret,
      encoding: "base32",
      token,
      window: 2,
    });

    if (!valid) return res.status(400).json({ message: "Invalid 2FA code" });

    user.twoFactorEnabled = true;
    await user.save();
    res.json({ message: "2FA enabled successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Disable 2FA
exports.disable2FA = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });

    const { token } = req.body;
    const user = await User.findById(decoded.id);

    const valid = speakeasy.totp.verify({
      secret: user.twoFactorSecret,
      encoding: "base32",
      token,
      window: 2,
    });

    if (!valid) return res.status(400).json({ message: "Invalid 2FA code" });

    user.twoFactorEnabled = false;
    user.twoFactorSecret = undefined;
    await user.save();
    res.json({ message: "2FA disabled" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Validate 2FA token during login (uses tempToken)
exports.validateLogin2FA = async (req, res) => {
  try {
    const { tempToken, code } = req.body;
    const decoded = jwt.verify(tempToken, JWT_SECRET);
    if (!decoded.require2FA) return res.status(400).json({ message: "Invalid temp token" });

    const user = await User.findById(decoded.id);
    const valid = speakeasy.totp.verify({
      secret: user.twoFactorSecret,
      encoding: "base32",
      token: code,
      window: 2,
    });

    if (!valid) return res.status(400).json({ message: "Invalid 2FA code" });

    const signAccessToken = (id) => jwt.sign({ id }, JWT_SECRET, { expiresIn: "15m" });
    const signRefreshToken = (id) => jwt.sign({ id }, process.env.JWT_REFRESH_SECRET || "farmfresh_refresh_secret_2024", { expiresIn: "30d" });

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
    res.status(401).json({ message: "Invalid or expired session" });
  }
};
