const express = require("express");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const cors = require("cors");
const path = require("path");
const fs = require("fs");

dotenv.config();

const app = express();

// Validate Environment
const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;
if (!MONGO_URI) {
  console.error("❌ CRITICAL ERROR: MONGO_URI is not defined in environment variables.");
  process.exit(1);
}
for (const name of ["JWT_SECRET", "JWT_REFRESH_SECRET"]) {
  if (!process.env[name]) {
    console.error(`❌ CRITICAL ERROR: ${name} is not defined in environment variables.`);
    process.exit(1);
  }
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

// Connect MongoDB
mongoose
  .connect(MONGO_URI)
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => console.error("❌ MongoDB connection failed:", err));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});

