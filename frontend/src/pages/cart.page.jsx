import { useNavigate, Link } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { updateQuantity, removeItem, selectCartTotal } from "../store/slices/cartSlice";
import { Minus, Plus, Trash2, ShoppingBag, ArrowRight, ChevronRight } from "lucide-react";
import { usePrice, useSite, shippingFor } from "../site/context";

export default function CartPage() {
  const price = usePrice();
  const dispatch = useDispatch();
  const { items: cartItems } = useSelector((state) => state.cart);
  const totalPrice = useSelector(selectCartTotal);
  const navigate = useNavigate();

  const site = useSite();
  const { user } = useSelector((state) => state.auth);
  // Estimate for the default speed; checkout shows the exact server quote.
  const shipping = shippingFor(site, { subtotal: totalPrice, isPremium: user?.isPremium });
  const threshold = site.shipping.freeShippingThreshold;
  const total = totalPrice + shipping;

  if (cartItems.length === 0) {
    return (
      <div className="bg-gray-50 min-h-screen flex items-center justify-center">
        <div className="text-center py-24 animate-fade-in">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-primary-50 rounded-full mb-6">
            <ShoppingBag className="h-10 w-10 text-primary-600" />
          </div>
          <h2 className="text-2xl font-display font-bold text-gray-800 mb-3">Your cart is empty</h2>
          <p className="text-gray-500 mb-8">Looks like you haven't added anything yet!</p>
          <button
            onClick={() => navigate("/products")}
            className="px-8 py-3 bg-primary-700 hover:bg-primary-600 text-white font-semibold rounded-full transition-colors inline-flex items-center gap-2"
          >
            Start Shopping <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 min-h-screen">
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
            <Link to="/" className="hover:text-primary-700">Home</Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="text-gray-900 font-medium">Cart</span>
          </div>
          <h1 className="text-3xl font-display font-bold text-gray-900">
            Shopping Cart <span className="text-gray-400 text-xl font-normal">({cartItems.length} items)</span>
          </h1>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Cart Items */}
          <div className="flex-1 space-y-4">
            {cartItems.map((item) => (
              <div key={item.key} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex gap-4 hover:shadow-md transition-shadow animate-fade-in">
                <Link to={`/product/${item._id}`} className="flex-shrink-0">
                  <img loading="lazy" decoding="async" src={item.image} alt={item.name} className="w-24 h-24 object-cover rounded-xl" />
                </Link>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-medium text-primary-600 uppercase tracking-wide">{item.category}</span>
                      <Link to={`/product/${item._id}`}>
                        <h3 className="font-semibold text-gray-900 hover:text-primary-700 transition-colors">{item.name}</h3>
                      </Link>
                      {item.variantLabel && <p className="text-sm text-gray-600">{item.variantLabel}</p>}
                      <p className="text-sm text-gray-400">{price(item.price)}{site.catalog.showUnit && item.unit ? `/${item.unit}` : ""}</p>
                      {item.unavailable && <p className="text-xs text-red-600 font-semibold">This option is no longer available. Remove it to check out.</p>}
                      {!item.unavailable && item.stock < item.quantity && <p className="text-xs text-red-600 font-semibold">Only {item.stock} left</p>}
                    </div>
                    <button
                      onClick={() => dispatch(removeItem(item.key))}
                      className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between mt-3">
                    <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5">
                      <button onClick={() => dispatch(updateQuantity({ key: item.key, amount: -1 }))} className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-primary-100 text-gray-600 hover:text-primary-700 transition-colors">
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center font-semibold text-sm">{item.quantity}</span>
                      <button onClick={() => dispatch(updateQuantity({ key: item.key, amount: 1 }))} className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-primary-100 text-gray-600 hover:text-primary-700 transition-colors">
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <span className="font-bold text-gray-900">{price((item.price * item.quantity))}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Order Summary */}
          <div className="lg:w-80 flex-shrink-0">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sticky top-24">
              <h2 className="text-lg font-display font-bold text-gray-900 mb-5">Order Summary</h2>

              <div className="space-y-3 text-sm">
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal ({cartItems.length} items)</span>
                  <span>{price(totalPrice)}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Delivery</span>
                  <span className={shipping === 0 ? "text-green-600 font-medium" : ""}>
                    {shipping === 0 ? "FREE" : price(shipping)}
                  </span>
                </div>
                {threshold !== null && shipping > 0 && totalPrice <= threshold && (
                  <p className="text-xs text-primary-600 bg-primary-50 px-3 py-2 rounded-lg">
                    Add {price(threshold - totalPrice)} more for free delivery!
                  </p>
                )}
                <div className="border-t border-gray-100 pt-3 flex justify-between font-bold text-gray-900 text-base">
                  <span>Total</span>
                  <span>{price(total)}</span>
                </div>
              </div>

              <button
                onClick={() => navigate("/checkout")}
                className="mt-6 w-full py-4 bg-primary-700 hover:bg-primary-600 text-white font-bold rounded-2xl transition-colors flex items-center justify-center gap-2 shadow-sm"
              >
                Proceed to Checkout <ArrowRight className="h-4 w-4" />
              </button>

              <div className="mt-4 text-center">
                <Link to="/products" className="text-sm text-gray-400 hover:text-primary-700 transition-colors">
                  ← Continue Shopping
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
