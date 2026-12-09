import { Store } from "lucide-react";
import { useSite } from "../../site/context";

// The store's logo, emoji or a shop icon, for the sign-in and sign-up cards.
export default function BrandMark() {
  const site = useSite();
  if (site.logoUrl) return <img src={site.logoUrl} alt={site.name} className="h-10 w-auto" />;
  if (site.logoEmoji) return <span className="text-3xl leading-none" aria-hidden="true">{site.logoEmoji}</span>;
  return <Store className="h-8 w-8 text-white" />;
}
