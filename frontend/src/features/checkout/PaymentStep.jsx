import { CardElement } from "@stripe/react-stripe-js";
import { CreditCard, ChevronRight, Lock } from "lucide-react";
import { useSite, usePrice } from "../../site/context";
import usePaymentOptions from "./usePaymentOptions";

const CARD_STYLE = {
  style: { base: { fontSize: "16px", color: "#374151", "::placeholder": { color: "#9ca3af" } }, invalid: { color: "#ef4444" } },
};

/**
 * Choose how to pay. Stays mounted (hidden) through the review step so the
 * card field still exists when the order is placed.
 */
export default function PaymentStep({ total, method, onMethod, hidden, busy, onBack, onContinue }) {
  const site = useSite();
  const price = usePrice();
  const { options, cardBlockedByMinimum } = usePaymentOptions(total);

  return (
    <div className={`bg-white rounded-2xl border border-gray-100 shadow-sm p-7 animate-fade-in ${hidden ? "hidden" : ""}`}>
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-primary-50 flex items-center justify-center"><CreditCard className="h-5 w-5 text-primary-700" /></div>
        <h2 className="text-xl font-display font-bold text-gray-900">Payment Method</h2>
      </div>

      <div className="space-y-3 mb-5">
        {options.map((opt) => (
          <label key={opt.value}
            className={`flex items-center gap-4 p-4 rounded-2xl border-2 cursor-pointer transition-all ${method === opt.value ? "border-primary-500 bg-primary-50" : "border-gray-100 hover:border-gray-200"}`}>
            <input type="radio" name="payment" value={opt.value} checked={method === opt.value} onChange={(e) => onMethod(e.target.value)} className="accent-primary-700" />
            <div>
              <p className="font-semibold text-gray-900 text-sm">{opt.label}</p>
              <p className="text-xs text-gray-500">{opt.desc}</p>
            </div>
          </label>
        ))}
      </div>

      {cardBlockedByMinimum && (
        <p className="text-xs text-gray-500 mb-4">Card payment is available on orders of {price(site.checkout.cardMinimum)} or more.</p>
      )}

      {method === "card" && (
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-4">
          <CardElement options={CARD_STYLE} />
        </div>
      )}

      <div className="flex items-center gap-2 text-xs text-gray-400 mb-5">
        <Lock className="h-3.5 w-3.5" /> Your payment information is secure and encrypted.
      </div>

      <div className="flex gap-3">
        <button type="button" onClick={onBack} className="px-6 py-3.5 border border-gray-200 text-gray-600 font-semibold rounded-2xl hover:bg-gray-50 transition-colors">Back</button>
        <button type="button" onClick={onContinue} disabled={busy || !method}
          className="flex-1 py-3.5 bg-primary-700 hover:bg-primary-600 disabled:opacity-60 text-white font-bold rounded-2xl transition-colors flex items-center justify-center gap-2">
          Continue to Review <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
