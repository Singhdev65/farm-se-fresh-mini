const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: "" },
    password: { type: String, minlength: 6 },
    role: { type: String, enum: ["user", "admin"], default: "user" },

    // Profile
    profilePicture: { type: String, default: "" },
    gender: { type: String, enum: ["male", "female", "other", "prefer_not_to_say"], default: "prefer_not_to_say" },
    birthday: { type: Date },

    // Social login
    googleId: { type: String },

    // Email verification
    isEmailVerified: { type: Boolean, default: false },

    // OTP
    otpCode: { type: String },
    otpExpires: { type: Date },
    otpPurpose: { type: String, enum: ["register", "login", "reset_password", "phone_verify"] },

    // 2FA
    twoFactorSecret: { type: String },
    twoFactorEnabled: { type: Boolean, default: false },

    // Account security
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date },

    // Password reset
    passwordResetToken: { type: String },
    passwordResetExpires: { type: Date },

    // Session tokens (for multi-device)
    refreshTokens: [
      {
        token: String,
        device: String,
        ip: String,
        createdAt: { type: Date, default: Date.now },
        lastUsed: { type: Date, default: Date.now },
      },
    ],

    // Preferences
    notificationPreferences: {
      email: { type: Boolean, default: true },
      sms: { type: Boolean, default: false },
      orderUpdates: { type: Boolean, default: true },
      promotions: { type: Boolean, default: true },
    },
    language: { type: String, default: "en" },
    currency: { type: String, default: "INR" },

    // Rewards & Membership
    isPremium: { type: Boolean, default: false }, // Amazon Prime style
    rewardPoints: { type: Number, default: 0 },

    // Security Audit
    lastLoginIp: { type: String },
    lastLoginDevice: { type: String },

    // Status
    isActive: { type: Boolean, default: true },
    isBlocked: { type: Boolean, default: false },
    kycStatus: { 
      type: String, 
      enum: ["not_submitted", "pending", "verified", "rejected"], 
      default: "not_submitted" 
    },
    kycDocument: { type: String, default: "" },
    deactivatedAt: { type: Date },
  },
  { timestamps: true }
);

// Password hashing
userSchema.pre("save", async function (next) {
  if (!this.isModified("password") || !this.password) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = async function (candidate) {
  if (!this.password) return false;
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.isLocked = function () {
  return this.lockUntil && this.lockUntil > Date.now();
};

userSchema.methods.incFailedAttempts = async function () {
  this.failedLoginAttempts += 1;
  if (this.failedLoginAttempts >= 5) {
    this.lockUntil = new Date(Date.now() + 30 * 60 * 1000); // 30 min lock
  }
  return this.save();
};

userSchema.methods.resetFailedAttempts = async function () {
  this.failedLoginAttempts = 0;
  this.lockUntil = undefined;
  return this.save();
};

module.exports = mongoose.model("User", userSchema);
