import { Link, useNavigate } from "react-router-dom";
import ProductCard from "../features/product/ProductCard";
import { useGetProductsQuery } from "../api/catalogApi";
import { ArrowRight, BadgeCheck, ShieldCheck, Truck, Star, ChevronRight } from "lucide-react";
import { useSite, usePrice } from "../site/context";
import useCategories from "../site/useCategories";

// Card colours for category tiles, used in turn.
const TILE_COLORS = [
  { color: "from-green-100 to-emerald-50", border: "border-green-200" },
  { color: "from-red-100 to-orange-50", border: "border-red-200" },
  { color: "from-blue-100 to-sky-50", border: "border-blue-200" },
  { color: "from-yellow-100 to-amber-50", border: "border-yellow-200" },
];

const NO_PRODUCTS = [];

/** Four products from one category, fetched (and cached) on their own. */
function CategoryShelf({ category }) {
  const { data: items = NO_PRODUCTS } = useGetProductsQuery({ category, limit: 4 });
  if (!items.length) return null;
  return (
    <section className="py-16 bg-gray-50 odd:bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl font-display font-bold text-gray-900">{category}</h2>
          <Link to={`/products?category=${encodeURIComponent(category)}`} className="flex items-center gap-1 text-sm text-primary-700 font-medium hover:gap-2 transition-all">
            See All {category} <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {items.map((p) => <ProductCard key={p._id} product={p} />)}
        </div>
      </div>
    </section>
  );
}

const Home = () => {
  // Only the eight newest products are shown, so only those are downloaded (and cached).
  const { data: products = NO_PRODUCTS, isLoading: loading } = useGetProductsQuery({ limit: 8 });
  const navigate = useNavigate();
  const site = useSite();
  const price = usePrice();
  const { copy } = site;
  const catalogCategories = useCategories();

  const featuredProducts = products;
  // Shelves for the first two categories that have products.
  const categories = catalogCategories.length
    ? catalogCategories.filter((c) => c.productCount > 0).map((c) => c.name)
    : [...new Set(products.map((p) => p.category))];
  // Configured categories first, then the managed category list, then whatever products have.
  const tiles = (site.featuredCategories.length
    ? site.featuredCategories
    : catalogCategories.length
      ? catalogCategories
      : categories.map((name) => ({ name })))
    .slice(0, 4)
    .map((c, i) => ({ ...c, ...TILE_COLORS[i % TILE_COLORS.length] }));

  const threshold = site.shipping.freeShippingThreshold;
  const perks = [
    threshold !== null
      ? { icon: Truck, title: "Free Delivery", desc: `On orders above ${price(threshold)}`, color: "text-blue-600 bg-blue-50" }
      : { icon: Truck, title: "Fast Delivery", desc: site.shipping.deliveryEstimate || "To your door", color: "text-blue-600 bg-blue-50" },
    copy.perk2Title && { icon: BadgeCheck, title: copy.perk2Title, desc: copy.perk2Text, color: "text-green-600 bg-green-50" },
    copy.perk3Title && { icon: ShieldCheck, title: copy.perk3Title, desc: copy.perk3Text, color: "text-purple-600 bg-purple-50" },
  ].filter(Boolean);

  return (
    <div className="animate-fade-in">
      {/* HERO SECTION */}
      <section className="relative bg-gradient-to-br from-primary-900 via-primary-800 to-primary-700 text-white overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-10 left-10 w-64 h-64 bg-white rounded-full blur-3xl" />
          <div className="absolute bottom-10 right-10 w-96 h-96 bg-primary-300 rounded-full blur-3xl" />
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 flex flex-col lg:flex-row items-center gap-12">
          <div className="flex-1 text-center lg:text-left animate-slide-up">
            <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full px-4 py-2 text-sm font-medium mb-6">
              <span className="w-2 h-2 rounded-full bg-secondary-500 animate-pulse" />
              {copy.heroBadge || site.tagline}
            </div>
            <h1 className="text-5xl lg:text-6xl font-display font-extrabold mb-6 leading-tight text-white">
              {copy.heroTitle || site.name} <br />
              {copy.heroHighlight && <><span className="text-secondary-400">{copy.heroHighlight}</span> <br /></>}
              {copy.heroTitleEnd}
            </h1>
            <p className="text-primary-100 text-lg mb-8 max-w-md mx-auto lg:mx-0">
              {copy.heroSubtitle || site.description}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start">
              <button
                onClick={() => navigate("/products")}
                className="px-8 py-4 bg-secondary-500 hover:bg-secondary-600 text-white font-semibold rounded-full flex items-center justify-center gap-2 transition-all shadow-lg hover:shadow-secondary-500/30 hover:scale-105 duration-200"
              >
                Shop Now <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => navigate("/products")}
                className="px-8 py-4 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold rounded-full transition-all duration-200"
              >
                Browse Categories
              </button>
            </div>
            {copy.socialProof && <div className="flex items-center gap-6 mt-10 justify-center lg:justify-start">
              <div className="flex -space-x-2">
                {["A","B","C","D"].map((l,i) => (
                  <div key={i} className="w-8 h-8 rounded-full bg-primary-600 border-2 border-primary-700 flex items-center justify-center text-xs font-bold">{l}</div>
                ))}
              </div>
              <div>
                <div className="flex items-center gap-1">{[...Array(5)].map((_, i) => <Star key={i} className="h-4 w-4 fill-secondary-400 text-secondary-400" />)}</div>
                <p className="text-primary-200 text-xs mt-0.5">{copy.socialProof}</p>
              </div>
            </div>}
          </div>
          <div className="flex-1 relative hidden lg:grid grid-cols-2 gap-4 max-w-sm">
            {site.heroImages.map((src, i) => (
              <div key={i} className={`rounded-2xl overflow-hidden shadow-2xl ${i === 1 ? "mt-6" : ""}`}>
                <img src={src} alt="" decoding="async" className="w-full h-40 object-cover" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PERKS BAR */}
      <section className="bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {perks.map(({ icon: Icon, title, desc, color }) => (
              <div key={title} className="flex items-center gap-4 p-4 rounded-2xl hover:bg-gray-50 transition-colors">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <p className="font-semibold text-gray-900 text-sm">{title}</p>
                  <p className="text-gray-500 text-xs">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="py-16 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-10">
            <div>
              <p className="text-primary-700 font-semibold text-sm uppercase tracking-wider mb-1">Explore</p>
              <h2 className="text-3xl font-display font-bold text-gray-900">Shop by Category</h2>
            </div>
            <Link to="/products" className="hidden sm:flex items-center gap-1 text-sm text-primary-700 font-medium hover:gap-2 transition-all">
              View All <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {tiles.map(({ name, emoji, color, border }) => (
              <Link
                key={name}
                to={`/products?category=${encodeURIComponent(name)}`}
                className={`group p-6 rounded-2xl bg-gradient-to-br ${color} border ${border} hover:shadow-lg transition-all duration-300 hover:-translate-y-1 text-center`}
              >
                {emoji && <div className="text-5xl mb-3 group-hover:scale-110 transition-transform duration-300">{emoji}</div>}
                <h3 className="font-display font-bold text-gray-800 text-lg">{name}</h3>
                <p className="text-sm text-gray-500 mt-1">
                  {products.filter((p) => p.category?.toLowerCase() === name.toLowerCase()).length} items
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURED PRODUCTS */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-10">
            <div>
              <p className="text-primary-700 font-semibold text-sm uppercase tracking-wider mb-1">Our Picks</p>
              <h2 className="text-3xl font-display font-bold text-gray-900">Featured Products</h2>
            </div>
            <Link to="/products" className="hidden sm:flex items-center gap-1 text-sm text-primary-700 font-medium hover:gap-2 transition-all">
              View All <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="animate-pulse rounded-2xl overflow-hidden bg-gray-100">
                  <div className="h-52 bg-gray-200" />
                  <div className="p-4 space-y-2">
                    <div className="h-4 bg-gray-200 rounded w-3/4" />
                    <div className="h-3 bg-gray-200 rounded w-1/2" />
                    <div className="h-8 bg-gray-200 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {featuredProducts.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          )}

          <div className="text-center mt-10">
            <button
              onClick={() => navigate("/products")}
              className="px-8 py-3 border-2 border-primary-700 text-primary-700 hover:bg-primary-700 hover:text-white font-semibold rounded-full transition-all duration-200"
            >
              View All Products
            </button>
          </div>
        </div>
      </section>

      {/* By Category sections */}
      {categories.slice(0, 2).map((cat) => <CategoryShelf key={cat} category={cat} />)}

      {/* CTA BANNER */}
      <section className="relative py-20 bg-gradient-to-r from-primary-800 to-primary-600 overflow-hidden">
        <div className="absolute inset-0 opacity-5">
          <div className="absolute top-0 left-0 w-full h-full bg-[url('https://images.unsplash.com/photo-1488459716781-31db52582fe9?w=1400')] bg-cover bg-center" />
        </div>
        <div className="relative max-w-7xl mx-auto px-4 text-center text-white">
          <h2 className="text-4xl font-display font-bold mb-4 text-white">{copy.ctaTitle || `Shop with ${site.name}`}</h2>
          {copy.ctaText && <p className="text-primary-100 text-lg mb-8 max-w-xl mx-auto">{copy.ctaText}</p>}
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/register" className="px-8 py-4 bg-secondary-500 hover:bg-secondary-600 text-white font-bold rounded-full transition-all shadow-lg hover:scale-105 duration-200">
              Create Free Account
            </Link>
            <Link to="/products" className="px-8 py-4 bg-white/10 border border-white/30 hover:bg-white/20 text-white font-bold rounded-full transition-all duration-200">
              Browse Products
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
