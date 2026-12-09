const mongoose = require("mongoose");
const Product = require("../models/Product");

const MAX_LIMIT = 500;
const VISIBLE = { isApproved: { $ne: false }, moderationStatus: { $ne: "rejected" }, archived: { $ne: true } };

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /products?category=&search=&page=&limit=
// Returns an array (as before). Lists leave out embedded reviews to keep payloads small.
// X-Total-Count tells the client how many products match.
exports.getAllProducts = async (req, res) => {
  try {
    const filter = { ...VISIBLE };
    const { category, search } = req.query;
    if (typeof category === "string" && category.trim()) {
      filter.category = new RegExp(`^${escapeRegex(category.trim().slice(0, 50))}$`, "i");
    }
    if (typeof search === "string" && search.trim()) {
      // Name, brand, tags and product details, so "Rowling" or an ISBN finds a book.
      const re = new RegExp(escapeRegex(search.trim().slice(0, 50)), "i");
      filter.$or = [{ name: re }, { brand: re }, { tags: re }, { "attributes.value": re }];
    }

    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || MAX_LIMIT, 1), MAX_LIMIT);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

    const [products, total] = await Promise.all([
      Product.find(filter).select("-reviews").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Product.countDocuments(filter),
    ]);
    res.set("X-Total-Count", String(total));
    res.set("Cache-Control", "public, max-age=60");
    res.json(products);
  } catch (err) {
    req.log?.error({ err }, "getAllProducts failed");
    res.status(500).json({ message: "Server error" });
  }
};

exports.getProductById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: "Product not found" });
    }
    const product = await Product.findOne({ _id: req.params.id, ...VISIBLE });
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json(product);
  } catch (err) {
    req.log?.error({ err }, "getProductById failed");
    res.status(500).json({ message: "Server error" });
  }
};
