import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { clearCart } from "../store/slices/cartSlice";
import { placeOrder, validatePromo } from "../store/slices/orderSlice";
import api from "../api/axios";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, CardElement, useStripe, useElements } from "@stripe/react-stripe-js";
import { MapPin, CreditCard, CheckCircle, ChevronRight, Lock, Plus, FileText, Truck, Clock as ClockIcon, Gift, Info, Tag, Ticket } from "lucide-react";
import toast from "react-hot-toast";

const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || "pk_test_placeholder");
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";
const STEPS = ["Address", "Delivery", "Payment", "Review", "Finish"];

const SHIPPING_SPEEDS = [
  { id: "standard", label: "Standard Delivery", price: 49, days: "3-5 days", icon: Truck },
  { id: "express", label: "Express Delivery", price: 99, days: "1-2 days", icon: Truck },
  { id: "priority", label: "Priority Delivery", price: 149, days: "Same day", icon: Truck },
];

const TIME_SLOTS = ["08:00 AM - 12:00 PM", "12:00 PM - 04:00 PM", "04:00 PM - 08:00 PM"];

// ─── Inner Payment Form ────────────────────────────────────────────────────
function StripePaymentForm({ total, onContinue, onBack, loading }) {
  const stripe = useStripe();
  const elements = useElements();
  const [payment, setPayment] = useState("cod");

  const handleNext = async () => {
    onContinue(payment);
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-7 animate-fade-in">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-primary-50 flex items-center justify-center">
          <CreditCard className="h-5 w-5 text-primary-700" />
        </div>
        <h2 className="text-xl font-display font-bold text-gray-900">Payment Method</h2>
      </div>

      <div className="space-y-3 mb-5">
        {[
          { value: "cod", label: "Cash on Delivery", desc: "Pay when your order arrives" },
          { value: "upi", label: "UPI Payment", desc: "PhonePe, GPay, Paytm & more" },
          { value: "card", label: "Credit / Debit Card (Stripe)", desc: "Secured by Stripe" },
        ].map((opt) => (
          <label key={opt.value}
            className={`flex items-center gap-4 p-4 rounded-2xl border-2 cursor-pointer transition-all ${payment === opt.value ? "border-primary-500 bg-primary-50" : "border-gray-100 hover:border-gray-200"}`}>
            <input type="radio" name="payment" value={opt.value} checked={payment === opt.value} onChange={(e) => setPayment(e.target.value)} className="accent-primary-700" />
            <div>
              <p className="font-semibold text-gray-900 text-sm">{opt.label}</p>
              <p className="text-xs text-gray-500">{opt.desc}</p>
            </div>
          </label>
        ))}
      </div>

      {payment === "card" && (
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-4">
          <CardElement options={{
            style: { base: { fontSize: "16px", color: "#374151", "::placeholder": { color: "#9ca3af" } }, invalid: { color: "#ef4444" } },
          }} />
        </div>
      )}

      <div className="flex items-center gap-2 text-xs text-gray-400 mb-5">
        <Lock className="h-3.5 w-3.5" />
        Your payment information is secure and encrypted.
      </div>

      <div className="flex gap-3">
        <button onClick={onBack} className="px-6 py-3.5 border border-gray-200 text-gray-600 font-semibold rounded-2xl hover:bg-gray-50 transition-colors">Back</button>
        <button onClick={handleNext} disabled={loading}
          className="flex-1 py-3.5 bg-primary-700 hover:bg-primary-600 disabled:opacity-60 text-white font-bold rounded-2xl transition-colors flex items-center justify-center gap-2">
          Continue to Review <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

// ─── Main Checkout Content ─────────────────────────────────────────────────
function CheckoutContent() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  
  const { items: cartItems, totalPrice } = useSelector((state) => state.cart);
  const { user } = useSelector((state) => state.auth);
  const { addresses, defaultAddress } = useSelector((state) => state.address);
  
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [orderId, setOrderId] = useState(null);
  
  // Selections
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [useManual, setUseManual] = useState(false);
  const [manualAddress, setManualAddress] = useState({
    name: user?.name || "", phone: "", street: "", city: "", state: "", pincode: "", landmark: "",
  });
  
  const [speed, setSpeed] = useState("standard");
  const [slot, setSlot] = useState({ date: new Date().toISOString().split("T")[0], time: TIME_SLOTS[0] });
  const [gift, setGift] = useState({ isGift: false, giftMessage: "" });
  const [paymentMethod, setPaymentMethod] = useState("cod");

  // Coupons
  const [couponCode, setCouponCode] = useState("");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  const stripe = useStripe();
  const elements = useElements();

  useEffect(() => {
    if (defaultAddress) setSelectedAddress(defaultAddress);
    else if (addresses.length) setSelectedAddress(addresses[0]);
  }, [addresses, defaultAddress]);

  const handleApplyCoupon = async () => {
    if (!couponCode) return;
    setValidatingCoupon(true);
    const resultAction = await dispatch(validatePromo({ code: couponCode, totalPrice }));
    if (validatePromo.fulfilled.match(resultAction)) {
      setDiscountAmount(resultAction.payload.discount);
      setAppliedCoupon(resultAction.payload.code);
      toast.success(resultAction.payload.message);
    } else {
      toast.error(resultAction.payload);
      setAppliedCoupon(null);
      setDiscountAmount(0);
    }
    setValidatingCoupon(false);
  };

  // Premium Shipping Logic
  const baseShipping = SHIPPING_SPEEDS.find(s => s.id === speed).price;
  const shippingCost = (user?.isPremium || (totalPrice > 499 && speed === "standard")) ? 0 : baseShipping;
  
  const total = totalPrice + shippingCost + (gift.isGift ? 50 : 0) - discountAmount;

  if (cartItems.length === 0 && step < 4) { navigate("/cart"); return null; }

  const handlePlaceOrder = async () => {
    setLoading(true);
    try {
      const addr = useManual || !selectedAddress
        ? manualAddress
        : { name: selectedAddress.name, phone: selectedAddress.phone, street: selectedAddress.addressLine1, city: selectedAddress.city, state: selectedAddress.state, pincode: selectedAddress.pincode, landmark: selectedAddress.landmark };

      // Prices are computed on the server; send only what was chosen.
      const pricingInput = {
        items: cartItems.map(i => ({ product: i._id, quantity: i.quantity })),
        shippingSpeed: speed,
        giftOptions: gift,
        couponCode: appliedCoupon || undefined,
      };

      let stripePaymentIntentId = null;
      if (paymentMethod === "card") {
        if (!stripe || !elements) return;
        const resPI = await api.post("/payment/create-intent", pricingInput);
        const { clientSecret } = resPI.data;
        const { error, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
          payment_method: { card: elements.getElement(CardElement) },
        });
        if (error) throw new Error(error.message);
        stripePaymentIntentId = paymentIntent.id;
      }

      const orderData = {
        ...pricingInput,
        shippingAddress: addr,
        paymentMethod,
        stripePaymentIntentId,
        deliverySlot: { date: slot.date, slot: slot.time },
      };

      const resultAction = await dispatch(placeOrder(orderData));
      if (placeOrder.fulfilled.match(resultAction)) {
        setOrderId(resultAction.payload.orderId);
        dispatch(clearCart());
        setStep(4);
        toast.success("Order placed successfully! 🌿");
      } else {
        throw new Error(resultAction.payload);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-gray-50 min-h-screen">
      <div className="bg-white border-b border-gray-100 sticky top-16 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 sm:gap-4 overflow-x-auto no-scrollbar">
              {STEPS.map((s, i) => (
                <div key={s} className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <div className={`flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-full text-[10px] sm:text-xs font-bold transition-all ${i <= step ? "bg-primary-700 text-white shadow-md shadow-primary-100" : "bg-gray-100 text-gray-400"}`}>
                    {i < step ? <CheckCircle className="h-4 w-4" /> : i + 1}
                  </div>
                  <span className={`text-[10px] sm:text-sm font-bold uppercase tracking-wider ${i === step ? "text-gray-900" : i < step ? "text-primary-700" : "text-gray-400"}`}>{s}</span>
                  {i < STEPS.length - 1 && <div className={`h-[1px] w-4 sm:w-8 ${i < step ? "bg-primary-700" : "bg-gray-200"}`} />}
                </div>
              ))}
            </div>
            <Link to="/cart" className="text-xs text-primary-700 font-bold hover:underline">← Cart</Link>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            
            {step === 0 && (
              <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 animate-fade-in">
                <div className="flex items-center gap-4 mb-8">
                  <div className="w-12 h-12 rounded-2xl bg-primary-50 flex items-center justify-center text-primary-700"><MapPin className="h-6 w-6" /></div>
                  <h2 className="text-2xl font-display font-bold text-gray-900 leading-tight">Delivery Address</h2>
                </div>

                {addresses.length > 0 && !useManual ? (
                  <div className="space-y-4">
                    <div className="grid sm:grid-cols-2 gap-4">
                      {addresses.map((addr) => (
                        <div key={addr._id} onClick={() => setSelectedAddress(addr)}
                          className={`relative p-5 rounded-3xl border-2 cursor-pointer transition-all ${selectedAddress?._id === addr._id ? "border-primary-500 bg-primary-50/50" : "border-gray-50 hover:border-gray-100 hover:bg-gray-50/30"}`}>
                          <div className={`absolute top-4 right-4 w-5 h-5 rounded-full border-2 flex items-center justify-center ${selectedAddress?._id === addr._id ? "bg-primary-700 border-primary-700" : "border-gray-200"}`}>
                            {selectedAddress?._id === addr._id && <div className="w-2 h-2 rounded-full bg-white" />}
                          </div>
                          <span className="text-[10px] font-bold uppercase tracking-widest text-primary-600 bg-primary-100 px-2.5 py-1 rounded-full mb-3 inline-block">{addr.label}</span>
                          <p className="font-bold text-gray-900 mb-1">{addr.name}</p>
                          <p className="text-sm text-gray-500 leading-relaxed mb-4">{addr.addressLine1}, {addr.city}, {addr.state} - {addr.pincode}</p>
                        </div>
                      ))}
                    </div>
                    <button onClick={() => setUseManual(true)} className="flex items-center gap-2 text-sm font-bold text-primary-700 hover:bg-primary-50 px-4 py-2 rounded-xl">
                      <Plus className="h-4 w-4" /> Add new address
                    </button>
                    <div className="pt-6 border-t border-gray-50">
                      <button onClick={() => setStep(1)} disabled={!selectedAddress}
                        className="w-full py-4 bg-primary-700 hover:bg-primary-800 disabled:opacity-50 text-white font-bold rounded-2xl transition-all shadow-xl shadow-primary-100 flex items-center justify-center gap-2">
                        Continue to Delivery <ChevronRight className="h-5 w-5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={(e) => { e.preventDefault(); setStep(1); }} className="space-y-6">
                    <div className="grid sm:grid-cols-2 gap-5">
                      <div className="sm:col-span-1">
                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 pl-1">Name</label>
                        <input required placeholder="Full Name" value={manualAddress.name} onChange={e => setManualAddress({...manualAddress, name: e.target.value})}
                          className="w-full bg-gray-50 border border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-primary-500 transition-all focus:outline-none" />
                      </div>
                      <div className="sm:col-span-1">
                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 pl-1">Phone</label>
                        <input required placeholder="Mobile Number" value={manualAddress.phone} onChange={e => setManualAddress({...manualAddress, phone: e.target.value})}
                          className="w-full bg-gray-50 border border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-primary-500 transition-all focus:outline-none" />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 pl-1">Address</label>
                        <textarea required placeholder="House no, Street, Area" rows={2} value={manualAddress.street} onChange={e => setManualAddress({...manualAddress, street: e.target.value})}
                          className="w-full bg-gray-50 border border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-primary-500 transition-all focus:outline-none resize-none" />
                      </div>
                      <div className="col-span-1">
                        <input required placeholder="City" value={manualAddress.city} onChange={e => setManualAddress({...manualAddress, city: e.target.value})}
                          className="w-full bg-gray-50 border border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-primary-500 transition-all focus:outline-none" />
                      </div>
                      <div className="col-span-1">
                        <input required placeholder="PIN Code" value={manualAddress.pincode} onChange={e => setManualAddress({...manualAddress, pincode: e.target.value})}
                          className="w-full bg-gray-50 border border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-primary-500 transition-all focus:outline-none" />
                      </div>
                    </div>
                    <div className="flex gap-4">
                      {addresses.length > 0 && <button type="button" onClick={() => setUseManual(false)} className="px-8 py-4 bg-gray-50 text-gray-700 font-bold rounded-2xl">Cancel</button>}
                      <button type="submit" className="flex-1 py-4 bg-primary-700 text-white font-bold rounded-2xl shadow-xl shadow-primary-100">Continue to Delivery</button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {step === 1 && (
              <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8 animate-fade-in space-y-10">
                <div>
                  <div className="flex items-center gap-4 mb-8">
                    <div className="w-12 h-12 rounded-2xl bg-orange-50 flex items-center justify-center text-orange-600"><Truck className="h-6 w-6" /></div>
                    <div className="flex-1">
                      <h2 className="text-2xl font-display font-bold text-gray-900">Shipping Speed</h2>
                      {user?.isPremium && <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest mt-1">✨ Prime Exclusive: Free Shipping on all speeds</p>}
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-4">
                    {SHIPPING_SPEEDS.map(s => {
                      const isFree = user?.isPremium || (totalPrice > 499 && s.id === "standard");
                      return (
                        <div key={s.id} onClick={() => setSpeed(s.id)}
                          className={`p-6 rounded-3xl border-2 cursor-pointer transition-all ${speed === s.id ? "border-orange-500 bg-orange-50/50" : "border-gray-50 hover:bg-gray-50"}`}>
                          <s.icon className={`h-6 w-6 mb-4 ${speed === s.id ? "text-orange-600" : "text-gray-400"}`} />
                          <p className="font-bold text-gray-900 text-sm">{s.label}</p>
                          <p className="text-[10px] font-bold text-gray-400 mt-1 uppercase">{s.days}</p>
                          <p className={`mt-4 font-black ${isFree ? "text-green-600" : "text-gray-900"}`}>
                            {isFree ? "FREE" : `₹${s.price}`}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-4 mb-6">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600"><ClockIcon className="h-6 w-6" /></div>
                    <h2 className="text-2xl font-display font-bold text-gray-900">Delivery Slot</h2>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {TIME_SLOTS.map(t => (
                      <button key={t} onClick={() => setSlot({...slot, time: t})}
                        className={`px-6 py-3 rounded-2xl font-bold text-xs transition-all ${slot.time === t ? "bg-blue-600 text-white shadow-lg" : "bg-gray-50 text-gray-500 hover:bg-gray-100"}`}>
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-8 border-t border-gray-100 flex gap-4">
                   <button onClick={() => setStep(0)} className="px-8 py-4 bg-gray-50 text-gray-700 font-bold rounded-2xl">Back</button>
                   <button onClick={() => setStep(2)} className="flex-1 py-4 bg-primary-700 text-white font-bold rounded-2xl">Continue to Payment</button>
                </div>
              </div>
            )}

            {step === 2 && (
              <StripePaymentForm total={total} onContinue={(m) => { setPaymentMethod(m); setStep(3); }} onBack={() => setStep(1)} loading={loading} />
            )}

            {step === 3 && (
              <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden animate-fade-in">
                <div className="p-8 bg-gray-50/50 border-b border-gray-100">
                  <h2 className="text-2xl font-display font-bold text-gray-900">Final Review</h2>
                </div>
                <div className="p-8 space-y-8">
                  <div className="grid sm:grid-cols-2 gap-8">
                    <div className="space-y-3">
                      <p className="text-[10px] font-black uppercase tracking-widest text-primary-700">Shipping To</p>
                      <div className="p-5 bg-gray-50 rounded-2xl">
                        <p className="font-bold text-sm text-gray-900">{useManual ? manualAddress.name : selectedAddress?.name}</p>
                        <p className="text-xs text-gray-500 mt-1">{useManual ? manualAddress.street : selectedAddress?.addressLine1}, {useManual ? manualAddress.city : selectedAddress?.city}</p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <p className="text-[10px] font-black uppercase tracking-widest text-orange-700">Delivery Schedule</p>
                      <div className="p-5 bg-orange-50 rounded-2xl">
                        <p className="font-bold text-sm text-orange-900">{SHIPPING_SPEEDS.find(s => s.id === speed).label}</p>
                        <p className="text-xs text-orange-800/70 mt-1">{slot.time} · {slot.date}</p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <p className="text-[10px] font-black uppercase tracking-widest text-purple-700">Personalize</p>
                    <label className="flex items-start gap-4 p-5 bg-purple-50 rounded-2xl cursor-pointer">
                      <input type="checkbox" checked={gift.isGift} onChange={e => setGift({...gift, isGift: e.target.checked})} className="mt-1" />
                      <div className="flex-1">
                        <p className="font-bold text-sm text-purple-900">Add Gift Wrap (+₹50)</p>
                        {gift.isGift && (
                          <input placeholder="Personal message..." value={gift.giftMessage} onChange={e => setGift({...gift, giftMessage: e.target.value})}
                            className="w-full mt-3 bg-white border border-purple-200 rounded-xl px-4 py-3 text-xs focus:outline-none" />
                        )}
                      </div>
                    </label>
                  </div>

                  <div className="pt-8 border-t border-gray-100 flex gap-4">
                    <button onClick={() => setStep(2)} className="px-8 py-4 bg-gray-50 text-gray-700 font-bold rounded-2xl">Back</button>
                    <button onClick={handlePlaceOrder} disabled={loading}
                      className="flex-1 py-4 bg-primary-800 text-white font-bold rounded-2xl shadow-2xl flex items-center justify-center gap-3">
                      {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <><CheckCircle className="h-5 w-5" /> Confirm & Place Order</>}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="bg-white rounded-[3rem] border border-gray-100 shadow-sm p-12 text-center animate-slide-up">
                <div className="w-24 h-24 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-6">
                  <CheckCircle className="h-12 w-12 text-green-500" />
                </div>
                <h1 className="text-3xl font-display font-black text-gray-900 mb-2">Order Confirmed! 🎉</h1>
                <p className="text-gray-400 mb-10">Your seeds are sown. We'll harvest them soon.</p>
                <div className="bg-gray-50 p-6 rounded-3xl border border-gray-100 inline-block mb-10">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Order ID</p>
                  <p className="text-xl font-mono font-bold text-primary-700">{orderId}</p>
                </div>
                <div className="flex gap-4 justify-center">
                  <Link to="/profile" className="px-10 py-5 bg-primary-700 text-white font-bold rounded-2xl shadow-xl">Track Order</Link>
                  <Link to="/" className="px-10 py-5 bg-gray-50 text-gray-700 font-bold rounded-2xl">Home</Link>
                </div>
              </div>
            )}
          </div>

          {step < 4 && (
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8 sticky top-36">
                <p className="text-xl font-display font-bold text-gray-900 mb-6">Summary</p>
                
                {/* Coupon Code Input */}
                <div className="mb-6">
                  <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-2">Promotions</p>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Ticket className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
                      <input 
                        type="text" 
                        placeholder="Apply Coupon" 
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                        disabled={appliedCoupon}
                        className="w-full bg-gray-50 border border-gray-100 rounded-xl pl-9 pr-3 py-2 text-xs focus:ring-1 focus:ring-primary-400 outline-none transition-all uppercase placeholder:normal-case" 
                      />
                    </div>
                    {appliedCoupon ? (
                      <button onClick={() => { setAppliedCoupon(null); setDiscountAmount(0); setCouponCode(""); }} className="px-3 py-2 bg-red-50 text-red-600 rounded-xl text-xs font-bold">Remove</button>
                    ) : (
                      <button onClick={handleApplyCoupon} disabled={validatingCoupon} className="px-3 py-2 bg-primary-700 text-white rounded-xl text-xs font-bold disabled:opacity-50">
                        {validatingCoupon ? "..." : "Apply"}
                      </button>
                    )}
                  </div>
                  {appliedCoupon && <p className="text-[10px] text-green-600 font-bold mt-1.5 flex items-center gap-1"><CheckCircle className="h-3 w-3" /> Code {appliedCoupon} active!</p>}
                </div>

                <div className="space-y-4 mb-6">
                  {cartItems.map(i => (
                    <div key={i._id} className="flex gap-4 text-xs">
                      <img src={i.image} className="w-10 h-10 rounded-xl object-cover shrink-0" />
                      <div className="flex-1 truncate"><p className="font-bold">{i.name}</p><p className="text-gray-400">Qty: {i.quantity}</p></div>
                      <p className="font-bold">₹{(i.price * i.quantity).toFixed(0)}</p>
                    </div>
                  ))}
                </div>
                <div className="border-t border-gray-50 pt-5 space-y-2 text-sm">
                  <div className="flex justify-between text-gray-500"><span>Subtotal</span><span>₹{totalPrice.toFixed(0)}</span></div>
                  <div className="flex justify-between text-gray-500">
                    <span>Shipping</span>
                    <span className={shippingCost === 0 ? "text-green-600 font-bold" : ""}>{shippingCost === 0 ? "FREE" : `₹${shippingCost}`}</span>
                  </div>
                  {gift.isGift && <div className="flex justify-between text-purple-600"><span>Gift Wrap</span><span>₹50</span></div>}
                  {discountAmount > 0 && <div className="flex justify-between text-green-600 font-bold"><span>Discount</span><span>-₹{discountAmount.toFixed(0)}</span></div>}
                  <div className="flex justify-between text-lg font-black text-gray-900 pt-4 border-t border-gray-100"><span>Total</span><span>₹{total.toFixed(0)}</span></div>
                </div>

                <div className="mt-6 p-4 bg-primary-50 rounded-2xl border border-primary-100">
                  <div className="flex items-center gap-2 text-primary-700 mb-1">
                    <Info className="h-3.5 w-3.5" />
                    <p className="text-[10px] font-bold uppercase tracking-widest">Safe Harvest</p>
                  </div>
                  <p className="text-[10px] text-primary-800/70 leading-relaxed">Your produce is harvested fresh only after payment. Delivered within your selected slot.</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Elements stripe={stripePromise}>
      <CheckoutContent />
    </Elements>
  );
}
