import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const SITE = "Farm-se-Fresh";
const TITLES = [
  [/^\/$/, "Fresh organic groceries delivered"],
  [/^\/products/, "Shop organic produce"],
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
  useEffect(() => {
    const match = TITLES.find(([re]) => re.test(pathname));
    document.title = match ? `${match[1]} | ${SITE}` : `Page not found | ${SITE}`;
  }, [pathname]);
  return null;
}
