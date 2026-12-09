const mongoose = require("mongoose");
const dotenv = require("dotenv");

dotenv.config();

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

const app = require("./app");

// Connect MongoDB
mongoose
  .connect(MONGO_URI)
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => console.error("❌ MongoDB connection failed:", err));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
