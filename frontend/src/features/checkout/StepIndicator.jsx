import { memo } from "react";
import { Link } from "react-router-dom";
import { CheckCircle } from "lucide-react";

const STEPS = ["Address", "Delivery", "Payment", "Review", "Finish"];

function StepIndicator({ step }) {
  return (
    <div className="bg-white border-b border-gray-100 sticky top-16 z-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4">
        <div className="flex items-center justify-between">
          <ol className="flex items-center gap-2 sm:gap-4 overflow-x-auto no-scrollbar" aria-label="Checkout progress">
            {STEPS.map((s, i) => (
              <li key={s} className="flex items-center gap-1.5 sm:gap-2 shrink-0" aria-current={i === step ? "step" : undefined}>
                <div className={`flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-full text-[10px] sm:text-xs font-bold transition-all ${i <= step ? "bg-primary-700 text-white shadow-md shadow-primary-100" : "bg-gray-100 text-gray-400"}`}>
                  {i < step ? <CheckCircle className="h-4 w-4" aria-label="done" /> : i + 1}
                </div>
                <span className={`text-[10px] sm:text-sm font-bold uppercase tracking-wider ${i === step ? "text-gray-900" : i < step ? "text-primary-700" : "text-gray-400"}`}>{s}</span>
                {i < STEPS.length - 1 && <div className={`h-[1px] w-4 sm:w-8 ${i < step ? "bg-primary-700" : "bg-gray-200"}`} aria-hidden="true" />}
              </li>
            ))}
          </ol>
          <Link to="/cart" className="text-xs text-primary-700 font-bold hover:underline">← Cart</Link>
        </div>
      </div>
    </div>
  );
}

export default memo(StepIndicator);
