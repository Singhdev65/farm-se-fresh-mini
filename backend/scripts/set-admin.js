// Give an existing account admin rights (or take them away).
//   npm run set-admin -- owner@example.com
//   npm run set-admin -- owner@example.com --remove
// The person signs up on the store first; this only changes their role.
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const User = require("../models/User");

dotenv.config();

const args = process.argv.slice(2);
const email = args.find((a) => !a.startsWith("--"))?.trim().toLowerCase();
const remove = args.includes("--remove");
const uri = process.env.MONGO_URI || process.env.MONGODB_URI;

if (!email || !email.includes("@")) {
  console.error("Usage: npm run set-admin -- <email> [--remove]");
  process.exit(1);
}
if (!uri) {
  console.error("MONGO_URI is not set");
  process.exit(1);
}

(async () => {
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
    const user = await User.findOne({ email });
    if (!user) {
      console.error(`No account with email ${email}. Sign up on the store first, then run this again.`);
      process.exitCode = 1;
      return;
    }
    if (remove && user.role === "admin" && (await User.countDocuments({ role: "admin" })) === 1) {
      console.error("This is the only admin. Make someone else an admin first.");
      process.exitCode = 1;
      return;
    }
    user.role = remove ? "user" : "admin";
    // The role is read on every request, so the change applies straight away.
    await user.save();
    console.log(`${email} is now ${remove ? "a regular user" : "an admin"}.`);
  } catch (err) {
    console.error("Failed:", err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
