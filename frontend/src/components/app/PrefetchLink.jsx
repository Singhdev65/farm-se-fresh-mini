import { Link } from "react-router-dom";
import { preloadPath } from "../../routes";

/** A Link that starts downloading its page's code on hover, focus or touch, so the click feels instant. */
export default function PrefetchLink({ to, onMouseEnter, onFocus, onTouchStart, ...props }) {
  const preload = () => typeof to === "string" && preloadPath(to);
  return (
    <Link
      to={to}
      onMouseEnter={(e) => (preload(), onMouseEnter?.(e))}
      onFocus={(e) => (preload(), onFocus?.(e))}
      onTouchStart={(e) => (preload(), onTouchStart?.(e))}
      {...props}
    />
  );
}
