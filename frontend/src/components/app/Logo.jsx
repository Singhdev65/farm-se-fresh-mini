import { Leaf } from "lucide-react";
import { useSite } from "../../site/context";

// Store logo: the configured image, or an icon badge plus the store's short name.
export default function Logo({ dark = false }) {
  const site = useSite();
  if (site.logoUrl) {
    return <img src={site.logoUrl} alt={site.name} className="h-8 w-auto" />;
  }
  return (
    <>
      <div className="bg-primary-700 rounded-lg p-1.5 group-hover:bg-primary-600 transition-colors">
        <Leaf className="h-5 w-5 text-white" />
      </div>
      <span className={`text-xl font-display font-bold ${dark ? "text-white" : "text-gray-900"}`}>{site.shortName}</span>
    </>
  );
}
