require("./env");
// Product options and variants (sizes, colours), product details, and CSV rows per variant.
// Models are stubbed; no DB needed. Stock moves are covered by the end-to-end run.
const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { parse } = require("csv-parse/sync");

const Product = require("../models/Product");
const Category = require("../models/Category");
const catalog = require("../services/catalogService");
const { quoteOrder, normalizeItems } = require("../services/pricingService");

const id = () => new mongoose.Types.ObjectId();
const SHOE = id();
const V8 = id();
const V9 = id();
const BOOK = id();
const USER = { _id: id(), isPremium: false };

let products;
let bulkOps;
beforeEach(() => {
  products = [
    {
      _id: SHOE, name: "Trail Runner", sku: "SHOE-1", price: 2999, stock: 7, isApproved: true,
      options: [{ name: "Size", values: ["8", "9"] }],
      variants: [
        { _id: V8, sku: "SHOE-1-8", options: ["8"], stock: 5 },
        { _id: V9, sku: "SHOE-1-9", options: ["9"], stock: 2, price: 3199 },
      ],
    },
    { _id: BOOK, name: "A Novel", sku: "BOOK-1", price: 399, stock: 10, isApproved: true, attributes: [{ name: "Author", value: "Jane Doe" }] },
  ];
  bulkOps = null;
  const lean = (v) => ({ select: () => ({ lean: async () => v, sort: () => ({ lean: async () => v }) }), lean: async () => v });
  Product.find = (q) => {
    if (q?._id?.$in) return lean(products.filter((p) => q._id.$in.map(String).includes(String(p._id))));
    if (q?.sku?.$in) return lean(products.filter((p) => q.sku.$in.includes(p.sku)));
    return lean(products);
  };
  Product.bulkWrite = async (ops) => {
    bulkOps = ops;
  };
  Category.find = () => lean([{ key: "shoes", name: "Shoes" }, { key: "books", name: "Books" }]);
});

const shoe = (extra = {}) => ({
  name: "Tee", price: 499, category: "Clothes",
  options: [{ name: "Size", values: ["S", "M"] }, { name: "Colour", values: ["Black", "White"] }],
  variants: [
    { options: ["S", "Black"], stock: 3 },
    { options: ["M", "black"], stock: 4, price: 549, sku: "TEE-M-BK" },
  ],
  ...extra,
});

test("variants: stock is the variant total and values take the option's spelling", () => {
  const f = catalog.validateProduct(shoe());
  assert.equal(f.stock, 7);
  assert.deepEqual(f.variants[1].options, ["M", "Black"]);
  assert.equal(f.variants[1].price, 549);
});

test("variants: mismatches are rejected with a clear message", () => {
  const bad = (patch, re) => assert.throws(() => catalog.validateProduct(shoe(patch)), re);
  bad({ variants: [{ options: ["S"], stock: 1 }] }, /needs a value for Size, Colour/);
  bad({ variants: [{ options: ["XL", "Black"], stock: 1 }] }, /"XL" is not a Size value/);
  bad({ variants: [{ options: ["S", "Black"] }, { options: ["s", "BLACK"] }] }, /listed twice/);
  bad({ variants: [{ options: ["S", "Black"], sku: "A" }, { options: ["M", "Black"], sku: "a" }] }, /sku "a" is used twice/);
  bad({ options: [{ name: "Size", values: ["S", "s"] }], variants: [{ options: ["S"] }] }, /repeated value/);
  bad({ variants: [] }, /at least one variant/);
  assert.throws(() => catalog.validateProduct({ options: [] }, { partial: true }), /sent together/);
});

test("product details accept CSV text or a list", () => {
  const f = catalog.validateProduct({ attributes: "Author=Jane Doe|ISBN=978-0-00-000000-0|Signed" }, { partial: true });
  assert.deepEqual(f.attributes, [
    { name: "Author", value: "Jane Doe" },
    { name: "ISBN", value: "978-0-00-000000-0" },
    { name: "Signed", value: "" },
  ]);
});

test("cart lines are merged per variant", () => {
  const lines = normalizeItems([
    { product: String(SHOE), variant: String(V8), quantity: 1 },
    { product: String(SHOE), variant: String(V8), quantity: 2 },
    { product: String(SHOE), variant: String(V9), quantity: 1 },
  ]);
  assert.deepEqual(lines.map((l) => [l.variant, l.quantity]), [[String(V8), 3], [String(V9), 1]]);
  assert.throws(() => normalizeItems([{ product: String(SHOE), variant: { $ne: 1 }, quantity: 1 }]), /Invalid product option/);
});

test("quote uses the variant price, label, sku and stock", async () => {
  const q = await quoteOrder({
    items: [
      { product: String(SHOE), variant: String(V8), quantity: 1 },
      { product: String(SHOE), variant: String(V9), quantity: 2 },
      { product: String(BOOK), quantity: 1 },
    ],
    user: USER,
  });
  assert.deepEqual(
    q.items.map((i) => [i.variantLabel, i.sku, i.price]),
    [["8", "SHOE-1-8", 2999], ["9", "SHOE-1-9", 3199], [undefined, "BOOK-1", 399]]
  );
  assert.equal(q.subtotal, 2999 + 6398 + 399);
});

test("quote refuses missing, unknown or sold-out variants", async () => {
  await assert.rejects(quoteOrder({ items: [{ product: String(SHOE), quantity: 1 }], user: USER }), /Choose Trail Runner options/);
  await assert.rejects(quoteOrder({ items: [{ product: String(SHOE), variant: String(id()), quantity: 1 }], user: USER }), /no longer available/);
  await assert.rejects(quoteOrder({ items: [{ product: String(SHOE), variant: String(V9), quantity: 3 }], user: USER }), /Insufficient stock for Trail Runner \(9\)/);
  await assert.rejects(quoteOrder({ items: [{ product: String(BOOK), variant: String(V8), quantity: 1 }], user: USER }), /no options/);
});

const csv = (...lines) => lines.join("\n");
const VHEAD = "sku,name,price,category,optionNames,option1,option2,variantSku,variantStock,variantPrice";

test("CSV: rows sharing a sku become one product with variants", () => {
  const rows = catalog.parseCsv(csv(VHEAD, "TEE-1,Tee,499,Clothes,Size|Colour,S,Black,TEE-S-BK,3,", "TEE-1,,,,,M,Black,TEE-M-BK,4,549", "BOOK-2,Book,299,Books,,,,,,"));
  const { valid, errors } = catalog.checkRows(rows);
  assert.deepEqual(errors, []);
  assert.equal(valid.length, 2);
  const tee = valid[0].fields;
  assert.deepEqual(tee.options, [{ name: "Size", values: ["S", "M"] }, { name: "Colour", values: ["Black"] }]);
  assert.equal(tee.variants[1].price, 549);
  assert.equal(tee.stock, 7);
  assert.ok(valid[0].provided.includes("variants"));
});

test("CSV: option rows need optionNames, and mixing plain and option rows is an error", () => {
  let r = catalog.checkRows(catalog.parseCsv(csv(VHEAD, "TEE-1,Tee,499,Clothes,,S,,,1,")));
  assert.match(r.errors[0].message, /optionNames is required/);
  r = catalog.checkRows(catalog.parseCsv(csv(VHEAD, "TEE-1,Tee,499,Clothes,Size,S,,,1,", "TEE-1,Tee,499,Clothes,,,,,,")));
  assert.equal(r.errors[0].line, 3);
  assert.match(r.errors[0].message, /all need option1/);
});

test("CSV import keeps variant ids when the same combination comes back", async () => {
  const r = await catalog.importProductsCsv(csv(VHEAD, "SHOE-1,Trail Runner,2999,Shoes,Size,8,,SHOE-1-8,9,", "SHOE-1,,,,,10,,SHOE-1-10,1,"));
  assert.equal(r.written, true);
  const set = bulkOps[0].updateOne.update.$set;
  assert.equal(String(set.variants[0]._id), String(V8));
  assert.equal(set.variants[1]._id, undefined);
  assert.equal(set.stock, 10);
});

test("CSV export writes one row per variant and round-trips", async () => {
  products[0].category = "Shoes";
  products[1].category = "Books";
  const out = await catalog.exportProductsCsv();
  const rows = parse(out, { columns: true });
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.slice(0, 2).map((r) => [r.sku, r.optionNames, r.option1, r.variantSku, r.variantStock]), [
    ["SHOE-1", "Size", "8", "SHOE-1-8", "5"],
    ["SHOE-1", "Size", "9", "SHOE-1-9", "2"],
  ]);
  assert.equal(rows[2].attributes, "Author=Jane Doe");
  const again = catalog.checkRows(catalog.parseCsv(out));
  assert.deepEqual(again.errors, []);
  assert.equal(again.valid.length, 2);
});
