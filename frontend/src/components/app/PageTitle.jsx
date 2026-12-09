import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useSite } from "../../site/context";

const TITLES = [
  [/^\/products/, "Shop"],
  [/^\/product\//, "Product"],
  [/^\/cart/, "Your cart"],
  [/^\/checkout/, "Checkout"],
  [/^\/login/, "Log in"],
  [/^\/register/, "Create account"],
  [/^\/forgot-password/, "Forgot password"],
  [/^\/reset-password/, "Reset password"],
  [/^\/profile/, "My account"],
  [/^\/orders?/, "My orders"],
  [/^\/wishlist/, "Wishlist"],
];

// Sets a per-page document title.
export default function PageTitle() {
  const { pathname } = useLocation();
  const { name, tagline } = useSite();
  useEffect(() => {
    const match = pathname === "/" ? [null, tagline || "Home"] : TITLES.find(([re]) => re.test(pathname));
    document.title = match ? `${match[1]} | ${name}` : `Page not found | ${name}`;
  }, [pathname, name, tagline]);
  return null;
}
