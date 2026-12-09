const Order = require("../models/Order");
const orderService = require("../services/orderService");
const { getStripe } = require("../services/stripeClient");
const { sendError, placeOrder } = require("./orderController");

// Create a PaymentIntent for the order the user is about to place.
// The amount is priced on the server from product ids and quantities; any client amount is ignored.
exports.createPaymentIntent = async (req, res) => {
  try {
    const { clientSecret, paymentIntentId, amount } = await orderService.createPaymentIntent({
      user: req.user,
      body: req.body,
    });
    res.json({ clientSecret, paymentIntentId, amount });
  } catch (err) {
    sendError(res, err, "Could not start card payment");
  }
};

// Stripe → server. Must be mounted with express.raw() so the signature can be checked.
exports.handleWebhook = async (req, res) => {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error("STRIPE_WEBHOOK_SECRET is not set; rejecting webhook");
    return res.status(503).json({ message: "Webhook not configured" });
  }

  let event;
  try {
    event = getStripe().webhooks.constructEvent(req.body, req.headers["stripe-signature"], secret);
  } catch (err) {
    return res.status(400).json({ message: `Webhook error: ${err.message}` });
  }

  try {
    const pi = event.data.object;
    if (event.type === "payment_intent.succeeded") {
      // Idempotent: only moves pending/failed orders forward.
      await Order.updateOne(
        { stripePaymentIntentId: pi.id, paymentStatus: { $in: ["pending", "failed"] } },
        { $set: { paymentStatus: "paid" } }
      );
    } else if (event.type === "payment_intent.payment_failed") {
      await Order.updateOne(
        { stripePaymentIntentId: pi.id, paymentStatus: "pending" },
        { $set: { paymentStatus: "failed" } }
      );
    } else if (event.type === "charge.refunded") {
      await Order.updateOne(
        { stripePaymentIntentId: event.data.object.payment_intent },
        { $set: { paymentStatus: "refunded", refundPending: false } }
      );
    }
    res.json({ received: true });
  } catch (err) {
    // 500 makes Stripe retry later.
    console.error("Webhook handling failed:", err);
    res.status(500).json({ message: "Webhook handling failed" });
  }
};

// Kept for backwards compatibility; same verified flow as POST /orders.
exports.placeOrderAfterPayment = placeOrder;
