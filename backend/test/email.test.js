require("./env");
// Email providers, templates and settings checks. Network calls are stubbed.
const { test, afterEach } = require("node:test");
const assert = require("node:assert/strict");

const storeConfig = require("../config/store");
const transport = require("../services/emailTransport");
const emailService = require("../services/emailService");
const Order = require("../models/Order");
const { validateEnv } = require("../config/env");

const original = storeConfig.getStore();
const withStore = (override) =>
  storeConfig.setStore(storeConfig.deepMerge(JSON.parse(JSON.stringify(original)), override));
afterEach(() => storeConfig.setStore(original));

const fakeFetch = (status = 200) => {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, headers: init.headers, body: JSON.parse(init.body) });
    return { ok: status < 300, status, text: async () => "bad key" };
  };
  fn.calls = calls;
  return fn;
};

const msg = { from: { name: "Bloom & Bean", email: "orders@bloom.test" }, replyTo: "help@bloom.test", to: "c@x.test", subject: "Hi", html: "<p>Hi</p>", text: "Hi" };

test("provider defaults: smtp when SMTP or older Gmail settings exist, otherwise log", () => {
  assert.equal(transport.providerName({}), "log");
  assert.equal(transport.providerName({ EMAIL_USER: "a@b.c" }), "smtp");
  assert.equal(transport.providerName({ SMTP_HOST: "smtp.x" }), "smtp");
  assert.equal(transport.providerName({ EMAIL_PROVIDER: " Resend " }), "resend");
});

test("Resend request", async () => {
  const f = fakeFetch();
  await transport.deliver(msg, { env: { EMAIL_PROVIDER: "resend", EMAIL_API_KEY: "re_1" }, fetchImpl: f });
  const [c] = f.calls;
  assert.equal(c.url, "https://api.resend.com/emails");
  assert.equal(c.headers.Authorization, "Bearer re_1");
  assert.deepEqual(c.body, { from: '"Bloom & Bean" <orders@bloom.test>', to: ["c@x.test"], subject: "Hi", html: "<p>Hi</p>", text: "Hi", reply_to: "help@bloom.test" });
});

test("SendGrid request puts text/plain before text/html", async () => {
  const f = fakeFetch(202);
  await transport.deliver(msg, { env: { EMAIL_PROVIDER: "sendgrid", EMAIL_API_KEY: "SG.1" }, fetchImpl: f });
  const [c] = f.calls;
  assert.equal(c.url, "https://api.sendgrid.com/v3/mail/send");
  assert.deepEqual(c.body.personalizations, [{ to: [{ email: "c@x.test" }] }]);
  assert.deepEqual(c.body.from, { email: "orders@bloom.test", name: "Bloom & Bean" });
  assert.deepEqual(c.body.reply_to, { email: "help@bloom.test" });
  assert.deepEqual(c.body.content.map((x) => x.type), ["text/plain", "text/html"]);
});

test("Postmark request", async () => {
  const f = fakeFetch();
  await transport.deliver(msg, { env: { EMAIL_PROVIDER: "postmark", EMAIL_API_KEY: "pm-1" }, fetchImpl: f });
  const [c] = f.calls;
  assert.equal(c.url, "https://api.postmarkapp.com/email");
  assert.equal(c.headers["X-Postmark-Server-Token"], "pm-1");
  assert.equal(c.body.MessageStream, "outbound");
  assert.equal(c.body.ReplyTo, "help@bloom.test");
  assert.equal(c.body.TextBody, "Hi");
});

test("a provider error is thrown by deliver but only logged by customer emails", async () => {
  const env = { EMAIL_PROVIDER: "resend", EMAIL_API_KEY: "re_1", EMAIL_FROM: "a@b.test" };
  await assert.rejects(transport.deliver(msg, { env, fetchImpl: fakeFetch(401) }), /401/);
  await assert.rejects(emailService.sendTestEmail("a@b.test", { env, fetchImpl: fakeFetch(401) }), /401/);
});

test("email settings checks", () => {
  assert.deepEqual(transport.checkEmailEnv({}), []);
  assert.match(transport.checkEmailEnv({ EMAIL_PROVIDER: "mailgun" }).join(), /must be one of/);
  assert.match(transport.checkEmailEnv({ EMAIL_PROVIDER: "resend", EMAIL_FROM: "a@b.c" }).join(), /EMAIL_API_KEY/);
  assert.match(transport.checkEmailEnv({ EMAIL_PROVIDER: "resend", EMAIL_API_KEY: "k" }).join(), /EMAIL_FROM/);
  assert.match(transport.checkEmailEnv({ EMAIL_PROVIDER: "smtp", EMAIL_FROM: "a@b.c" }).join(), /SMTP_HOST/);
  // The older Gmail setup is still valid.
  assert.deepEqual(transport.checkEmailEnv({ EMAIL_SERVICE: "gmail", EMAIL_USER: "a@gmail.com", EMAIL_PASS: "p" }), []);
});

test("production refuses to start without real email settings", () => {
  const good = { MONGO_URI: "m", JWT_SECRET: "a".repeat(40), JWT_REFRESH_SECRET: "b".repeat(40), NODE_ENV: "production", FRONTEND_URL: "https://x", STRIPE_SECRET_KEY: "sk_live_x", STRIPE_WEBHOOK_SECRET: "w" };
  assert.ok(validateEnv({ ...good }).errors.some((e) => /Email is not set up/.test(e)));
  assert.ok(validateEnv({ ...good, EMAIL_PROVIDER: "postmark", EMAIL_FROM: "a@b.c" }).errors.some((e) => /EMAIL_API_KEY/.test(e)));
  assert.ok(validateEnv({ ...good, EMAIL_PROVIDER: "postmark", EMAIL_FROM: "a@b.c", EMAIL_API_KEY: "your_key" }).errors.some((e) => /example value/.test(e)));
  assert.deepEqual(validateEnv({ ...good, EMAIL_PROVIDER: "postmark", EMAIL_FROM: "a@b.c", EMAIL_API_KEY: "pm" }).errors, []);
});

test("templates fill placeholders, escape HTML and keep subjects on one line", () => {
  const store = withStore({ name: "Bloom <&> Bean", emails: { templates: { welcome: { subject: "Hi {{name}}\nthere", heading: "Welcome, {{name}}!", intro: "{{unknown}}From {{storeName}}" } } } });
  const m = emailService.compose("welcome", { name: "<script>x</script>" }, { href: "https://shop.test/products" }, store);
  assert.equal(m.subject, "Hi <script>x</script> there");
  assert.ok(!m.html.includes("<script>"));
  assert.match(m.html, /Welcome, &lt;script&gt;/);
  assert.match(m.html, /From Bloom &lt;&amp;&gt; Bean/);
  assert.match(m.text, /Start shopping: https:\/\/shop.test\/products/);
});

test("a switched-off template sends nothing", async () => {
  withStore({ emails: { templates: { welcome: { enabled: false } } } });
  assert.equal(emailService.compose("welcome", { name: "A" }), null);
  assert.equal(await emailService.sendWelcomeEmail("a@b.test", "A"), false);
});

test("from name and reply-to come from the store config", async () => {
  withStore({ emails: { fromName: "Bloom Orders", replyTo: "care@bloom.test" } });
  const f = fakeFetch();
  await emailService.sendTestEmail("a@b.test", { env: { EMAIL_PROVIDER: "resend", EMAIL_API_KEY: "k", EMAIL_FROM: "Ignored <orders@bloom.test>" }, fetchImpl: f, store: storeConfig.getStore() });
  assert.equal(f.calls[0].body.from, '"Bloom Orders" <orders@bloom.test>');
  assert.equal(f.calls[0].body.reply_to, "care@bloom.test");
});

test("order confirmation lists items, totals and tax", () => {
  let sent;
  const real = transport.deliver;
  transport.deliver = async (m) => { sent = m; };
  return emailService
    .sendOrderConfirmationEmail("c@x.test", {
      _id: "abc", orderId: "ORD-1", currency: "INR", invoiceNumber: "INV-000001",
      items: [{ name: "Ghee", quantity: 2, price: 500 }],
      subtotal: 1000, shippingCost: 0, discount: 0, totalPrice: 1180,
      tax: { mode: "exclusive", total: 180, breakdown: [{ name: "IGST", amount: 180 }] },
    })
    .then(() => {
      assert.match(sent.subject, /ORD-1/);
      assert.match(sent.text, /Ghee × 2/);
      assert.match(sent.text, /IGST: ₹180/);
      assert.match(sent.text, /Total: ₹1,180/);
      assert.match(sent.text, /\/order\/abc/);
    })
    .finally(() => { transport.deliver = real; });
});

test("status emails go only for the listed statuses", async () => {
  const real = transport.deliver;
  const subjects = [];
  transport.deliver = async (m) => { subjects.push(m.subject); };
  try {
    assert.equal(await emailService.sendOrderStatusEmail("c@x.test", { _id: "a", orderId: "ORD-2", status: "packed" }), false);
    assert.equal(await emailService.sendOrderStatusEmail("c@x.test", { _id: "a", orderId: "ORD-2", status: "out_for_delivery" }), true);
    assert.deepEqual(subjects, ["Order #ORD-2: out for delivery"]);
  } finally {
    transport.deliver = real;
  }
});

test("store config order statuses match the Order model", () => {
  assert.deepEqual(storeConfig.ORDER_STATUSES, Order.schema.path("status").enumValues);
});

test("bad email settings in the store config are reported", () => {
  const fs = require("fs");
  const os = require("os");
  const path = require("path");
  const file = path.join(os.tmpdir(), `store-email-${process.pid}.json`);
  fs.writeFileSync(file, JSON.stringify({ emails: { replyTo: "not-an-email", templates: { orderStatus: { statuses: ["teleported"] } } } }));
  const { errors } = storeConfig.loadStoreConfig({ STORE_CONFIG_PATH: file });
  fs.unlinkSync(file);
  assert.ok(errors.some((e) => /replyTo/.test(e)), errors.join("; "));
  assert.ok(errors.some((e) => /statuses/.test(e)), errors.join("; "));
});
