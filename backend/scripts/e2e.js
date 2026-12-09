#!/usr/bin/env node
// End-to-end check of a store against a real MongoDB: starts the API, then walks
// through what a vendor and a customer do, and prints a pass/fail line per step.
//
//   MONGO_URI=mongodb://localhost:27017/shop_e2e npm run e2e
//   MONGO_URI=... STORE_CONFIG_PATH=../examples/fashion/store.config.json CATALOG_CSV=../examples/fashion/products.csv npm run e2e
//
// The database is wiped first, so its name must contain "e2e" or "test".
// Emails are printed (EMAIL_PROVIDER=log) so the sign-up codes can be read.
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");

const MONGO_URI = process.env.MONGO_URI;
const PORT = Number(process.env.E2E_PORT) || 5099;
const BASE = `http://127.0.0.1:${PORT}`;

if (!MONGO_URI) {
  console.error("Set MONGO_URI to a scratch database, e.g. mongodb://localhost:27017/shop_e2e");
  process.exit(2);
}
const dbName = new URL(MONGO_URI.replace(/^mongodb(\+srv)?:/, "http:")).pathname.slice(1);
if (!/e2e|test/i.test(dbName)) {
  console.error(`Refusing to wipe database "${dbName}": its name must contain "e2e" or "test".`);
  process.exit(2);
}

const results = [];
const step = async (name, fn) => {
  try {
    const detail = await fn();
    results.push({ name, ok: true });
    console.log(`  ✓ ${name}${detail ? `  (${detail})` : ""}`);
  } catch (err) {
    results.push({ name, ok: false });
    console.log(`  ✗ ${name}\n      ${err.message}`);
  }
};
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

let log = "";
const startApi = () =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["index.js"], {
      cwd: path.join(__dirname, ".."),
      env: {
        ...process.env,
        NODE_ENV: "development",
        PORT: String(PORT),
        EMAIL_PROVIDER: "log",
        LOG_LEVEL: "warn",
        JWT_SECRET: process.env.JWT_SECRET || "e2e-access-secret-".padEnd(48, "x"),
        JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || "e2e-refresh-secret-".padEnd(48, "y"),
        FRONTEND_URL: "http://localhost:5173",
        STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY || "sk_test_e2e",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    const onData = (d) => (log += d.toString());
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.on("exit", (code) => reject(new Error(`API exited with code ${code}:\n${log.slice(-2000)}`)));
    const started = Date.now();
    const poll = async () => {
      try {
        const res = await fetch(`${BASE}/healthz`);
        if (res.ok) return resolve(child);
      } catch {
        /* not up yet */
      }
      if (Date.now() - started > 20000) return reject(new Error(`API did not start:\n${log.slice(-2000)}`));
      setTimeout(poll, 300);
    };
    poll();
  });

const call = async (method, url, { token, body, raw, type } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body !== undefined) {
    headers["Content-Type"] = type || "application/json";
    payload = type ? body : JSON.stringify(body);
  }
  const res = await fetch(BASE + url, { method, headers, body: payload });
  const text = await res.text();
  let data = text;
  if (!raw) {
    try {
      data = JSON.parse(text);
    } catch {
      /* not JSON */
    }
  }
  return { status: res.status, data, headers: res.headers };
};
const ok = (r, what) => {
  assert(r.status >= 200 && r.status < 300, `${what}: HTTP ${r.status} ${JSON.stringify(r.data).slice(0, 300)}`);
  return r.data;
};

// Sign-up code from the printed email for this address.
const otpFor = async (email) => {
  for (let i = 0; i < 30; i++) {
    const at = log.lastIndexOf(`to=${email}`);
    if (at !== -1) {
      const m = /Your code: (\d{4,8})/.exec(log.slice(at));
      if (m) return m[1];
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`No sign-up code was printed for ${email}`);
};

const signUp = async (name, email) => {
  const reg = ok(await call("POST", "/auth/register", { body: { name, email, password: "E2e-Passw0rd!x", phone: "9999999999" } }), "register");
  const otp = await otpFor(email);
  const done = ok(await call("POST", "/auth/verify-otp", { body: { userId: reg.userId, otp } }), "verify code");
  assert(done.accessToken, "no access token after verifying");
  return done;
};

// A small mixed catalog: a book, shoes with sizes, a T-shirt with size and colour.
const DEFAULT_CSV = [
  "sku,name,price,category,stock,brand,description,image,tags,attributes,optionNames,option1,option2,variantSku,variantPrice,variantStock",
  'BOOK-001,The Quiet Harbour,399,Books,25,Lighthouse Press,"A novel.",https://placehold.co/600x800,fiction|bestseller,Author=Jane Doe|ISBN=978-0-00-000001-1|Pages=320,,,,,,',
  "SHOE-001,Trail Runner,2999,Shoes,,Stride,Running shoe.,https://placehold.co/600x600,running,Material=Mesh|Sole=Rubber,Size,8,,SHOE-001-8,,5",
  "SHOE-001,,,,,,,,,,,9,,SHOE-001-9,,3",
  "SHOE-001,,,,,,,,,,,10,,SHOE-001-10,3199,1",
  "TEE-001,Everyday Tee,499,Clothing,,Basics,Cotton T-shirt.,https://placehold.co/600x600,cotton,Material=100% cotton|Fit=Regular,Size|Colour,M,Black,TEE-001-M-BK,,4",
  "TEE-001,,,,,,,,,,,L,Black,TEE-001-L-BK,,2",
  "TEE-001,,,,,,,,,,,M,White,TEE-001-M-WH,549,6",
].join("\n");

const main = async () => {
  console.log(`End-to-end check on ${dbName}${process.env.STORE_CONFIG_PATH ? ` with ${process.env.STORE_CONFIG_PATH}` : ""}`);
  await mongoose.connect(MONGO_URI);
  await mongoose.connection.dropDatabase();
  const api = await startApi();
  const csvText = process.env.CATALOG_CSV ? fs.readFileSync(process.env.CATALOG_CSV, "utf8") : DEFAULT_CSV;

  let store, admin, customer, products, variantProduct, plainProduct, order;
  try {
    await step("store settings load", async () => {
      store = ok(await call("GET", "/store"), "GET /store");
      return `${store.name}, ${store.currency.code}`;
    });

    await step("vendor signs up and is made admin", async () => {
      admin = await signUp("Store Owner", "owner@e2e.test");
      await mongoose.connection.collection("users").updateOne({ email: "owner@e2e.test" }, { $set: { role: "admin" } });
      ok(await call("GET", "/admin/dashboard", { token: admin.accessToken }), "admin dashboard");
    });

    await step("CSV dry run finds every product and no errors", async () => {
      const r = ok(await call("POST", "/admin/products/import?dryRun=true", { token: admin.accessToken, body: csvText, type: "text/csv" }), "dry run");
      assert(r.errors.length === 0, `errors: ${JSON.stringify(r.errors)}`);
      assert(r.toCreate > 0, "nothing to create");
      return `${r.toCreate} products, new categories: ${r.newCategories.join(", ")}`;
    });

    await step("CSV import writes the catalog", async () => {
      const r = ok(await call("POST", "/admin/products/import", { token: admin.accessToken, body: csvText, type: "text/csv" }), "import");
      assert(r.written, "not written");
    });

    await step("shop lists products and categories", async () => {
      products = ok(await call("GET", "/products"), "GET /products");
      variantProduct = products.find((p) => p.variants?.length);
      plainProduct = products.find((p) => !p.variants?.length);
      const cats = ok(await call("GET", "/categories"), "GET /categories");
      assert(products.length > 0, "no products");
      assert(cats.every((c) => c.productCount > 0), "a category shows 0 products");
      return `${products.length} products, ${cats.length} categories`;
    });

    if (variantProduct) {
      await step("product with options shows options, variants and total stock", async () => {
        const p = ok(await call("GET", `/products/${variantProduct._id}`), "GET product");
        assert(p.options.length > 0, "no options");
        const total = p.variants.reduce((s, v) => s + v.stock, 0);
        assert(p.stock === total, `stock ${p.stock} is not the variant total ${total}`);
        return `${p.options.map((o) => `${o.name}: ${o.values.join("/")}`).join("; ")}`;
      });
    }

    const searchTerm = products?.flatMap((p) => p.attributes || []).find((a) => a.value.length > 3)?.value;
    if (searchTerm) {
      await step("search finds products by their details", async () => {
        const r = ok(await call("GET", `/products?search=${encodeURIComponent(searchTerm.split(" ")[0])}`), "search");
        assert(r.length > 0, `nothing found for "${searchTerm}"`);
        return `"${searchTerm.split(" ")[0]}" → ${r[0].name}`;
      });
    }

    await step("CSV export round-trips", async () => {
      const r = await call("GET", "/admin/products/export", { token: admin.accessToken, raw: true });
      ok(r, "export");
      const back = ok(await call("POST", "/admin/products/import?dryRun=true", { token: admin.accessToken, body: r.data, type: "text/csv" }), "re-import");
      assert(back.errors.length === 0, `re-import errors: ${JSON.stringify(back.errors)}`);
      assert(back.toCreate === 0, "export would create new products");
    });

    await step("admin creates a coupon", async () => {
      ok(
        await call("POST", "/admin/coupons", {
          token: admin.accessToken,
          body: { code: "E2E10", discountType: "percentage", discountValue: 10, minPurchase: 0, expiryDate: new Date(Date.now() + 864e5).toISOString(), usageLimit: 5 },
        }),
        "create coupon"
      );
    });

    await step("customer signs up", async () => {
      customer = await signUp("Test Customer", "customer@e2e.test");
    });

    const variant = variantProduct?.variants.find((v) => v.stock >= 2);
    await step("cart: add, refuse a product without its option, update", async () => {
      const t = customer.accessToken;
      if (variant) {
        const missing = await call("POST", "/cart", { token: t, body: { productId: variantProduct._id, quantity: 1 } });
        assert(missing.status === 400, `adding without an option gave HTTP ${missing.status}`);
        ok(await call("POST", "/cart", { token: t, body: { productId: variantProduct._id, variantId: variant._id, quantity: 1 } }), "add variant");
        ok(await call("PUT", "/cart", { token: t, body: { productId: variantProduct._id, variantId: variant._id, quantity: 2 } }), "update variant qty");
      }
      if (plainProduct) ok(await call("POST", "/cart", { token: t, body: { productId: plainProduct._id, quantity: 1 } }), "add plain");
      const cart = ok(await call("GET", "/cart", { token: t }), "get cart");
      return `${cart.items.length} lines`;
    });

    const address = { name: "Test Customer", phone: "9999999999", street: "1 Test Road", city: "Pune", state: "Maharashtra", pincode: "411001" };
    const lines = () => {
      const out = [];
      if (variant) out.push({ product: variantProduct._id, variant: variant._id, quantity: 2 });
      if (plainProduct) out.push({ product: plainProduct._id, quantity: 1 });
      return out;
    };

    let quote;
    await step("checkout quote prices on the server, with coupon", async () => {
      quote = ok(await call("POST", "/orders/quote", { token: customer.accessToken, body: { items: lines(), couponCode: "e2e10", shippingState: address.state } }), "quote");
      assert(quote.discount > 0, "coupon not applied");
      if (variant) assert(quote.items[0].variantLabel === variant.options.join(" / "), "variant label missing");
      return `total ${quote.totalPrice} ${quote.currency}${quote.tax ? `, ${quote.tax.label} ${quote.tax.total}` : ""}`;
    });

    await step("cash-on-delivery order is placed and stock is reserved", async () => {
      const method = store.checkout.paymentMethods.includes("cod") ? "cod" : store.checkout.paymentMethods.find((m) => m !== "card");
      assert(method, "store has no non-card payment method to test with");
      order = ok(await call("POST", "/orders", { token: customer.accessToken, body: { items: lines(), couponCode: "E2E10", paymentMethod: method, shippingAddress: address } }), "place order");
      assert(order.invoiceNumber, "no invoice number");
      assert(order.totalPrice === quote.totalPrice, `order total ${order.totalPrice} differs from quote ${quote.totalPrice}`);
      if (variant) {
        const p = ok(await call("GET", `/products/${variantProduct._id}`), "GET product");
        const v = p.variants.find((x) => x._id === variant._id);
        assert(v.stock === variant.stock - 2, `variant stock ${v.stock}, expected ${variant.stock - 2}`);
        assert(p.stock === variantProduct.stock - 2, `product stock ${p.stock}, expected ${variantProduct.stock - 2}`);
      }
      return `${order.orderId}, ${order.invoiceNumber}`;
    });

    await step("order confirmation email was sent", async () => {
      assert(/to=customer@e2e\.test subject="[^"]*(confirm|order)/i.test(log), "no confirmation email in the log");
    });

    await step("customer sees the order and its invoice", async () => {
      const mine = ok(await call("GET", "/orders/my", { token: customer.accessToken }), "my orders");
      assert(mine.some((o) => o._id === order._id), "order not listed");
      const inv = await call("GET", `/orders/${order._id}/invoice`, { token: customer.accessToken, raw: true });
      ok(inv, "invoice");
      assert(inv.data.includes(order.invoiceNumber), "invoice number missing from invoice");
      if (variant) assert(inv.data.includes(variant.options.join(" / ")), "variant missing from invoice");
    });

    await step("other customers cannot read the order", async () => {
      const r = await call("GET", `/orders/${order._id}`, { token: admin.accessToken.replace(/./g, "x") });
      assert(r.status === 401, `HTTP ${r.status}`);
    });

    await step("admin ships the order and the customer is emailed", async () => {
      ok(await call("PUT", `/admin/orders/${order._id}`, { token: admin.accessToken, body: { status: "shipped" } }), "ship");
      await new Promise((r) => setTimeout(r, 500));
      assert(/to=customer@e2e\.test subject="[^"]*shipped/i.test(log), "no shipped email in the log");
    });

    await step("cancelling puts the stock back", async () => {
      ok(await call("PUT", `/admin/orders/${order._id}`, { token: admin.accessToken, body: { status: "cancelled" } }), "cancel");
      if (variant) {
        const p = ok(await call("GET", `/products/${variantProduct._id}`), "GET product");
        const v = p.variants.find((x) => x._id === variant._id);
        assert(v.stock === variant.stock, `variant stock ${v.stock}, expected ${variant.stock}`);
      }
    });

    if (variant) {
      await step("ordering more than a variant's stock is refused", async () => {
        const r = await call("POST", "/orders", {
          token: customer.accessToken,
          body: { items: [{ product: variantProduct._id, variant: variant._id, quantity: variant.stock + 1 }], paymentMethod: "cod", shippingAddress: address },
        });
        assert(r.status === 409, `HTTP ${r.status} ${JSON.stringify(r.data)}`);
      });
    }

    await step("admin dashboard and lists work", async () => {
      ok(await call("GET", "/admin/dashboard", { token: admin.accessToken }), "dashboard");
      ok(await call("GET", "/admin/orders", { token: admin.accessToken }), "orders");
      ok(await call("GET", "/admin/users", { token: admin.accessToken }), "users");
      ok(await call("GET", "/admin/email", { token: admin.accessToken }), "email status");
    });
  } finally {
    api.removeAllListeners("exit");
    api.kill("SIGTERM");
    await mongoose.disconnect();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} steps passed`);
  if (failed.length && process.env.E2E_VERBOSE) console.log(log.slice(-4000));
  process.exit(failed.length ? 1 : 0);
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
