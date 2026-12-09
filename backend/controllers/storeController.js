const { getStore, publicStore } = require("../config/store");
const { quoteOrder } = require("../services/pricingService");
const { sendError } = require("./orderController");

// GET /store: branding, currency, shipping and checkout settings for the storefront.
exports.getStore = (req, res) => {
  res.set("Cache-Control", "public, max-age=300");
  res.json(publicStore(getStore()));
};

// POST /orders/quote: the exact price the server will charge for this cart.
// Checkout shows this instead of doing its own maths.
exports.quote = async (req, res) => {
  try {
    const quote = await quoteOrder({ ...req.body, user: req.user });
    res.json(quote);
  } catch (err) {
    sendError(res, err, "Could not price your order");
  }
};
