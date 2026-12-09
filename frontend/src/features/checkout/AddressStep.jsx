import { MapPin, Plus, ChevronRight } from "lucide-react";
import { useSite } from "../../site/context";

const INPUT = "w-full bg-gray-50 border border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-primary-500 transition-all focus:outline-none";
const LABEL = "block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 pl-1";

/** Pick a saved address or type a new one. */
export default function AddressStep({ addresses, selectedId, onSelect, useManual, onUseManual, manualAddress, onManualChange, onContinue }) {
  const { copy } = useSite();
  const field = (name) => ({ value: manualAddress[name], onChange: (e) => onManualChange({ ...manualAddress, [name]: e.target.value }) });
  const stateLabel = copy.stateLabel || "State";
  const postalLabel = copy.postalCodeLabel || "PIN code";

  return (
    <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 animate-fade-in">
      <div className="flex items-center gap-4 mb-8">
        <div className="w-12 h-12 rounded-2xl bg-primary-50 flex items-center justify-center text-primary-700"><MapPin className="h-6 w-6" /></div>
        <h2 className="text-2xl font-display font-bold text-gray-900 leading-tight">Delivery Address</h2>
      </div>

      {addresses.length > 0 && !useManual ? (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4" role="radiogroup" aria-label="Saved addresses">
            {addresses.map((addr) => {
              const active = selectedId === addr._id;
              return (
                <button type="button" role="radio" aria-checked={active} key={addr._id} onClick={() => onSelect(addr._id)}
                  className={`text-left relative p-5 rounded-3xl border-2 cursor-pointer transition-all ${active ? "border-primary-500 bg-primary-50/50" : "border-gray-50 hover:border-gray-100 hover:bg-gray-50/30"}`}>
                  <span className={`absolute top-4 right-4 w-5 h-5 rounded-full border-2 flex items-center justify-center ${active ? "bg-primary-700 border-primary-700" : "border-gray-200"}`}>
                    {active && <span className="w-2 h-2 rounded-full bg-white" />}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-primary-600 bg-primary-100 px-2.5 py-1 rounded-full mb-3 inline-block">{addr.label}</span>
                  <p className="font-bold text-gray-900 mb-1">{addr.name}</p>
                  <p className="text-sm text-gray-500 leading-relaxed mb-4">{addr.addressLine1}, {addr.city}, {addr.state} - {addr.pincode}</p>
                </button>
              );
            })}
          </div>
          <button type="button" onClick={() => onUseManual(true)} className="flex items-center gap-2 text-sm font-bold text-primary-700 hover:bg-primary-50 px-4 py-2 rounded-xl">
            <Plus className="h-4 w-4" /> Add new address
          </button>
          <div className="pt-6 border-t border-gray-50">
            <button type="button" onClick={onContinue} disabled={!selectedId}
              className="w-full py-4 bg-primary-700 hover:bg-primary-800 disabled:opacity-50 text-white font-bold rounded-2xl transition-all shadow-xl shadow-primary-100 flex items-center justify-center gap-2">
              Continue to Delivery <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); onContinue(); }} className="space-y-6">
          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="addr-name" className={LABEL}>Name</label>
              <input id="addr-name" required placeholder="Full Name" autoComplete="name" {...field("name")} className={INPUT} />
            </div>
            <div>
              <label htmlFor="addr-phone" className={LABEL}>Phone</label>
              <input id="addr-phone" required type="tel" placeholder="Mobile Number" autoComplete="tel" {...field("phone")} className={INPUT} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="addr-street" className={LABEL}>Address</label>
              <textarea id="addr-street" required placeholder="House no, Street, Area" rows={2} autoComplete="street-address" {...field("street")} className={`${INPUT} resize-none`} />
            </div>
            <input required placeholder="City" aria-label="City" autoComplete="address-level2" {...field("city")} className={INPUT} />
            <input required placeholder={stateLabel} aria-label={stateLabel} autoComplete="address-level1" {...field("state")} className={INPUT} />
            <input required placeholder={postalLabel} aria-label={postalLabel} autoComplete="postal-code" {...field("pincode")} className={INPUT} />
          </div>
          <div className="flex gap-4">
            {addresses.length > 0 && <button type="button" onClick={() => onUseManual(false)} className="px-8 py-4 bg-gray-50 text-gray-700 font-bold rounded-2xl">Cancel</button>}
            <button type="submit" className="flex-1 py-4 bg-primary-700 text-white font-bold rounded-2xl shadow-xl shadow-primary-100">Continue to Delivery</button>
          </div>
        </form>
      )}
    </div>
  );
}
