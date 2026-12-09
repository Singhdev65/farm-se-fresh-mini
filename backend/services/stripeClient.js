// Lazily-created Stripe client. Fails loudly instead of silently using a placeholder key.
let client;

const getStripe = () => {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    const err = new Error("Card payments are not configured");
    err.status = 503;
    throw err;
  }
  client = require("stripe")(key);
  return client;
};

module.exports = { getStripe };
