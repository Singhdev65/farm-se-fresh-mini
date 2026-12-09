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
    price: { type: Number, required: true },
    unit: { type: String, required: true },
    category: { type: String, required: true },
    image: { type: String, required: true },
    description: { type: String, default: "" },
    stock: { type: Number, default: 100 },
    discount: { type: Number, default: 0 }, // percentage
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
productSchema.index({ "flashSale.isActive": 1, "flashSale.endTime": 1 });

module.exports = mongoose.model("Product", productSchema);

