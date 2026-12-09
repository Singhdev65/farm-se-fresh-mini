const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    items: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
        name: { type: String, required: true },
        price: { type: Number, required: true, min: 0 },
        quantity: { type: Number, required: true, min: 1 },
        // For products with options: which variant, and its label ("8 / Black").
        variant: mongoose.Schema.Types.ObjectId,
        variantLabel: String,
        sku: String,
        // Set when the store charges tax.
        hsnCode: String,
        taxRate: Number,
        taxAmount: Number,
      },
    ],
    // Tax summary when the store charges tax (see services/taxService.js).
    tax: {
      label: String,
      mode: { type: String, enum: ["inclusive", "exclusive"] },
      total: Number,
      rates: [{ _id: false, rate: Number, taxable: Number, amount: Number }],
      breakdown: [{ _id: false, name: String, amount: Number }],
      placeOfSupply: String,
      registrationLabel: String,
      registrationNumber: String,
    },
    // Sequential invoice number, given when the order is placed.
    invoiceNumber: { type: String, unique: true, sparse: true },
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
    // One of the shipping speed ids in the store config (validated when the order is priced).
    shippingSpeed: { type: String, default: "standard" },
    deliverySlot: {
      date: Date,
      slot: String, // e.g., "09:00 AM - 12:00 PM"
    },
    giftOptions: {
      isGift: { type: Boolean, default: false },
      giftMessage: { type: String, default: "" },
    },
    paymentMethod: { type: String, enum: ["cod", "upi", "card"], default: "cod" },
    paymentStatus: { type: String, enum: ["pending", "paid", "failed", "refunded"], default: "pending" },
    // One order per PaymentIntent, so a single payment can never be reused.
    stripePaymentIntentId: { type: String, unique: true, sparse: true },
    refundPending: { type: Boolean, default: false },
    // Price breakdown, all computed on the server
    subtotal: { type: Number, min: 0 },
    shippingCost: { type: Number, min: 0, default: 0 },
    giftWrapCost: { type: Number, min: 0, default: 0 },
    discount: { type: Number, min: 0, default: 0 },
    couponCode: { type: String },
    totalPrice: { type: Number, required: true, min: 0 },
    // ISO 4217 code the amounts above are in. Orders from before store config have none (INR).
    currency: { type: String, default: "INR" },
    status: { 
      type: String, 
      enum: ["pending", "confirmed", "packed", "shipped", "out_for_delivery", "delivered", "cancelled", "returned_requested", "returned"], 
      default: "pending" 
    },
    inventoryReserved: { type: Boolean, default: false },
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, createdAt: -1 });
// Admin order list: newest first, optionally filtered by status.
orderSchema.index({ createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("Order", orderSchema);

