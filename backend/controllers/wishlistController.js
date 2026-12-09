const Wishlist = require("../models/Wishlist");
const jwt = require("jsonwebtoken");

const getUserFromToken = (req) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) return null;
    return jwt.verify(header.split(" ")[1], process.env.JWT_SECRET || "farmfresh_jwt_secret_2024");
  } catch { return null; }
};

exports.getWishlist = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });
    const wishlist = await Wishlist.findOne({ user: decoded.id }).populate("products");
    res.json(wishlist?.products || []);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.addToWishlist = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });

    const { productId } = req.body;
    let wishlist = await Wishlist.findOne({ user: decoded.id });

    if (!wishlist) {
      wishlist = await Wishlist.create({ user: decoded.id, products: [productId] });
    } else if (!wishlist.products.includes(productId)) {
      wishlist.products.push(productId);
      await wishlist.save();
    }

    const populated = await wishlist.populate("products");
    res.json(populated.products);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.removeFromWishlist = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });

    const wishlist = await Wishlist.findOneAndUpdate(
      { user: decoded.id },
      { $pull: { products: req.params.productId } },
      { returnDocument: "after" }
    ).populate("products");

    res.json(wishlist?.products || []);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
