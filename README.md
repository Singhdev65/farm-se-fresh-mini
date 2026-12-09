# Farm-se-Fresh 🌿

A full online store (catalog, cart, checkout, payments, accounts) that can be rebranded for any vendor from one config file, and can sell any physical product: groceries, books, shoes, clothes, electronics. Products can have options such as size and colour, each combination with its own stock, price, SKU and image.

**Docs:** [Vendor onboarding guide](docs/VENDOR_GUIDE.md) (taking a new client live) · [Architecture](docs/ARCHITECTURE.md) (how it works, with diagrams) · ready-made stores in [`examples/`](examples) (bookstore, fashion).

![Architecture](docs/images/architecture.png)

Farm-se-Fresh is an organic grocery shop. The frontend uses React 19, Vite, Redux Toolkit and Tailwind. The backend uses Express 5 and MongoDB (Mongoose). Card payments go through Stripe, and sign-in supports password, email OTP, Google and TOTP two-factor.

```
frontend/   React app (Vite)
backend/    Express API
  app.js        builds the Express app (used by tests)
  index.js      validates config, connects to MongoDB, starts the server
  config/       env validation, logger
  services/     pricing, orders/payments, auth helpers, email, Stripe
  scripts/      seed, set-admin, e2e (end-to-end run against a scratch database)
  test/         node:test unit and HTTP tests (no database needed)
docs/       architecture, vendor guide, diagrams
examples/   bookstore and fashion store configs with sample catalogs
```

## Run locally

Prerequisites: Node.js 20.19 or newer (see `.nvmrc`), and MongoDB on `localhost:27017` (or any `MONGO_URI`).

```bash
# Backend
cd backend
cp .env.example .env        # then fill in the values (see below)
npm install
npm run seed                # optional: sample categories, products and coupons (deletes existing ones)
npm run dev                 # http://localhost:5000

# Frontend
cd frontend
cp .env.example .env
npm install
npm run dev                 # http://localhost:5173
```

Tests: `cd backend && npm test`. End-to-end run against a real database (it is dropped, so its name must contain `e2e` or `test`): `MONGO_URI=mongodb://localhost:27017/shop_e2e npm run e2e`. Add `STORE_CONFIG_PATH` and `CATALOG_CSV` to run it with a vendor's config and catalog.

### Or with Docker

```bash
cp backend/.env.example backend/.env   # fill in secrets
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_... docker compose up --build
```

This starts MongoDB, the API on port 5000 and the web app on port 8080.

## Configuration

### Backend (`backend/.env`)

The server checks these at startup. It refuses to start if anything required is missing or still holds an example value.

| Variable | Required | Notes |
| --- | --- | --- |
| `MONGO_URI` | always | MongoDB connection string |
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | always | Two **different** random strings, 32+ characters each. Generate with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `FRONTEND_URL` | production | Allowed browser origins, comma-separated (e.g. `https://shop.example.com,https://www.shop.example.com`). Only these are allowed in production. The first one is used in email links. |
| `STRIPE_SECRET_KEY` | production | `sk_live_...` in production |
| `STRIPE_WEBHOOK_SECRET` | production | From the Stripe webhook endpoint (see below) |
| `EMAIL_PROVIDER`, `EMAIL_FROM`, `EMAIL_API_KEY` or `SMTP_*` | production | Where emails are sent from. See [Email](#email) |
| `GOOGLE_CLIENT_ID` | optional | Enables Google sign-in |
| `NODE_ENV` | | `production` in production |
| `PORT` | | Default `5000` |
| `TRUST_PROXY` | | Number of proxies in front of the API. Default `1` in production. Needed for correct client IPs and rate limits. |
| `LOG_LEVEL` | | `debug`, `info`, `warn` or `error` |
| `S3_BUCKET`, `S3_PUBLIC_URL`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | recommended in production | Store uploaded images in any S3-compatible bucket (AWS S3, Cloudflare R2, DigitalOcean Spaces, MinIO). Without it they go to `backend/uploads` on the server's disk |
| `PUBLIC_API_URL` | | Public URL of the API, used in links to images stored on disk. Defaults to the address the request came in on |
| `STORE_CONFIG_PATH` | | Path to the store config JSON (see below). Defaults to `backend/store.config.json` if it exists |

### Frontend (`frontend/.env`, baked in at build time)

| Variable | Notes |
| --- | --- |
| `VITE_API_URL` | Public URL of the API |
| `VITE_STRIPE_PUBLISHABLE_KEY` | `pk_live_...` in production |
| `VITE_GOOGLE_CLIENT_ID` | Same client id as the backend |
| `VITE_STORE_NAME`, `VITE_STORE_TAGLINE`, `VITE_STORE_DESCRIPTION`, `VITE_THEME_COLOR` | Page title and link-preview text in `index.html`, read by crawlers before the app loads. Keep them in step with the store config |

Never put secret keys in `VITE_*` variables. Everything in them is visible in the browser.

## Setting up a store for a new vendor

Each vendor gets their own deployment (database, API and web app). Everything that differs between vendors lives in one file, so the code stays the same for all of them.

1. Copy `backend/store.config.example.json` to `backend/store.config.json` (or anywhere, and point `STORE_CONFIG_PATH` at it).
   Or start from `examples/bookstore/store.config.json` or `examples/fashion/store.config.json`.
2. Edit it. Any key you leave out keeps the default, which is the original Farm-se-Fresh store. It covers:
   - **Brand:** `name`, `shortName`, `tagline`, `description`, `logoUrl` (or `logoEmoji`), `contact`, `social` links, and `legal` (seller name and address on invoices).
   - **Colours:** `theme.primary` and `theme.secondary`, each a full `50` to `900` palette of `#rrggbb` values. [Tailwind's palettes](https://tailwindcss.com/docs/colors) or any palette generator work.
   - **Money:** `currency.code` (ISO code such as `INR` or `USD`) and `currency.locale` (such as `en-IN`). Card payments use the same currency, so it must be one your Stripe account accepts.
   - **Shipping:** `shipping.speeds` (id, label, price, days), `freeShippingThreshold` (`null` for none), and which speeds it applies to.
   - **Checkout:** `checkout.paymentMethods` (`card`, `upi`, `cod`), `giftWrapFee`, `deliverySlots`, `cardMinimum`.
   - **Tax:** `tax` and `invoice`. See [Tax and invoices](#tax-and-invoices).
   - **Features:** turn `giftWrap`, `deliverySlots`, `flashSales` and `premiumMembership` on or off.
   - **Wording and home page:** `copy` (hero, perks, call to action, footer, search placeholder, review placeholder, and `stateLabel`/`postalCodeLabel` for the address form), `heroImages`, `featuredCategories`.
   - **Products:** `catalog.optionSuggestions` and `catalog.attributeSuggestions` (names offered in the product form, such as Size and Colour or Author and ISBN) and `catalog.showUnit` (hide the unit for books or clothes). See [Product options and details](#product-options-and-details).
   - **Emails:** `emails` (from name, reply-to, footer, and the wording of each email). See [Email](#email).
3. Set the `VITE_STORE_*` values in `frontend/.env` to match.
4. Start the API. It validates the file and refuses to start with a list of problems if anything is wrong.

The storefront reads these settings from `GET /store` when it loads, so changing them needs an API restart but no frontend rebuild (except the `VITE_STORE_*` page-title values). Prices are always worked out on the server from the same file: checkout shows the server's quote from `POST /orders/quote`.

With Docker, mount the file into the API container, for example add `- ./backend/store.config.json:/app/store.config.json:ro` under the `api` service's `volumes`.

### Product options and details

- **Options** (up to 3 per product, such as Size and Colour) are what the customer chooses. Each combination that exists is a variant with its own stock and optional SKU, price and image (up to 250). The product's stock is the total of its variants. The customer must choose before adding to the cart, sold-out choices are struck through, and orders, invoices, emails and the admin packing list show the choice and SKU.
- **Details** (`attributes`) are name and value pairs, such as Author and ISBN or Material and Care, shown in a table on the product page and included in search.
- Products without options keep a single price and stock.

In the admin product form, type the option values and the form lists every combination to fill in. See the [vendor guide](docs/VENDOR_GUIDE.md#4-model-the-products) for how to model common product types.

### Making the owner an admin

The vendor signs up on their store like any customer, then you run:

```bash
cd backend
npm run set-admin -- owner@example.com          # add --remove to take it away
```

### Admin panel

Admins see **Store admin** in the account menu, which opens `/admin`:

- **Dashboard:** revenue, order, product and customer counts, recent orders, low-stock products.
- **Orders:** search and filter by status or payment, open a packing list (items, options, SKU, address, slot), change status (cancelling puts stock back and refunds card payments), record cash-on-delivery payments.
- **Products:** search, add, edit, upload images, set flash sales, archive and restore.
- **Import / export:** check a CSV, review what would change and any bad lines, then import. Export the catalog or a template.
- **Categories:** add, rename, reorder, hide or delete.
- **Coupons:** create percentage or fixed coupons with minimum order, cap, expiry and usage limit; switch them on or off.
- **Customers:** search accounts, block or unblock, give or remove admin access.
- **Store settings:** read-only view of the store config file.

### Managing the catalog through the API

The admin panel uses these endpoints, which you can also call directly:

| Endpoint | What it does |
| --- | --- |
| `GET /products?category=&search=&sort=newest\|price_asc\|price_desc\|name&minPrice=&maxPrice=&page=&limit=` | Public product list, filtered and sorted on the server. Total in `X-Total-Count`, highest price before the price filter in `X-Price-Max` |
| `GET /categories` | Public list of active categories in display order, with product counts |
| `GET/POST /admin/categories`, `PUT/DELETE /admin/categories/:id` | Create, rename, reorder (`sortOrder`), hide (`isActive: false`) or delete categories. Renaming updates the products in it. A category with products cannot be deleted |
| `GET /admin/products?search=&category=&status=active\|archived\|all&page=&limit=` | List products; total in `X-Total-Count` |
| `POST /admin/products`, `GET/PUT /admin/products/:id` | Create or edit a product. The category must already exist |
| `DELETE /admin/products/:id` | Archive (hide) a product. Add `?permanent=true` to delete one that was never ordered |
| `POST /admin/uploads` | Upload an image (multipart field `image`, up to 5 MB); returns its `url` |
| `GET /admin/products/import-template` | Example CSV |
| `POST /admin/products/import?dryRun=true` | Import a CSV (send it as the body with `Content-Type: text/csv`). See below |
| `GET /admin/products/export` | Download every product as CSV, in the same format |

**CSV import.** Columns: `sku, name, price, unit, category, stock, discount, brand, description, image, images, tags, archived, taxRate, hsnCode, attributes`. `sku`, `name`, `price` and `category` are required; separate several `images` or `tags` with `|`, and write details as `Author=Jane Doe|ISBN=978...`. Headers are not case-sensitive. A product with options takes one row per variant with the same `sku`: the first row holds the product fields and `optionNames` (such as `Size|Colour`), and every row fills `option1`, `option2`, `option3`, `variantStock` and optionally `variantSku`, `variantPrice`, `variantImage`. Export uses the same layout, and [`examples/`](examples) has complete files. Rows are matched to existing products by `sku`: a new sku creates a product, a known one updates only the cells that are filled in. Run with `dryRun=true` first to see what would change. If any row is invalid nothing is written, and the response lists each bad line; add `allowPartial=true` to import the good rows anyway. New categories are created unless you pass `createCategories=false`. Up to 5,000 rows or 5 MB per file.

Other admin endpoints: `GET/POST /admin/coupons`, `PUT/DELETE /admin/coupons/:id` (a used coupon is switched off rather than deleted), `GET /admin/orders?status=&paymentStatus=&search=&page=&limit=`, `GET /admin/users?search=&role=&page=&limit=`, `GET /admin/dashboard`.

### Tax and invoices

Tax is off by default. To charge GST (or any sales tax), add to the store config:

```json
"tax": {
  "enabled": true,
  "label": "GST",
  "mode": "inclusive",
  "defaultRate": 5,
  "shippingRate": 18,
  "registrationLabel": "GSTIN",
  "registrationNumber": "27ABCDE1234F1Z5",
  "splitByState": true,
  "sellerState": "Maharashtra"
},
"invoice": { "prefix": "INV-" }
```

- `mode`: `inclusive` means product prices already contain tax, so the total does not change and the invoice shows the tax inside it. `exclusive` adds tax on top at checkout.
- `defaultRate` applies to products that have no rate of their own. Set a product's rate and HSN code in the admin product form or with the `taxRate` and `hsnCode` CSV columns (leave `taxRate` blank to use the default).
- `shippingRate` taxes shipping and gift wrap (leave it out to use `defaultRate`). A coupon discount is spread over the items before tax is worked out.
- `splitByState`: for Indian GST. Orders shipped within `sellerState` show CGST + SGST (half each), others show IGST. State names are compared ignoring case and spaces, so use the same names as the address form.
- Each order stores its own tax breakdown, so changing rates later does not change past invoices.

Every new order gets a sequential invoice number (`INV-000001`, `INV-000002`, ...). The number is taken just before the order is saved, so an order that fails at that last step can leave a gap in the sequence. The invoice (`GET /orders/:id/invoice`, the **Get invoice** button) becomes a **Tax invoice** with the seller's registration number, HSN codes, rates and the CGST/SGST or IGST split when the order was taxed. Orders from before tax was turned on keep the plain invoice.

This covers what a tax invoice shows. It does not file returns or check that rates are correct for your products: confirm those with your accountant.

### Email

The store sends these emails: sign-in code, password reset, welcome, order confirmation (items, totals and tax), order status updates and new sign-in alerts. Each vendor sends from their own domain through the provider of their choice. Set it in `backend/.env`:

| `EMAIL_PROVIDER` | Also set | Notes |
| --- | --- | --- |
| `resend` | `EMAIL_API_KEY`, `EMAIL_FROM` | [Resend](https://resend.com) |
| `sendgrid` | `EMAIL_API_KEY`, `EMAIL_FROM` | [SendGrid](https://sendgrid.com) |
| `postmark` | `EMAIL_API_KEY` (server token), `EMAIL_FROM`, optional `POSTMARK_STREAM` (default `outbound`) | [Postmark](https://postmarkapp.com) |
| `smtp` | `SMTP_HOST`, `SMTP_PORT` (587), `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Any mail server, or a provider's SMTP relay (Amazon SES, Mailgun, Brevo, Zoho...). Port 465 uses TLS from the start; set `SMTP_SECURE` to override |
| `log` | | Prints emails to the API log instead of sending. The default in development |

`EMAIL_FROM` is an address like `orders@bloomandbean.com` or `"Bloom & Bean" <orders@bloomandbean.com>`. Verify its domain with the provider (SPF and DKIM records) or mail will land in spam or be refused. Older setups with `EMAIL_SERVICE=gmail`, `EMAIL_USER` and `EMAIL_PASS` keep working as SMTP. In production the API refuses to start if email is not set up.

After deploying, open **Store admin → Store settings** and press **Send me a test email**. The page also shows the provider in use and any setup problems.

The wording lives in the store config under `emails`:

```json
"emails": {
  "fromName": "Bloom & Bean",
  "replyTo": "hello@bloomandbean.com",
  "footer": "You are receiving this email because you have an account at {{storeName}}.",
  "templates": {
    "orderConfirmation": { "heading": "Your coffee is on the way soon", "intro": "Thanks for order #{{orderId}}." },
    "orderStatus": { "statuses": ["shipped", "delivered"] },
    "loginAlert": { "enabled": false }
  }
}
```

- `fromName` overrides the display name (default: the store name). `replyTo` defaults to `contact.email`.
- Each template has `subject`, `heading`, `intro` and (where there is a link) `button`. Any you leave out keep the default. Text can use `{{storeName}}`, `{{shortName}}`, `{{supportEmail}}` and `{{name}}`, plus `{{code}}`/`{{minutes}}` (sign-in code), `{{minutes}}` (password reset), `{{orderId}}`, `{{total}}`, `{{invoiceNumber}}`, `{{deliveryEstimate}}` (order confirmation), `{{orderId}}`/`{{status}}` (order status), `{{time}}`, `{{ip}}`, `{{device}}` (sign-in alert). Values are escaped, so customer names can't inject HTML.
- `welcome`, `orderConfirmation`, `orderStatus` and `loginAlert` can be switched off with `"enabled": false`. The sign-in code and password reset emails are always sent.
- `orderStatus.statuses` lists which status changes made in the admin panel email the customer.
- Emails use the store's logo and colours. A failed send is logged and never blocks a sign-in or an order.

## Deploying

1. **Database:** use a managed MongoDB (e.g. Atlas) with backups turned on, and restrict network access to the API.
2. **API:** build `backend/Dockerfile`, or run `npm ci --omit=dev && node index.js` on Node 20.19+. Health checks: `GET /healthz` (process is up) and `GET /readyz` (database reachable). The server shuts down cleanly on SIGTERM.
3. **Uploads:** set the `S3_*` variables so product and profile images go to a bucket. Without them, images are written to `backend/uploads`: mount a persistent volume there, or many hosts will delete them on redeploy, and run only one API instance.
4. **Web:** build `frontend/Dockerfile` (nginx) or deploy `frontend/` to Vercel or Netlify. SPA rewrites are already configured (`vercel.json`, `public/_redirects`, `nginx.conf`).
5. **Stripe webhook:** in the Stripe dashboard, add an endpoint `https://<api>/payment/webhook` for `payment_intent.succeeded`, `payment_intent.payment_failed` and `charge.refunded`, and put its signing secret in `STRIPE_WEBHOOK_SECRET`.
6. **HTTPS:** serve both the site and the API over HTTPS only.

### Security notes

- Prices are always computed on the server. Card orders are accepted only after Stripe confirms that the PaymentIntent was paid in full, by the same user, and that it hasn't been used before.
- Seeding refuses to run when `NODE_ENV=production` unless you pass `--force`, because it deletes all products and coupons.
- Rotate any key that has ever been committed to git.
