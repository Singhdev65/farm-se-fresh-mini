import { CheckCircle } from "lucide-react";
import { useSite, usePrice } from "../../site/context";

/** Last look before placing the order: where, when, and gift wrap. */
export default function ReviewStep({ address, speed, slot, gift, onGift, busy, onBack, onPlaceOrder }) {
  const site = useSite();
  const price = usePrice();
  const speedLabel = site.shipping.speeds.find((s) => s.id === speed)?.label;

  return (
    <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden animate-fade-in">
      <div className="p-8 bg-gray-50/50 border-b border-gray-100">
        <h2 className="text-2xl font-display font-bold text-gray-900">Final Review</h2>
      </div>
      <div className="p-8 space-y-8">
        <div className="grid sm:grid-cols-2 gap-8">
          <div className="space-y-3">
            <p className="text-[10px] font-black uppercase tracking-widest text-primary-700">Shipping To</p>
            <div className="p-5 bg-gray-50 rounded-2xl">
              <p className="font-bold text-sm text-gray-900">{address?.name}</p>
              <p className="text-xs text-gray-500 mt-1">{address?.street}, {address?.city}</p>
            </div>
          </div>
          <div className="space-y-3">
            <p className="text-[10px] font-black uppercase tracking-widest text-orange-700">Delivery Schedule</p>
            <div className="p-5 bg-orange-50 rounded-2xl">
              <p className="font-bold text-sm text-orange-900">{speedLabel}</p>
              {site.checkout.deliverySlots.length > 0 && <p className="text-xs text-orange-800/70 mt-1">{slot.time} · {slot.date}</p>}
            </div>
          </div>
        </div>

        {site.features.giftWrap && (
          <div className="space-y-4">
            <p className="text-[10px] font-black uppercase tracking-widest text-purple-700">Personalize</p>
            <label className="flex items-start gap-4 p-5 bg-purple-50 rounded-2xl cursor-pointer">
              <input type="checkbox" checked={gift.isGift} onChange={(e) => onGift({ ...gift, isGift: e.target.checked })} className="mt-1" />
              <div className="flex-1">
                <p className="font-bold text-sm text-purple-900">Add Gift Wrap (+{price(site.checkout.giftWrapFee)})</p>
                {gift.isGift && (
                  <input placeholder="Personal message..." aria-label="Gift message" value={gift.giftMessage} onChange={(e) => onGift({ ...gift, giftMessage: e.target.value })}
                    className="w-full mt-3 bg-white border border-purple-200 rounded-xl px-4 py-3 text-xs focus:outline-none" />
                )}
              </div>
            </label>
          </div>
        )}

        <div className="pt-8 border-t border-gray-100 flex gap-4">
          <button type="button" onClick={onBack} className="px-8 py-4 bg-gray-50 text-gray-700 font-bold rounded-2xl">Back</button>
          <button type="button" onClick={onPlaceOrder} disabled={busy} aria-busy={busy}
            className="flex-1 py-4 bg-primary-800 text-white font-bold rounded-2xl shadow-2xl flex items-center justify-center gap-3">
            {busy ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" aria-label="Placing order" /> : <><CheckCircle className="h-5 w-5" /> Confirm & Place Order</>}
          </button>
        </div>
      </div>
    </div>
  );
}
