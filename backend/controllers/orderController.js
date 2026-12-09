const Order = require("../models/Order");
const Product = require("../models/Product");
const { getUserFromToken } = require("../config/jwt");


// Only the customer who placed an order (or an admin) may view or act on it.
// Runs after protect, so req.user is set.
const canAccessOrder = (req, order) =>
  req.user.role === "admin" || (order.user && order.user.toString() === req.user._id.toString());

const generateOrderId = () => {
  const p1 = Math.floor(Math.random() * 900) + 100;
  const p2 = Math.floor(Math.random() * 9000000) + 1000000;
  const p3 = Math.floor(Math.random() * 9000000) + 1000000;
  return `${p1}-${p2}-${p3}`;
};

exports.placeOrder = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    const { 
      items, 
      shippingAddress, 
      paymentMethod, 
      totalPrice, 
      shippingSpeed, 
      deliverySlot, 
      giftOptions,
      stripePaymentIntentId 
    } = req.body;

    // 1. Check Inventory
    for (const item of items) {
      const product = await Product.findById(item.product);
      if (!product || product.stock < item.quantity) {
        return res.status(400).json({ message: `Insufficient stock for ${product?.name || "item"}` });
      }
    }

    // 2. Reserve Inventory (Atomic)
    const reserveResults = await Promise.all(
      items.map((item) =>
        Product.findByIdAndUpdate(
          item.product,
          { $inc: { stock: -item.quantity } },
          { new: true }
        )
      )
    );

    // 3. Create Order
    const order = await Order.create({
      user: decoded?.id,
      orderId: generateOrderId(),
      items,
      shippingAddress,
      paymentMethod,
      totalPrice,
      shippingSpeed,
      deliverySlot,
      giftOptions,
      stripePaymentIntentId: stripePaymentIntentId || null,
      paymentStatus: paymentMethod === "card" ? "paid" : "pending",
      status: paymentMethod === "card" ? "confirmed" : "pending",
      inventoryReserved: true,
    });

    res.status(201).json(order);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.cancelOrder = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found" });

    if (order.user.toString() !== decoded.id) {
      return res.status(403).json({ message: "Not authorized to cancel this order" });
    }

    if (!["pending", "confirmed"].includes(order.status)) {
      return res.status(400).json({ message: "Order cannot be cancelled at this stage" });
    }

    // Recover Inventory
    if (order.inventoryReserved) {
      await Promise.all(
        order.items.map((item) =>
          Product.findByIdAndUpdate(item.product, { $inc: { stock: item.quantity } })
        )
      );
      order.inventoryReserved = false;
    }

    order.status = "cancelled";
    await order.save();

    res.json({ message: "Order cancelled successfully", order });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getMyOrders = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });
    const orders = await Order.find({ user: decoded.id }).populate("items.product").sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getOrderById = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate("items.product");
    if (!order || !canAccessOrder(req, order)) return res.status(404).json({ message: "Order not found" });
    res.json(order);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getInvoice = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate("items.product");
    if (!order || !canAccessOrder(req, order)) return res.status(404).send("Order not found");

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Invoice - ${order.orderId || order._id}</title>
        <style>
          body { font-family: 'Inter', sans-serif; padding: 40px; color: #333; }
          .header { display: flex; justify-content: space-between; border-bottom: 2px solid #eee; padding-bottom: 20px; }
          .logo { font-size: 24px; font-weight: bold; color: #15803d; }
          .invoice-details { text-align: right; }
          .section { margin-top: 40px; display: flex; justify-content: space-between; }
          .address-box { width: 45%; }
          .address-box h3 { border-bottom: 1px solid #eee; padding-bottom: 10px; font-size: 14px; text-transform: uppercase; color: #999; }
          table { width: 100%; border-collapse: collapse; margin-top: 40px; }
          th { background: #f9f9f9; text-align: left; padding: 12px; border-bottom: 2px solid #eee; font-size: 12px; text-transform: uppercase; }
          td { padding: 12px; border-bottom: 1px solid #eee; font-size: 14px; }
          .totals { margin-top: 40px; text-align: right; width: 300px; margin-left: auto; }
          .totals div { display: flex; justify-content: space-between; padding: 8px 0; }
          .grand-total { font-weight: bold; font-size: 20px; color: #15803d; border-top: 2px solid #eee; margin-top: 10px; padding-top: 10px !important; }
          .footer { margin-top: 80px; font-size: 12px; color: #999; text-align: center; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="logo">🌿 FARM FRESH</div>
          <div class="invoice-details">
            <h2 style="margin:0">INVOICE</h2>
            <p style="margin:5px 0">ID: ${order.orderId || order._id}</p>
            <p style="margin:0">${new Date(order.createdAt).toLocaleDateString()}</p>
          </div>
        </div>

        <div class="section">
          <div class="address-box">
            <h3>Sold By</h3>
            <p><strong>Farm Fresh Logistics</strong><br/>123 Harvest Lane, Green Valley<br/>Maharashtra - 400001</p>
          </div>
          <div class="address-box">
            <h3>Ship To</h3>
            <p><strong>${order.shippingAddress.name}</strong><br/>
            ${order.shippingAddress.street}<br/>
            ${order.shippingAddress.city}, ${order.shippingAddress.state} - ${order.shippingAddress.pincode}<br/>
            Phone: ${order.shippingAddress.phone}</p>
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
                <td>${i.name}</td>
                <td>${i.quantity}</td>
                <td>₹${i.price.toFixed(2)}</td>
                <td>₹${(i.quantity * i.price).toFixed(2)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="totals">
          <div><span>Subtotal</span><span>₹${(order.totalPrice - (order.totalPrice > 499 ? 0 : 49) - (order.giftOptions?.isGift ? 50 : 0)).toFixed(2)}</span></div>
          <div><span>Shipping</span><span>${order.totalPrice > 499 ? "0.00" : "49.00"}</span></div>
          ${order.giftOptions?.isGift ? `<div><span>Gift Wrap</span><span>50.00</span></div>` : ""}
          <div class="grand-total"><span>Grand Total</span><span>₹${order.totalPrice.toFixed(2)}</span></div>
        </div>

        <div class="footer">
          <p>Thank you for choosing Farm Fresh. This is a computer-generated invoice and does not require a signature.</p>
        </div>
        <script>window.print();</script>
      </body>
      </html>
    `;
    res.send(html);
  } catch (err) {
    res.status(500).send("Error generating invoice");
  }
};

exports.returnOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order || !canAccessOrder(req, order)) return res.status(404).json({ message: "Order not found" });

    if (order.status !== "delivered") {
      return res.status(400).json({ message: "Only delivered orders can be returned" });
    }

    order.status = "returned_requested";
    await order.save();
    res.json({ message: "Return request submitted. Our executive will contact you." });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
