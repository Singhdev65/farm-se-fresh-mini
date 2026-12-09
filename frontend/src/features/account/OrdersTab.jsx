import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { Package, ArrowRight, RefreshCw } from "lucide-react";
import toast from "react-hot-toast";
import { fetchMyOrders, returnOrder } from "../../store/slices/orderSlice";
import { usePrice } from "../../site/context";

const STATUS_STYLE = {
  delivered: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
  returned_requested: "bg-orange-100 text-orange-700",
};

function OrderCard({ order }) {
  const dispatch = useDispatch();
  const price = usePrice();

  const requestReturn = async () => {
    if (!window.confirm("Do you want to request a return for this order?")) return;
    const result = await dispatch(returnOrder(order._id));
    if (returnOrder.fulfilled.match(result)) toast.success("Return request submitted!");
    else toast.error(result.payload);
  };

  return (
    <article className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md transition-shadow">
      <div className="bg-gray-50 px-6 py-4 flex flex-wrap items-center justify-between gap-4 border-b border-gray-100">
        <dl className="flex gap-6 sm:gap-12">
          <div><dt className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Order Placed</dt><dd className="text-sm font-semibold text-gray-700">{new Date(order.createdAt).toLocaleDateString()}</dd></div>
          <div><dt className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Total</dt><dd className="text-sm font-semibold text-gray-700">{price(order.totalPrice, order.currency)}</dd></div>
          <div><dt className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Ship To</dt><dd className="text-sm font-semibold text-primary-700">{order.shippingAddress?.name}</dd></div>
        </dl>
        <div>
          <p className="text-[10px] uppercase font-bold text-gray-400 tracking-wider text-right">Order # {order.orderId || order._id.slice(-8)}</p>
          <Link to={`/order/${order._id}`} className="text-xs font-semibold text-primary-700 hover:text-primary-900 block text-right mt-1">View Details</Link>
        </div>
      </div>
      <div className="p-6">
        <div className="flex flex-col md:flex-row gap-6">
          <div className="flex-1 space-y-4">
            <h4 className="font-bold text-gray-900">Items ({order.items?.length})</h4>
            <ul className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
              {order.items?.map((item) => (
                <li key={item._id || `${item.product?._id}:${item.variant || ""}`} className="flex-shrink-0 group relative">
                  <div className="w-16 h-16 rounded-xl border border-gray-100 overflow-hidden bg-gray-50">
                    <img loading="lazy" decoding="async" src={item.product?.image} alt={item.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform" />
                  </div>
                  <span className="absolute -top-2 -right-2 bg-primary-700 text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center border-2 border-white" aria-label={`quantity ${item.quantity}`}>{item.quantity}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="w-full md:w-48 space-y-3">
            <div className={`px-4 py-2 rounded-xl text-center text-[10px] font-black uppercase tracking-widest ${STATUS_STYLE[order.status] || "bg-blue-100 text-blue-700"}`}>
              {order.status.replace("_", " ")}
            </div>
            <Link to={`/order/${order._id}`} className="block w-full py-2 bg-primary-50 text-primary-700 text-[10px] font-black uppercase rounded-xl hover:bg-primary-100 transition-colors text-center">Track Shipment</Link>
            {order.status === "delivered" && (
              <button type="button" onClick={requestReturn} className="w-full py-2 border border-orange-200 text-orange-600 text-[10px] font-black uppercase rounded-xl hover:bg-orange-50 transition-colors flex items-center justify-center gap-1">
                <RefreshCw className="h-3 w-3" /> Return Order
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export default function OrdersTab() {
  const dispatch = useDispatch();
  const orders = useSelector((state) => state.order.orders);
  useEffect(() => {
    dispatch(fetchMyOrders());
  }, [dispatch]);

  return (
    <div className="space-y-6 animate-fade-in">
      <h2 className="text-2xl font-display font-bold text-gray-900">Your Orders</h2>
      {orders.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-20 text-center">
          <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-6"><Package className="h-10 w-10 text-gray-200" /></div>
          <h3 className="text-xl font-display font-bold text-gray-800">No orders placed yet</h3>
          <p className="text-gray-500 mt-2 mb-8 max-w-xs mx-auto">Browse the shop and place your first order!</p>
          <Link to="/products" className="inline-flex items-center gap-2 px-8 py-3 bg-primary-700 text-white font-semibold rounded-full hover:bg-primary-600 transition-all shadow-md">
            Start Shopping <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => <OrderCard key={o._id} order={o} />)}
        </div>
      )}
    </div>
  );
}
