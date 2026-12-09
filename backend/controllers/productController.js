const mongoose = require("mongoose");
const Product = require("../models/Product");
const Category = require("../models/Category");

const MAX_LIMIT = 500;
const VISIBLE = { isApproved: { $ne: false }, moderationStatus: { $ne: "rejected" }, archived: { $ne: true } };

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: -1 },
  name: { name: 1, _id: 1 },
};

const num = (v) => {
  const n = Number(v);
  return v !== undefined && v !== "" && Number.isFinite(n) && n >= 0 ? n : null;
};

// Products store their category's canonical spelling (catalogService keeps it in
// step with the Category collection), so an exact match can use the index.
// Older products with another spelling are still found by the case-insensitive fallback.
const categoryFilter = async (raw) => {
  const name = raw.trim().slice(0, 50);
  const found = await Category.findOne({ key: name.toLowerCase() }).select("name").lean();
  if (found) return { $in: [...new Set([found.name, name])] };
  return new RegExp(`^${escapeRegex(name)}$`, "i");
};

// GET /products?category=&search=&sort=newest|price_asc|price_desc|name&minPrice=&maxPrice=&page=&limit=
// Returns an array (as before). Lists leave out embedded reviews to keep payloads small.
// X-Total-Count tells the client how many products match; X-Price-Max is the highest
// price among them before the price filter, for the price slider.
exports.getAllProducts = async (req, res) => {
  try {
    const filter = { ...VISIBLE };
    const { category, search } = req.query;
    if (typeof category === "string" && category.trim()) {
      filter.category = await categoryFilter(category);
    }
    if (typeof search === "string" && search.trim()) {
      // Name, brand, tags and product details, so "Rowling" or an ISBN finds a book.
      const re = new RegExp(escapeRegex(search.trim().slice(0, 50)), "i");
      filter.$or = [{ name: re }, { brand: re }, { tags: re }, { "attributes.value": re }];
    }
    const unpriced = { ...filter };
    const min = num(req.query.minPrice);
    const max = num(req.query.maxPrice);
    if (min !== null || max !== null) {
      filter.price = {};
      if (min !== null) filter.price.$gte = min;
      if (max !== null) filter.price.$lte = max;
    }

    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || MAX_LIMIT, 1), MAX_LIMIT);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const sort = SORTS[req.query.sort] || SORTS.newest;

    const [products, total, dearest] = await Promise.all([
      Product.find(filter).select("-reviews").sort(sort).skip((page - 1) * limit).limit(limit).lean(),
      Product.countDocuments(filter),
      Product.findOne(unpriced).sort({ price: -1 }).select("price").lean(),
    ]);
    res.set("X-Total-Count", String(total));
    res.set("X-Price-Max", String(Math.ceil(dearest?.price || 0)));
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
    const product = await Product.findOne({ _id: req.params.id, ...VISIBLE }).lean();
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json(product);
  } catch (err) {
    req.log?.error({ err }, "getProductById failed");
    res.status(500).json({ message: "Server error" });
  }
};
