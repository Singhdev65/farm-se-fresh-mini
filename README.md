# Farm-se-Fresh 🌿

Farm-se-Fresh is an organic grocery shop. The frontend uses React 19, Vite, Redux Toolkit and Tailwind. The backend uses Express 5 and MongoDB (Mongoose). Card payments go through Stripe, and sign-in supports password, email OTP, Google and TOTP two-factor.

```
frontend/   React app (Vite)
backend/    Express API
  app.js        builds the Express app (used by tests)
  index.js      validates config, connects to MongoDB, starts the server
  config/       env validation, logger
  services/     pricing, orders/payments, auth helpers, email, Stripe
  test/         node:test unit and HTTP tests (no database needed)
```

## Run locally

Prerequisites: Node.js 20.19 or newer (see `.nvmrc`), and MongoDB on `localhost:27017` (or any `MONGO_URI`).

```bash
# Backend
cd backend
cp .env.example .env        # then fill in the values (see below)
npm install
npm run seed                # optional: sample products and coupons (deletes existing ones)
npm run dev                 # http://localhost:5000

# Frontend
cd frontend
cp .env.example .env
npm install
npm run dev                 # http://localhost:5173
```

Tests: `cd backend && npm test`.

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
| `EMAIL_SERVICE`, `EMAIL_USER`, `EMAIL_PASS` | production | Nodemailer settings (for Gmail, use an app password) |
| `GOOGLE_CLIENT_ID` | optional | Enables Google sign-in |
| `NODE_ENV` | | `production` in production |
| `PORT` | | Default `5000` |
| `TRUST_PROXY` | | Number of proxies in front of the API. Default `1` in production. Needed for correct client IPs and rate limits. |
| `LOG_LEVEL` | | `debug`, `info`, `warn` or `error` |

### Frontend (`frontend/.env`, baked in at build time)

| Variable | Notes |
| --- | --- |
| `VITE_API_URL` | Public URL of the API |
| `VITE_STRIPE_PUBLISHABLE_KEY` | `pk_live_...` in production |
| `VITE_GOOGLE_CLIENT_ID` | Same client id as the backend |

Never put secret keys in `VITE_*` variables. Everything in them is visible in the browser.

## Deploying

1. **Database:** use a managed MongoDB (e.g. Atlas) with backups turned on, and restrict network access to the API.
2. **API:** build `backend/Dockerfile`, or run `npm ci --omit=dev && node index.js` on Node 20.19+. Health checks: `GET /healthz` (process is up) and `GET /readyz` (database reachable). The server shuts down cleanly on SIGTERM.
3. **Uploads:** profile pictures are written to `backend/uploads`. Mount a persistent volume there, or many hosts will delete them on redeploy.
4. **Web:** build `frontend/Dockerfile` (nginx) or deploy `frontend/` to Vercel or Netlify. SPA rewrites are already configured (`vercel.json`, `public/_redirects`, `nginx.conf`).
5. **Stripe webhook:** in the Stripe dashboard, add an endpoint `https://<api>/payment/webhook` for `payment_intent.succeeded`, `payment_intent.payment_failed` and `charge.refunded`, and put its signing secret in `STRIPE_WEBHOOK_SECRET`.
6. **HTTPS:** serve both the site and the API over HTTPS only.

### Security notes

- Prices are always computed on the server. Card orders are accepted only after Stripe confirms that the PaymentIntent was paid in full, by the same user, and that it hasn't been used before.
- Seeding refuses to run when `NODE_ENV=production` unless you pass `--force`, because it deletes all products and coupons.
- Rotate any key that has ever been committed to git.
