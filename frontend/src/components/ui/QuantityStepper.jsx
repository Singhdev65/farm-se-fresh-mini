import { memo } from "react";
import { Minus, Plus } from "lucide-react";

const SIZES = {
  sm: { wrap: "gap-2 px-2 py-1 rounded-full", btn: "w-6 h-6", icon: "h-2.5 w-2.5", text: "text-xs min-w-[14px]" },
  lg: { wrap: "gap-4 px-6 py-2 rounded-2xl border border-primary-100", btn: "w-10 h-10", icon: "h-5 w-5", text: "text-2xl font-display min-w-[40px]" },
};

/** − quantity + buttons. */
function QuantityStepper({ quantity, onChange, size = "sm", label = "item" }) {
  const s = SIZES[size];
  return (
    <div className={`flex items-center bg-primary-50 ${s.wrap}`}>
      <button type="button" aria-label={`Remove one ${label}`} onClick={() => onChange(-1)}
        className={`${s.btn} rounded-full bg-white shadow-sm flex items-center justify-center hover:bg-primary-100 active:scale-90 transition-all`}>
        <Minus className={`${s.icon} text-primary-700`} />
      </button>
      <span className={`${s.text} font-bold text-primary-700 text-center`} aria-live="polite">{quantity}</span>
      <button type="button" aria-label={`Add one ${label}`} onClick={() => onChange(1)}
        className={`${s.btn} rounded-full bg-white shadow-sm flex items-center justify-center hover:bg-primary-100 active:scale-90 transition-all`}>
        <Plus className={`${s.icon} text-primary-700`} />
      </button>
    </div>
  );
}

export default memo(QuantityStepper);
