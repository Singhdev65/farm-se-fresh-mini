const mongoose = require("mongoose");
const Order = require("../models/Order");
const orderService = require("../services/orderService");
const { getStore } = require("../config/store");
const { renderInvoice } = require("../services/invoiceService");

// Send a safe error. Known client errors keep their message; everything else is logged and hidden.
const sendError = (res, err, fallback = "Something went wrong. Please try again.") => {
  const status = err.status && err.status < 500 ? err.status : err.name === "CastError" ? 400 : 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ message: status >= 500 ? fallback : err.message });
};

// Order pages only show the product picture and name; the order keeps its own prices.
const ORDER_PRODUCT_FIELDS = "name image images category unit";

// Load an order the current user may access (owner or admin). Responds and returns null otherwise.
const loadOwnOrder = async (req, res, { populate = false } = {}) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    res.status(404).json({ message: "Order not found" });
    return null;
  }
  let query = Order.findById(req.params.id);
  if (populate) query = query.populate("items.product", ORDER_PRODUCT_FIELDS);
  const order = await query;
  const isOwner = order && String(order.user) === String(req.user._id);
  if (!order || (!isOwner && req.user.role !== "admin")) {
    // 404 rather than 403 so order ids cannot be probed.
    res.status(404).json({ message: "Order not found" });
    return null;
  }
  return order;
};

exports.loadOwnOrder = loadOwnOrder;
exports.sendError = sendError;

exports.placeOrder = async (req, res) => {
  try {
    const order = await orderService.placeOrder({ user: req.user, body: req.body });
    const populated = await Order.findById(order._id).populate("items.product", ORDER_PRODUCT_FIELDS);
    if (req.user.email) {
      require("../services/emailService")
        .sendOrderConfirmationEmail(req.user.email, order)
        .catch(() => {});
    }
    res.status(201).json(populated);
  } catch (err) {
    sendError(res, err, "Could not place order");
  }
};

exports.cancelOrder = async (req, res) => {
  try {
    const order = await loadOwnOrder(req, res);
    if (!order) return;
    if (!["pending", "confirmed"].includes(order.status)) {
      return res.status(400).json({ message: "Order cannot be cancelled at this stage" });
    }
    await orderService.cancelOrder(order);
    res.json({ message: "Order cancelled successfully", order });
  } catch (err) {
    sendError(res, err);
  }
};

exports.getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id }).populate("items.product", ORDER_PRODUCT_FIELDS).sort({ createdAt: -1 }).lean();
    res.json(orders);
  } catch (err) {
    sendError(res, err);
  }
};

exports.getOrderById = async (req, res) => {
  try {
    const order = await loadOwnOrder(req, res, { populate: true });
    if (order) res.json(order);
  } catch (err) {
    sendError(res, err);
  }
};

exports.returnOrder = async (req, res) => {
  try {
    const order = await loadOwnOrder(req, res);
    if (!order) return;
    if (order.status !== "delivered") {
      return res.status(400).json({ message: "Only delivered orders can be returned" });
    }
    order.status = "returned_requested";
    await order.save();
    res.json({ message: "Return request submitted. Our executive will contact you." });
  } catch (err) {
    sendError(res, err);
  }
};

exports.getInvoice = async (req, res) => {
  try {
    const order = await loadOwnOrder(req, res);
    if (!order) return;
    const html = renderInvoice(order, getStore());
    res.set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'");
    res.set("Cache-Control", "private, no-store");
    res.type("html").send(html);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error generating invoice");
  }
};

