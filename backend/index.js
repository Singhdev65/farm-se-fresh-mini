const express = require("express");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const path = require("path");
const fs = require("fs");

dotenv.config();

const { applySecurity, notFound, errorHandler } = require("./middleware/security");

const app = express();

// Validate Environment
const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;
if (!MONGO_URI) {
  console.error("❌ CRITICAL ERROR: MONGO_URI is not defined in environment variables.");
  process.exit(1);
}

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

// Headers, CORS, rate limit, JSON body, injection guard
applySecurity(app);

// Static uploads
app.use("/uploads", express.static(uploadsDir, {
  dotfiles: "deny",
  index: false,
  setHeaders: (res) => res.set("Content-Security-Policy", "default-src 'none'; img-src 'self'"),
}));

// Routes
const routes = require("./routes");
app.use("/", routes);

app.use(notFound);
app.use(errorHandler);

// Connect MongoDB
mongoose
  .connect(MONGO_URI)
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => console.error("❌ MongoDB connection failed:", err));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});

