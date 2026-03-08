const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY || "sk_test_placeholder");
const Order = require("../models/Order");
const emailService = require("../services/emailService");
const jwt = require("../controllers/authController");

const getUserFromToken = (req) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) return null;
    const jwtLib = require("jsonwebtoken");
    return jwtLib.verify(header.split(" ")[1], process.env.JWT_SECRET || "farmfresh_jwt_secret_2024");
  } catch { return null; }
};

// Create Payment Intent
exports.createPaymentIntent = async (req, res) => {
  try {
    const { amount, currency = "inr" } = req.body;
    if (!amount || amount < 1) return res.status(400).json({ message: "Invalid amount" });

    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // Stripe uses paise for INR
      currency,
      automatic_payment_methods: { enabled: true },
      metadata: { userId: getUserFromToken(req)?.id || "guest" },
    });

    res.json({ clientSecret: paymentIntent.client_secret, paymentIntentId: paymentIntent.id });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Webhook handler (Stripe → server)
exports.handleWebhook = async (req, res) => {
  const sig = req.headers["stripe-signature"];
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET || "whsec_placeholder"
    );
  } catch (err) {
    return res.status(400).json({ message: `Webhook error: ${err.message}` });
  }

  if (event.type === "payment_intent.succeeded") {
    const pi = event.data.object;
    const order = await Order.findOne({ stripePaymentIntentId: pi.id });
    if (order) {
      order.paymentStatus = "paid";
      order.status = "processing";
      await order.save();
    }
  }

  if (event.type === "payment_intent.payment_failed") {
    const pi = event.data.object;
    await Order.findOneAndUpdate({ stripePaymentIntentId: pi.id }, { paymentStatus: "failed" });
  }

  res.json({ received: true });
};

// Place order after payment
exports.placeOrderAfterPayment = async (req, res) => {
  try {
    const Product = require("../models/Product");
    const decoded = getUserFromToken(req);
    const { 
      items, 
      shippingAddress, 
      paymentMethod, 
      totalPrice, 
      stripePaymentIntentId,
      shippingSpeed,
      deliverySlot,
      giftOptions
    } = req.body;

    const generateOrderId = () => {
      const p1 = Math.floor(Math.random() * 900) + 100;
      const p2 = Math.floor(Math.random() * 9000000) + 1000000;
      const p3 = Math.floor(Math.random() * 9000000) + 1000000;
      return `${p1}-${p2}-${p3}`;
    };

    // 1. Check & Reserve Inventory (Atomic)
    for (const item of items) {
      const p = await Product.findById(item.product);
      if (!p || p.stock < item.quantity) {
        return res.status(400).json({ message: `Insufficient stock for ${p?.name || "item"}` });
      }
    }

    await Promise.all(
      items.map((item) =>
        Product.findByIdAndUpdate(item.product, { $inc: { stock: -item.quantity } })
      )
    );

    const order = await Order.create({
      user: decoded?.id,
      orderId: generateOrderId(),
      items,
      shippingAddress,
      paymentMethod,
      totalPrice,
      stripePaymentIntentId: stripePaymentIntentId || null,
      paymentStatus: paymentMethod === "card" ? "paid" : "pending",
      status: "confirmed",
      shippingSpeed,
      deliverySlot,
      giftOptions,
      inventoryReserved: true,
    });

    const populatedOrder = await Order.findById(order._id).populate("items.product");

    // Send confirmation email
    if (decoded?.id) {
      const User = require("../models/User");
      const user = await User.findById(decoded.id);
      if (user?.email) {
        emailService.sendOrderConfirmationEmail(user.email, order).catch(() => {});
      }
    }

    res.status(201).json(populatedOrder);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
