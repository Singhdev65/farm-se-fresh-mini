// Catalog management: products, categories, image uploads, CSV import/export.
// Everything under /admin is already limited to admins in routes/index.js.
const mongoose = require("mongoose");
const Product = require("../models/Product");
const Category = require("../models/Category");
const Order = require("../models/Order");
const catalog = require("../services/catalogService");
const { saveImage } = require("../services/storageService");

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const send = (res, err, req) => {
  if (err instanceof catalog.CatalogError || (err.status && err.status < 500)) {
    return res.status(err.status).json({ message: err.message });
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || "value";
    return res.status(409).json({ message: `Another item already uses that ${field}` });
  }
  if (err.name === "ValidationError" || err.name === "CastError") {
    return res.status(400).json({ message: err.message });
  }
  (req?.log || console).error(err);
  res.status(500).json({ message: "Something went wrong. Please try again." });
};

const validId = (id) => mongoose.Types.ObjectId.isValid(id);

// ─── CATEGORIES ──────────────────────────────────────────────────────────────

// GET /categories: active categories in display order, with how many products each has.
exports.listCategories = async (req, res) => {
  try {
    const [categories, counts] = await Promise.all([
      Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean(),
      Product.aggregate([
        { $match: { isApproved: { $ne: false }, moderationStatus: { $ne: "rejected" }, archived: { $ne: true } } },
        { $group: { _id: "$category", count: { $sum: 1 } } },
      ]),
    ]);
    // Merge "fruits" and "Fruits" here rather than in the query, so it also runs on Mongo-compatible databases.
    const byKey = new Map();
    for (const c of counts) byKey.set(String(c._id).toLowerCase(), (byKey.get(String(c._id).toLowerCase()) || 0) + c.count);
    res.set("Cache-Control", "public, max-age=60");
    res.json(
      categories.map(({ _id, name, slug, description, image, emoji, sortOrder }) => ({
        _id, name, slug, description, image, emoji, sortOrder, productCount: byKey.get(name.toLowerCase()) || 0,
      }))
    );
  } catch (err) {
    send(res, err, req);
  }
};

exports.adminListCategories = async (req, res) => {
  try {
    res.json(await Category.find().sort({ sortOrder: 1, name: 1 }).lean());
  } catch (err) {
    send(res, err, req);
  }
};

exports.createCategory = async (req, res) => {
  try {
    res.status(201).json(await catalog.createCategory(req.body));
  } catch (err) {
    send(res, err, req);
  }
};

exports.updateCategory = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(404).json({ message: "Category not found" });
    const fields = catalog.validateCategory(req.body, { partial: true });
    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ message: "Category not found" });

    const oldName = category.name;
    if (fields.name && fields.name !== oldName) {
      const key = catalog.categoryKey(fields.name);
      if (await Category.findOne({ key, _id: { $ne: category._id } })) {
        return res.status(409).json({ message: `Category "${fields.name}" already exists` });
      }
      category.key = key;
      category.slug = await catalog.uniqueSlug(fields.name, category._id);
    }
    Object.assign(category, fields);
    await category.save();
    // Products store the name, so carry a rename over to them.
    if (fields.name && fields.name !== oldName) {
      await Product.updateMany({ category: new RegExp(`^${escapeRegex(oldName)}$`, "i") }, { $set: { category: fields.name } });
    }
    res.json(category);
  } catch (err) {
    send(res, err, req);
  }
};

exports.deleteCategory = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(404).json({ message: "Category not found" });
    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ message: "Category not found" });
    const inUse = await Product.countDocuments({ category: new RegExp(`^${escapeRegex(category.name)}$`, "i") });
    if (inUse) {
      return res.status(409).json({ message: `${inUse} product(s) are in this category. Move them first, or hide the category instead.` });
    }
    await category.deleteOne();
    res.json({ message: "Category deleted" });
  } catch (err) {
    send(res, err, req);
  }
};

// ─── PRODUCTS ────────────────────────────────────────────────────────────────

// GET /admin/products?search=&category=&status=active|archived|all&page=&limit=
exports.adminListProducts = async (req, res) => {
  try {
    const filter = {};
    const { search, category, status = "active" } = req.query;
    if (status === "active") filter.archived = { $ne: true };
    else if (status === "archived") filter.archived = true;
    if (typeof category === "string" && category.trim()) {
      filter.category = new RegExp(`^${escapeRegex(category.trim().slice(0, 50))}$`, "i");
    }
    if (typeof search === "string" && search.trim()) {
      const re = new RegExp(escapeRegex(search.trim().slice(0, 100)), "i");
      filter.$or = [{ name: re }, { sku: re }, { brand: re }];
    }
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const [products, total] = await Promise.all([
      Product.find(filter).select("-reviews").sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Product.countDocuments(filter),
    ]);
    res.set("X-Total-Count", String(total));
    res.json(products);
  } catch (err) {
    send(res, err, req);
  }
};

exports.adminGetProduct = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(404).json({ message: "Product not found" });
    const product = await Product.findById(req.params.id).select("-reviews").lean();
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json(product);
  } catch (err) {
    send(res, err, req);
  }
};

exports.createProduct = async (req, res) => {
  try {
    const fields = catalog.validateProduct(req.body);
    if (fields.taxRate === null) delete fields.taxRate;
    const category = await catalog.resolveCategory(fields.category);
    const product = await Product.create({ ...fields, category: category.name });
    res.status(201).json(product);
  } catch (err) {
    send(res, err, req);
  }
};

exports.updateProduct = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(404).json({ message: "Product not found" });
    const fields = catalog.validateProduct(req.body, { partial: true });
    if ("stock" in req.body && !fields.variants && (await Product.exists({ _id: req.params.id, "variants.0": { $exists: true } }))) {
      return res.status(400).json({ message: "This product has options: set stock on each variant" });
    }
    if (fields.category) fields.category = (await catalog.resolveCategory(fields.category)).name;
    // An empty sku must be removed, not stored as "", or it would clash with other empty skus.
    const clearSku = "sku" in req.body && !fields.sku;
    if (clearSku) delete fields.sku;
    const unset = {};
    if (clearSku) unset.sku = 1;
    // null tax rate = go back to the store default.
    if (fields.taxRate === null) {
      delete fields.taxRate;
      unset.taxRate = 1;
    }
    const update = { $set: fields };
    if (Object.keys(unset).length) update.$unset = unset;
    const product = await Product.findByIdAndUpdate(req.params.id, update, { returnDocument: "after", runValidators: true }).lean();
    if (!product) return res.status(404).json({ message: "Product not found" });
    delete product.reviews;
    res.json(product);
  } catch (err) {
    send(res, err, req);
  }
};

// DELETE /admin/products/:id archives (hides) the product. ?permanent=true
// deletes it, but only if no order has ever included it.
exports.deleteProduct = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(404).json({ message: "Product not found" });
    if (req.query.permanent === "true") {
      if (await Order.exists({ "items.product": req.params.id })) {
        return res.status(409).json({ message: "This product is in past orders, so it can only be archived." });
      }
      const deleted = await Product.findByIdAndDelete(req.params.id);
      if (!deleted) return res.status(404).json({ message: "Product not found" });
      return res.json({ message: "Product deleted" });
    }
    const product = await Product.findByIdAndUpdate(req.params.id, { $set: { archived: true } }, { returnDocument: "after" }).lean();
    if (product) delete product.reviews;
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json({ message: "Product archived", product });
  } catch (err) {
    send(res, err, req);
  }
};

// ─── UPLOADS ─────────────────────────────────────────────────────────────────

// POST /admin/uploads (multipart field "image") -> { url }
exports.uploadImage = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "Choose an image to upload" });
    const url = await saveImage(req.file.buffer, { folder: "products", baseUrl: `${req.protocol}://${req.get("host")}` });
    res.status(201).json({ url });
  } catch (err) {
    send(res, err, req);
  }
};

// ─── CSV ─────────────────────────────────────────────────────────────────────

// POST /admin/products/import?dryRun=true&allowPartial=false&createCategories=true
// Body: the CSV file as text/csv.
exports.importProducts = async (req, res) => {
  try {
    if (typeof req.body !== "string" || !req.body.trim()) {
      return res.status(400).json({ message: "Send the CSV file as the request body with Content-Type: text/csv" });
    }
    const result = await catalog.importProductsCsv(req.body, {
      dryRun: req.query.dryRun === "true",
      allowPartial: req.query.allowPartial === "true",
      createCategories: req.query.createCategories !== "false",
    });
    const status = result.errors.length && !result.written && !result.dryRun ? 422 : 200;
    res.status(status).json(result);
  } catch (err) {
    send(res, err, req);
  }
};

exports.exportProducts = async (req, res) => {
  try {
    const csv = await catalog.exportProductsCsv({ includeArchived: req.query.includeArchived !== "false" });
    res.set("Content-Type", "text/csv; charset=utf-8");
    res.set("Content-Disposition", `attachment; filename="products-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.set("Cache-Control", "private, no-store");
    res.send(csv);
  } catch (err) {
    send(res, err, req);
  }
};

exports.csvTemplate = (req, res) => {
  res.set("Content-Type", "text/csv; charset=utf-8");
  res.set("Content-Disposition", 'attachment; filename="products-template.csv"');
  res.send(
    `${catalog.CSV_COLUMNS.join(",")}\n` +
      `TEA-001,Assam Black Tea,249,250g,Tea,40,0,Hill Estate,Strong malty breakfast tea.,https://example.com/tea.jpg,,breakfast|black,false\n`
  );
};
