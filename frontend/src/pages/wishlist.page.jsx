import { Link, useNavigate } from "react-router-dom";
import { Heart, Trash2, ShoppingCart, ArrowRight, Star } from "lucide-react";
import { useSelector, useDispatch } from "react-redux";
import { toggleWishlist } from "../store/slices/wishlistSlice";
import { addToCart } from "../store/slices/cartSlice";
import toast from "react-hot-toast";
import { usePrice } from "../site/context";

export default function WishlistPage() {
  const price = usePrice();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items: wishlist } = useSelector((state) => state.wishlist);

  const handleAddToCart = async (product) => {
    // Products with sizes or colours need a choice first.
    if (product.variants?.length) return navigate(`/product/${product._id}`);
    const result = await dispatch(addToCart(product));
    if (addToCart.fulfilled.match(result)) toast.success(`${product.name} added to cart!`);
    else toast.error(result.payload || "Could not add to cart");
  };

  return (
    <div className="bg-gray-50 min-h-screen py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-display font-bold text-gray-900">Your Wishlist</h1>
            <p className="text-gray-500 mt-1">Items you've saved for later</p>
          </div>
          <div className="bg-white px-4 py-2 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-2">
            <Heart className="h-5 w-5 text-red-500 fill-red-500" />
            <span className="font-bold text-gray-900">{wishlist.length} Items</span>
          </div>
        </div>

        {wishlist.length === 0 ? (
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-20 text-center animate-fade-in">
            <div className="w-24 h-24 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6">
              <Heart className="h-12 w-12 text-red-200" />
            </div>
            <h2 className="text-2xl font-display font-bold text-gray-800">Your wishlist is empty</h2>
            <p className="text-gray-500 mt-2 mb-10 max-w-sm mx-auto">Found something you like? Tap the heart icon to save it here for later.</p>
            <Link to="/products" className="inline-flex items-center gap-2 px-10 py-4 bg-primary-700 text-white font-bold rounded-full hover:bg-primary-600 transition-all shadow-lg hover:shadow-primary-100">
              Browse Products <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {wishlist.map((product) => (
              <div key={product._id} className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden group hover:shadow-xl transition-all duration-500 animate-slide-up">
                <div className="relative aspect-square overflow-hidden bg-gray-50">
                  <img loading="lazy" decoding="async" src={product.image} alt={product.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                  <button onClick={() => dispatch(toggleWishlist(product))} className="absolute top-4 right-4 p-2.5 bg-white/90 backdrop-blur-md rounded-xl text-red-500 shadow-sm hover:bg-white hover:scale-110 transition-all">
                    <Trash2 className="h-5 w-5" />
                  </button>
                  {product.discount > 0 && <div className="absolute top-4 left-4 px-3 py-1 bg-secondary-500 text-white text-xs font-bold rounded-lg shadow-sm">-{product.discount}%</div>}
                </div>
                
                <div className="p-5">
                  <div className="flex items-center gap-1 mb-2">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className={`h-3 w-3 ${i < Math.round(product.rating || 0) ? "text-secondary-500 fill-secondary-500" : "text-gray-200"}`} />
                    ))}
                    <span className="text-[10px] text-gray-400 font-bold ml-1">({product.numReviews || 0})</span>
                  </div>
                  <Link to={`/product/${product._id}`} className="block font-bold text-gray-900 group-hover:text-primary-700 transition-colors truncate">{product.name}</Link>
                  <p className="text-xs text-gray-400 mt-0.5">{product.category}</p>
                  
                  <div className="mt-4 flex items-center justify-between">
                    <div>
                      <span className="text-lg font-black text-gray-900">{price(product.price)}</span>
                      <span className="text-xs text-gray-400 ml-1">/ {product.unit}</span>
                    </div>
                    <button onClick={() => handleAddToCart(product)} className="p-3 bg-primary-700 text-white rounded-2xl hover:bg-primary-600 active:scale-95 transition-all shadow-md">
                      <ShoppingCart className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
