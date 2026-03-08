const Product = require("../models/Product");
const Order = require("../models/Order");
const jwt = require("jsonwebtoken");

const getUserFromToken = (req) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) return null;
    return jwt.verify(header.split(" ")[1], process.env.JWT_SECRET || "farmfresh_jwt_secret_2024");
  } catch { return null; }
};

// Add a review
exports.addReview = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Please login to write a review" });

    const { rating, comment, media } = req.body;
    if (!rating || rating < 1 || rating > 5) return res.status(400).json({ message: "Rating must be 1–5" });

    const product = await Product.findById(req.params.productId);
    if (!product) return res.status(404).json({ message: "Product not found" });

    // Check for Verified Purchase
    const deliveredOrder = await Order.findOne({
      user: decoded.id,
      status: "delivered",
      "items.product": req.params.productId
    });

    const reviewData = {
      user: decoded.id,
      rating,
      comment: comment || "",
      media: media || [],
      isVerifiedPurchase: !!deliveredOrder
    };

    // Prevent duplicate reviews from same user
    const alreadyReviewed = product.reviews.find((r) => r.user?.toString() === decoded.id);
    if (alreadyReviewed) {
      Object.assign(alreadyReviewed, reviewData);
    } else {
      product.reviews.push(reviewData);
    }

    // Recalculate average rating
    product.numReviews = product.reviews.length;
    product.rating = product.reviews.reduce((sum, r) => sum + r.rating, 0) / product.numReviews;

    await product.save();
    res.status(201).json({ message: "Review saved", rating: product.rating, numReviews: product.numReviews, isVerified: !!deliveredOrder });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Get reviews for product
exports.getReviews = async (req, res) => {
  try {
    const product = await Product.findById(req.params.productId)
      .populate("reviews.user", "name profilePicture")
      .select("reviews rating numReviews");
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json({ reviews: product.reviews, rating: product.rating, numReviews: product.numReviews });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Delete a review
exports.deleteReview = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });

    const product = await Product.findById(req.params.productId);
    if (!product) return res.status(404).json({ message: "Product not found" });

    product.reviews = product.reviews.filter((r) => r.user?.toString() !== decoded.id);
    product.numReviews = product.reviews.length;
    product.rating = product.numReviews
      ? product.reviews.reduce((sum, r) => sum + r.rating, 0) / product.numReviews
      : 0;

    await product.save();
    res.json({ message: "Review deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
