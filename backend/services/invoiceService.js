// Printable invoice HTML for an order. A "Tax invoice" with GST details when the
// order was taxed, otherwise a plain invoice.
const escapeHtml = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const renderInvoice = (order, store) => {
  const e = escapeHtml;
  const fmt = new Intl.NumberFormat(store.currency.locale, { style: "currency", currency: order.currency || "INR" });
  const money = (n) => e(fmt.format(Number(n) || 0));
  const brand = store.theme.primary[700];
  const a = order.shippingAddress || {};
  const tax = order.tax?.label ? order.tax : null;
  const inclusive = tax?.mode === "inclusive";
  // Older orders have no stored breakdown; derive it from the items.
  const subtotal = order.subtotal ?? order.items.reduce((s, i) => s + i.price * i.quantity, 0);
  const date = new Date(order.createdAt).toLocaleDateString(store.currency.locale, { year: "numeric", month: "short", day: "numeric" });

  const itemRows = order.items
    .map(
      (i) => `
        <tr>
          <td>${e(i.name)}${i.variantLabel ? ` <span class="muted">(${e(i.variantLabel)})</span>` : ""}${i.sku ? `<br><span class="muted">SKU ${e(i.sku)}</span>` : ""}</td>
          ${tax ? `<td>${e(i.hsnCode || "")}</td>` : ""}
          <td class="num">${e(i.quantity)}</td>
          <td class="num">${money(i.price)}</td>
          ${tax ? `<td class="num">${e(i.taxRate ?? 0)}%</td><td class="num">${money(i.taxAmount)}</td>` : ""}
          <td class="num">${money(i.quantity * i.price)}</td>
        </tr>`
    )
    .join("");

  const taxLines = tax
    ? tax.breakdown
        .map((b) => `<div><span>${inclusive ? "Includes " : ""}${e(b.name)}</span><span>${money(b.amount)}</span></div>`)
        .join("")
    : "";

  const rateTable =
    tax && tax.rates?.length
      ? `
        <table class="rates">
          <thead><tr><th>${e(tax.label)} rate</th><th class="num">Taxable value</th><th class="num">${e(tax.label)}</th></tr></thead>
          <tbody>${tax.rates.map((r) => `<tr><td>${e(r.rate)}%</td><td class="num">${money(r.taxable)}</td><td class="num">${money(r.amount)}</td></tr>`).join("")}</tbody>
        </table>`
      : "";

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Invoice ${e(order.invoiceNumber || order.orderId || order._id)}</title>
  <style>
    body { font-family: 'Inter', Arial, sans-serif; padding: 40px; color: #333; }
    .muted { color: #6b7280; font-size: 12px; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #eee; padding-bottom: 20px; }
    .logo { font-size: 24px; font-weight: bold; color: ${brand}; }
    .invoice-details { text-align: right; }
    .invoice-details p { margin: 4px 0; }
    .section { margin-top: 32px; display: flex; justify-content: space-between; gap: 24px; }
    .address-box { width: 45%; }
    .address-box h3 { border-bottom: 1px solid #eee; padding-bottom: 8px; font-size: 13px; text-transform: uppercase; color: #999; }
    table { width: 100%; border-collapse: collapse; margin-top: 32px; }
    th { background: #f9f9f9; text-align: left; padding: 10px; border-bottom: 2px solid #eee; font-size: 11px; text-transform: uppercase; }
    td { padding: 10px; border-bottom: 1px solid #eee; font-size: 13px; }
    .num { text-align: right; }
    .totals { margin-top: 24px; width: 320px; margin-left: auto; }
    .totals div { display: flex; justify-content: space-between; padding: 6px 0; }
    .grand-total { font-weight: bold; font-size: 20px; color: ${brand}; border-top: 2px solid #eee; margin-top: 8px; padding-top: 10px !important; }
    .rates { width: 420px; margin-left: auto; }
    .footer { margin-top: 60px; font-size: 12px; color: #999; text-align: center; }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo">${e(store.logoEmoji)} ${e(store.name.toUpperCase())}</div>
    <div class="invoice-details">
      <h2 style="margin:0">${tax ? "TAX INVOICE" : "INVOICE"}</h2>
      ${order.invoiceNumber ? `<p>Invoice no: <strong>${e(order.invoiceNumber)}</strong></p>` : ""}
      <p>Order: ${e(order.orderId || order._id)}</p>
      <p>Date: ${e(date)}</p>
    </div>
  </div>

  <div class="section">
    <div class="address-box">
      <h3>Sold by</h3>
      <p><strong>${e(store.legal.name)}</strong><br/>${e(store.legal.address)}
      ${tax?.registrationNumber ? `<br/>${e(tax.registrationLabel)}: <strong>${e(tax.registrationNumber)}</strong>` : ""}</p>
    </div>
    <div class="address-box">
      <h3>Ship to</h3>
      <p><strong>${e(a.name)}</strong><br/>
      ${e(a.street)}<br/>
      ${e(a.city)}, ${e(a.state)} - ${e(a.pincode)}<br/>
      Phone: ${e(a.phone)}
      ${tax?.placeOfSupply ? `<br/>Place of supply: ${e(tax.placeOfSupply)}` : ""}</p>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Item</th>
        ${tax ? "<th>HSN</th>" : ""}
        <th class="num">Qty</th>
        <th class="num">Unit price</th>
        ${tax ? `<th class="num">${e(tax.label)} %</th><th class="num">${e(tax.label)}</th>` : ""}
        <th class="num">Total</th>
      </tr>
    </thead>
    <tbody>${itemRows}</tbody>
  </table>

  <div class="totals">
    <div><span>Subtotal</span><span>${money(subtotal)}</span></div>
    <div><span>Shipping</span><span>${money(order.shippingCost)}</span></div>
    ${order.giftWrapCost ? `<div><span>Gift wrap</span><span>${money(order.giftWrapCost)}</span></div>` : ""}
    ${order.discount ? `<div><span>Discount${order.couponCode ? ` (${e(order.couponCode)})` : ""}</span><span>-${money(order.discount)}</span></div>` : ""}
    ${inclusive ? "" : taxLines}
    <div class="grand-total"><span>Grand total</span><span>${money(order.totalPrice)}</span></div>
    ${inclusive ? taxLines : ""}
  </div>
  ${rateTable}

  <div class="footer">
    <p>${tax && inclusive ? `Prices include ${e(tax.label)}. ` : ""}Thank you for choosing ${e(store.name)}. This is a computer-generated invoice and does not require a signature.</p>
  </div>
  <script>window.print();</script>
</body>
</html>`;
};

module.exports = { renderInvoice, escapeHtml };
