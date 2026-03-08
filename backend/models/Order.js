const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    items: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: "Product" },
        name: String,
        price: Number,
        quantity: Number,
      },
    ],
    orderId: { type: String, unique: true },
    shippingAddress: {
      name: String,
      phone: String,
      street: String,
      city: String,
      state: String,
      pincode: String,
      landmark: String,
    },
    shippingSpeed: { type: String, enum: ["standard", "express", "priority"], default: "standard" },
    deliverySlot: {
      date: Date,
      slot: String, // e.g., "09:00 AM - 12:00 PM"
    },
    giftOptions: {
      isGift: { type: Boolean, default: false },
      giftMessage: { type: String, default: "" },
    },
    paymentMethod: { type: String, default: "cod" },
    paymentStatus: { type: String, enum: ["pending", "paid", "failed", "refunded"], default: "pending" },
    stripePaymentIntentId: String,
    totalPrice: { type: Number, required: true },
    status: { 
      type: String, 
      enum: ["pending", "confirmed", "packed", "shipped", "out_for_delivery", "delivered", "cancelled", "returned"], 
      default: "pending" 
    },
    inventoryReserved: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);

