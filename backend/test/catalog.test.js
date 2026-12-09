require("./env");
// Catalog management: validation, CSV import/export, image checks, admin routes.
// Models are stubbed; no DB needed.
const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { parse } = require("csv-parse/sync");

const Product = require("../models/Product");
const Category = require("../models/Category");
const catalog = require("../services/catalogService");
const { sniffImage, saveImage } = require("../services/storageService");

let products;
let categories;
let bulkOps;

beforeEach(() => {
  products = [{ _id: "p1", sku: "TEA-1", name: "Old Tea", price: 100, category: "Tea" }];
  categories = [{ _id: "c1", name: "Tea", key: "tea", slug: "tea" }];
  bulkOps = null;
  const lean = (v) => ({ select: () => ({ lean: async () => v, sort: () => ({ lean: async () => v }) }), lean: async () => v });
  Product.find = (q) => lean(q?.sku?.$in ? products.filter((p) => q.sku.$in.includes(p.sku)) : products);
  Product.bulkWrite = async (ops) => {
    bulkOps = ops;
  };
  Category.find = (q) => lean(categories.filter((c) => !q?.key?.$in || q.key.$in.includes(c.key)));
  Category.findOne = async (q) => categories.find((c) => (q.key ? c.key === q.key : c.slug === q.slug)) || null;
  Category.create = async (doc) => {
    categories.push(doc);
    return doc;
  };
});

const csv = (...lines) => lines.join("\n");
const HEADER = "sku,name,price,unit,category,stock";

test("product validation coerces, defaults and rejects bad input", () => {
  const p = catalog.validateProduct({ name: " Tea ", price: "12.5", category: "Tea", stock: "3", tags: "a|b" });
  assert.equal(p.name, "Tea");
  assert.equal(p.price, 12.5);
  assert.equal(p.stock, 3);
  assert.deepEqual(p.tags, ["a", "b"]);
  assert.equal(p.unit, "");
  assert.equal(p.sku, undefined);

  assert.throws(() => catalog.validateProduct({ name: "x", price: -1, category: "Tea" }), /price/);
  assert.throws(() => catalog.validateProduct({ name: "x", price: 1, category: "Tea", image: "javascript:alert(1)" }), /image/);
  assert.throws(() => catalog.validateProduct({ name: "x", price: 1, category: "Tea", rating: 5 }), /rating|Unrecognized/i);
  assert.throws(() => catalog.validateProduct({ price: 1, category: "Tea" }), /name/);
  assert.doesNotThrow(() => catalog.validateProduct({ price: 2 }, { partial: true }));
});

test("CSV must have the required columns and only known ones", () => {
  assert.throws(() => catalog.parseCsv("sku,name,price\nA,B,1"), /category/);
  assert.throws(() => catalog.parseCsv("sku,name,price,category,colour\nA,B,1,C,red"), /Unknown column.*colour/);
  assert.throws(() => catalog.parseCsv("sku,name,price,category\n"), /no product rows/);
});

test("row checks report each bad line with its line number", () => {
  const rows = catalog.parseCsv(csv(HEADER, "A,Apple,10,kg,Fruit,5", ",NoSku,1,,Fruit,1", "B,Bad,abc,,Fruit,1", "A,Dup,1,,Fruit,1"));
  const { valid, errors } = catalog.checkRows(rows);
  assert.equal(valid.length, 1);
  assert.deepEqual(errors.map((e) => e.line), [3, 4, 5]);
  assert.match(errors[2].message, /duplicate sku.*line 2/);
});

test("dry run reports creates, updates and new categories without writing", async () => {
  const r = await catalog.importProductsCsv(csv(HEADER, "TEA-1,New Tea,120,,tea,9", "MUG-1,Mug,300,each,Mugs,4"), { dryRun: true });
  assert.equal(r.toCreate, 1);
  assert.equal(r.toUpdate, 1);
  assert.deepEqual(r.newCategories, ["Mugs"]);
  assert.equal(r.written, false);
  assert.equal(bulkOps, null);
  assert.equal(categories.length, 1);
});

test("an invalid row stops the import unless partial imports are allowed", async () => {
  const text = csv(HEADER, "TEA-2,Green Tea,150,,Tea,5", "BAD,,1,,Tea,1");
  const blocked = await catalog.importProductsCsv(text);
  assert.equal(blocked.written, false);
  assert.equal(bulkOps, null);

  const partial = await catalog.importProductsCsv(text, { allowPartial: true });
  assert.equal(partial.written, true);
  assert.equal(bulkOps.length, 1);
  assert.equal(bulkOps[0].insertOne.document.sku, "TEA-2");
});

test("import updates only the filled-in columns and uses the stored category name", async () => {
  await catalog.importProductsCsv(csv("sku,name,price,category,stock,brand", "TEA-1,Old Tea,99,tea,,", "MUG-1,Mug,300,Mugs,4,Acme"));
  const update = bulkOps.find((o) => o.updateOne).updateOne;
  assert.deepEqual(update.filter, { sku: "TEA-1" });
  assert.deepEqual(update.update.$set, { sku: "TEA-1", name: "Old Tea", price: 99, category: "Tea" });
  const insert = bulkOps.find((o) => o.insertOne).insertOne.document;
  assert.equal(insert.brand, "Acme");
  assert.equal(insert.stock, 4);
  assert.ok(categories.some((c) => c.name === "Mugs"));
});

test("unknown categories can be refused instead of created", async () => {
  const r = await catalog.importProductsCsv(csv(HEADER, "MUG-1,Mug,300,each,Mugs,4"), { createCategories: false });
  assert.equal(r.written, false);
  assert.match(r.errors[0].message, /category "Mugs" does not exist/);
});

test("export escapes spreadsheet formulas and imports back unchanged", async () => {
  products = [{ sku: "X-1", name: "=HYPERLINK(\"http://evil\")", price: 5, category: "Tea", images: ["https://a/1.jpg", "https://a/2.jpg"], tags: [], archived: false }];
  const out = await catalog.exportProductsCsv();
  const [row] = parse(out, { columns: true });
  assert.equal(row.name, "'=HYPERLINK(\"http://evil\")");
  assert.equal(row.images, "https://a/1.jpg|https://a/2.jpg");

  const { valid } = catalog.checkRows([row]);
  assert.equal(valid[0].fields.name, "=HYPERLINK(\"http://evil\")");
  assert.deepEqual(valid[0].fields.images, ["https://a/1.jpg", "https://a/2.jpg"]);
});

test("slugs are URL-safe", () => {
  assert.equal(catalog.slugify("Grains & Pulses"), "grains-pulses");
  assert.equal(catalog.slugify("Café Crème"), "cafe-creme");
});

test("uploads are checked by content, not by the claimed type", async () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  assert.equal(sniffImage(png), "image/png");
  assert.equal(sniffImage(Buffer.from("<svg onload=alert(1)></svg>")), null);
  await assert.rejects(saveImage(Buffer.from("<html><script>alert(1)</script></html>")), /Only JPG, PNG/);
});

test("catalog admin routes need an admin; categories are public", async () => {
  Product.aggregate = async () => [{ _id: "tea", count: 2 }];
  Category.find = () => ({ sort: () => ({ lean: async () => [{ _id: "c1", name: "Tea", slug: "tea", sortOrder: 0 }] }) });
  const app = require("../app");
  const server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    for (const [method, path] of [["GET", "/admin/products"], ["POST", "/admin/products"], ["POST", "/admin/products/import"], ["POST", "/admin/uploads"], ["DELETE", "/admin/categories/x"]]) {
      const res = await fetch(base + path, { method });
      assert.equal(res.status, 401, `${method} ${path}`);
    }
    const res = await fetch(`${base}/categories`);
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).map((c) => [c.name, c.productCount]), [["Tea", 2]]);
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test("admins can create, edit and archive products; shoppers cannot", async () => {
  const User = require("../models/User");
  const { signAccessToken } = require("../services/authSecurity");
  const users = { admin1: { _id: "admin1", role: "admin" }, shopper1: { _id: "shopper1", role: "user" } };
  User.findById = async (id) => users[id] || null;
  let created;
  Product.create = async (doc) => (created = { _id: "new1", ...doc });
  let updateArgs;
  Product.findByIdAndUpdate = (id, update) => {
    updateArgs = update;
    return { select: async () => ({ _id: id, ...update.$set }) };
  };

  const app = require("../app");
  const server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = (path, method, token, body) =>
    fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${signAccessToken(token)}` },
      body: body && JSON.stringify(body),
    });
  const id = "64b000000000000000000001";
  try {
    assert.equal((await call("/admin/products", "POST", "shopper1", { name: "Tea", price: 1, category: "Tea" })).status, 403);

    const ok = await call("/admin/products", "POST", "admin1", { name: "Green Tea", price: 150, category: "tea", sku: "TEA-9" });
    assert.equal(ok.status, 201);
    assert.equal(created.category, "Tea");
    assert.equal(created.sku, "TEA-9");

    const missingCat = await call("/admin/products", "POST", "admin1", { name: "Mug", price: 1, category: "Mugs" });
    assert.equal(missingCat.status, 400);
    assert.match((await missingCat.json()).message, /does not exist/);

    const bad = await call("/admin/products", "POST", "admin1", { name: "X", price: "free", category: "Tea" });
    assert.equal(bad.status, 400);

    assert.equal((await call(`/admin/products/${id}`, "PUT", "admin1", { price: 175, sku: "" })).status, 200);
    assert.deepEqual(updateArgs, { $set: { price: 175 }, $unset: { sku: 1 } });

    assert.equal((await call(`/admin/products/${id}`, "DELETE", "admin1")).status, 200);
    assert.deepEqual(updateArgs, { $set: { archived: true } });
  } finally {
    await new Promise((r) => server.close(r));
  }
});
