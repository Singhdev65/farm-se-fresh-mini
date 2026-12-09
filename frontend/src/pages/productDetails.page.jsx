import { useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { ShoppingCart, Truck, ShieldCheck, ChevronRight, Heart, Clock, BadgeCheck } from "lucide-react";
import { usePrice, useSite } from "../site/context";
import { useGetProductQuery } from "../api/catalogApi";
import Stars from "../components/ui/Stars";
import QuantityStepper from "../components/ui/QuantityStepper";
import CountdownTimer from "../features/product/CountdownTimer";
import ProductGallery from "../features/product/ProductGallery";
import VariantPicker from "../features/product/VariantPicker";
import ProductReviews from "../features/product/ProductReviews";
import RelatedProducts from "../features/product/RelatedProducts";
import useVariantSelection from "../features/product/useVariantSelection";
import useProductActions from "../features/product/useProductActions";
import { isFlashSaleLive } from "../features/product/pricing";

function ProductSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 animate-pulse" aria-busy="true">
      <div className="grid md:grid-cols-2 gap-12">
        <div className="h-96 bg-gray-200 rounded-3xl" />
        <div className="space-y-4">
          <div className="h-8 bg-gray-200 rounded w-3/4" />
          <div className="h-6 bg-gray-200 rounded w-1/3" />
          <div className="h-48 bg-gray-200 rounded" />
        </div>
      </div>
    </div>
  );
}

function ProductNotFound() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-24 text-center">
      <div className="text-6xl mb-4" aria-hidden="true">🔍</div>
      <h2 className="text-2xl font-display font-bold text-gray-700 mb-4">Product Not Found</h2>
      <Link to="/products" className="px-6 py-3 bg-primary-700 text-white rounded-full text-sm font-medium">Browse Products</Link>
    </div>
  );
}

function DetailsTable({ product }) {
  const rows = [...(product.brand ? [{ name: "Brand", value: product.brand }] : []), ...(product.attributes || [])];
  if (!rows.length) return null;
  return (
    <div className="mb-8">
      <h2 className="text-sm font-semibold text-gray-900 mb-2">Details</h2>
      <dl className="divide-y divide-gray-100 border border-gray-100 rounded-2xl overflow-hidden text-sm">
        {rows.map((a) => (
          <div key={a.name} className="grid grid-cols-3 gap-4 px-4 py-2.5 bg-white">
            <dt className="text-gray-500">{a.name}</dt>
            <dd className="col-span-2 text-gray-900">{a.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

// Full class names so Tailwind keeps them.
const COLS = { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-3" };

function Perks() {
  const site = useSite();
  const isPremium = useSelector((state) => state.auth.user?.isPremium);
  const premium = site.features.premiumMembership && isPremium;
  const speed = site.shipping.speeds[0];
  const perks = [
    { icon: Truck, label: premium ? "Free Premium Shipping" : speed?.label || "Delivery", sub: speed?.days || "", color: premium ? "text-amber-600" : "text-primary-700" },
    site.copy.perk2Title && { icon: BadgeCheck, label: site.copy.perk2Title, sub: site.copy.perk2Text || "", color: "text-primary-700" },
    site.copy.perk3Title && { icon: ShieldCheck, label: site.copy.perk3Title, sub: site.copy.perk3Text || "", color: "text-primary-700" },
  ].filter(Boolean);
  return (
    <div className={`grid ${COLS[perks.length]} gap-4 mb-8`}>
      {perks.map(({ icon: Icon, label, sub, color }) => (
        <div key={label} className="p-4 bg-gray-50 rounded-2xl border border-gray-100 text-center">
          <Icon className={`h-6 w-6 ${color} mx-auto mb-2`} aria-hidden="true" />
          <p className="text-[11px] font-bold text-gray-800 leading-tight">{label}</p>
          <p className="text-[9px] text-gray-400 mt-1 uppercase tracking-wider font-bold">{sub}</p>
        </div>
      ))}
    </div>
  );
}

function ProductInfo({ product }) {
  const price = usePrice();
  const site = useSite();
  const navigate = useNavigate();
  const v = useVariantSelection(product);
  const { cartLine, wishlisted, add, changeQuantity, toggleWish } = useProductActions(product, v.selectedVariant?._id);
  const flashSale = isFlashSaleLive(product);
  const canAdd = v.stock > 0 && (!v.hasOptions || v.selectedVariant);
  const inCart = (!v.hasOptions || v.selectedVariant) && cartLine;

  return (
    <div className="grid lg:grid-cols-2 gap-12 bg-white rounded-3xl shadow-sm border border-gray-100 p-8 mb-12">
      <ProductGallery key={product._id} product={product} image={v.selectedVariant?.image || product.image}>
        <button onClick={toggleWish} aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"} aria-pressed={wishlisted}
          className={`absolute top-4 right-4 p-3 rounded-full shadow-lg backdrop-blur-md transition-all ${wishlisted ? "bg-red-50 text-red-500" : "bg-white/80 text-gray-400 hover:text-red-500"}`}>
          <Heart className={`h-6 w-6 ${wishlisted ? "fill-red-500" : ""}`} />
        </button>
        {flashSale ? (
          <div className="absolute top-4 left-4 bg-orange-600 text-white text-[11px] font-black px-4 py-2 rounded-full shadow-xl flex items-center gap-2 animate-bounce">
            <Clock className="h-4 w-4" /> LIGHTNING DEAL
          </div>
        ) : product.discount > 0 && (
          <span className="absolute top-4 left-4 bg-red-500 text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-sm">SALE -{product.discount}%</span>
        )}
      </ProductGallery>

      <div className="flex flex-col">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-primary-600 uppercase tracking-[0.2em]">{product.category}</span>
          <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${v.stock > 0 ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
            {v.stock > 0 ? (v.stock <= 5 ? `Only ${v.stock} left` : "In stock") : "Out of stock"}
          </span>
        </div>
        <h1 className="text-4xl font-display font-bold text-gray-900 mb-3">{product.name}</h1>

        {product.numReviews > 0 ? (
          <div className="flex items-center gap-4 mb-4">
            <div className="flex items-center gap-1 bg-secondary-50 px-2 py-1 rounded-lg">
              <Stars value={product.rating} />
              <span className="text-sm font-bold text-secondary-700 ml-1">{(product.rating || 0).toFixed(1)}</span>
            </div>
            <span className="text-sm text-gray-400 border-l border-gray-200 pl-4 font-medium">{product.numReviews} {product.numReviews === 1 ? "rating" : "ratings"}</span>
          </div>
        ) : (
          <p className="text-sm text-gray-400 mb-4">No reviews yet</p>
        )}

        {flashSale && (
          <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 mb-6 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black text-orange-600 uppercase tracking-widest mb-1">Time Remaining</p>
              <div className="text-lg text-orange-900"><CountdownTimer endTime={product.flashSale.endTime} /></div>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-black text-orange-600 uppercase tracking-widest mb-1">Deal Price</p>
              <p className="text-2xl font-black text-orange-900">{price(v.price)}</p>
            </div>
          </div>
        )}

        <div className="flex items-baseline gap-2 mb-8">
          {v.showFrom && <span className="text-gray-400 text-xl font-medium">From</span>}
          <span className={`text-5xl font-display font-bold ${flashSale ? "text-orange-600" : "text-gray-900"}`}>{price(v.price)}</span>
          {site.catalog.showUnit && product.unit && <span className="text-gray-400 text-xl font-medium">/{product.unit}</span>}
          {flashSale && <span className="text-lg text-gray-400 line-through ml-2">{price(product.price)}</span>}
          {!flashSale && product.discount > 0 && (
            <span className="text-lg text-gray-400 line-through ml-2">{price(product.price / (1 - product.discount / 100))}</span>
          )}
        </div>

        <VariantPicker options={v.options} chosen={v.chosen} isAvailable={v.isAvailable} onChoose={v.choose} />

        <p className="text-gray-600 leading-relaxed mb-8 text-lg whitespace-pre-line">{product.description}</p>

        <DetailsTable product={product} />
        <Perks />

        <div className="mt-auto flex gap-4">
          {inCart ? (
            <>
              <QuantityStepper size="lg" quantity={inCart.quantity} onChange={changeQuantity} label={product.name} />
              <button onClick={() => navigate("/cart")} className="flex-1 bg-primary-800 hover:bg-primary-900 text-white font-bold rounded-2xl transition-all shadow-xl shadow-primary-100 flex items-center justify-center gap-3">
                <ShoppingCart className="h-5 w-5" /> Proceed to Cart
              </button>
            </>
          ) : (
            <button onClick={add} disabled={!canAdd}
              className={`flex-1 py-5 ${flashSale ? "bg-orange-600 hover:bg-orange-700" : "bg-primary-700 hover:bg-primary-600"} disabled:bg-gray-200 disabled:text-gray-400 text-white font-bold text-xl rounded-2xl transition-all shadow-xl flex items-center justify-center gap-4`}>
              <ShoppingCart className="h-6 w-6" />
              {v.hasOptions && !v.selectedVariant ? `Choose ${v.missing.join(" and ") || "an option"}` : v.stock > 0 ? "Add to Cart" : "Out of Stock"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ProductDetail() {
  const { id } = useParams();
  const { data: product, isLoading, isError } = useGetProductQuery(id);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  if (isLoading) return <ProductSkeleton />;
  if (isError || !product) return <ProductNotFound />;

  return (
    <div className="bg-gray-50 min-h-screen">
      <nav aria-label="Breadcrumb" className="bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-2 text-sm text-gray-500">
          <Link to="/" className="hover:text-primary-700 transition-colors">Home</Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <Link to="/products" className="hover:text-primary-700 transition-colors">Products</Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="text-gray-900 font-medium truncate" aria-current="page">{product.name}</span>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* key: a different product starts with no options chosen. */}
        <ProductInfo key={product._id} product={product} />
        <ProductReviews product={product} />
        <RelatedProducts category={product.category} excludeId={product._id} />
      </div>
    </div>
  );
}
