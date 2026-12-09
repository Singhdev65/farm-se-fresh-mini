const mongoose = require("mongoose");
const Cart = require("../models/Cart");
const Product = require("../models/Product");

// Carts are always scoped to the authenticated user (set by protect). Legacy
// /cart/:userId routes are additionally guarded by requireSelf, so the id in
// the URL can never select someone else's cart.
const cartOwnerId = (req) => req.user._id.toString();

const MAX_QTY = 50;
const isId = (v) => typeof v === "string" && mongoose.Types.ObjectId.isValid(v);
const sameLine = (item, productId, variantId) =>
  item.product.toString() === productId && String(item.variant || "") === String(variantId || "");

// The response the storefront expects: the cart with each product filled in.
const send = async (res, cart, status = 200) => {
  await cart.populate("items.product", "-reviews");
  res.status(status).json(cart);
};

const fail = (res, err) => {
  console.error(err);
  res.status(500).json({ message: "Something went wrong. Please try again." });
};

exports.getCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({ userId: cartOwnerId(req) }).populate("items.product", "-reviews");
    if (!cart) return res.status(404).json({ message: "Cart not found" });
    // Drop lines whose product was deleted.
    cart.items = cart.items.filter((i) => i.product);
    res.json(cart);
  } catch (err) {
    fail(res, err);
  }
};

// POST /cart { productId, variantId?, quantity }
exports.addToCart = async (req, res) => {
  const { productId, variantId } = req.body;
  const quantity = req.body.quantity ?? 1;
  if (!isId(productId) || (variantId && !isId(variantId))) return res.status(400).json({ message: "Invalid product" });
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) {
    return res.status(400).json({ message: `Quantity must be between 1 and ${MAX_QTY}` });
  }

  try {
    const product = await Product.findById(productId).select("variants archived isApproved").lean();
    if (!product || product.archived || product.isApproved === false) {
      return res.status(404).json({ message: "This product is not available" });
    }
    if (product.variants?.length) {
      if (!variantId) return res.status(400).json({ message: "Choose an option first" });
      if (!product.variants.some((v) => String(v._id) === variantId)) {
        return res.status(400).json({ message: "That option is not available" });
      }
    } else if (variantId) {
      return res.status(400).json({ message: "This product has no options" });
    }

    let cart = await Cart.findOne({ userId: cartOwnerId(req) });
    if (!cart) cart = new Cart({ userId: cartOwnerId(req), items: [] });

    const line = cart.items.find((item) => sameLine(item, productId, variantId));
    if (line) line.quantity = Math.min(line.quantity + quantity, MAX_QTY);
    else cart.items.push({ product: productId, variant: variantId || undefined, quantity });

    await cart.save();
    await send(res, cart, 201);
  } catch (err) {
    fail(res, err);
  }
};

// PUT /cart { productId, variantId?, quantity }
exports.updateCartItem = async (req, res) => {
  const { productId, variantId, quantity } = req.body;
  if (!isId(productId)) return res.status(400).json({ message: "Invalid product" });
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) {
    return res.status(400).json({ message: `Quantity must be between 1 and ${MAX_QTY}` });
  }

  try {
    const cart = await Cart.findOne({ userId: cartOwnerId(req) });
    if (!cart) return res.status(404).json({ message: "Cart not found" });

    const item = cart.items.find((i) => sameLine(i, productId, variantId));
    if (!item) return res.status(404).json({ message: "Item not found in cart" });

    item.quantity = quantity;
    await cart.save();
    await send(res, cart);
  } catch (err) {
    fail(res, err);
  }
};

// DELETE /cart/:itemId: itemId is the cart line id, or (older clients) the product id.
exports.removeCartItem = async (req, res) => {
  try {
    const cart = await Cart.findOne({ userId: cartOwnerId(req) });
    if (!cart) return res.status(404).json({ message: "Cart not found" });

    const id = req.params.itemId;
    cart.items = cart.items.filter((item) => String(item._id) !== id && !(item.product.toString() === id && !item.variant));
    await cart.save();
    await send(res, cart);
  } catch (err) {
    fail(res, err);
  }
};
