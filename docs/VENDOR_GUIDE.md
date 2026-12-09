# Vendor onboarding guide

How to take a new client from "we sell X" to a live store. Each client gets their own deployment of the same code; you only write a config file, a product spreadsheet and some environment variables. Plan on a day of work once the client has sent their details, most of it waiting on DNS and email verification.

For how the system works inside, see [ARCHITECTURE.md](ARCHITECTURE.md).

| Bookstore | Fashion |
| --- | --- |
| ![Bookstore home](images/bookstore-home.png) | ![Fashion home](images/fashion-home.png) |

## 1. Collect from the client

- **Brand:** store name, short name, tagline, one-paragraph description, logo (SVG or PNG) or an emoji, two brand colours, contact email and phone, social links.
- **Legal:** registered business name and address for invoices; tax registration (GSTIN, VAT or sales tax id) if they charge tax.
- **Money:** currency, and the tax rules their accountant gives them (rate per product type, prices with or without tax, tax on shipping).
- **Shipping:** delivery speeds with price and days, free shipping threshold, delivery slots if they deliver locally.
- **Payments:** cards (Stripe), cash on delivery, UPI (see Known limitations).
- **Catalog:** their products in a spreadsheet: name, SKU, price, category, stock, images, and for each product type which choices the customer makes (size, colour...) and which details to show (author, material...).
- **Domain:** where the shop lives (`shop.client.com`) and the API (`api.shop.client.com`), and access to their DNS.
- **Email:** the address customers get mail from (`orders@client.com`).

## 2. Pick a starting preset

| Selling | Start from | What it sets |
| --- | --- | --- |
| Groceries, produce, food | the default (no config file) | Weight and pack size options, Origin and Shelf life details, units like "1 kg", delivery slots |
| Coffee, tea, small-batch goods | `backend/store.config.example.json` | Brown theme, USD, cards and COD |
| Books, stationery | `examples/bookstore/` | Format and Edition options, Author, ISBN, Publisher details, no unit shown, GST 0% on books and 18% on shipping |
| Clothes, shoes, accessories | `examples/fashion/` | Size, Colour, Width options, Material, Fit, Care details, USD sales tax added at checkout |
| Electronics, homeware, anything else | `examples/fashion/` and change `catalog` | e.g. options Storage and Colour, details Warranty, Model, Dimensions |

Copy the preset into the client's deployment and change it. Any key you leave out keeps the default.

## 3. Write the store config

Sections of `store.config.json` (full reference in the [README](../README.md#setting-up-a-store-for-a-new-vendor)):

| Section | Set |
| --- | --- |
| `name`, `shortName`, `tagline`, `description`, `logoUrl` / `logoEmoji` | Brand |
| `contact`, `social`, `legal` | Footer, emails, invoices |
| `theme.primary`, `theme.secondary` | Two full `50`–`900` palettes |
| `currency` | `code` (Stripe must accept it) and `locale` |
| `shipping` | Speeds, free shipping threshold |
| `checkout` | `paymentMethods`, gift wrap fee, delivery slots, card minimum |
| `tax`, `invoice` | See the [README](../README.md#tax-and-invoices). Have the client's accountant confirm the rates |
| `features` | `giftWrap`, `deliverySlots`, `flashSales`, `premiumMembership` |
| `copy`, `heroImages`, `featuredCategories` | Home page wording and images; `stateLabel` and `postalCodeLabel` for the address form ("State" / "ZIP code", "County" / "Postcode") |
| `catalog` | `optionSuggestions` and `attributeSuggestions` offered in the product form, `showUnit` (false for books and clothes) |
| `emails` | From name, reply-to, footer, wording of each email |

The API checks the file at start-up and lists every mistake, so start it locally once (`STORE_CONFIG_PATH=... npm run dev`) before deploying.

## 4. Model the products

Every product has the same three tools, so any kind of product fits:

- **Options** (up to 3): what the customer chooses. Each combination is a **variant** with its own stock, and optionally its own SKU, price and image. Only combinations that exist need a row; a missing one cannot be bought.
- **Details**: name and value pairs shown in a table on the product page and included in search.
- **Unit**: text after the price ("500 g", "pack of 6"). Hide it with `catalog.showUnit: false`.

| Product | Options | Details |
| --- | --- | --- |
| Book | Format (Paperback, Hardcover) | Author, ISBN, Publisher, Pages, Language |
| Shoe | Size, Colour, Width | Material, Sole, Fit, Care |
| T-shirt | Size, Colour | Material, Fit, Care |
| Jeans | Waist, Length | Material, Fit |
| Phone | Storage, Colour | Model, Warranty, Screen |
| Coffee | Weight, Grind | Origin, Roast, Tasting notes |
| Vegetables | none (use unit "1 kg") | Origin, Shelf life |

![Product with size and colour](images/storefront-product-options.png)

The admin panel builds the variant table for you: type the option values, and it lists every combination to fill in stock and optional price, SKU and image.

![Admin options editor](images/admin-product-options.png)

## 5. Import the catalog

Admin → **Import / export**, or `POST /admin/products/import`. Always run the check first; nothing is written if any line is wrong.

Product columns: `sku, name, price, unit, category, stock, discount, brand, description, image, images, tags, archived, taxRate, hsnCode, attributes`. Required: `sku`, `name`, `price`, `category`. Separate several `images` or `tags` with `|`. Write details as `Author=Jane Doe|ISBN=9781234567890`.

Products with options have one row per variant, all with the same `sku`. The first row holds the product fields; later rows only need the variant columns:

`optionNames` (e.g. `Size|Colour`, on the first row), `option1`, `option2`, `option3`, `variantSku`, `variantPrice`, `variantStock`, `variantImage`.

```csv
sku,name,price,category,brand,attributes,optionNames,option1,option2,variantSku,variantPrice,variantStock
TEE-01,Everyday Organic Tee,24,Clothing,Thread & Sole,Material=Organic cotton|Fit=Regular,Size|Colour,M,White,TEE-01-M-WH,,10
TEE-01,,,,,,,L,White,TEE-01-L-WH,,8
TEE-01,,,,,,,XXL,White,TEE-01-XXL-WH,27,3
```

Export writes the same format, so the client can export, edit in Excel or Google Sheets, and import again. Complete examples: [examples/bookstore/products.csv](../examples/bookstore/products.csv) and [examples/fashion/products.csv](../examples/fashion/products.csv).

## 6. Create the accounts

All in the client's name, so they own their data and payments:

| Service | For | Notes |
| --- | --- | --- |
| MongoDB Atlas (or any MongoDB 6+) | Database | Turn on backups; allow only the API's IPs |
| API host (Render, Railway, Fly.io, a VPS with Docker...) | `backend/` | Node 20.19+, or `backend/Dockerfile` |
| Static host (Vercel, Netlify, Cloudflare Pages) | `frontend/` | Or `frontend/Dockerfile` (nginx) |
| Stripe | Card payments | Not needed for cash on delivery only |
| Email provider (Resend, SendGrid, Postmark, SES or SMTP) | Sign-in codes and order emails | Verify the sending domain (SPF, DKIM) |
| S3, Cloudflare R2 or DigitalOcean Spaces | Product images | Needed for more than one API instance or hosts without persistent disk |

## 7. Deploy

1. Set `backend/.env` on the API host (see the [README](../README.md#configuration)): `MONGO_URI`, two different `JWT_*` secrets, `FRONTEND_URL`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `EMAIL_PROVIDER` and its keys, `S3_*`, `NODE_ENV=production`, and `STORE_CONFIG_PATH`.
2. Put the store config on the API host (in the image, a mounted file or a secret file) and deploy the API. Check `GET /readyz`.
3. Set `frontend/.env` on the static host: `VITE_API_URL`, `VITE_STRIPE_PUBLISHABLE_KEY`, `VITE_STORE_*`, and `VITE_GOOGLE_CLIENT_ID` only if Google sign-in is wanted. Deploy.
4. In Stripe, add the webhook `https://<api>/payment/webhook` for `payment_intent.succeeded`, `payment_intent.payment_failed` and `charge.refunded`.
5. The owner signs up on the store; then run `npm run set-admin -- owner@client.com` against the production database.
6. The owner imports the catalog and sets up categories and coupons in `/admin`.

## 8. Check before go-live

- [ ] `npm run e2e` passes with the client's config and CSV against a scratch database (see [ARCHITECTURE.md](ARCHITECTURE.md#testing)).
- [ ] Admin → Store settings → **Send me a test email** arrives, not in spam.
- [ ] A card order in Stripe test mode goes through, the webhook shows as delivered in Stripe, and cancelling it refunds.
- [ ] A cash-on-delivery order: confirmation email, invoice number, tax lines as the accountant expects.
- [ ] A product with options: every choice shows the right price and stock; a sold-out combination cannot be bought.
- [ ] Admin → Orders shows the packing list with size, colour and SKU.
- [ ] Phone check of home, product, cart and checkout.
- [ ] Switch Stripe to live keys, rebuild the frontend, place one real small order and refund it.
- [ ] Database backups are on; `FRONTEND_URL` lists only the real domains.

![Packing list](images/admin-packing-list.png)

## 9. After launch

- **Daily:** the owner works in `/admin`: orders and statuses (customers get emails), stock, low-stock list on the dashboard.
- **Catalog changes:** edit in the admin panel, or export, edit and re-import the CSV.
- **Config changes** (wording, shipping prices, tax): edit `store.config.json` and restart the API. No frontend rebuild, except the `VITE_STORE_*` page title values.
- **Updates:** merge new versions of this code into each client deployment; the config file and env stay the same. Run `npm test` and `npm run e2e` first.
- **Health:** monitor `GET /healthz` and `GET /readyz`; keep an eye on the API log for failed emails and payments.

## Known limitations

Tell the client up front:

- One currency and one language (English) per store. No automatic currency conversion or translations.
- Physical products only: no digital downloads, subscriptions or bookings.
- No carrier integration: shipping prices come from the config, and labels and tracking are handled outside the store.
- One seller per store, not a marketplace.
- The listing page filters by category, price and search, not yet by option (for example "size 9").
- UPI appears as a payment choice, but there is no UPI gateway built in; treat it like cash on delivery and confirm payments manually, or turn it off with `checkout.paymentMethods`.
- The store calculates and prints tax; it does not file returns. Tax rates in the examples are illustrations only and must be confirmed by the client's accountant.
