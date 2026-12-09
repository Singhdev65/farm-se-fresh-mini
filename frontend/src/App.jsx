import { Suspense, useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Provider, useDispatch, useSelector } from "react-redux";
import { Toaster } from "react-hot-toast";
import { store } from "./store";
import { fetchCurrentUser } from "./store/slices/authSlice";
import { fetchCart } from "./store/slices/cartSlice";
import { fetchWishlist } from "./store/slices/wishlistSlice";
import { fetchAddresses } from "./store/slices/addressSlice";
import SiteProvider from "./site/SiteProvider";
import MainLayout from "./layout/Main.layout";
import ErrorBoundary from "./components/app/ErrorBoundary";
import RequireAuth from "./components/app/RequireAuth";
import RequireAdmin from "./admin/RequireAdmin";
import PageTitle from "./components/app/PageTitle";
import PageLoader from "./components/app/PageLoader";
import HomePage from "./pages/home.page";
import { pages as P, admin as A } from "./routes";

const guard = (page) => <RequireAuth>{page}</RequireAuth>;

function AppRoutes() {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary resetKey={pathname}>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<P.products />} />
          <Route path="/product/:id" element={<P.product />} />
          <Route path="/cart" element={<P.cart />} />
          <Route path="/checkout" element={guard(<P.checkout />)} />
          <Route path="/login" element={<P.login />} />
          <Route path="/register" element={<P.register />} />
          <Route path="/forgot-password" element={<P.forgotPassword />} />
          <Route path="/reset-password" element={<P.resetPassword />} />
          <Route path="/profile" element={guard(<P.profile />)} />
          <Route path="/orders" element={guard(<P.profile />)} />
          <Route path="/order/:id" element={guard(<P.orderDetail />)} />
          <Route path="/wishlist" element={guard(<P.wishlist />)} />
          <Route path="/admin" element={<RequireAdmin><A.layout /></RequireAdmin>}>
            <Route index element={<A.dashboard />} />
            <Route path="orders" element={<A.orders />} />
            <Route path="products" element={<A.products />} />
            <Route path="products/new" element={<A.productForm />} />
            <Route path="products/:id" element={<A.productForm />} />
            <Route path="import" element={<A.import />} />
            <Route path="categories" element={<A.categories />} />
            <Route path="coupons" element={<A.coupons />} />
            <Route path="users" element={<A.users />} />
            <Route path="settings" element={<A.settings />} />
          </Route>
          <Route path="*" element={<P.notFound />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

// Loads the signed-in customer's data in the background. Pages render straight away;
// only pages behind RequireAuth wait for the user (see RequireAuth).
function SessionLoader() {
  const dispatch = useDispatch();
  const token = useSelector((state) => state.auth.token);
  useEffect(() => {
    if (!token) return;
    dispatch(fetchCurrentUser());
    dispatch(fetchCart());
    dispatch(fetchWishlist());
    dispatch(fetchAddresses());
  }, [dispatch, token]);
  return null;
}

export default function App() {
  return (
    <Provider store={store}>
      <SessionLoader />
      <SiteProvider>
        <BrowserRouter>
          <Toaster position="top-right" />
          <PageTitle />
          <MainLayout>
            <AppRoutes />
          </MainLayout>
        </BrowserRouter>
      </SiteProvider>
    </Provider>
  );
}
