import { useState } from "react";
import { useDispatch } from "react-redux";
import { CheckCircle, Info, Ticket } from "lucide-react";
import toast from "react-hot-toast";
import { useSite, usePrice } from "../../site/context";
import { validatePromo } from "../../store/slices/orderSlice";

function CouponField({ subtotal, applied, onApply, onRemove }) {
  const dispatch = useDispatch();
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);

  const apply = async () => {
    if (!code) return;
    setChecking(true);
    const result = await dispatch(validatePromo({ code, totalPrice: subtotal }));
    setChecking(false);
    if (validatePromo.fulfilled.match(result)) {
      onApply({ code: result.payload.code, discount: result.payload.discount });
      toast.success(result.payload.message);
    } else {
      toast.error(result.payload);
      onRemove();
    }
  };

  return (
    <div className="mb-6">
      <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-2">Promotions</p>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Ticket className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" aria-hidden="true" />
          <input type="text" placeholder="Apply Coupon" aria-label="Coupon code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} disabled={Boolean(applied)}
            className="w-full bg-gray-50 border border-gray-100 rounded-xl pl-9 pr-3 py-2 text-xs focus:ring-1 focus:ring-primary-400 outline-none transition-all uppercase placeholder:normal-case" />
        </div>
        {applied ? (
          <button type="button" onClick={() => { onRemove(); setCode(""); }} className="px-3 py-2 bg-red-50 text-red-600 rounded-xl text-xs font-bold">Remove</button>
        ) : (
          <button type="button" onClick={apply} disabled={checking} className="px-3 py-2 bg-primary-700 text-white rounded-xl text-xs font-bold disabled:opacity-50">{checking ? "..." : "Apply"}</button>
        )}
      </div>
      {applied && <p className="text-[10px] text-green-600 font-bold mt-1.5 flex items-center gap-1"><CheckCircle className="h-3 w-3" /> Code {applied.code} active!</p>}
    </div>
  );
}

/** Coupon, items and totals. Shows the server's quote, or an estimate until it arrives. */
export default function OrderSummary({ items, quote, estimate, total, coupon, onCoupon }) {
  const site = useSite();
  const price = usePrice();
  const shown = quote || estimate;
  const { tax } = site;

  return (
    <aside className="space-y-6" aria-label="Order summary">
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8 sticky top-36">
        <p className="text-xl font-display font-bold text-gray-900 mb-6">Summary</p>
        <CouponField subtotal={estimate.subtotal} applied={coupon} onApply={onCoupon} onRemove={() => onCoupon(null)} />

        <ul className="space-y-4 mb-6">
          {items.map((i) => (
            <li key={i.key} className="flex gap-4 text-xs">
              <img loading="lazy" decoding="async" src={i.image} alt="" className="w-10 h-10 rounded-xl object-cover shrink-0" />
              <div className="flex-1 truncate"><p className="font-bold">{i.name}</p><p className="text-gray-400">{i.variantLabel ? `${i.variantLabel} · ` : ""}Qty: {i.quantity}</p></div>
              <p className="font-bold">{price(i.price * i.quantity)}</p>
            </li>
          ))}
        </ul>
        <div className="border-t border-gray-50 pt-5 space-y-2 text-sm">
          <div className="flex justify-between text-gray-500"><span>Subtotal</span><span>{price(shown.subtotal)}</span></div>
          <div className="flex justify-between text-gray-500">
            <span>Shipping</span>
            <span className={shown.shippingCost === 0 ? "text-green-600 font-bold" : ""}>{shown.shippingCost === 0 ? "FREE" : price(shown.shippingCost)}</span>
          </div>
          {shown.giftWrapCost > 0 && <div className="flex justify-between text-purple-600"><span>Gift Wrap</span><span>{price(shown.giftWrapCost)}</span></div>}
          {shown.discount > 0 && <div className="flex justify-between text-green-600 font-bold"><span>Discount</span><span>-{price(shown.discount)}</span></div>}
          {tax.enabled && tax.mode === "exclusive" && (quote?.tax?.breakdown?.length
            ? quote.tax.breakdown.map((b) => <div key={b.name} className="flex justify-between text-gray-500"><span>{b.name}</span><span>{price(b.amount)}</span></div>)
            : !quote && <div className="flex justify-between text-gray-400"><span>{tax.label}</span><span>Calculating…</span></div>)}
          <div className="flex justify-between text-lg font-black text-gray-900 pt-4 border-t border-gray-100"><span>Total</span><span>{price(total)}</span></div>
          {tax.enabled && tax.mode === "inclusive" && quote?.tax?.total > 0 && (
            <p className="text-xs text-gray-400 text-right">Includes {quote.tax.breakdown.map((b) => `${b.name} ${price(b.amount)}`).join(" + ")}</p>
          )}
        </div>

        {site.copy.checkoutNote && (
          <div className="mt-6 p-4 bg-primary-50 rounded-2xl border border-primary-100">
            <div className="flex items-center gap-2 text-primary-700 mb-1">
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
              <p className="text-[10px] font-bold uppercase tracking-widest">Good to know</p>
            </div>
            <p className="text-[10px] text-primary-800/70 leading-relaxed">{site.copy.checkoutNote}</p>
          </div>
        )}
      </div>
    </aside>
  );
}
