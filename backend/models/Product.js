const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: "" },
    media: [String], // Photo/Video URLs
    isVerifiedPurchase: { type: Boolean, default: false },
    likes: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    // Vendor's own product code. Unique when set; CSV import matches on it.
    sku: { type: String, trim: true },
    price: { type: Number, required: true, min: 0 },
    // Sold-by unit shown next to the price ("1 kg", "250g", "each"). Optional.
    unit: { type: String, default: "" },
    category: { type: String, required: true },
    image: { type: String, default: "" },
    // Extra gallery images after the main one.
    images: { type: [String], default: [] },
    brand: { type: String, default: "" },
    tags: { type: [String], default: [] },
    description: { type: String, default: "" },
    stock: { type: Number, default: 100, min: 0 },
    discount: { type: Number, default: 0, min: 0, max: 100 }, // percentage
    // Archived products are hidden from the shop and cannot be ordered, but
    // stay in the database so old orders still link to them.
    archived: { type: Boolean, default: false },
    // Tax rate in percent; unset uses the store's default rate.
    taxRate: { type: Number, min: 0, max: 100 },
    // HSN/SAC code printed on GST invoices.
    hsnCode: { type: String, default: "" },
    reviews: [reviewSchema],
    rating: { type: Number, default: 0 },
    numReviews: { type: Number, default: 0 },
    
    // Lightning Deals / Flash Sales
    // Moderation & Status
    isApproved: { type: Boolean, default: true }, // Defaulting to true for now to avoid breaking existing items
    moderationStatus: { 
      type: String, 
      enum: ["pending", "approved", "rejected"], 
      default: "approved" 
    },
    flashSale: {
      isActive: { type: Boolean, default: false },
      discountPrice: { type: Number },
      startTime: { type: Date },
      endTime: { type: Date },
    },
  },
  { timestamps: true }
);

productSchema.index({ category: 1, createdAt: -1 });
productSchema.index({ sku: 1 }, { unique: true, partialFilterExpression: { sku: { $type: "string" } } });
productSchema.index({ "flashSale.isActive": 1, "flashSale.endTime": 1 });

module.exports = mongoose.model("Product", productSchema);

