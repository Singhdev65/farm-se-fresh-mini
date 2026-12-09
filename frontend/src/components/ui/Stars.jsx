import { memo } from "react";
import { Star } from "lucide-react";

/** Five stars with `value` of them filled (rounded). */
function Stars({ value = 0, className = "h-4 w-4", filled = "fill-secondary-500 text-secondary-500", empty = "fill-gray-200 text-gray-200" }) {
  const n = Math.round(value);
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${n} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} aria-hidden="true" className={`${className} ${i <= n ? filled : empty}`} />
      ))}
    </span>
  );
}

export default memo(Stars);
