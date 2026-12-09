import { lazy } from "react";

// lazy() plus a preload() that starts downloading the page's code early,
// e.g. when a link is hovered or a product card scrolls into view.
const page = (load) => {
  let promise;
  const preload = () => (promise ??= load());
  const Component = lazy(preload);
  Component.preload = preload;
  return Component;
};

export const pages = {
  products: page(() => import("./pages/products.page")),
  product: page(() => import("./pages/productDetails.page")),
  cart: page(() => import("./pages/cart.page")),
  checkout: page(() => import("./pages/checkout.page")),
  login: page(() => import("./pages/login.page")),
  register: page(() => import("./pages/register.page")),
  forgotPassword: page(() => import("./pages/forgot-password.page")),
  resetPassword: page(() => import("./pages/reset-password.page")),
  profile: page(() => import("./pages/profile.page")),
  wishlist: page(() => import("./pages/wishlist.page")),
  orderDetail: page(() => import("./pages/orderDetail.page")),
  notFound: page(() => import("./pages/notFound.page")),
};

// Admin panel: its own chunks, only downloaded by admins.
export const admin = {
  layout: page(() => import("./admin/AdminLayout")),
  dashboard: page(() => import("./admin/pages/Dashboard")),
  orders: page(() => import("./admin/pages/Orders")),
  products: page(() => import("./admin/pages/Products")),
  productForm: page(() => import("./admin/pages/ProductForm")),
  import: page(() => import("./admin/pages/Import")),
  categories: page(() => import("./admin/pages/Categories")),
  coupons: page(() => import("./admin/pages/Coupons")),
  users: page(() => import("./admin/pages/Users")),
  settings: page(() => import("./admin/pages/Settings")),
};

const BY_PATH = [
  [/^\/products/, pages.products],
  [/^\/product\//, pages.product],
  [/^\/cart/, pages.cart],
  [/^\/checkout/, pages.checkout],
  [/^\/login/, pages.login],
  [/^\/register/, pages.register],
  [/^\/(profile|orders)/, pages.profile],
  [/^\/wishlist/, pages.wishlist],
  [/^\/order\//, pages.orderDetail],
];

/** Start loading the code for the page a link points to. */
export const preloadPath = (path) => BY_PATH.find(([re]) => re.test(path))?.[1].preload();
