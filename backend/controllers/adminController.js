const User = require("../models/User");
const Product = require("../models/Product");
const Order = require("../models/Order");

// Admin lists are capped; pass ?limit= (max 1000).
const pageLimit = (req) => Math.min(Math.max(parseInt(req.query.limit, 10) || 200, 1), 1000);

// ─── USER MANAGEMENT ─────────────────────────────────────────────────────────

exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find()
      .select("-password -refreshTokens -otpCode -twoFactorSecret -passwordResetToken -lastTotpStep")
      .sort("-createdAt")
      .limit(pageLimit(req));
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { isBlocked, role } = req.body;
    
    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (String(user._id) === String(req.user._id) && (isBlocked === true || (role && role !== "admin"))) {
      return res.status(400).json({ message: "You cannot block or demote your own account" });
    }

    if (isBlocked !== undefined) {
      user.isBlocked = isBlocked === true;
      // Blocking signs the user out everywhere.
      if (user.isBlocked) user.refreshTokens = [];
    }
    if (role !== undefined) {
      if (!["user", "admin"].includes(role)) return res.status(400).json({ message: "Invalid role" });
      user.role = role;
    }

    await user.save();
    const safe = user.toObject();
    for (const k of ["password", "refreshTokens", "otpCode", "twoFactorSecret", "passwordResetToken", "lastTotpStep"]) delete safe[k];
    res.json({ message: "User updated successfully", user: safe });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.verifyKYC = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // verified, rejected
    if (!["pending", "verified", "rejected"].includes(status)) {
      return res.status(400).json({ message: "Invalid KYC status" });
    }

    const user = await User.findByIdAndUpdate(id, { kycStatus: status }, { returnDocument: "after" })
      .select("-password -refreshTokens -otpCode -twoFactorSecret -passwordResetToken");
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json({ message: `KYC status updated to ${status}`, user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── PRODUCT MODERATION ──────────────────────────────────────────────────────

exports.getAllProductsAdmin = async (req, res) => {
  try {
    const products = await Product.find().select("-reviews").sort("-createdAt").limit(pageLimit(req));
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.moderateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const { isApproved, moderationStatus } = req.body;
    const update = {};
    if (typeof isApproved === "boolean") update.isApproved = isApproved;
    if (moderationStatus !== undefined) {
      if (!["pending", "approved", "rejected"].includes(moderationStatus)) {
        return res.status(400).json({ message: "Invalid moderation status" });
      }
      update.moderationStatus = moderationStatus;
    }

    const product = await Product.findByIdAndUpdate(id, update, { returnDocument: "after", runValidators: true });
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json({ message: "Product moderation updated", product });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── ORDER MANAGEMENT ────────────────────────────────────────────────────────

exports.getAllOrdersAdmin = async (req, res) => {
  try {
    const orders = await Order.find().populate("user", "name email").sort("-createdAt").limit(pageLimit(req));
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateOrderStatusAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, paymentStatus } = req.body;
    if (status !== undefined && !Order.schema.path("status").enumValues.includes(status)) {
      return res.status(400).json({ message: "Invalid order status" });
    }
    if (paymentStatus !== undefined && !Order.schema.path("paymentStatus").enumValues.includes(paymentStatus)) {
      return res.status(400).json({ message: "Invalid payment status" });
    }

    const order = await Order.findById(id);
    if (!order) return res.status(404).json({ message: "Order not found" });

    if (paymentStatus) order.paymentStatus = paymentStatus;
    if (status === "cancelled" && order.status !== "cancelled") {
      // Releases stock and the coupon, and refunds card payments.
      await require("../services/orderService").cancelOrder(order);
    } else {
      if (status) order.status = status;
      await order.save();
    }
    res.json({ message: "Order updated successfully", order });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── ANALYTICS ───────────────────────────────────────────────────────────────

exports.getDashboardStats = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalProducts = await Product.countDocuments();
    const totalOrders = await Order.countDocuments();
    
    const salesData = await Order.aggregate([
      { $match: { status: { $ne: "cancelled" } } },
      { $group: { _id: null, totalRevenue: { $sum: "$totalPrice" } } }
    ]);

    const recentOrders = await Order.find()
      .populate("user", "name")
      .sort("-createdAt")
      .limit(5);

    const categoryStats = await Product.aggregate([
      { $group: { _id: "$category", count: { $sum: 1 } } }
    ]);

    res.json({
      stats: {
        totalUsers,
        totalProducts,
        totalOrders,
        totalRevenue: salesData[0]?.totalRevenue || 0
      },
      recentOrders,
      categoryStats
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
