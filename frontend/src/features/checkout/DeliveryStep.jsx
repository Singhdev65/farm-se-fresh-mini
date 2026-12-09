import { Truck, Clock as ClockIcon } from "lucide-react";
import { useSite, usePrice, shippingFor } from "../../site/context";

/** Shipping speed and, where the store offers them, a delivery slot. */
export default function DeliveryStep({ subtotal, isPremium, speed, onSpeed, slot, onSlot, onBack, onContinue }) {
  const site = useSite();
  const price = usePrice();
  const { speeds } = site.shipping;
  const timeSlots = site.checkout.deliverySlots;

  return (
    <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8 animate-fade-in space-y-10">
      <div>
        <div className="flex items-center gap-4 mb-8">
          <div className="w-12 h-12 rounded-2xl bg-orange-50 flex items-center justify-center text-orange-600"><Truck className="h-6 w-6" /></div>
          <div className="flex-1">
            <h2 className="text-2xl font-display font-bold text-gray-900">Shipping Speed</h2>
            {site.features.premiumMembership && isPremium && <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest mt-1">✨ Premium: Free Shipping on all speeds</p>}
          </div>
        </div>
        <div className="grid sm:grid-cols-3 gap-4" role="radiogroup" aria-label="Shipping speed">
          {speeds.map((s) => {
            const isFree = shippingFor(site, { subtotal, speedId: s.id, isPremium }) === 0;
            const active = speed === s.id;
            return (
              <button type="button" role="radio" aria-checked={active} key={s.id} onClick={() => onSpeed(s.id)}
                className={`text-left p-6 rounded-3xl border-2 cursor-pointer transition-all ${active ? "border-orange-500 bg-orange-50/50" : "border-gray-50 hover:bg-gray-50"}`}>
                <Truck className={`h-6 w-6 mb-4 ${active ? "text-orange-600" : "text-gray-400"}`} />
                <p className="font-bold text-gray-900 text-sm">{s.label}</p>
                <p className="text-[10px] font-bold text-gray-400 mt-1 uppercase">{s.days}</p>
                <p className={`mt-4 font-black ${isFree ? "text-green-600" : "text-gray-900"}`}>{isFree ? "FREE" : price(s.price)}</p>
              </button>
            );
          })}
        </div>
      </div>

      {timeSlots.length > 0 && (
        <div>
          <div className="flex items-center gap-4 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600"><ClockIcon className="h-6 w-6" /></div>
            <h2 className="text-2xl font-display font-bold text-gray-900">Delivery Slot</h2>
          </div>
          <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Delivery slot">
            {timeSlots.map((t) => (
              <button key={t} type="button" role="radio" aria-checked={slot.time === t} onClick={() => onSlot({ ...slot, time: t })}
                className={`px-6 py-3 rounded-2xl font-bold text-xs transition-all ${slot.time === t ? "bg-blue-600 text-white shadow-lg" : "bg-gray-50 text-gray-500 hover:bg-gray-100"}`}>
                {t}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="pt-8 border-t border-gray-100 flex gap-4">
        <button type="button" onClick={onBack} className="px-8 py-4 bg-gray-50 text-gray-700 font-bold rounded-2xl">Back</button>
        <button type="button" onClick={onContinue} className="flex-1 py-4 bg-primary-700 text-white font-bold rounded-2xl">Continue to Payment</button>
      </div>
    </div>
  );
}
