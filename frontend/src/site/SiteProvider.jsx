import { useEffect, useState } from "react";
import api from "../api/client";
import { SiteContext, FALLBACK_SITE } from "./context";

const applyTheme = (site) => {
  const root = document.documentElement;
  for (const group of ["primary", "secondary"]) {
    for (const [shade, hex] of Object.entries(site.theme?.[group] || {})) {
      root.style.setProperty(`--${group}-${shade}`, hex);
    }
  }
  const themeColor = site.theme?.primary?.[700];
  if (themeColor) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themeColor);
  if (site.description) document.querySelector('meta[name="description"]')?.setAttribute("content", site.description);
  if (site.currency?.locale) root.lang = site.currency.locale.split("-")[0];
};

// Asked for as soon as this module loads, before React renders anything,
// and in parallel with the signed-in user's /auth/me.
const siteRequest = api
  .get("/store")
  .then((res) => ({ ...FALLBACK_SITE, ...res.data }))
  .catch((err) => {
    console.error("Could not load store settings", err);
    return FALLBACK_SITE;
  });

// Holds rendering until the store settings arrive, so the page never flashes
// another brand's name or currency.
export default function SiteProvider({ children }) {
  const [site, setSite] = useState(null);

  useEffect(() => {
    let cancelled = false;
    siteRequest.then((merged) => {
      if (cancelled) return;
      applyTheme(merged);
      setSite(merged);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!site) return <div className="h-screen w-screen bg-white" aria-busy="true" />;
  return <SiteContext.Provider value={site}>{children}</SiteContext.Provider>;
}
