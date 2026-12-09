import { useSite } from "../../site/context";
import { cardPaymentsEnabled } from "./stripe";

const PAYMENT_OPTIONS = [
  { value: "cod", label: "Cash on Delivery", desc: "Pay when your order arrives" },
  { value: "upi", label: "UPI Payment", desc: "PhonePe, GPay, Paytm & more" },
  { value: "card", label: "Credit / Debit Card (Stripe)", desc: "Secured by Stripe" },
];

/** The payment methods this store takes for this total. */
export default function usePaymentOptions(total) {
  const site = useSite();
  const cardAllowed = cardPaymentsEnabled(site) && total >= site.checkout.cardMinimum;
  return {
    options: PAYMENT_OPTIONS.filter((o) => site.checkout.paymentMethods.includes(o.value) && (o.value !== "card" || cardAllowed)),
    cardBlockedByMinimum: cardPaymentsEnabled(site) && !cardAllowed,
  };
}
