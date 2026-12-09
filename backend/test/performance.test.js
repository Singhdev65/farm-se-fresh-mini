require("./env");
// Listing queries and response compression. Models are stubbed; no DB needed.
const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

const Product = require("../models/Product");
const Category = require("../models/Category");
const app = require("../app");

let server;
let baseUrl;
let seen;
let rows;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((resolve) => server.close(resolve)));

beforeEach(() => {
  seen = {};
  rows = [{ _id: "p1", name: "Tea", price: 10, category: "Tea" }];
  Product.find = (filter) => {
    seen.filter = filter;
    const q = { select: () => q, sort: (s) => ((seen.sort = s), q), skip: (n) => ((seen.skip = n), q), limit: (n) => ((seen.limit = n), q), lean: async () => rows };
    return q;
  };
  Product.countDocuments = async () => 42;
  Product.findOne = (filter) => {
    seen.priceFilter = filter;
    const q = { sort: () => q, select: () => q, lean: async () => ({ price: 249.5 }) };
    return q;
  };
  Category.findOne = (q) => ({ select: () => ({ lean: async () => (q.key === "fresh fruit" ? { name: "Fresh Fruit" } : null) }) });
});

test("listing matches a known category exactly so the index can be used", async () => {
  const res = await fetch(`${baseUrl}/products?category=fresh%20FRUIT`);
  assert.equal(res.status, 200);
  assert.deepEqual(seen.filter.category, { $in: ["Fresh Fruit", "fresh FRUIT"] });
});

test("listing falls back to a case-insensitive match for an unknown category", async () => {
  await fetch(`${baseUrl}/products?category=Odd(name`);
  assert.ok(seen.filter.category instanceof RegExp);
  assert.ok(seen.filter.category.test("odd(NAME"));
});

test("listing sorts, filters by price and pages on the server", async () => {
  const res = await fetch(`${baseUrl}/products?sort=price_asc&minPrice=5&maxPrice=100&page=3&limit=24`);
  assert.deepEqual(seen.sort, { price: 1, _id: 1 });
  assert.deepEqual(seen.filter.price, { $gte: 5, $lte: 100 });
  assert.equal(seen.priceFilter.price, undefined, "the slider maximum ignores the price filter");
  assert.equal(seen.skip, 48);
  assert.equal(seen.limit, 24);
  assert.equal(res.headers.get("x-total-count"), "42");
  assert.equal(res.headers.get("x-price-max"), "250");
});

test("listing ignores an unknown sort and bad prices", async () => {
  await fetch(`${baseUrl}/products?sort=$where&minPrice=-1&maxPrice=abc`);
  assert.deepEqual(seen.sort, { createdAt: -1, _id: -1 });
  assert.equal(seen.filter.price, undefined);
});

test("large JSON responses are gzipped", async () => {
  rows = Array.from({ length: 200 }, (_, i) => ({ _id: `p${i}`, name: `Product ${i}`, description: "A very fine product. ".repeat(5), price: i }));
  const res = await fetch(`${baseUrl}/products`, { headers: { "Accept-Encoding": "gzip" } });
  assert.equal(res.headers.get("content-encoding"), "gzip");
  assert.equal((await res.json()).length, 200);
});
