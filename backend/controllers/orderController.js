const mongoose = require("mongoose");
const Order = require("../models/Order");
const orderService = require("../services/orderService");
const { getStore } = require("../config/store");

const escapeHtml = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Format in the currency the order was placed in (orders from before store config are INR).
const moneyFormatter = (order) =>
  new Intl.NumberFormat(getStore().currency.locale, { style: "currency", currency: order.currency || "INR" });

// Send a safe error. Known client errors keep their message; everything else is logged and hidden.
const sendError = (res, err, fallback = "Something went wrong. Please try again.") => {
  const status = err.status && err.status < 500 ? err.status : err.name === "CastError" ? 400 : 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ message: status >= 500 ? fallback : err.message });
};

// Load an order the current user may access (owner or admin). Responds and returns null otherwise.
const loadOwnOrder = async (req, res, { populate = false } = {}) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    res.status(404).json({ message: "Order not found" });
    return null;
  }
  let query = Order.findById(req.params.id);
  if (populate) query = query.populate("items.product");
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
    const populated = await Order.findById(order._id).populate("items.product");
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
    const orders = await Order.find({ user: req.user._id }).populate("items.product").sort({ createdAt: -1 });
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
    const a = order.shippingAddress || {};
    const e = escapeHtml;
    // Older orders have no stored breakdown; derive it from the items.
    const itemsTotal = order.items.reduce((s, i) => s + i.price * i.quantity, 0);
    const subtotal = order.subtotal ?? itemsTotal;
    const store = getStore();
    const fmt = moneyFormatter(order);
    const money = (n) => e(fmt.format(Number(n) || 0));
    const brand = store.theme.primary[700];

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Invoice - ${e(order.orderId || order._id)}</title>
        <style>
          body { font-family: 'Inter', sans-serif; padding: 40px; color: #333; }
          .header { display: flex; justify-content: space-between; border-bottom: 2px solid #eee; padding-bottom: 20px; }
          .logo { font-size: 24px; font-weight: bold; color: ${brand}; }
          .invoice-details { text-align: right; }
          .section { margin-top: 40px; display: flex; justify-content: space-between; }
          .address-box { width: 45%; }
          .address-box h3 { border-bottom: 1px solid #eee; padding-bottom: 10px; font-size: 14px; text-transform: uppercase; color: #999; }
          table { width: 100%; border-collapse: collapse; margin-top: 40px; }
          th { background: #f9f9f9; text-align: left; padding: 12px; border-bottom: 2px solid #eee; font-size: 12px; text-transform: uppercase; }
          td { padding: 12px; border-bottom: 1px solid #eee; font-size: 14px; }
          .totals { margin-top: 40px; text-align: right; width: 300px; margin-left: auto; }
          .totals div { display: flex; justify-content: space-between; padding: 8px 0; }
          .grand-total { font-weight: bold; font-size: 20px; color: ${brand}; border-top: 2px solid #eee; margin-top: 10px; padding-top: 10px !important; }
          .footer { margin-top: 80px; font-size: 12px; color: #999; text-align: center; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="logo">${e(store.logoEmoji)} ${e(store.name.toUpperCase())}</div>
          <div class="invoice-details">
            <h2 style="margin:0">INVOICE</h2>
            <p style="margin:5px 0">ID: ${e(order.orderId || order._id)}</p>
            <p style="margin:0">${new Date(order.createdAt).toLocaleDateString()}</p>
          </div>
        </div>

        <div class="section">
          <div class="address-box">
            <h3>Sold By</h3>
            <p><strong>${e(store.legal.name)}</strong><br/>${e(store.legal.address)}</p>
          </div>
          <div class="address-box">
            <h3>Ship To</h3>
            <p><strong>${e(a.name)}</strong><br/>
            ${e(a.street)}<br/>
            ${e(a.city)}, ${e(a.state)} - ${e(a.pincode)}<br/>
            Phone: ${e(a.phone)}</p>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Item Description</th>
              <th>Qty</th>
              <th>Unit Price</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${order.items.map(i => `
              <tr>
                <td>${e(i.name)}</td>
                <td>${e(i.quantity)}</td>
                <td>${money(i.price)}</td>
                <td>${money(i.quantity * i.price)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="totals">
          <div><span>Subtotal</span><span>${money(subtotal)}</span></div>
          <div><span>Shipping</span><span>${money(order.shippingCost)}</span></div>
          ${order.giftWrapCost ? `<div><span>Gift Wrap</span><span>${money(order.giftWrapCost)}</span></div>` : ""}
          ${order.discount ? `<div><span>Discount${order.couponCode ? ` (${e(order.couponCode)})` : ""}</span><span>-${money(order.discount)}</span></div>` : ""}
          <div class="grand-total"><span>Grand Total</span><span>${money(order.totalPrice)}</span></div>
        </div>

        <div class="footer">
          <p>Thank you for choosing ${e(store.name)}. This is a computer-generated invoice and does not require a signature.</p>
        </div>
        <script>window.print();</script>
      </body>
      </html>
    `;
    res.set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'");
    res.set("Cache-Control", "private, no-store");
    res.type("html").send(html);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error generating invoice");
  }
};

