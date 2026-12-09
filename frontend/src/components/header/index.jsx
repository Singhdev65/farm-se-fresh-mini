import { ShoppingCart, User, Search, Menu, LayoutDashboard, X, ChevronDown, LogOut, Package, Heart } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import Link from "../app/PrefetchLink";
import { useSelector, useDispatch } from "react-redux";
import { logout } from "../../store/slices/authSlice";
import { selectCartCount } from "../../store/slices/cartSlice";
import { useState, useEffect, useRef } from "react";
import Logo from "../app/Logo";
import { useSite } from "../../site/context";

const Header = () => {
  const dispatch = useDispatch();
  const location = useLocation();
  const { user } = useSelector((state) => state.auth);
  const site = useSite();
  const totalQuantity = useSelector(selectCartCount);
  const navigate = useNavigate();
  
  const [scrolled, setScrolled] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);

  const isAuthPage = location.pathname === "/login" || location.pathname === "/register";

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    // Passive: never blocks scrolling. React skips the re-render when the value is unchanged.
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/products?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const navLinks = [
    { label: "Home", path: "/" },
    { label: "Products", path: "/products" },
  ];

  return (
    <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled ? "bg-white shadow-md" : "bg-white/95 backdrop-blur-sm"}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 group">
            <Logo />
          </Link>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center gap-6">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className="text-sm font-medium text-gray-600 hover:text-primary-700 transition-colors relative group"
              >
                {link.label}
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-primary-700 group-hover:w-full transition-all duration-300" />
              </Link>
            ))}
          </nav>

          {/* Search Bar */}
          {!isAuthPage && (
            <form onSubmit={handleSearch} className="hidden md:flex flex-1 mx-6 max-w-sm">
              <div className="relative w-full">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={site.copy.searchPlaceholder || "Search products..."}
                  className="w-full pl-4 pr-10 py-2 text-sm bg-gray-100 border border-transparent rounded-full focus:outline-none focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-200 transition-all"
                />
                <button type="submit" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-primary-700 transition-colors">
                  <Search className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}

          {/* Right Side Actions */}
          <div className="flex items-center gap-2">
            {/* User Menu */}
            <div className="relative" ref={userMenuRef}>
              {user ? (
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 px-3 py-2 rounded-full text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors border border-transparent hover:border-gray-200"
                >
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center ${user.isPremium ? "bg-amber-100 ring-2 ring-amber-400" : "bg-primary-100"}`}>
                    <span className={`${user.isPremium ? "text-amber-700" : "text-primary-700"} font-bold text-[10px]`}>{user.name?.[0]?.toUpperCase()}</span>
                  </div>
                  <div className="flex flex-col items-start leading-none">
                    <span className="text-[11px] font-bold text-gray-900">{user.name?.split(" ")[0]}</span>
                    {user.isPremium && <span className="text-[9px] text-amber-600 font-black uppercase tracking-tighter">Premium</span>}
                  </div>
                  <ChevronDown className={`h-3 w-3 transition-transform ${userMenuOpen ? "rotate-180" : ""}`} />
                </button>
              ) : (
                <Link
                  to="/login"
                  className="flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
                >
                  <User className="h-4 w-4" />
                  <span className="hidden sm:block">Sign In</span>
                </Link>
              )}

              {/* User Dropdown */}
              {user && userMenuOpen && (
                <div className="absolute right-0 top-12 w-56 bg-white rounded-3xl shadow-2xl border border-gray-100 py-3 animate-fade-in overflow-hidden">
                  <div className="px-5 py-3 border-b border-gray-50 mb-2 bg-gray-50/50">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-sm font-bold text-gray-900 truncate">{user.name}</p>
                      {user.isPremium && <span className="px-2 py-0.5 bg-amber-100 text-[8px] font-black text-amber-700 rounded-full uppercase">Member</span>}
                    </div>
                    <p className="text-[10px] text-gray-400 truncate">{user.email}</p>
                  </div>
                  {user.role === "admin" && (
                    <Link to="/admin" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-primary-700 hover:bg-primary-50 transition-colors">
                      <LayoutDashboard className="h-4 w-4" />
                      Store admin
                    </Link>
                  )}
                  <Link to="/profile" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                    <User className="h-4 w-4 text-gray-400" />
                    My Profile
                  </Link>
                  <Link to="/orders" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                    <Package className="h-4 w-4 text-gray-400" />
                    My Orders
                  </Link>
                  <Link to="/wishlist" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                    <Heart className="h-4 w-4 text-gray-400" />
                    Wishlist
                  </Link>
                  <div className="border-t border-gray-100 mt-1 pt-1">
                    <button onClick={() => { dispatch(logout()); setUserMenuOpen(false); }} className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors">
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Cart Button */}
            {!isAuthPage && (
              <button
                onClick={() => navigate("/cart")}
                className="relative p-2 rounded-full text-gray-700 hover:bg-gray-100 transition-colors"
                aria-label="Go to cart"
              >
                <ShoppingCart className="h-5 w-5" />
                {totalQuantity > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] bg-primary-700 text-white rounded-full text-[10px] font-bold flex items-center justify-center px-1 animate-fade-in">
                    {totalQuantity}
                  </span>
                )}
              </button>
            )}

            {/* Mobile menu toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-full text-gray-700 hover:bg-gray-100 transition-colors"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
          {mobileMenuOpen && (
            <div className="md:hidden py-4 border-t border-gray-100 animate-slide-up">
              {!isAuthPage && (
                <form onSubmit={handleSearch} className="mb-4">
                  <div className="relative">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={site.copy.searchPlaceholder || "Search products..."}
                      className="w-full pl-4 pr-10 py-2.5 text-sm bg-gray-100 rounded-full focus:outline-none focus:bg-white focus:ring-2 focus:ring-primary-200 transition-all"
                    />
                    <button type="submit" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"><Search className="h-4 w-4" /></button>
                  </div>
                </form>
              )}
            <nav className="flex flex-col gap-1">
              {navLinks.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
                >
                  {link.label}
                </Link>
              ))}
              {!user && (
                <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors">Sign In</Link>
              )}
            </nav>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;
