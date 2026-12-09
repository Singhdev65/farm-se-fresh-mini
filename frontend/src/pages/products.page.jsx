import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import ProductCard from "../features/product/ProductCard";
import { SlidersHorizontal, Search, ChevronDown, X, Grid3X3, Grid2X2 } from "lucide-react";
import { usePrice } from "../site/context";
import useCategories from "../site/useCategories";
import useDebouncedValue from "../hooks/useDebouncedValue";
import { useBrowseProductsInfiniteQuery } from "../api/catalogApi";

const SORT_OPTIONS = [
  { label: "Default", value: "" },
  { label: "Price: Low to High", value: "price_asc" },
  { label: "Price: High to Low", value: "price_desc" },
  { label: "Newest First", value: "newest" },
];

export default function ProductsPage() {
  const price = usePrice();
  const [searchParams, setSearchParams] = useSearchParams();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [gridCols, setGridCols] = useState(3);

  const activeCategory = searchParams.get("category") || "";
  const searchQuery = searchParams.get("search") || "";
  const sortBy = searchParams.get("sort") || "";
  // null upper bound = no price filter. The slider tops out at the dearest matching product.
  const [priceLimit, setPriceLimit] = useState(null);
  // Ask the server again only once the slider stops moving.
  const appliedLimit = useDebouncedValue(priceLimit, 300);
  const [search, setSearch] = useState(searchQuery);

  // Filtering, sorting and paging happen on the server and are cached per filter set,
  // so going back to a listing shows it instantly.
  const { data, isLoading: loading, isFetchingNextPage: loadingMore, hasNextPage, fetchNextPage } = useBrowseProductsInfiniteQuery({
    category: activeCategory || undefined,
    search: searchQuery || undefined,
    sort: sortBy || undefined,
    maxPrice: appliedLimit ?? undefined,
  });
  const products = data?.pages.flatMap((p) => p.items) ?? [];
  const total = data?.pages[0]?.total ?? 0;
  const maxPrice = data?.pages[0]?.maxPrice ?? 0;

  const setParam = (key, value) => {
    const updated = new URLSearchParams(searchParams);
    if (value) updated.set(key, value);
    else updated.delete(key);
    setSearchParams(updated);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setParam("search", search);
  };

  const clearFilters = () => {
    setSearchParams({});
    setSearch("");
    setPriceLimit(null);
  };

  // Managed categories that have products, in the shop's order, with their counts.
  const categories = useCategories().filter((c) => c.productCount > 0);
  const priceCap = priceLimit ?? maxPrice;

  const hasActiveFilters = activeCategory || searchQuery || sortBy;

  return (
    <div className="bg-gray-50 min-h-screen">
      {/* Page Header */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <h1 className="text-3xl font-display font-bold text-gray-900 mb-1">All Products</h1>
          <p className="text-gray-500 text-sm">{loading ? "Loading..." : `${total} products found`}</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex gap-8">
          {/* Sidebar Filters */}
          <aside className={`flex-shrink-0 w-64 ${sidebarOpen ? "block" : "hidden"} lg:block`}>
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sticky top-24 space-y-7">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-gray-900">Filters</h2>
                {hasActiveFilters && (
                  <button onClick={clearFilters} className="text-xs text-red-500 hover:text-red-700 flex items-center gap-1">
                    <X className="h-3 w-3" /> Clear All
                  </button>
                )}
              </div>

              {/* Categories */}
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-3">Category</h3>
                <div className="space-y-2">
                  <button
                    onClick={() => setParam("category", "")}
                    className={`w-full text-left px-3 py-2 rounded-xl text-sm transition-colors ${!activeCategory ? "bg-primary-50 text-primary-700 font-semibold" : "text-gray-600 hover:bg-gray-50"}`}
                  >
                    All Products
                  </button>
                  {categories.map(({ name, productCount }) => (
                    <button
                      key={name}
                      onClick={() => setParam("category", name)}
                      className={`w-full text-left px-3 py-2 rounded-xl text-sm transition-colors flex items-center justify-between ${activeCategory.toLowerCase() === name.toLowerCase() ? "bg-primary-50 text-primary-700 font-semibold" : "text-gray-600 hover:bg-gray-50"}`}
                    >
                      {name}
                      <span className="text-xs text-gray-400">{productCount}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Price Range */}
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-3">Price Range</h3>
                <div className="flex items-center gap-2 text-xs text-gray-500 mb-2">
                  <span>{price(0)}</span>
                  <span>—</span>
                  <span>{price(priceCap)}</span>
                </div>
                <input
                  type="range"
                  aria-label="Maximum price"
                  min={0}
                  max={maxPrice}
                  value={priceCap}
                  onChange={(e) => setPriceLimit(+e.target.value >= maxPrice ? null : +e.target.value)}
                  className="w-full accent-primary-700"
                />
              </div>
            </div>
          </aside>

          {/* Main Content */}
          <div className="flex-1 min-w-0">
            {/* Toolbar */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-4 py-3 flex flex-wrap items-center gap-3 mb-6">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="lg:hidden flex items-center gap-2 px-3 py-2 rounded-xl bg-gray-100 text-sm font-medium text-gray-700 hover:bg-gray-200 transition-colors"
              >
                <SlidersHorizontal className="h-4 w-4" /> Filters
              </button>

              <form onSubmit={handleSearchSubmit} className="flex-1 min-w-[200px] relative">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search products..."
                  aria-label="Search products"
                  className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-200 transition-all"
                />
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              </form>

              <div className="relative">
                <select
                  aria-label="Sort products"
                  value={sortBy}
                  onChange={(e) => setParam("sort", e.target.value)}
                  className="appearance-none pl-3 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-primary-500 transition-all text-gray-700"
                >
                  {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
              </div>

              <div className="hidden sm:flex items-center gap-1">
                {[3, 4].map((v) => (
                  <button
                    key={v}
                    onClick={() => setGridCols(v)}
                    className={`p-2 rounded-lg transition-colors ${gridCols === v ? "bg-primary-50 text-primary-700" : "text-gray-400 hover:bg-gray-100"}`}
                  >
                    {v === 3 ? <Grid3X3 className="h-4 w-4" /> : <Grid2X2 className="h-4 w-4" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Active Filter Pills */}
            {hasActiveFilters && (
              <div className="flex flex-wrap gap-2 mb-4">
                {activeCategory && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 bg-primary-100 text-primary-700 text-xs font-medium rounded-full">
                    {activeCategory}
                    <button onClick={() => setParam("category", "")}><X className="h-3 w-3" /></button>
                  </span>
                )}
                {searchQuery && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 bg-primary-100 text-primary-700 text-xs font-medium rounded-full">
                    "{searchQuery}"
                    <button onClick={() => { setParam("search", ""); setSearch(""); }}><X className="h-3 w-3" /></button>
                  </span>
                )}
              </div>
            )}

            {/* Grid */}
            {loading ? (
              <div className={`grid ${gridCols === 3 ? "grid-cols-2 md:grid-cols-3" : "grid-cols-2 md:grid-cols-4"} gap-6`}>
                {[...Array(8)].map((_, i) => (
                  <div key={i} className="animate-pulse rounded-2xl overflow-hidden bg-white border border-gray-100">
                    <div className="h-52 bg-gray-200" />
                    <div className="p-4 space-y-2">
                      <div className="h-4 bg-gray-100 rounded w-3/4" />
                      <div className="h-3 bg-gray-100 rounded w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="text-center py-24">
                <Search className="h-14 w-14 text-gray-300 mx-auto mb-4" />
                <h3 className="text-xl font-display font-bold text-gray-700 mb-2">No products found</h3>
                <p className="text-gray-400 text-sm mb-6">Try adjusting your filters or search query.</p>
                <button onClick={clearFilters} className="px-6 py-3 bg-primary-700 text-white rounded-full text-sm font-medium hover:bg-primary-600 transition-colors">
                  Clear Filters
                </button>
              </div>
            ) : (
              <div className={`grid ${gridCols === 3 ? "grid-cols-2 md:grid-cols-3" : "grid-cols-2 md:grid-cols-4"} gap-6`}>
                {products.map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </div>
            )}
            {!loading && hasNextPage && (
              <div className="text-center mt-10">
                <button
                  onClick={() => fetchNextPage()}
                  disabled={loadingMore}
                  className="px-8 py-3 bg-white border border-gray-200 rounded-full text-sm font-semibold text-gray-700 hover:border-primary-500 hover:text-primary-700 transition-colors disabled:opacity-60"
                >
                  {loadingMore ? "Loading..." : `Show more (${total - products.length} left)`}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
