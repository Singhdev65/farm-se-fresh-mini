import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import toast from "react-hot-toast";
import api, { getPage, errorMessage } from "../api";
import { usePrice } from "../../site/context";
import { PageHeader, Card, Spinner, Empty, Badge, Pagination } from "../ui";
import { inputClass, ORDER_STATUSES, statusLabel, statusColor, paymentColor } from "../styles";

const LIMIT = 25;

export default function Orders() {
  const price = usePrice();
  const [filters, setFilters] = useState({ status: "", paymentStatus: "", search: "" });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);

  const load = useCallback(() => {
    getPage("/admin/orders", { ...filters, page, limit: LIMIT })
      .then(setData)
      .catch((e) => toast.error(errorMessage(e)));
  }, [filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  const setFilter = (k, v) => {
    setPage(1);
    setFilters((f) => ({ ...f, [k]: v }));
  };

  const changeStatus = async (order, status) => {
    if (status === "cancelled" && !window.confirm("Cancel this order? Stock is put back, and card payments are refunded.")) return;
    try {
      await api.put(`/admin/orders/${order._id}`, { status });
      toast.success(`Order marked ${statusLabel(status).toLowerCase()}`);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const markPaid = async (order) => {
    try {
      await api.put(`/admin/orders/${order._id}`, { paymentStatus: "paid" });
      toast.success("Payment recorded");
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div>
      <PageHeader title="Orders" subtitle={data ? `${data.total} order(s)` : ""} />
      <Card>
        <div className="flex flex-col md:flex-row gap-3 p-4 border-b border-gray-100">
          <form className="relative flex-1" onSubmit={(e) => { e.preventDefault(); setFilter("search", search); }}>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input className={`${inputClass} pl-9`} placeholder="Order number, customer name, email or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
          </form>
          <select className={`${inputClass} md:w-48`} value={filters.status} onChange={(e) => setFilter("status", e.target.value)} aria-label="Order status">
            <option value="">All statuses</option>
            {ORDER_STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
          </select>
          <select className={`${inputClass} md:w-40`} value={filters.paymentStatus} onChange={(e) => setFilter("paymentStatus", e.target.value)} aria-label="Payment status">
            <option value="">Any payment</option>
            {["pending", "paid", "failed", "refunded"].map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
          </select>
        </div>

        {!data ? (
          <Spinner />
        ) : data.items.length === 0 ? (
          <Empty>No orders match.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-gray-500 bg-gray-50">
                <tr>
                  <th className="px-4 py-2 font-medium">Order</th>
                  <th className="px-4 py-2 font-medium">Customer</th>
                  <th className="px-4 py-2 font-medium">Total</th>
                  <th className="px-4 py-2 font-medium">Payment</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {data.items.map((o) => (
                  <tr key={o._id} className="align-top">
                    <td className="px-4 py-3">
                      <Link to={`/order/${o._id}`} className="font-medium text-primary-700 hover:underline">#{o.orderId || o._id.slice(-6)}</Link>
                      <p className="text-xs text-gray-400">{new Date(o.createdAt).toLocaleString()}</p>
                      <details className="text-xs text-gray-500 mt-1">
                        <summary className="cursor-pointer select-none">{o.items.reduce((n, i) => n + i.quantity, 0)} item(s): packing list</summary>
                        <ul className="mt-1 space-y-0.5">
                          {o.items.map((i) => (
                            <li key={i._id}>
                              {i.quantity} × {i.name}{i.variantLabel ? ` (${i.variantLabel})` : ""}
                              {i.sku && <span className="text-gray-400"> · {i.sku}</span>}
                            </li>
                          ))}
                        </ul>
                        <p className="mt-2 text-gray-600">
                          {[o.shippingAddress?.name, o.shippingAddress?.street, o.shippingAddress?.landmark, o.shippingAddress?.city, o.shippingAddress?.state, o.shippingAddress?.pincode].filter(Boolean).join(", ")}
                          {o.shippingAddress?.phone ? ` · ${o.shippingAddress.phone}` : ""}
                        </p>
                        {o.deliverySlot && <p>Slot: {o.deliverySlot}</p>}
                        {o.giftOptions?.isGift && <p>Gift{o.giftOptions.message ? `: "${o.giftOptions.message}"` : ""}</p>}
                      </details>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-gray-900">{o.shippingAddress?.name || o.user?.name}</p>
                      <p className="text-xs text-gray-400">{o.user?.email}</p>
                      <p className="text-xs text-gray-400">{[o.shippingAddress?.city, o.shippingAddress?.pincode].filter(Boolean).join(" ")}</p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-gray-900">{price(o.totalPrice, o.currency)}</td>
                    <td className="px-4 py-3 space-y-1">
                      <Badge color={paymentColor(o.paymentStatus)}>{statusLabel(o.paymentStatus)}</Badge>
                      <p className="text-xs text-gray-400 uppercase">{o.paymentMethod}</p>
                      {o.paymentStatus === "pending" && o.paymentMethod !== "card" && o.status === "delivered" && (
                        <button onClick={() => markPaid(o)} className="text-xs text-primary-700 font-semibold hover:underline">Mark paid</button>
                      )}
                      {o.refundPending && <Badge color="red">Refund failed, retry in Stripe</Badge>}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        className={`${inputClass} w-44`}
                        value={o.status}
                        disabled={o.status === "cancelled"}
                        onChange={(e) => changeStatus(o, e.target.value)}
                        aria-label={`Status of order ${o.orderId}`}
                      >
                        {ORDER_STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
                      </select>
                      <div className="mt-1"><Badge color={statusColor(o.status)}>{statusLabel(o.status)}</Badge></div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination page={page} total={data.total} limit={LIMIT} onChange={setPage} />}
      </Card>
    </div>
  );
}
