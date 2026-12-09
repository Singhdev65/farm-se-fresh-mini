const Coupon = require("../models/Coupon");
const Product = require("../models/Product");
const { computeCouponDiscount, PricingError } = require("../services/pricingService");

// Preview a coupon for the cart total the client shows. The real discount is
// recomputed from server prices when the order is placed.
exports.validateCoupon = async (req, res) => {
  try {
    const { code, totalPrice } = req.body;
    if (typeof code !== "string" || !code.trim()) {
      return res.status(400).json({ message: "Enter a coupon code" });
    }
    const subtotal = Number(totalPrice);
    if (!Number.isFinite(subtotal) || subtotal < 0) {
      return res.status(400).json({ message: "Invalid cart total" });
    }
    const coupon = await Coupon.findOne({ code: code.trim().toUpperCase() });
    const discount = computeCouponDiscount(coupon, subtotal);
    res.json({ message: "Coupon applied!", discount, code: coupon.code, type: coupon.discountType });
  } catch (err) {
    if (err instanceof PricingError) return res.status(err.status).json({ message: err.message });
    console.error(err);
    res.status(500).json({ message: "Could not validate coupon" });
  }
};

exports.getFlashSales = async (req, res) => {
  try {
    const now = new Date();
    const flashSales = await Product.find({
      "flashSale.isActive": true,
      isApproved: { $ne: false },
      archived: { $ne: true },
      "flashSale.startTime": { $lte: now },
      "flashSale.endTime": { $gte: now }
    });
    res.json(flashSales);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
