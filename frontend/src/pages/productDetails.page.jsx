import { useParams, useNavigate, Link } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { fetchProductById, fetchRelatedProducts, submitProductReview, clearProduct } from "../store/slices/productSlice";
import { addToCart, updateQuantity, lineKey, priceFor } from "../store/slices/cartSlice";
import { toggleWishlist } from "../store/slices/wishlistSlice";
import { useEffect, useState } from "react";
import ProductCard from "../components/product";
import { Star, Plus, Minus, ShoppingCart, ArrowLeft, Truck, ShieldCheck, ChevronRight, Heart, MessageSquare, Send, Clock, BadgeCheck, Image as ImageIcon, Video, StarHalf } from "lucide-react";
import toast from "react-hot-toast";
import { usePrice, useSite } from "../site/context";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

const CountdownTimer = ({ endTime }) => {
  const [timeLeft, setTimeLeft] = useState("");

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date().getTime();
      const distance = new Date(endTime).getTime() - now;
      if (distance < 0) {
        setTimeLeft("EXPIRED");
        clearInterval(timer);
        return;
      }
      const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((distance % (1000 * 60)) / 1000);
      setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
    }, 1000);
    return () => clearInterval(timer);
  }, [endTime]);

  return <span className="font-mono font-black">{timeLeft}</span>;
};

export default function ProductDetail() {
  const price = usePrice();
  const site = useSite();
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  
  const { user } = useSelector((state) => state.auth);
  const premium = site.features.premiumMembership && user?.isPremium;
  const defaultSpeed = site.shipping.speeds[0];
  const { currentProduct: product, relatedProducts: related, loading, submittingReview } = useSelector((state) => state.product);
  const { items: cartItems } = useSelector((state) => state.cart);
  const { items: wishlist } = useSelector((state) => state.wishlist);
  
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: "", media: [] });
  const [mediaInput, setMediaInput] = useState("");
  const [activeImage, setActiveImage] = useState(null);
  // Chosen option values, e.g. { Size: "8", Colour: "Black" }.
  const [selection, setSelection] = useState({});

  useEffect(() => {
    dispatch(fetchProductById(id));
    setActiveImage(null);
    setSelection({});
    window.scrollTo(0, 0);
    return () => {
      dispatch(clearProduct());
    };
  }, [dispatch, id]);

  useEffect(() => {
    if (product?.category) {
      dispatch(fetchRelatedProducts({ category: product.category, currentId: id }));
    }
  }, [dispatch, product?.category, id]);

  const options = product?.options || [];
  const variants = product?.variants || [];
  const hasOptions = variants.length > 0;
  // Options with a single value count as chosen.
  const chosen = (name) => selection[name] ?? options.find((o) => o.name === name && o.values.length === 1)?.values[0];
  const selectedVariant = hasOptions ? variants.find((v) => v.options.every((val, i) => chosen(options[i].name) === val)) : null;
  const missing = options.filter((o) => !chosen(o.name)).map((o) => o.name.toLowerCase());
  // Is there stock for this value, given what else is chosen?
  const valueAvailable = (index, value) =>
    variants.some((v) => v.stock > 0 && v.options[index] === value && v.options.every((val, i) => i === index || !chosen(options[i].name) || chosen(options[i].name) === val));
  const stock = hasOptions ? (selectedVariant ? selectedVariant.stock : product?.stock) : product?.stock;

  const inCart = (!hasOptions || selectedVariant) && cartItems.find((item) => item.key === lineKey(product?._id, selectedVariant?._id));
  const isWishlisted = wishlist.some((p) => p._id === product?._id);
  const isFlashSale = product?.flashSale?.isActive && new Date() < new Date(product?.flashSale?.endTime);
  const variantPrices = variants.map((v) => priceFor(product, v));
  const displayPrice = product ? (selectedVariant || !hasOptions ? priceFor(product, selectedVariant) : Math.min(...variantPrices)) : 0;
  const showFrom = hasOptions && !selectedVariant && new Set(variantPrices).size > 1;

  const add = async () => {
    if (!user) { navigate("/login"); toast.error("Please login first"); return; }
    const result = await dispatch(addToCart({ product, variantId: selectedVariant?._id }));
    if (addToCart.fulfilled.match(result)) toast.success("Added to cart");
    else toast.error(result.payload || "Could not add to cart");
  };

  const handleWishlist = async () => {
    if (!user) { navigate("/login"); toast.error("Please login first"); return; }
    const resultAction = await dispatch(toggleWishlist(product));
    if (toggleWishlist.fulfilled.match(resultAction)) {
      toast.success(isWishlisted ? "Removed from wishlist" : "Added to wishlist");
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!user) return toast.error("Please login to review");
    const resultAction = await dispatch(submitProductReview({ id, reviewData: reviewForm }));
    if (submitProductReview.fulfilled.match(resultAction)) {
      toast.success("Review submitted!");
      setReviewForm({ rating: 5, comment: "", media: [] });
    } else {
      toast.error(resultAction.payload);
    }
  };

  const addMedia = () => {
    if (!mediaInput) return;
    setReviewForm({ ...reviewForm, media: [...reviewForm.media, mediaInput] });
    setMediaInput("");
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 animate-pulse">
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

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-24 text-center">
        <div className="text-6xl mb-4">🔍</div>
        <h2 className="text-2xl font-display font-bold text-gray-700 mb-4">Product Not Found</h2>
        <Link to="/products" className="px-6 py-3 bg-primary-700 text-white rounded-full text-sm font-medium">Browse Products</Link>
      </div>
    );
  }

  const starStats = [5, 4, 3, 2, 1].map(s => ({
    stars: s,
    count: product.reviews?.filter(r => r.rating === s).length || 0,
    percent: product.reviews?.length ? (product.reviews.filter(r => r.rating === s).length / product.reviews.length) * 100 : 0
  }));

  return (
    <div className="bg-gray-50 min-h-screen">
      {/* Breadcrumb */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-2 text-sm text-gray-500">
          <Link to="/" className="hover:text-primary-700 transition-colors">Home</Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link to="/products" className="hover:text-primary-700 transition-colors">Products</Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="text-gray-900 font-medium truncate">{product.name}</span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid lg:grid-cols-2 gap-12 bg-white rounded-3xl shadow-sm border border-gray-100 p-8 mb-12">
          {/* Image Section */}
          <div className="relative group">
            <div className="aspect-square rounded-2xl overflow-hidden bg-gray-50 border border-gray-100">
              <img src={activeImage || selectedVariant?.image || product.image} alt={product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
            </div>
            {product.images?.length > 0 && (
              <div className="flex gap-3 mt-4 overflow-x-auto">
                {[product.image, ...product.images].filter(Boolean).map((src) => (
                  <button key={src} onClick={() => setActiveImage(src)}
                    className={`w-20 h-20 shrink-0 rounded-xl overflow-hidden border-2 ${(activeImage || product.image) === src ? "border-primary-600" : "border-transparent"}`}>
                    <img loading="lazy" decoding="async" src={src} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
            <button onClick={handleWishlist} 
              className={`absolute top-4 right-4 p-3 rounded-full shadow-lg backdrop-blur-md transition-all ${isWishlisted ? "bg-red-50 text-red-500" : "bg-white/80 text-gray-400 hover:text-red-500"}`}>
              <Heart className={`h-6 w-6 ${isWishlisted ? "fill-red-500" : ""}`} />
            </button>
            {isFlashSale ? (
              <div className="absolute top-4 left-4 bg-orange-600 text-white text-[11px] font-black px-4 py-2 rounded-full shadow-xl flex items-center gap-2 animate-bounce">
                <Clock className="h-4 w-4" /> LIGHTNING DEAL
              </div>
            ) : product.discount > 0 && (
              <span className="absolute top-4 left-4 bg-red-500 text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-sm">SALE -{product.discount}%</span>
            )}
          </div>

          {/* Info Section */}
          <div className="flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-primary-600 uppercase tracking-[0.2em]">{product.category}</span>
              <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${stock > 0 ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                {stock > 0 ? (stock <= 5 ? `Only ${stock} left` : "In stock") : "Out of stock"}
              </span>
            </div>
            <h1 className="text-4xl font-display font-bold text-gray-900 mb-3">{product.name}</h1>

            {product.numReviews > 0 ? (
            <div className="flex items-center gap-4 mb-4">
              <div className="flex items-center gap-1 bg-secondary-50 px-2 py-1 rounded-lg">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className={`h-4 w-4 ${i < Math.round(product.rating) ? "fill-secondary-500 text-secondary-500" : "fill-gray-200 text-gray-200"}`} />
                ))}
                <span className="text-sm font-bold text-secondary-700 ml-1">{(product.rating || 0).toFixed(1)}</span>
              </div>
              <span className="text-sm text-gray-400 border-l border-gray-200 pl-4 font-medium">{product.numReviews} {product.numReviews === 1 ? "rating" : "ratings"}</span>
            </div>
            ) : (
              <p className="text-sm text-gray-400 mb-4">No reviews yet</p>
            )}

            {isFlashSale && (
              <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 mb-6 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black text-orange-600 uppercase tracking-widest mb-1">Time Remaining</p>
                  <div className="text-lg text-orange-900"><CountdownTimer endTime={product.flashSale.endTime} /></div>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-black text-orange-600 uppercase tracking-widest mb-1">Deal Price</p>
                  <p className="text-2xl font-black text-orange-900">{price(displayPrice)}</p>
                </div>
              </div>
            )}

            <div className="flex items-baseline gap-2 mb-8">
              {showFrom && <span className="text-gray-400 text-xl font-medium">From</span>}
              <span className={`text-5xl font-display font-bold ${isFlashSale ? "text-orange-600" : "text-gray-900"}`}>{price(displayPrice)}</span>
              {site.catalog.showUnit && product.unit && <span className="text-gray-400 text-xl font-medium">/{product.unit}</span>}
              {isFlashSale && <span className="text-lg text-gray-400 line-through ml-2">{price(product.price)}</span>}
              {!isFlashSale && product.discount > 0 && (
                <span className="text-lg text-gray-400 line-through ml-2">{price((product.price / (1 - product.discount/100)))}</span>
              )}
            </div>

            {options.map((o, index) => (
              <div key={o.name} className="mb-5">
                <p className="text-sm font-semibold text-gray-700 mb-2">
                  {o.name}{chosen(o.name) ? <span className="font-normal text-gray-500">: {chosen(o.name)}</span> : null}
                </p>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={o.name}>
                  {o.values.map((value) => {
                    const active = chosen(o.name) === value;
                    const available = valueAvailable(index, value);
                    return (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => { setSelection((sel) => ({ ...sel, [o.name]: value })); setActiveImage(null); }}
                        className={`min-w-[3rem] px-4 py-2 rounded-xl border-2 text-sm font-semibold transition-all ${active ? "border-primary-700 bg-primary-50 text-primary-800" : "border-gray-200 text-gray-700 hover:border-gray-300"} ${available ? "" : "opacity-40 line-through"}`}
                      >
                        {value}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            <p className="text-gray-600 leading-relaxed mb-8 text-lg whitespace-pre-line">
              {product.description}
            </p>

            {(product.brand || product.attributes?.length > 0) && (
              <div className="mb-8">
                <h2 className="text-sm font-semibold text-gray-900 mb-2">Details</h2>
                <dl className="divide-y divide-gray-100 border border-gray-100 rounded-2xl overflow-hidden text-sm">
                  {[...(product.brand ? [{ name: "Brand", value: product.brand }] : []), ...(product.attributes || [])].map((a) => (
                    <div key={a.name} className="grid grid-cols-3 gap-4 px-4 py-2.5 bg-white">
                      <dt className="text-gray-500">{a.name}</dt>
                      <dd className="col-span-2 text-gray-900">{a.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            <div className="grid grid-cols-3 gap-4 mb-8">
              {[
                { icon: Truck, label: premium ? "Free Premium Shipping" : defaultSpeed?.label || "Delivery", sub: defaultSpeed?.days || "", color: premium ? "text-amber-600" : "text-primary-700" },
                site.copy.perk2Title && { icon: BadgeCheck, label: site.copy.perk2Title, sub: site.copy.perk2Text || "", color: "text-primary-700" },
                { icon: ShieldCheck, label: "Verified Review", sub: "Real Buyers", color: "text-primary-700" },
              ].filter(Boolean).map(({ icon: Icon, label, sub, color }) => (
                <div key={label} className="p-4 bg-gray-50 rounded-2xl border border-gray-100 text-center">
                  <Icon className={`h-6 w-6 ${color} mx-auto mb-2`} />
                  <p className="text-[11px] font-bold text-gray-800 leading-tight">{label}</p>
                  <p className="text-[9px] text-gray-400 mt-1 uppercase tracking-wider font-bold">{sub}</p>
                </div>
              ))}
            </div>

            <div className="mt-auto flex gap-4">
              {inCart ? (
                <>
                  <div className="flex items-center gap-4 bg-primary-50 rounded-2xl px-6 py-2 border border-primary-100">
                    <button onClick={() => dispatch(updateQuantity({ key: inCart.key, amount: -1 }))} className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center hover:bg-white active:scale-90 transition-all">
                      <Minus className="h-5 w-5 text-primary-700" />
                    </button>
                    <span className="text-2xl font-display font-bold text-primary-700 min-w-[40px] text-center">{inCart.quantity}</span>
                    <button onClick={() => dispatch(updateQuantity({ key: inCart.key, amount: 1 }))} className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center hover:bg-white active:scale-90 transition-all">
                      <Plus className="h-5 w-5 text-primary-700" />
                    </button>
                  </div>
                  <button onClick={() => navigate("/cart")} className="flex-1 bg-primary-800 hover:bg-primary-900 text-white font-bold rounded-2xl transition-all shadow-xl shadow-primary-100 flex items-center justify-center gap-3">
                    <ShoppingCart className="h-5 w-5" /> Proceed to Cart
                  </button>
                </>
              ) : (
                <button onClick={add} disabled={stock <= 0 || (hasOptions && !selectedVariant)}
                  className={`flex-1 py-5 ${isFlashSale ? "bg-orange-600 hover:bg-orange-700" : "bg-primary-700 hover:bg-primary-600"} disabled:bg-gray-200 disabled:text-gray-400 text-white font-bold text-xl rounded-2xl transition-all shadow-xl flex items-center justify-center gap-4`}>
                  <ShoppingCart className="h-6 w-6" /> {hasOptions && !selectedVariant ? `Choose ${missing.join(" and ") || "an option"}` : stock > 0 ? "Add to Cart" : "Out of Stock"}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Reviews Section */}
        <div className="grid lg:grid-cols-3 gap-12 mb-16">
          <div className="lg:col-span-1 space-y-8">
            <h2 className="text-2xl font-display font-bold text-gray-900">Customer Reviews</h2>
            <div className="bg-white rounded-3xl border border-gray-100 p-8 shadow-sm">
              <div className="flex items-center gap-4 mb-6">
                <span className="text-5xl font-black text-gray-900">{product.rating.toFixed(1)}</span>
                <div>
                  <div className="flex gap-0.5">
                    {[...Array(5)].map((_, i) => <Star key={i} className={`h-4 w-4 ${i < Math.round(product.rating) ? "fill-secondary-500 text-secondary-500" : "fill-gray-200 text-gray-200"}`} />)}
                  </div>
                  <p className="text-xs font-bold text-gray-400 mt-1 uppercase tracking-wider">{product.numReviews} Total Reviews</p>
                </div>
              </div>
              <div className="space-y-3">
                {starStats.map((s) => (
                  <div key={s.stars} className="flex items-center gap-4 text-sm font-medium">
                    <span className="w-12 text-gray-600 font-bold">{s.stars} Star</span>
                    <div className="flex-1 h-3 bg-gray-50 rounded-full overflow-hidden border border-gray-100">
                      <div className="h-full bg-secondary-500 transition-all duration-1000" style={{ width: `${s.percent}%` }} />
                    </div>
                    <span className="w-8 text-right text-gray-400 font-bold">{Math.round(s.percent)}%</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Write a Review */}
            <div className="bg-primary-900 rounded-3xl p-8 text-white shadow-xl shadow-primary-200">
              <h3 className="text-xl font-bold mb-1">Customer Feedback</h3>
              <p className="text-primary-200 text-xs mb-6">Share photos and your thoughts on this product</p>
              <form onSubmit={submitReview} className="space-y-4">
                <div>
                  <label className="block text-[9px] font-bold uppercase tracking-widest text-primary-300 mb-2">Stars</label>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button key={s} type="button" onClick={() => setReviewForm({ ...reviewForm, rating: s })}
                        className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${reviewForm.rating >= s ? "bg-secondary-500 text-white" : "bg-white/10 text-white/40 hover:bg-white/20"}`}>
                        <Star className={`h-5 w-5 ${reviewForm.rating >= s ? "fill-white" : ""}`} />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[9px] font-bold uppercase tracking-widest text-primary-300 mb-2">Comment</label>
                  <textarea placeholder={site.copy.reviewPlaceholder || "What did you think of this product?"} rows={3} required value={reviewForm.comment} onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                    className="w-full bg-white/10 border border-white/20 rounded-2xl p-4 text-sm focus:bg-white focus:text-gray-900 focus:outline-none placeholder:text-primary-400 transition-all resize-none" />
                </div>
                <div>
                  <label className="block text-[9px] font-bold uppercase tracking-widest text-primary-300 mb-2">Add Media URL</label>
                  <div className="flex gap-2">
                    <input placeholder="Image/Video Link" value={mediaInput} onChange={e => setMediaInput(e.target.value)}
                      className="flex-1 bg-white/10 border border-white/20 rounded-xl px-4 py-2 text-xs focus:bg-white/20 outline-none" />
                    <button type="button" onClick={addMedia} className="p-2 bg-white/20 rounded-xl hover:bg-white/30"><Plus className="h-4 w-4" /></button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {reviewForm.media.map((m, i) => (
                      <div key={i} className="relative w-12 h-12 rounded-lg overflow-hidden border border-white/20 bg-white/5">
                        <img loading="lazy" decoding="async" src={m} className="w-full h-full object-cover" />
                        <button type="button" onClick={() => setReviewForm({...reviewForm, media: reviewForm.media.filter((_, idx)=> idx!==i)})}
                          className="absolute -top-1 -right-1 bg-red-500 rounded-full w-4 h-4 flex items-center justify-center text-[8px]">×</button>
                      </div>
                    ))}
                  </div>
                </div>
                <button type="submit" disabled={submittingReview} className="w-full py-3.5 bg-white text-primary-900 font-bold rounded-xl flex items-center justify-center gap-2 hover:bg-secondary-500 hover:text-white transition-all shadow-lg active:scale-95">
                  {submittingReview ? "Planting Review..." : <><Send className="h-4 w-4" /> Finalize Review</>}
                </button>
              </form>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-6">
            <h2 className="text-2xl font-display font-bold text-gray-900">Verified Testimonials</h2>
            {product.reviews?.length === 0 ? (
              <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center text-gray-400 italic">No reviews yet. Be the first to share your experience!</div>
            ) : (
              <div className="space-y-6">
                {product.reviews.map((rev, i) => (
                  <div key={i} className="bg-white rounded-3xl border border-gray-100 p-8 shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between mb-6">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-full bg-primary-50 flex items-center justify-center text-primary-700 font-bold overflow-hidden ring-2 ring-primary-50">
                          {rev.user?.profilePicture ? <img loading="lazy" decoding="async" src={rev.user.profilePicture.startsWith("http") ? rev.user.profilePicture : `${API_BASE}${rev.user.profilePicture}`} className="w-full h-full object-cover" /> : rev.user?.name?.[0]?.toUpperCase() || "U"}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                            {rev.user?.name || "Anonymous"}
                            {rev.isVerifiedPurchase && <BadgeCheck className="h-4 w-4 text-blue-500 fill-blue-50" />}
                          </p>
                          <div className="flex items-center gap-2">
                             <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">{new Date(rev.createdAt).toLocaleDateString(site.currency.locale, { month: "short", day: "numeric", year: "numeric" })}</p>
                             {rev.isVerifiedPurchase && <span className="text-[9px] font-black text-blue-600 uppercase tracking-tighter">Verified Purchase</span>}
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-0.5">
                        {[...Array(5)].map((_, j) => <Star key={j} className={`h-3.5 w-3.5 ${j < rev.rating ? "fill-secondary-500 text-secondary-500" : "fill-gray-200 text-gray-200"}`} />)}
                      </div>
                    </div>
                    <p className="text-gray-600 text-base leading-relaxed mb-6 italic">"{rev.comment}"</p>
                    
                    {rev.media?.length > 0 && (
                      <div className="flex flex-wrap gap-3 mt-4">
                        {rev.media.map((m, idx) => (
                          <div key={idx} className="group relative w-24 h-24 rounded-2xl overflow-hidden border border-gray-100 shadow-sm transition-transform hover:scale-110 cursor-zoom-in">
                            <img loading="lazy" decoding="async" src={m} className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/5 group-hover:bg-transparent" />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="border-t border-gray-100 pt-16">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-3xl font-display font-bold text-gray-900">Similar Products</h2>
              <Link to="/products" className="text-primary-700 font-bold text-sm hover:underline flex items-center gap-1">View all <ChevronRight className="h-4 w-4" /></Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {related.map((p) => <ProductCard key={p._id} product={p} />)}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
