import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import api from "../../api/client";

/**
 * The server's price for the order (items, shipping, gift wrap, coupon, tax).
 * Re-asked 250 ms after the inputs stop changing; stale answers are ignored.
 */
export default function useOrderQuote(input, enabled) {
  const [quote, setQuote] = useState(null);
  const key = JSON.stringify(input);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .post("/orders/quote", JSON.parse(key))
        .then((res) => !cancelled && setQuote(res.data))
        .catch((err) => {
          if (cancelled) return;
          setQuote(null);
          toast.error(err.response?.data?.message || "Could not price your order");
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key, enabled]);

  return quote;
}
