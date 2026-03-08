const Coupon = require("../models/Coupon");
const Product = require("../models/Product");

exports.validateCoupon = async (req, res) => {
  try {
    const { code, totalPrice } = req.body;
    const coupon = await Coupon.findOne({ code: code.toUpperCase(), isActive: true });

    if (!coupon) return res.status(404).json({ message: "Invalid or expired coupon code" });

    if (new Date() > coupon.expiryDate) {
      coupon.isActive = false;
      await coupon.save();
      return res.status(400).json({ message: "Coupon has expired" });
    }

    if (totalPrice < coupon.minPurchase) {
      return res.status(400).json({ message: `Minimum purchase of ₹${coupon.minPurchase} required` });
    }

    if (coupon.usedCount >= coupon.usageLimit) {
      return res.status(400).json({ message: "Coupon usage limit reached" });
    }

    let discount = 0;
    if (coupon.discountType === "percentage") {
      discount = (totalPrice * coupon.discountValue) / 100;
      if (coupon.maxDiscount && discount > coupon.maxDiscount) {
        discount = coupon.maxDiscount;
      }
    } else {
      discount = coupon.discountValue;
    }

    res.json({
      message: "Coupon applied!",
      discount,
      code: coupon.code,
      type: coupon.discountType
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getFlashSales = async (req, res) => {
  try {
    const now = new Date();
    const flashSales = await Product.find({
      "flashSale.isActive": true,
      "flashSale.startTime": { $lte: now },
      "flashSale.endTime": { $gte: now }
    });
    res.json(flashSales);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
