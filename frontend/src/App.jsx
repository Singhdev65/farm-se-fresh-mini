import MainLayout from "./layout/Main.layout";
import { Routes, Route, BrowserRouter } from "react-router-dom";
import HomePage from "./pages/home.page";
import CartPage from "./pages/cart.page";
import ProductDetailPage from "./pages/productDetails.page";
import CheckoutPage from "./pages/checkout.page";
import LoginPage from "./pages/login.page";
import RegisterPage from "./pages/register.page";
import ProfilePage from "./pages/profile.page";
import ProductsPage from "./pages/products.page";
import ForgotPasswordPage from "./pages/forgot-password.page";
import ResetPasswordPage from "./pages/reset-password.page";
import WishlistPage from "./pages/wishlist.page";
import OrderDetailPage from "./pages/orderDetail.page";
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

function AppContent() {
  const dispatch = useDispatch();
  const { token, loading } = useSelector((state) => state.auth);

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
    return <div className="h-screen w-screen flex items-center justify-center bg-white text-primary-700 font-bold">🌾 Loading FarmFresh...</div>;
  }

  return (
    <BrowserRouter>
      <Toaster position="top-right" />
      <MainLayout>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/product/:id" element={<ProductDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/orders" element={<ProfilePage />} />
          <Route path="/order/:id" element={<OrderDetailPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
        </Routes>
      </MainLayout>
    </BrowserRouter>
  );
}

function App() {
  return (
    <Provider store={store}>
      <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
        <AppContent />
      </GoogleOAuthProvider>
    </Provider>
  );
}

export default App;


