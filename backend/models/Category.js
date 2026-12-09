const mongoose = require("mongoose");

// Products keep the category name as a string (product.category), so a
// rename here is copied onto the products in the same request.
const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 50 },
    // Lower-cased name, so "Fruits" and "fruits" cannot both exist.
    key: { type: String, required: true, unique: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, default: "", maxlength: 500 },
    image: { type: String, default: "" },
    emoji: { type: String, default: "", maxlength: 8 },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

categorySchema.index({ sortOrder: 1, name: 1 });

module.exports = mongoose.model("Category", categorySchema);
