// The /pure entry only adds Stripe's script when loadStripe() is called; the main entry adds it on import.
import { loadStripe } from "@stripe/stripe-js/pure";
import { STRIPE_KEY } from "../../config";

let stripePromise;

/** Stripe.js, loaded the first time it is needed (never for stores without card payments). */
export const getStripe = () => (stripePromise ??= loadStripe(STRIPE_KEY));

/** Card payments need the store to offer them and a publishable key in the build. */
export const cardPaymentsEnabled = (site) => Boolean(STRIPE_KEY) && site.checkout.paymentMethods.includes("card");
