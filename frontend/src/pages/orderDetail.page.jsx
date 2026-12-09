import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { fetchOrderById, cancelOrder } from "../store/slices/orderSlice";
import { 
  Package, MapPin, CreditCard, ChevronRight, ArrowLeft, 
  CheckCircle, Truck, Clock as ClockIcon, HelpCircle, FileText, XCircle, RefreshCw, Gift
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../api/client";
import { usePrice, useSite } from "../site/context";



export default function OrderDetailPage() {
  const formatPrice = usePrice();
  // Amounts are shown in the currency the order was placed in.
  const price = (amount) => formatPrice(amount, order?.currency);
  const site = useSite();
  const { id } = useParams();
  const dispatch = useDispatch();
  const { currentOrder: order, loading } = useSelector((state) => state.order);
  const [cancelling, setCancelling] = useState(false);

  const STATUS_STEPS = [
    { id: "pending", label: "Pending", icon: ClockIcon },
    { id: "confirmed", label: "Confirmed", icon: CheckCircle },
    { id: "packed", label: "Packed", icon: Package },
    { id: "shipped", label: "Shipped", icon: Truck },
    { id: "out_for_delivery", label: "Out for Delivery", icon: Truck },
    { id: "delivered", label: "Delivered", icon: CheckCircle },
  ];

  useEffect(() => {
    dispatch(fetchOrderById(id));
  }, [id, dispatch]);

  const handleCancelOrder = async () => {
    if (!window.confirm("Are you sure you want to cancel this order?")) return;
    setCancelling(true);
    const resultAction = await dispatch(cancelOrder(id));
    if (cancelOrder.fulfilled.match(resultAction)) {
      toast.success("Order cancelled successfully");
    } else {
      toast.error(resultAction.payload);
    }
    setCancelling(false);
  };

  const handleDownloadInvoice = async () => {
    // The invoice route needs the auth header, so fetch it through the API
    // client and open the HTML from a blob instead of linking to it directly.
    const invoiceWindow = window.open("", "_blank");
    try {
      const res = await api.get(`/orders/${id}/invoice`, { responseType: "text" });
      const url = URL.createObjectURL(new Blob([res.data], { type: "text/html" }));
      if (invoiceWindow) invoiceWindow.location.href = url;
      else window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      invoiceWindow?.close();
      toast.error("Could not load the invoice");
    }
  };

  if (loading) return <div className="p-20 text-center animate-pulse text-gray-400">Loading order details...</div>;
  if (!order) return <div className="p-20 text-center text-red-500">Order not found.</div>;

  const currentStep = STATUS_STEPS.findIndex(s => s.id === order.status);
  const isCancelled = order.status === "cancelled";

  return (
    <div className="bg-gray-50 min-h-screen py-10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <Link to="/profile" className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-gray-900 mb-8 transition-all font-bold group">
          <ArrowLeft className="h-4 w-4 group-hover:-translate-x-1 transition-transform" /> Back to My Orders
        </Link>

        {/* Header Dashboard */}
        <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 p-8 sm:p-10 mb-8 relative overflow-hidden">
          {isCancelled && <div className="absolute top-0 left-0 w-full h-1 bg-red-500" />}
          
          <div className="flex flex-col md:flex-row justify-between gap-8 mb-12">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-3xl font-display font-black text-gray-900 tracking-tight">Order Details</h1>
                <span className={`px-4 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                  isCancelled ? "bg-red-50 text-red-600" : "bg-primary-50 text-primary-700"
                }`}>
                  {order.status}
                </span>
              </div>
              <p className="text-sm font-mono text-primary-700 font-bold bg-primary-50 px-3 py-1 rounded-lg inline-block">#{order.orderId || order._id}</p>
            </div>
            
            <div className="flex flex-wrap gap-3">
              {(order.status === "pending" || order.status === "confirmed") && (
                <button onClick={handleCancelOrder} disabled={cancelling}
                  className="px-6 py-3 bg-red-50 text-red-600 hover:bg-red-100 font-bold rounded-2xl text-xs transition-all flex items-center gap-2">
                  <XCircle className="h-4 w-4" /> {cancelling ? "Cancelling..." : "Cancel Order"}
                </button>
              )}
              {order.status === "delivered" && (
                <button className="px-6 py-3 bg-blue-50 text-blue-600 hover:bg-blue-100 font-bold rounded-2xl text-xs transition-all flex items-center gap-2">
                  <RefreshCw className="h-4 w-4" /> Return / Replace
                </button>
              )}
              <button onClick={handleDownloadInvoice} className="px-6 py-3 bg-gray-900 text-white hover:bg-black font-bold rounded-2xl text-xs transition-all flex items-center gap-2 shadow-lg shadow-gray-200">
                <FileText className="h-4 w-4" /> Get Invoice
              </button>
            </div>
          </div>

          {/* New Granular Timeline */}
          {!isCancelled ? (
            <div className="relative pt-4 pb-8">
              <div className="absolute top-[2.5rem] left-[5%] right-[5%] h-1 bg-gray-50 hidden md:block rounded-full overflow-hidden">
                 <div className="h-full bg-primary-700 transition-all duration-1000" style={{ width: `${(currentStep / (STATUS_STEPS.length - 1)) * 100}%` }} />
              </div>
              <div className="relative flex justify-between items-start gap-2">
                {STATUS_STEPS.map((step, idx) => {
                  const isCompleted = idx <= currentStep;
                  const isPast = idx < currentStep;
                  const isCurrent = idx === currentStep;
                  return (
                    <div key={step.id} className="flex flex-col items-center flex-1 z-10">
                      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center border-4 transition-all duration-700 ${
                        isCompleted ? "bg-primary-700 border-white text-white shadow-xl scale-110" : "bg-white border-gray-100 text-gray-300"
                      }`}>
                        {isPast ? <CheckCircle className="h-6 w-6" /> : <step.icon className={`h-6 w-6 ${isCurrent ? "animate-pulse" : ""}`} />}
                      </div>
                      <p className={`text-[9px] sm:text-[10px] font-black mt-4 uppercase tracking-[0.15em] transition-colors ${isCompleted ? "text-primary-800" : "text-gray-400"}`}>
                        {step.label}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="bg-red-50 p-6 rounded-3xl border border-red-100 flex items-center gap-4 text-red-700">
              <XCircle className="h-10 w-10 shrink-0" />
              <div>
                <p className="font-black text-lg">Order Cancelled</p>
                <p className="text-sm opacity-80">This order was cancelled on {new Date(order.updatedAt).toLocaleDateString()}. Refund (if any) will be processed to your source account.</p>
              </div>
            </div>
          )}
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Items & Money */}
          <div className="lg:col-span-2 space-y-8">
            <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-8 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white border border-gray-100 flex items-center justify-center text-primary-700 shadow-sm"><Package className="h-5 w-5" /></div>
                  <h2 className="font-display font-bold text-gray-900">Items</h2>
                </div>
                <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">{order.items.length} Items</span>
              </div>
              <div className="divide-y divide-gray-50">
                {order.items.map((item, i) => (
                  <div key={i} className="p-8 flex items-center gap-6 group hover:bg-gray-50/50 transition-all">
                    <div className="relative">
                      <img loading="lazy" decoding="async" src={item.product?.image} className="w-20 h-20 rounded-3xl object-cover border border-gray-100 shadow-sm group-hover:rotate-3 transition-transform" />
                      <span className="absolute -top-2 -right-2 w-7 h-7 bg-primary-700 text-white rounded-full flex items-center justify-center text-xs font-bold border-2 border-white">{item.quantity}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-display font-bold text-gray-900 text-base truncate mb-1">{item.name || item.product?.name}</h4>
                      {item.variantLabel && <p className="text-xs text-gray-500 mb-1">{item.variantLabel}</p>}
                      <p className="text-xs text-primary-700 font-bold bg-primary-50 px-2 py-0.5 rounded-md inline-block">{price(item.price)} / unit</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-display font-black text-gray-900">{price((item.price * item.quantity))}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-8 bg-gray-50/50 border-t border-gray-100">
                <div className="space-y-3 max-w-sm ml-auto text-sm">
                  <div className="flex justify-between text-gray-500"><span>Items Total</span><span className="font-bold">{price(order.subtotal ?? order.items.reduce((s, i) => s + i.price * i.quantity, 0))}</span></div>
                  <div className="flex justify-between text-gray-500"><span>Shipping ({site.shipping.speeds.find((s) => s.id === order.shippingSpeed)?.label || order.shippingSpeed || "standard"})</span><span className="font-bold">{order.shippingCost ? price(order.shippingCost) : "FREE"}</span></div>
                  {order.giftWrapCost > 0 && <div className="flex justify-between text-purple-600"><span>Gift Wrap ✨</span><span className="font-bold">{price(order.giftWrapCost)}</span></div>}
                  {order.discount > 0 && <div className="flex justify-between text-green-600"><span>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</span><span className="font-bold">-{price(order.discount)}</span></div>}
                  {order.tax?.mode === "exclusive" && order.tax.breakdown?.map((b) => (
                    <div key={b.name} className="flex justify-between text-gray-500"><span>{b.name}</span><span className="font-bold">{price(b.amount)}</span></div>
                  ))}
                  <div className="flex justify-between text-2xl font-display font-black text-primary-700 pt-4 border-t border-gray-100"><span>Total</span><span>{price(order.totalPrice)}</span></div>
                  {order.tax?.mode === "inclusive" && order.tax.total > 0 && (
                    <p className="text-xs text-gray-400 text-right">Includes {order.tax.breakdown.map((b) => `${b.name} ${price(b.amount)}`).join(" + ")}</p>
                  )}
                  {order.invoiceNumber && <p className="text-xs text-gray-400 text-right">Invoice {order.invoiceNumber}</p>}
                </div>
              </div>
            </div>

            {order.giftOptions?.isGift && (
              <div className="bg-purple-900 rounded-[2.5rem] p-8 text-white shadow-xl shadow-purple-100 relative overflow-hidden group">
                <Gift className="absolute -right-4 -bottom-4 h-32 w-32 text-white/10 group-hover:rotate-12 transition-transform duration-700" />
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center"><Gift className="h-6 w-6" /></div>
                  <h3 className="text-xl font-display font-bold">This is a Gift</h3>
                </div>
                <div className="bg-white/10 p-6 rounded-3xl border border-white/10 backdrop-blur-sm">
                  <p className="text-[10px] uppercase font-black tracking-widest text-purple-300 mb-2">Message</p>
                  <p className="text-lg font-medium italic">"{order.giftOptions.giftMessage || "No personal message attached."}"</p>
                </div>
              </div>
            )}
          </div>

          {/* Logistics & Support */}
          <div className="lg:col-span-1 space-y-8">
            <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 p-8">
              <div className="flex items-center gap-3 mb-6 text-primary-700">
                <MapPin className="h-5 w-5" />
                <h3 className="font-display font-bold text-gray-900">Destination</h3>
              </div>
              <div className="space-y-1">
                <p className="font-bold text-gray-900">{order.shippingAddress?.name}</p>
                <p className="text-sm text-gray-400 leading-relaxed">
                  {order.shippingAddress?.street},<br />
                  {order.shippingAddress?.landmark && <span className="text-xs italic">Near {order.shippingAddress.landmark},</span>}
                  {order.shippingAddress?.city}, {order.shippingAddress?.state} - {order.shippingAddress?.pincode}
                </p>
              </div>
              <div className="mt-6 pt-6 border-t border-gray-50">
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">Mobile</p>
                <p className="text-sm font-bold text-gray-900">{order.shippingAddress?.phone}</p>
              </div>
            </div>

            {(site.features.deliverySlots || order.deliverySlot?.slot) && (
            <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 p-8">
              <div className="flex items-center gap-3 mb-6 text-blue-600">
                <ClockIcon className="h-5 w-5" />
                <h3 className="font-display font-bold text-gray-900">Delivery Slot</h3>
              </div>
              <div className="bg-blue-50 p-5 rounded-3xl border border-blue-100">
                <p className="text-sm font-bold text-blue-900 uppercase">{order.deliverySlot?.slot || "Any time"}</p>
                <p className="text-xs text-blue-700/70 mt-1">{order.deliverySlot?.date ? new Date(order.deliverySlot.date).toLocaleDateString(site.currency.locale, { weekday: 'long', month: 'long', day: 'numeric' }) : "Arriving soon"}</p>
              </div>
            </div>
            )}

            <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 p-8">
              <div className="flex items-center gap-3 mb-6 text-orange-600">
                <CreditCard className="h-5 w-5" />
                <h3 className="font-display font-bold text-gray-900">Payment Status</h3>
              </div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-black uppercase tracking-widest text-gray-400">{order.paymentMethod}</span>
                <span className={`text-[10px] px-3 py-1 rounded-full font-black uppercase tracking-widest ${order.paymentStatus === "paid" ? "bg-green-50 text-green-600" : "bg-orange-50 text-orange-600"}`}>{order.paymentStatus}</span>
              </div>
              {order.paymentStatus === "paid" && <p className="text-[10px] text-gray-300 font-mono mt-4 truncate">Confirm ID: {order.stripePaymentIntentId || "PI_LOCAL_SYMB"}</p>}
            </div>

            <div className="bg-gray-900 rounded-[2.5rem] p-8 text-white relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary-500/10 rounded-full -mr-16 -mt-16 animate-pulse" />
              <HelpCircle className="h-6 w-6 text-primary-400 mb-4" />
              <h3 className="text-lg font-display font-bold mb-2">Need Support?</h3>
              <p className="text-xs text-gray-400 leading-relaxed mb-6">Issues with your order? Our support team is here to help.</p>
              <button className="w-full py-4 bg-white/10 hover:bg-white/20 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border border-white/10">
                Contact Support Hub
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
