import { Link, useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { addToCart, updateQuantity, lineKey } from "../../store/slices/cartSlice";
import { toggleWishlist } from "../../store/slices/wishlistSlice";
import { Star, ShoppingCart, Plus, Minus, Eye, Heart, Clock } from "lucide-react";
import toast from "react-hot-toast";
import { usePrice, useSite } from "../../site/context";

export default function ProductCard({ product }) {
  const price = usePrice();
  const site = useSite();
  const dispatch = useDispatch();
  const { items: cartItems } = useSelector((state) => state.cart);
  const { items: wishlist } = useSelector((state) => state.wishlist);
  const { user } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  
  const hasOptions = product.variants?.length > 0;
  const inCart = !hasOptions && cartItems.find((item) => item.key === lineKey(product._id, null));
  const isWishlisted = wishlist.some((p) => p._id === product._id);
  const stars = Math.round(product.rating || 0);

  const isFlashSale = product.flashSale?.isActive && new Date() < new Date(product.flashSale.endTime);
  // Products with options show their lowest price ("from").
  const variantPrices = hasOptions ? product.variants.map((v) => (typeof v.price === "number" ? v.price : product.price)) : [];
  const fromPrice = hasOptions ? Math.min(...variantPrices) : product.price;
  const pricesVary = hasOptions && new Set(variantPrices).size > 1;
  const displayPrice = isFlashSale ? product.flashSale.discountPrice : fromPrice;
  const soldOut = product.stock <= 0;

  const add = async () => {
    if (!user) {
      toast.error("Please login to add items");
      navigate("/login");
      return;
    }
    const result = await dispatch(addToCart(product));
    if (addToCart.fulfilled.match(result)) toast.success("Added to cart");
    else toast.error(result.payload || "Could not add to cart");
  };

  const handleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      toast.error("Please login to use wishlist");
      navigate("/login");
      return;
    }
    const resultAction = await dispatch(toggleWishlist(product));
    if (toggleWishlist.fulfilled.match(resultAction)) {
      toast.success(isWishlisted ? "Removed from wishlist" : "Added to wishlist");
    }
  };

  return (
    <div className={`group bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col border ${isFlashSale ? "border-orange-200 ring-1 ring-orange-100 ring-inset" : "border-gray-100"} relative`}>
      <button onClick={handleWishlist} 
        className={`absolute top-3 right-4 z-10 p-2 rounded-full shadow-sm backdrop-blur-md transition-all ${isWishlisted ? "bg-red-50 text-red-500" : "bg-white/80 text-gray-400 hover:text-red-500 hover:bg-white"}`}>
        <Heart className={`h-4 w-4 ${isWishlisted ? "fill-red-500" : ""}`} />
      </button>

      {/* Image */}
      <div className="relative overflow-hidden h-52 bg-gray-50">
        <img loading="lazy" decoding="async"
          src={product.image}
          alt={product.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        {isFlashSale ? (
          <div className="absolute top-3 left-3 bg-orange-600 text-white text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-widest shadow-lg flex items-center gap-1">
            <Clock className="h-3 w-3" /> Lightning Deal
          </div>
        ) : product.discount > 0 && (
          <span className="absolute top-3 left-3 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-full">
            -{product.discount}%
          </span>
        )}
        {/* Quick view overlay */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-all duration-300 flex items-center justify-center gap-3">
          <button
            onClick={() => navigate(`/product/${product._id}`)}
            className="opacity-0 group-hover:opacity-100 bg-white text-gray-800 rounded-full p-2.5 shadow-lg hover:bg-primary-50 transition-all duration-300 translate-y-4 group-hover:translate-y-0"
          >
            <Eye className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] font-bold text-primary-600 uppercase tracking-widest">
            {product.category}
          </span>
          {isFlashSale && <span className="text-[9px] font-black text-orange-600 uppercase">Ends Soon</span>}
        </div>
        <Link to={`/product/${product._id}`}>
          <h3 className="text-sm font-semibold text-gray-900 hover:text-primary-700 transition-colors line-clamp-2 leading-tight mb-2">
            {product.name}
          </h3>
        </Link>

        {/* Rating */}
        <div className="flex items-center gap-1 mb-3">
          {[...Array(5)].map((_, i) => (
            <Star
              key={i}
              className={`h-3 w-3 ${i < stars ? "text-yellow-400 fill-yellow-400" : "text-gray-200 fill-gray-200"}`}
            />
          ))}
          <span className="text-[10px] text-gray-400 ml-1 font-bold">({product.numReviews || 0})</span>
        </div>

        <div className="flex items-center justify-between mt-auto pt-2">
          <div>
            <div className="flex items-center gap-2">
              <span className={`text-lg font-black ${isFlashSale ? "text-orange-600" : "text-gray-900"}`}>{pricesVary && !isFlashSale ? "From " : ""}{price(displayPrice)}</span>
              {isFlashSale && <span className="text-xs text-gray-400 line-through">{price(product.price)}</span>}
            </div>
            {site.catalog.showUnit && product.unit && <p className="text-[10px] text-gray-400 font-bold uppercase tracking-tighter">per {product.unit}</p>}
          </div>

          {hasOptions ? (
            <Link
              to={`/product/${product._id}`}
              className="flex items-center gap-1.5 bg-primary-700 hover:bg-primary-600 text-white text-[10px] font-black uppercase tracking-widest px-4 py-2.5 rounded-xl transition-all shadow-sm"
            >
              {soldOut ? "Sold out" : "Choose"}
            </Link>
          ) : inCart ? (
            <div className="flex items-center gap-2 bg-primary-50 rounded-full px-2 py-1">
              <button
                onClick={() => dispatch(updateQuantity({ key: inCart.key, amount: -1 }))}
                className="w-6 h-6 rounded-full bg-white shadow-sm flex items-center justify-center hover:bg-primary-100 transition-colors"
              >
                <Minus className="h-2.5 w-2.5 text-primary-700" />
              </button>
              <span className="text-xs font-bold text-primary-700 min-w-[14px] text-center">{inCart.quantity}</span>
              <button
                onClick={() => dispatch(updateQuantity({ key: inCart.key, amount: 1 }))}
                className="w-6 h-6 rounded-full bg-white shadow-sm flex items-center justify-center hover:bg-primary-100 transition-colors"
              >
                <Plus className="h-2.5 w-2.5 text-primary-700" />
              </button>
            </div>
          ) : (
            <button
              onClick={add}
              disabled={soldOut}
              className={`disabled:bg-gray-300 flex items-center gap-1.5 ${isFlashSale ? "bg-orange-600 hover:bg-orange-700" : "bg-primary-700 hover:bg-primary-600"} text-white text-[10px] font-black uppercase tracking-widest px-4 py-2.5 rounded-xl transition-all shadow-sm active:scale-95`}
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              {soldOut ? "Sold out" : "Add"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

