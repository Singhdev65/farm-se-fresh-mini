import { memo, useCallback } from "react";
import { Link } from "react-router-dom";
import { ShoppingCart, Eye, Heart, Clock } from "lucide-react";
import { usePrice, useSite } from "../../site/context";
import { usePrefetch } from "../../api/catalogApi";
import { pages } from "../../routes";
import Stars from "../../components/ui/Stars";
import QuantityStepper from "../../components/ui/QuantityStepper";
import useProductActions from "./useProductActions";
import { isFlashSaleLive, priceRange } from "./pricing";

/** A product tile for grids. Memoized: re-renders only when its product, cart line or wishlist flag changes. */
function ProductCard({ product }) {
  const price = usePrice();
  const { catalog } = useSite();
  const { cartLine, wishlisted, add, changeQuantity, toggleWish } = useProductActions(product);
  const prefetchProduct = usePrefetch("getProduct");

  const href = `/product/${product._id}`;
  const hasOptions = product.variants?.length > 0;
  const flashSale = isFlashSaleLive(product);
  const { from, varies } = priceRange(product);
  const soldOut = product.stock <= 0;

  // Hovering a card starts loading the product page's code and data, so the click is instant.
  const warmUp = useCallback(() => {
    pages.product.preload();
    prefetchProduct(product._id, { ifOlderThan: 60 });
  }, [prefetchProduct, product._id]);

  const onWishlist = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWish();
  };

  return (
    <div
      onMouseEnter={warmUp}
      onTouchStart={warmUp}
      className={`group bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col border ${flashSale ? "border-orange-200 ring-1 ring-orange-100 ring-inset" : "border-gray-100"} relative`}
    >
      <button
        onClick={onWishlist}
        aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
        aria-pressed={wishlisted}
        className={`absolute top-3 right-4 z-10 p-2 rounded-full shadow-sm backdrop-blur-md transition-all ${wishlisted ? "bg-red-50 text-red-500" : "bg-white/80 text-gray-400 hover:text-red-500 hover:bg-white"}`}
      >
        <Heart className={`h-4 w-4 ${wishlisted ? "fill-red-500" : ""}`} />
      </button>

      <div className="relative overflow-hidden h-52 bg-gray-50">
        <img loading="lazy" decoding="async" src={product.image} alt={product.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        {flashSale ? (
          <div className="absolute top-3 left-3 bg-orange-600 text-white text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-widest shadow-lg flex items-center gap-1">
            <Clock className="h-3 w-3" /> Lightning Deal
          </div>
        ) : product.discount > 0 && (
          <span className="absolute top-3 left-3 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-full">-{product.discount}%</span>
        )}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-all duration-300 flex items-center justify-center gap-3">
          <Link to={href} aria-label={`View ${product.name}`}
            className="opacity-0 group-hover:opacity-100 focus:opacity-100 bg-white text-gray-800 rounded-full p-2.5 shadow-lg hover:bg-primary-50 transition-all duration-300 translate-y-4 group-hover:translate-y-0">
            <Eye className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] font-bold text-primary-600 uppercase tracking-widest">{product.category}</span>
          {flashSale && <span className="text-[9px] font-black text-orange-600 uppercase">Ends Soon</span>}
        </div>
        <Link to={href}>
          <h3 className="text-sm font-semibold text-gray-900 hover:text-primary-700 transition-colors line-clamp-2 leading-tight mb-2">{product.name}</h3>
        </Link>

        <div className="flex items-center gap-1 mb-3">
          <Stars value={product.rating} className="h-3 w-3" filled="text-yellow-400 fill-yellow-400" />
          <span className="text-[10px] text-gray-400 ml-1 font-bold">({product.numReviews || 0})</span>
        </div>

        <div className="flex items-center justify-between mt-auto pt-2">
          <div>
            <div className="flex items-center gap-2">
              <span className={`text-lg font-black ${flashSale ? "text-orange-600" : "text-gray-900"}`}>{varies && !flashSale ? "From " : ""}{price(from)}</span>
              {flashSale && <span className="text-xs text-gray-400 line-through">{price(product.price)}</span>}
            </div>
            {catalog.showUnit && product.unit && <p className="text-[10px] text-gray-400 font-bold uppercase tracking-tighter">per {product.unit}</p>}
          </div>

          {hasOptions ? (
            <Link to={href}
              className="flex items-center gap-1.5 bg-primary-700 hover:bg-primary-600 text-white text-[10px] font-black uppercase tracking-widest px-4 py-2.5 rounded-xl transition-all shadow-sm">
              {soldOut ? "Sold out" : "Choose"}
            </Link>
          ) : cartLine ? (
            <QuantityStepper quantity={cartLine.quantity} onChange={changeQuantity} label={product.name} />
          ) : (
            <button onClick={add} disabled={soldOut}
              className={`disabled:bg-gray-300 flex items-center gap-1.5 ${flashSale ? "bg-orange-600 hover:bg-orange-700" : "bg-primary-700 hover:bg-primary-600"} text-white text-[10px] font-black uppercase tracking-widest px-4 py-2.5 rounded-xl transition-all shadow-sm active:scale-95`}>
              <ShoppingCart className="h-3.5 w-3.5" />
              {soldOut ? "Sold out" : "Add"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default memo(ProductCard);
