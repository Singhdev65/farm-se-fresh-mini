import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { Elements, CardElement, useStripe, useElements } from "@stripe/react-stripe-js";
import toast from "react-hot-toast";
import api from "../api/client";
import { clearCart, selectCartTotal } from "../store/slices/cartSlice";
import { placeOrder } from "../store/slices/orderSlice";
import { useSite, shippingFor } from "../site/context";
import StepIndicator from "../features/checkout/StepIndicator";
import AddressStep from "../features/checkout/AddressStep";
import DeliveryStep from "../features/checkout/DeliveryStep";
import PaymentStep from "../features/checkout/PaymentStep";
import usePaymentOptions from "../features/checkout/usePaymentOptions";
import ReviewStep from "../features/checkout/ReviewStep";
import OrderConfirmed from "../features/checkout/OrderConfirmed";
import OrderSummary from "../features/checkout/OrderSummary";
import useOrderQuote from "../features/checkout/useOrderQuote";
import { getStripe, cardPaymentsEnabled } from "../features/checkout/stripe";

const today = () => new Date().toISOString().split("T")[0];

// Saved addresses use addressLine1; orders use street.
const toOrderAddress = (a) => ({ name: a.name, phone: a.phone, street: a.addressLine1, city: a.city, state: a.state, pincode: a.pincode, landmark: a.landmark });

function CheckoutContent() {
  const dispatch = useDispatch();
  const site = useSite();
  const stripe = useStripe();
  const elements = useElements();

  const cartItems = useSelector((state) => state.cart.items);
  const subtotal = useSelector(selectCartTotal);
  const user = useSelector((state) => state.auth.user);
  const addresses = useSelector((state) => state.address.items) || [];

  const [step, setStep] = useState(0);
  const [placing, setPlacing] = useState(false);
  const [orderId, setOrderId] = useState(null);

  // Address: the one picked, else the default, else the first saved one.
  const [pickedAddressId, setPickedAddressId] = useState(null);
  const savedAddress = addresses.find((a) => a._id === pickedAddressId) || addresses.find((a) => a.isDefault) || addresses[0];
  const [useManual, setUseManual] = useState(false);
  const [manualAddress, setManualAddress] = useState({ name: user?.name || "", phone: "", street: "", city: "", state: "", pincode: "", landmark: "" });
  const address = useManual || !savedAddress ? manualAddress : toOrderAddress(savedAddress);

  const [speed, setSpeed] = useState(site.shipping.speeds[0]?.id);
  const [slot, setSlot] = useState(() => ({ date: today(), time: site.checkout.deliverySlots[0] }));
  const [gift, setGift] = useState({ isGift: false, giftMessage: "" });
  const [coupon, setCoupon] = useState(null);

  const items = cartItems.map((i) => ({ product: i._id, variant: i.variantId || undefined, quantity: i.quantity }));
  const quote = useOrderQuote(
    {
      items,
      shippingSpeed: speed,
      giftOptions: { isGift: gift.isGift },
      couponCode: coupon?.code,
      // Decides CGST + SGST vs IGST when the store splits GST by state.
      shippingState: site.tax.enabled ? address.state || undefined : undefined,
    },
    cartItems.length > 0
  );

  // Shown only until the server's quote arrives.
  const estimate = {
    subtotal,
    shippingCost: shippingFor(site, { subtotal, speedId: speed, isPremium: user?.isPremium }),
    giftWrapCost: site.features.giftWrap && gift.isGift ? site.checkout.giftWrapFee : 0,
    discount: coupon?.discount || 0,
  };
  const total = quote ? quote.totalPrice : estimate.subtotal + estimate.shippingCost + estimate.giftWrapCost - estimate.discount;

  const { options: paymentOptions } = usePaymentOptions(total);
  const [chosenMethod, setChosenMethod] = useState(null);
  // A method that is no longer offered (e.g. card under the minimum) falls back to the first one.
  const paymentMethod = paymentOptions.some((o) => o.value === chosenMethod) ? chosenMethod : paymentOptions[0]?.value;

  if (cartItems.length === 0 && step < 4) return <Navigate to="/cart" replace />;

  const handlePlaceOrder = async () => {
    setPlacing(true);
    try {
      // Prices are computed on the server; send only what was chosen.
      const pricingInput = { items, shippingSpeed: speed, giftOptions: gift, couponCode: coupon?.code };

      let stripePaymentIntentId = null;
      if (paymentMethod === "card") {
        if (!stripe || !elements) throw new Error("Card payments are still loading. Try again in a moment.");
        const { data } = await api.post("/payment/create-intent", pricingInput);
        const { error, paymentIntent } = await stripe.confirmCardPayment(data.clientSecret, {
          payment_method: { card: elements.getElement(CardElement) },
        });
        if (error) throw new Error(error.message);
        stripePaymentIntentId = paymentIntent.id;
      }

      const result = await dispatch(placeOrder({
        ...pricingInput,
        shippingAddress: address,
        paymentMethod,
        stripePaymentIntentId,
        deliverySlot: site.checkout.deliverySlots.length ? { date: slot.date, slot: slot.time } : undefined,
      }));
      if (!placeOrder.fulfilled.match(result)) throw new Error(result.payload);
      setOrderId(result.payload.orderId);
      dispatch(clearCart());
      setStep(4);
      toast.success("Order placed successfully!");
    } catch (err) {
      toast.error(err.response?.data?.message || err.message);
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="bg-gray-50 min-h-screen">
      <StepIndicator step={step} />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            {step === 0 && (
              <AddressStep
                addresses={addresses}
                selectedId={savedAddress?._id}
                onSelect={setPickedAddressId}
                useManual={useManual}
                onUseManual={setUseManual}
                manualAddress={manualAddress}
                onManualChange={setManualAddress}
                onContinue={() => setStep(1)}
              />
            )}
            {step === 1 && (
              <DeliveryStep
                subtotal={subtotal}
                isPremium={user?.isPremium}
                speed={speed}
                onSpeed={setSpeed}
                slot={slot}
                onSlot={setSlot}
                onBack={() => setStep(0)}
                onContinue={() => setStep(2)}
              />
            )}
            {(step === 2 || step === 3) && (
              <PaymentStep
                total={total}
                method={paymentMethod}
                onMethod={setChosenMethod}
                hidden={step !== 2}
                busy={placing}
                onBack={() => setStep(1)}
                onContinue={() => setStep(3)}
              />
            )}
            {step === 3 && (
              <ReviewStep
                address={address}
                speed={speed}
                slot={slot}
                gift={gift}
                onGift={setGift}
                busy={placing}
                onBack={() => setStep(2)}
                onPlaceOrder={handlePlaceOrder}
              />
            )}
            {step === 4 && <OrderConfirmed orderId={orderId} />}
          </div>

          {step < 4 && <OrderSummary items={cartItems} quote={quote} estimate={estimate} total={total} coupon={coupon} onCoupon={setCoupon} />}
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  const site = useSite();
  // Stripe.js is only downloaded when this store takes cards.
  return (
    <Elements stripe={cardPaymentsEnabled(site) ? getStripe() : null}>
      <CheckoutContent />
    </Elements>
  );
}
