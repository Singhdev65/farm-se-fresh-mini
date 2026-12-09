# Architecture

This store is one codebase that is deployed once per vendor. Each vendor gets their own database, API and web app, and everything that differs between vendors (brand, colours, currency, tax, shipping, wording, product option names, emails) lives in one JSON file plus environment variables. The same build can sell groceries, books, shoes, clothes or anything else that ships as a physical product.

![Architecture](images/architecture.png)

Source: [diagrams/architecture.mmd](diagrams/architecture.mmd) (Mermaid) and [diagrams/architecture.html](diagrams/architecture.html) (the image above).

## Components

| Part | Technology | What it does |
| --- | --- | --- |
| Web app (`frontend/`) | React 19, Vite, Redux Toolkit, Tailwind | Storefront, cart, checkout, account pages and the `/admin` panel. Static files, served by nginx, Vercel or Netlify. Loads branding, wording and settings from `GET /store` at start-up, so one build serves any config. |
| API (`backend/`) | Node.js 20.19+, Express 5, Mongoose 9, zod | Catalog, cart, pricing, tax, orders, payments, accounts, invoices and email. Stateless, so it can run more than one instance once images go to S3. |
| Database | MongoDB 6+ (Atlas recommended) | Products, categories, users, carts, orders, coupons, counters. |
| Image storage | S3-compatible bucket, or local disk | Product and profile images uploaded in the admin panel. |
| Stripe | Payment Intents + webhook | Card payments and refunds. Optional: a store can run on cash on delivery only. |
| Email provider | SMTP, Resend, SendGrid, Postmark | Sign-in codes, password reset, order confirmation and status emails. |
| Google | Google Identity Services | Optional sign-in, shown only when `VITE_GOOGLE_CLIENT_ID` is set. |

### Backend folders

```
backend/
  index.js          checks env and store config, connects to MongoDB, starts the server
  app.js            builds the Express app (also used by tests)
  config/           env.js (env validation), store.js (store config schema and defaults), jwt.js, logger.js
  middleware/       security.js (helmet, CORS, rate limits, body limits), authMiddleware.js, adminMiddleware.js
  routes/           URL to controller wiring
  controllers/      request handling: auth, catalog, cart, orders, payment, admin, coupons, reviews, store
  services/
    pricingService.js   the only place prices are worked out (items, variants, flash sales, coupons, shipping)
    taxService.js       inclusive or exclusive tax, CGST/SGST/IGST split
    orderService.js     stock reservation and release, coupon claims, order creation
    catalogService.js   product validation, options and variants, CSV import and export
    invoiceService.js   HTML invoices and tax invoices
    emailService.js     email templates; emailTransport.js picks the provider
    storageService.js   S3 or disk uploads
    stripeClient.js, authSecurity.js
  models/           Product, Category, Cart, Order, Coupon, User, Address, Wishlist, Counter
  scripts/          seed.js, set-admin.js, e2e.js
  test/             node:test unit and HTTP tests with stubbed models (no database needed)
```

### Frontend folders

```
frontend/src/
  main.jsx, App.jsx  providers, routes, background loading of the signed-in customer's data
  routes.js          lazy pages with preload(), used for prefetching on hover
  config.js          build-time settings (API URL, Stripe and Google keys) in one place
  api/
    client.js        axios instance (adds the access token, refreshes it once on 401)
    catalogApi.js    RTK Query: products, product, categories, reviews (cached and shared)
  store/             Redux slices for client state: auth, cart, wishlist, addresses, orders
  site/              store config context (GET /store), price formatting, categories hook
  hooks/             shared hooks: useDebouncedValue, useRequireSignIn
  features/          code grouped by what it does, used by the pages
    product/         ProductCard, gallery, option picker, reviews, related products, pricing, useVariantSelection, useProductActions
    checkout/        step indicator, address, delivery, payment, review and confirmation steps, order summary, useOrderQuote, lazy Stripe
    account/         profile header and one component per account tab
    auth/            Google sign-in button (loads Google's script only where it is shown)
  components/        app shell (header, footer, logo, guards, error boundary) and small UI pieces (Stars, QuantityStepper)
  pages/             one file per route; they compose features
  admin/             admin panel pages and the product options editor
```

Conventions:

- **Server data** (catalog) goes through RTK Query in `api/`, so requests are cached, shared and deduplicated. **Client state** (session, cart, wishlist) stays in Redux slices.
- Components select the smallest piece of state they need (for example `selectCartLine(state, key)`), so a cart change re-renders only the card that changed.
- Values that can be worked out from props or state are computed during render, not copied into state with an effect.
- Pages stay thin: data loading and rules live in hooks (`useVariantSelection`, `useOrderQuote`), markup in feature components.

## Store config

Three layers, from most to least often changed:

1. **`store.config.json`** (path in `STORE_CONFIG_PATH`). Brand, theme palettes, currency, shipping speeds, payment methods, tax, invoice prefix, features, wording (`copy`), home page, emails, and product option and detail suggestions (`catalog`). Validated with zod at start-up: the API refuses to start and lists every problem. Missing keys fall back to the defaults in `backend/config/store.js`. A restart picks up changes; the frontend does not need rebuilding.
2. **`backend/.env`**. Secrets and infrastructure: database, JWT secrets, Stripe, email provider, S3, allowed origins. Validated at start-up; example values are rejected in production.
3. **`frontend/.env`**. Baked in at build time: API URL, Stripe publishable key, Google client id, and the `VITE_STORE_*` page title and preview text that crawlers read before the app loads.

Ready-made configs: the default (organic grocery), `backend/store.config.example.json` (coffee roaster), `examples/bookstore/` and `examples/fashion/`.

## Data model

![Data model](images/data-model.png)

Source: [diagrams/data-model.mmd](diagrams/data-model.mmd).

### Products, options and variants

Every product type uses the same model, so the code has no idea whether it is selling books or shoes:

- **`attributes`**: free-form details shown in a table on the product page, such as Author and ISBN for a book, Material and Care for a tee, Origin and Shelf life for food. Searchable.
- **`options`**: up to 3 choices the customer makes, such as Size and Colour, each with a list of values.
- **`variants`**: one row per combination that exists (up to 250), each with its own `stock`, and optionally its own `sku`, `price` and `image`. Combinations that are not listed simply cannot be bought.
- **`stock`** on the product is kept equal to the sum of variant stock when a product has variants.

A product without options works as before: one price, one stock count.

Rules enforced in `catalogService.checkVariants` and again when pricing:

- Options and variants are saved together. Each variant must name a valid value for every option, with no duplicate combinations or SKUs.
- A product with options can only be added to the cart with a variant; a product without options cannot take one.
- Price: a live flash sale applies to every variant; otherwise a variant price overrides the product price.
- Order items keep `variant`, `variantLabel` ("8 / Black") and `sku`, so invoices, emails and the packing list stay correct even if the product changes later.

## Checkout flow

![Checkout](images/checkout.png)

Source: [diagrams/checkout.mmd](diagrams/checkout.mmd).

1. The cart is stored on the server per user (product, variant, quantity).
2. Checkout calls `POST /orders/quote`. The server re-reads every product and variant, applies flash sales, the coupon, shipping, gift wrap and tax, and returns the totals. The browser never sends prices.
3. For cards, `POST /payment/create-intent` creates a Stripe PaymentIntent for the server's total. After Stripe confirms, the order is accepted only if the PaymentIntent was paid in full, by the same user, and not used before. The webhook (`/payment/webhook`) handles late confirmations, failures and refunds.
4. Placing the order reserves stock with conditional updates (`stock >= qty`), so two shoppers cannot buy the last item twice; on a shortfall everything already reserved is put back and the shopper gets a 409. Coupon use is claimed with a compare-and-increment, so usage limits hold under load.
5. The order gets the next invoice number from a counter, the ordered lines are removed from the cart, and the confirmation email is sent (a failed send is logged and never blocks the order).
6. Cancelling an order (customer or admin) puts stock back on the right variant and refunds card payments through Stripe.

## Performance

- **First paint:** the store settings request starts from `index.html` (preload) in parallel with the JavaScript, and pages render without waiting for the signed-in customer's account; only account pages wait for it. Fonts load without blocking. Google's sign-in script loads only on the login and register pages, and Stripe.js only on checkout for stores that take cards.
- **Navigation:** hovering a product card or a header link starts downloading that page's code, and a card also prefetches the product's data, so the click usually renders straight away. Catalog responses are cached for 60 seconds, so going back to a listing does not fetch it again.
- **Web app:** every page except home is loaded on demand, and the admin panel is its own set of files that only admins download. React, Redux and axios are split into separate files (`vite.config.js`), so after a deploy returning visitors download only the app code (about 24 KB gzipped) and keep the libraries cached. Images below the fold load lazily.
- **Product listing:** filtering, search, sorting, price range and paging run on the server (`GET /products?category=&search=&sort=&minPrice=&maxPrice=&page=&limit=`), and the listing page loads 24 at a time with a **Show more** button. The home page asks for 8 products and related products for 5, so page weight does not grow with the catalog.
- **API:** JSON responses over 1 KB are gzipped (a 24-product page goes from about 14 KB to 1 KB). Lists leave out embedded reviews and use lean queries. A known category is matched exactly so MongoDB can use the `{category, createdAt}` and `{category, price}` indexes. The admin dashboard runs its queries in parallel. Public lists send `Cache-Control: public, max-age=60` and `GET /store` 300 seconds, so a CDN in front of the API can absorb traffic.

## Security model

- **Accounts:** passwords hashed with bcrypt, email OTP sign-in, optional TOTP two-factor, optional Google sign-in, new sign-in alerts. Short-lived JWT access tokens with refresh tokens (two separate secrets); the web app keeps them in `localStorage`, so the site must be served over HTTPS with no third-party scripts beyond Stripe and Google.
- **Roles:** `user` and `admin`. All `/admin/*` routes require an admin. The first admin is made with `npm run set-admin`.
- **HTTP:** helmet headers, CORS limited to `FRONTEND_URL` in production, rate limits (general and stricter on auth), 100 KB JSON body limit, request validation with zod, and ObjectId checks before queries.
- **Money:** prices, discounts, tax and shipping are only ever computed on the server. Stripe secrets stay in the API; only the publishable key is in the web app.
- **Data:** each vendor has their own database, so one vendor can never see another's customers or orders.

## Database compatibility

Written for MongoDB 6 or newer (Atlas or self-hosted). The end-to-end checks were also run on FerretDB 1.24 (SQLite), and the code avoids the queries FerretDB lacks (`$elemMatch` in updates, `$expr` comparisons, projections on `findAndModify`, `$toLower` inside `$group`). Prefer real MongoDB in production: it has transactions, partial indexes and backups.

## Testing

| Check | Command | Needs |
| --- | --- | --- |
| Unit and HTTP tests (119) | `cd backend && npm test` | nothing; models are stubbed |
| Frontend lint and build | `cd frontend && npm run lint && npm run build` | nothing |
| End-to-end API run | `cd backend && MONGO_URI=mongodb://localhost:27017/shop_e2e npm run e2e` | a scratch MongoDB database whose name contains `e2e` or `test` (it is dropped) |

`npm run e2e` starts the real API with emails logged, then walks through 20 steps: sign up with an emailed code, make an admin, dry-run and import a CSV with books, shoes and clothes, list and search, export round trip, coupon, cart variant rules, quote, cash-on-delivery order with stock reserved on the variant, confirmation email, invoice and its access rules, shipped email, cancel restoring stock, oversell refused with 409, and the admin lists. Run it against a vendor's config and catalog before go-live:

```bash
MONGO_URI=mongodb://localhost:27017/shop_e2e \
STORE_CONFIG_PATH=../examples/fashion/store.config.json \
CATALOG_CSV=../examples/fashion/products.csv \
npm run e2e
```

It passes 20 of 20 on the default store, the bookstore and the fashion store.

## Extension points

| To add | Where |
| --- | --- |
| A store setting | Schema and default in `backend/config/store.js`; it reaches the web app through `GET /store` (`publicStore`). Add a fallback in `frontend/src/site/context.js`. |
| A payment method | `checkout.paymentMethods` enum in `config/store.js`, the option list in `pages/checkout.page.jsx`, and its confirmation in `orderController`/`paymentController`. |
| An email provider | `services/emailTransport.js`. |
| A product field | `models/Product.js`, the schema in `services/catalogService.js` (and its CSV column), and `admin/pages/ProductForm.jsx`. For most per-type details, use `attributes` instead: no code change. |
| A tax rule | `services/taxService.js`. |
