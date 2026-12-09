// Product and category validation, and CSV import/export for the catalog.
const { z } = require("zod");
const { parse } = require("csv-parse/sync");
const { stringify } = require("csv-stringify/sync");
const Product = require("../models/Product");
const Category = require("../models/Category");

class CatalogError extends Error {
  constructor(message, status = 400, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const MAX_IMPORT_ROWS = 5000;

const slugify = (s) =>
  String(s)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "category";

const categoryKey = (name) => String(name).trim().toLowerCase();

// http(s) URL or a path on this server (/uploads/...). Never javascript: or data:.
const imageUrl = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => v === "" || /^https?:\/\//i.test(v) || v.startsWith("/uploads/"), "must be an http(s) URL");

const optionalText = (max) => z.string().trim().max(max);
const list = (item) =>
  z.preprocess((v) => (typeof v === "string" ? v.split("|").map((s) => s.trim()).filter(Boolean) : v), z.array(item));

// Shared by the admin API (JSON) and CSV import (strings), so numbers are coerced.
const productFields = {
  name: z.string().trim().min(1, "is required").max(200),
  sku: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.string().trim().max(64).optional()),
  price: z.coerce.number().finite().min(0, "must be 0 or more"),
  unit: optionalText(40),
  category: z.string().trim().min(1, "is required").max(50),
  image: imageUrl,
  images: list(imageUrl).refine((a) => a.length <= 10, "at most 10 images"),
  brand: optionalText(80),
  tags: list(z.string().max(40)).refine((a) => a.length <= 20, "at most 20 tags"),
  description: optionalText(5000),
  stock: z.coerce.number().int("must be a whole number").min(0),
  discount: z.coerce.number().min(0).max(100),
  isApproved: z.preprocess((v) => (v === "true" ? true : v === "false" ? false : v), z.boolean()),
  archived: z.preprocess((v) => (v === "true" ? true : v === "false" ? false : v), z.boolean()),
  // Empty = use the store's default rate.
  taxRate: z.preprocess((v) => (v === "" ? null : v), z.coerce.number().min(0).max(100).nullable()),
  hsnCode: z.string().trim().regex(/^[0-9A-Za-z]{0,10}$/, "must be up to 10 letters or digits"),
  // Not in CSV; set from the admin panel.
  flashSale: z
    .object({
      isActive: z.boolean(),
      discountPrice: z.coerce.number().min(0).optional(),
      startTime: z.coerce.date().optional(),
      endTime: z.coerce.date().optional(),
    })
    .strict()
    .refine((f) => !f.isActive || (f.discountPrice !== undefined && f.startTime && f.endTime), "needs a price, start and end when active")
    .refine((f) => !f.startTime || !f.endTime || f.endTime > f.startTime, "must end after it starts"),
};

const DEFAULTS = { unit: "", image: "", images: [], brand: "", tags: [], description: "", stock: 0, discount: 0 };

const productCreate = z.object(productFields).partial().required({ name: true, price: true, category: true }).strict();
const productUpdate = z.object(productFields).partial().strict();

const categoryCreate = z
  .object({
    name: z.string().trim().min(1, "is required").max(50),
    description: optionalText(500),
    image: imageUrl,
    emoji: optionalText(8),
    sortOrder: z.coerce.number().int(),
    isActive: z.boolean(),
  })
  .partial()
  .required({ name: true })
  .strict();
const categoryUpdate = categoryCreate.partial();

const formatIssues = (error) =>
  error.issues.map((i) => (i.path.length ? `${i.path.join(".")} ${i.message}` : i.message)).join("; ");

const validate = (schema, data) => {
  const result = schema.safeParse(data);
  if (!result.success) throw new CatalogError(formatIssues(result.error));
  return result.data;
};

const validateProduct = (data, { partial = false } = {}) =>
  partial ? validate(productUpdate, data) : { ...DEFAULTS, ...validate(productCreate, data) };
const validateCategory = (data, { partial = false } = {}) => validate(partial ? categoryUpdate : categoryCreate, data);

// Find a category by name (any case). Optionally create it.
const resolveCategory = async (name, { create = false } = {}) => {
  const key = categoryKey(name);
  const existing = await Category.findOne({ key });
  if (existing) return existing;
  if (!create) throw new CatalogError(`Category "${name}" does not exist. Create it first.`);
  return createCategory({ name });
};

const uniqueSlug = async (name, ignoreId) => {
  const base = slugify(name);
  for (let i = 0; i < 50; i++) {
    const slug = i ? `${base}-${i + 1}` : base;
    const clash = await Category.findOne({ slug, ...(ignoreId ? { _id: { $ne: ignoreId } } : {}) });
    if (!clash) return slug;
  }
  throw new CatalogError("Could not create a unique category slug");
};

const createCategory = async (data) => {
  const fields = validateCategory(data);
  if (await Category.findOne({ key: categoryKey(fields.name) })) {
    throw new CatalogError(`Category "${fields.name}" already exists`, 409);
  }
  return Category.create({ ...fields, key: categoryKey(fields.name), slug: await uniqueSlug(fields.name) });
};

// ─── CSV ──────────────────────────────────────────────────────────────────────

const CSV_COLUMNS = ["sku", "name", "price", "unit", "category", "stock", "discount", "brand", "description", "image", "images", "tags", "archived", "taxRate", "hsnCode"];

// Spreadsheet apps run cells that start with = + - @ as formulas. Exported
// text cells like that get a leading apostrophe, which import removes again.
const FORMULA_START = /^[=+\-@\t\r]/;
const escapeCell = (v) => (typeof v === "string" && FORMULA_START.test(v) ? `'${v}` : v);
const unescapeCell = (v) => (typeof v === "string" && v.startsWith("'") && FORMULA_START.test(v.slice(1)) ? v.slice(1) : v);

const parseCsv = (text) => {
  let rows;
  try {
    rows = parse(text, {
      columns: (header) => header.map((h) => String(h).trim().toLowerCase()),
      skip_empty_lines: true,
      trim: true,
      bom: true,
      relax_column_count: false,
    });
  } catch (err) {
    throw new CatalogError(`Could not read the CSV: ${err.message}`);
  }
  if (rows.length === 0) throw new CatalogError("The CSV has no product rows");
  if (rows.length > MAX_IMPORT_ROWS) throw new CatalogError(`At most ${MAX_IMPORT_ROWS} rows per import`);
  const unknown = Object.keys(rows[0]).filter((c) => !CSV_COLUMNS.includes(c));
  if (unknown.length) throw new CatalogError(`Unknown column(s): ${unknown.join(", ")}. Allowed: ${CSV_COLUMNS.join(", ")}`);
  for (const required of ["sku", "name", "price", "category"]) {
    if (!(required in rows[0])) throw new CatalogError(`Missing required column: ${required}`);
  }
  return rows;
};

// Validate every row. Returns { valid: [{ line, sku, fields, provided }], errors: [{ line, sku, message }] }.
const checkRows = (rows) => {
  const valid = [];
  const errors = [];
  const seen = new Map();
  rows.forEach((raw, i) => {
    const line = i + 2; // header is line 1
    // Blank cells mean "leave as is" on update, so only send what was filled in.
    const provided = Object.fromEntries(
      Object.entries(raw)
        .filter(([, v]) => v !== "")
        .map(([k, v]) => [k, unescapeCell(v)])
    );
    if (!provided.sku) return errors.push({ line, sku: "", message: "sku is required for import" });
    const result = productCreate.safeParse(provided);
    if (!result.success) return errors.push({ line, sku: provided.sku, message: formatIssues(result.error) });
    const key = result.data.sku.toLowerCase();
    if (seen.has(key)) return errors.push({ line, sku: provided.sku, message: `duplicate sku (also on line ${seen.get(key)})` });
    seen.set(key, line);
    valid.push({ line, sku: result.data.sku, fields: result.data, provided: Object.keys(provided) });
  });
  return { valid, errors };
};

/**
 * Import products from CSV text, matching existing products by sku.
 * dryRun: validate and report what would happen, write nothing.
 * Any invalid row stops the whole import unless allowPartial is set.
 */
const importProductsCsv = async (text, { dryRun = false, allowPartial = false, createCategories = true } = {}) => {
  const rows = parseCsv(text);
  const { valid, errors } = checkRows(rows);

  const skus = valid.map((r) => r.sku);
  const existing = await Product.find({ sku: { $in: skus } }).select("_id sku").lean();
  const bySku = new Map(existing.map((p) => [p.sku, p]));

  const categoryNames = [...new Map(valid.map((r) => [categoryKey(r.fields.category), r.fields.category])).values()];
  const known = await Category.find({ key: { $in: categoryNames.map(categoryKey) } }).select("key name").lean();
  const knownKeys = new Map(known.map((c) => [c.key, c.name]));
  const newCategories = categoryNames.filter((n) => !knownKeys.has(categoryKey(n)));
  if (newCategories.length && !createCategories) {
    for (const r of valid) {
      if (!knownKeys.has(categoryKey(r.fields.category))) {
        errors.push({ line: r.line, sku: r.sku, message: `category "${r.fields.category}" does not exist` });
      }
    }
  }
  const failedLines = new Set(errors.map((e) => e.line));
  const ok = valid.filter((r) => !failedLines.has(r.line));

  const summary = {
    rows: rows.length,
    toCreate: ok.filter((r) => !bySku.has(r.sku)).length,
    toUpdate: ok.filter((r) => bySku.has(r.sku)).length,
    newCategories: createCategories ? newCategories : [],
    errors: errors.sort((a, b) => a.line - b.line),
    dryRun,
    written: false,
  };
  if (dryRun || (errors.length && !allowPartial)) return summary;

  for (const name of summary.newCategories) await resolveCategory(name, { create: true });

  const ops = ok.map((r) => {
    // Use the category's stored spelling, so "fruits" and "Fruits" end up the same.
    const category = knownKeys.get(categoryKey(r.fields.category)) || r.fields.category;
    if (bySku.has(r.sku)) {
      const set = Object.fromEntries(r.provided.map((k) => [k, r.fields[k]]));
      if (set.category) set.category = category;
      return { updateOne: { filter: { sku: r.sku }, update: { $set: set } } };
    }
    return { insertOne: { document: { ...DEFAULTS, ...r.fields, category } } };
  });
  if (ops.length) await Product.bulkWrite(ops, { ordered: false });
  return { ...summary, written: true };
};

const exportProductsCsv = async ({ includeArchived = true } = {}) => {
  const products = await Product.find(includeArchived ? {} : { archived: { $ne: true } })
    .select(CSV_COLUMNS.join(" "))
    .sort({ category: 1, name: 1 })
    .lean();
  const records = products.map((p) => {
    const row = {
      ...p,
      images: (p.images || []).join("|"),
      tags: (p.tags || []).join("|"),
      archived: p.archived ? "true" : "false",
    };
    return Object.fromEntries(CSV_COLUMNS.map((c) => [c, escapeCell(row[c] ?? "")]));
  });
  return stringify(records, { header: true, columns: CSV_COLUMNS, cast: { number: String } });
};

module.exports = {
  CatalogError,
  CSV_COLUMNS,
  slugify,
  categoryKey,
  validateProduct,
  validateCategory,
  resolveCategory,
  createCategory,
  uniqueSlug,
  parseCsv,
  checkRows,
  importProductsCsv,
  exportProductsCsv,
};
