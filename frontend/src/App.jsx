import MainLayout from "./layout/Main.layout";
import { Routes, Route, BrowserRouter, useLocation } from "react-router-dom";
import { lazy, Suspense } from "react";
import HomePage from "./pages/home.page";
import ErrorBoundary from "./components/app/ErrorBoundary";
import RequireAuth from "./components/app/RequireAuth";
import PageTitle from "./components/app/PageTitle";
import PageLoader from "./components/app/PageLoader";
import SiteProvider from "./site/SiteProvider";
import RequireAdmin from "./admin/RequireAdmin";
import { useSite } from "./site/context";

// Everything but the home page loads on demand to keep the first download small.
const CartPage = lazy(() => import("./pages/cart.page"));
const ProductDetailPage = lazy(() => import("./pages/productDetails.page"));
const CheckoutPage = lazy(() => import("./pages/checkout.page"));
const LoginPage = lazy(() => import("./pages/login.page"));
const RegisterPage = lazy(() => import("./pages/register.page"));
const ProfilePage = lazy(() => import("./pages/profile.page"));
const ProductsPage = lazy(() => import("./pages/products.page"));
const ForgotPasswordPage = lazy(() => import("./pages/forgot-password.page"));
const ResetPasswordPage = lazy(() => import("./pages/reset-password.page"));
const WishlistPage = lazy(() => import("./pages/wishlist.page"));
const OrderDetailPage = lazy(() => import("./pages/orderDetail.page"));
const NotFoundPage = lazy(() => import("./pages/notFound.page"));

// Admin panel: its own chunk, only downloaded by admins.
const AdminLayout = lazy(() => import("./admin/AdminLayout"));
const AdminDashboard = lazy(() => import("./admin/pages/Dashboard"));
const AdminOrders = lazy(() => import("./admin/pages/Orders"));
const AdminProducts = lazy(() => import("./admin/pages/Products"));
const AdminProductForm = lazy(() => import("./admin/pages/ProductForm"));
const AdminImport = lazy(() => import("./admin/pages/Import"));
const AdminCategories = lazy(() => import("./admin/pages/Categories"));
const AdminCoupons = lazy(() => import("./admin/pages/Coupons"));
const AdminUsers = lazy(() => import("./admin/pages/Users"));
const AdminSettings = lazy(() => import("./admin/pages/Settings"));
import { Provider, useDispatch, useSelector } from "react-redux";
import { store } from "./store";
import { fetchCurrentUser, setLoading } from "./store/slices/authSlice";
import { fetchCart } from "./store/slices/cartSlice";
import { fetchWishlist } from "./store/slices/wishlistSlice";
import { fetchAddresses } from "./store/slices/addressSlice";
import { useEffect } from "react";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { Toaster } from "react-hot-toast";

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

const guard = (page) => <RequireAuth>{page}</RequireAuth>;

function AppRoutes() {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary resetKey={pathname}>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/product/:id" element={<ProductDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={guard(<CheckoutPage />)} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/profile" element={guard(<ProfilePage />)} />
          <Route path="/orders" element={guard(<ProfilePage />)} />
          <Route path="/order/:id" element={guard(<OrderDetailPage />)} />
          <Route path="/wishlist" element={guard(<WishlistPage />)} />
          <Route path="/admin" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
            <Route index element={<AdminDashboard />} />
            <Route path="orders" element={<AdminOrders />} />
            <Route path="products" element={<AdminProducts />} />
            <Route path="products/new" element={<AdminProductForm />} />
            <Route path="products/:id" element={<AdminProductForm />} />
            <Route path="import" element={<AdminImport />} />
            <Route path="categories" element={<AdminCategories />} />
            <Route path="coupons" element={<AdminCoupons />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

function AppContent() {
  const dispatch = useDispatch();
  const { token, loading } = useSelector((state) => state.auth);
  const site = useSite();

  useEffect(() => {
    if (token) {
      dispatch(fetchCurrentUser());
      dispatch(fetchCart());
      dispatch(fetchWishlist());
      dispatch(fetchAddresses());
    } else {
      dispatch(setLoading(false));
    }
  }, [dispatch, token]);

  if (loading) {
    return <div className="h-screen w-screen flex items-center justify-center bg-white text-primary-700 font-bold">Loading {site.name}...</div>;
  }

  return (
    <BrowserRouter>
      <Toaster position="top-right" />
      <PageTitle />
      <MainLayout>
        <AppRoutes />
      </MainLayout>
    </BrowserRouter>
  );
}

function App() {
  return (
    <Provider store={store}>
      <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
        <SiteProvider>
          <AppContent />
        </SiteProvider>
      </GoogleOAuthProvider>
    </Provider>
  );
}

export default App;


