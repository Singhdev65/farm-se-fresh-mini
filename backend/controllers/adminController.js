const User = require("../models/User");
const Product = require("../models/Product");
const Order = require("../models/Order");
const emailService = require("../services/emailService");

// Admin lists are capped; pass ?limit= (max 1000).
const pageLimit = (req) => Math.min(Math.max(parseInt(req.query.limit, 10) || 200, 1), 1000);
const pageNumber = (req) => Math.max(parseInt(req.query.page, 10) || 1, 1);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ─── USER MANAGEMENT ─────────────────────────────────────────────────────────

// GET /admin/users?search=&role=&page=&limit=  (total in X-Total-Count)
exports.getAllUsers = async (req, res) => {
  try {
    const filter = {};
    if (typeof req.query.search === "string" && req.query.search.trim()) {
      const re = new RegExp(escapeRegex(req.query.search.trim().slice(0, 100)), "i");
      filter.$or = [{ name: re }, { email: re }, { phone: re }];
    }
    if (["user", "admin"].includes(req.query.role)) filter.role = req.query.role;
    const limit = pageLimit(req);
    const [users, total] = await Promise.all([
      User.find(filter)
        .select("-password -refreshTokens -otpCode -twoFactorSecret -passwordResetToken -lastTotpStep -kycDocument")
        .sort("-createdAt")
        .skip((pageNumber(req) - 1) * limit)
        .limit(limit),
      User.countDocuments(filter),
    ]);
    res.set("X-Total-Count", String(total));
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

// GET /admin/orders?status=&paymentStatus=&search=&page=&limit=  (total in X-Total-Count)
exports.getAllOrdersAdmin = async (req, res) => {
  try {
    const filter = {};
    const { status, paymentStatus, search } = req.query;
    if (Order.schema.path("status").enumValues.includes(status)) filter.status = status;
    if (Order.schema.path("paymentStatus").enumValues.includes(paymentStatus)) filter.paymentStatus = paymentStatus;
    if (typeof search === "string" && search.trim()) {
      const term = search.trim().slice(0, 100);
      const re = new RegExp(escapeRegex(term), "i");
      const users = await User.find({ $or: [{ name: re }, { email: re }] }).select("_id").limit(200).lean();
      filter.$or = [{ orderId: re }, { "shippingAddress.name": re }, { "shippingAddress.phone": re }, { user: { $in: users.map((u) => u._id) } }];
    }
    const limit = pageLimit(req);
    const [orders, total] = await Promise.all([
      Order.find(filter).populate("user", "name email").sort("-createdAt").skip((pageNumber(req) - 1) * limit).limit(limit).lean(),
      Order.countDocuments(filter),
    ]);
    res.set("X-Total-Count", String(total));
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Tell the customer their order moved on (only for the statuses the store config lists).
const notifyStatus = async (order) => {
  try {
    const customer = await User.findById(order.user).select("email");
    if (customer?.email) await emailService.sendOrderStatusEmail(customer.email, order);
  } catch (err) {
    console.error("Order status email failed:", err.message);
  }
};

// GET /admin/email: which provider is in use and any setup problems (no secrets).
exports.getEmailStatus = (req, res) => res.json(emailService.emailStatus());

// POST /admin/email/test: send a test email to the signed-in admin.
exports.sendTestEmail = async (req, res) => {
  try {
    const result = await emailService.sendTestEmail(req.user.email);
    res.json({ message: `Test email sent to ${req.user.email}`, ...result });
  } catch (err) {
    console.error("Test email failed:", err.message);
    res.status(502).json({ message: `Sending failed: ${err.message}` });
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

    const previousStatus = order.status;
    if (paymentStatus) order.paymentStatus = paymentStatus;
    if (status === "cancelled" && order.status !== "cancelled") {
      // Releases stock and the coupon, and refunds card payments.
      await require("../services/orderService").cancelOrder(order);
    } else {
      if (status) order.status = status;
      await order.save();
    }
    if (order.status !== previousStatus) notifyStatus(order);
    res.json({ message: "Order updated successfully", order });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── ANALYTICS ───────────────────────────────────────────────────────────────

exports.getDashboardStats = async (req, res) => {
  try {
    // Independent queries: run them together instead of one after another.
    const [totalUsers, totalProducts, totalOrders, salesData, recentOrders, categoryStats, ordersByStatus, lowStock] = await Promise.all([
      User.countDocuments(),
      Product.countDocuments({ archived: { $ne: true } }),
      Order.countDocuments(),
      Order.aggregate([
        { $match: { status: { $ne: "cancelled" } } },
        { $group: { _id: null, totalRevenue: { $sum: "$totalPrice" } } },
      ]),
      Order.find().populate("user", "name").sort("-createdAt").limit(5).lean(),
      Product.aggregate([
        { $match: { archived: { $ne: true } } },
        { $group: { _id: "$category", count: { $sum: 1 } } },
      ]),
      Order.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Product.find({ archived: { $ne: true }, stock: { $lte: 5 } }).select("name sku stock image").sort({ stock: 1 }).limit(10).lean(),
    ]);

    res.json({
      stats: {
        totalUsers,
        totalProducts,
        totalOrders,
        totalRevenue: salesData[0]?.totalRevenue || 0
      },
      recentOrders,
      categoryStats,
      ordersByStatus: Object.fromEntries(ordersByStatus.map((s) => [s._id, s.count])),
      lowStock
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
