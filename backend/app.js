const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");

// Builds the Express app without connecting to MongoDB or listening on a port,
// so it can be imported by tests as well as by index.js.
const app = express();

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);

// Stripe webhook needs raw body — must be before json parser
const paymentController = require("./controllers/paymentController");
app.post(
  "/payment/webhook",
  express.raw({ type: "application/json" }),
  paymentController.handleWebhook
);

// CORS & JSON
const allowedOrigins = [
  process.env.FRONTEND_URL,
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5175"
].filter(Boolean);

app.use(cors({
  origin: allowedOrigins,
  credentials: true,
}));
app.use(express.json());

// Static uploads
app.use("/uploads", express.static(uploadsDir));

// Routes
const routes = require("./routes");
app.use("/", routes);

module.exports = app;
