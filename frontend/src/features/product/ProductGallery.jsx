import { useState } from "react";

/** Main picture plus thumbnails. `image` (e.g. the chosen variant's) shows until a thumbnail is picked. */
export default function ProductGallery({ product, image, children }) {
  const [picked, setPicked] = useState(null);
  const [lastImage, setLastImage] = useState(image);
  // A new variant picture replaces the thumbnail the customer picked before.
  if (image !== lastImage) {
    setLastImage(image);
    setPicked(null);
  }
  const shown = picked || image || product.image;
  const thumbs = [product.image, ...(product.images || [])].filter(Boolean);

  return (
    <div className="relative group">
      <div className="aspect-square rounded-2xl overflow-hidden bg-gray-50 border border-gray-100">
        {/* The main picture is the page's largest element: load it first. */}
        <img src={shown} alt={product.name} fetchpriority="high" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
      </div>
      {thumbs.length > 1 && (
        <div className="flex gap-3 mt-4 overflow-x-auto">
          {thumbs.map((src, i) => (
            <button key={src} type="button" onClick={() => setPicked(src)} aria-label={`Show picture ${i + 1}`} aria-pressed={shown === src}
              className={`w-20 h-20 shrink-0 rounded-xl overflow-hidden border-2 ${shown === src ? "border-primary-600" : "border-transparent"}`}>
              <img loading="lazy" decoding="async" src={src} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
      {children}
    </div>
  );
}
