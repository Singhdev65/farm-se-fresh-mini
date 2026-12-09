const express = require("express");
const router = express.Router();
const rateLimit = require("express-rate-limit");
const multer = require("multer");
const path = require("path");

// Controllers
const productController = require("../controllers/productController");
const cartController = require("../controllers/cartController");
const orderController = require("../controllers/orderController");
const authController = require("../controllers/authController");
const twoFactorController = require("../controllers/twoFactorController");
const paymentController = require("../controllers/paymentController");
const addressController = require("../controllers/addressController");
const reviewController = require("../controllers/reviewController");
const wishlistController = require("../controllers/wishlistController");
const adminController = require("../controllers/adminController");

// Middleware
const { protect, requireSelf } = require("../middleware/authMiddleware");
const { restrictTo } = require("../middleware/adminMiddleware");

// Rate limiters
const otpLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 5, message: { message: "Too many OTP requests. Wait 10 minutes." } });
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: { message: "Too many login attempts. Wait 15 minutes." } });

// File upload (profile pictures)
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`),
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 }, fileFilter: (req, file, cb) => {
  if (file.mimetype.startsWith("image/")) cb(null, true);
  else cb(new Error("Only images allowed"), false);
}});

// Routes that call protect require a valid access token and a non-blocked user.

// ─── AUTH ─────────────────────────────────────────────────────────────────────
router.post("/auth/register", authController.register);
router.post("/auth/verify-otp", authController.verifyRegisterOTP);
router.post("/auth/login", loginLimiter, authController.login);
router.post("/auth/login-otp/send", otpLimiter, authController.sendLoginOTP);
router.post("/auth/login-otp/verify", authController.loginWithOTP);
router.post("/auth/google", authController.googleLogin);
router.post("/auth/forgot-password", otpLimiter, authController.forgotPassword);
router.post("/auth/reset-password", authController.resetPassword);
router.post("/auth/refresh-token", authController.refreshToken);
router.get("/auth/me", protect, authController.getMe);
router.get("/auth/sessions", protect, authController.getSessions);
router.post("/auth/logout-all", protect, authController.logoutAll);
router.put("/auth/profile", protect, upload.single("profilePicture"), authController.updateProfile);
router.put("/auth/change-password", protect, authController.changePassword);
router.delete("/auth/deactivate", protect, authController.deactivateAccount);
router.delete("/auth/delete-account", protect, authController.deleteAccount);

// ─── 2FA ──────────────────────────────────────────────────────────────────────
router.post("/auth/2fa/setup", protect, twoFactorController.setup2FA);
router.post("/auth/2fa/verify", protect, twoFactorController.verify2FA);
router.post("/auth/2fa/disable", protect, twoFactorController.disable2FA);
router.post("/auth/2fa/validate", twoFactorController.validateLogin2FA);

// ─── PRODUCTS ─────────────────────────────────────────────────────────────────
router.get("/products", productController.getAllProducts);
router.get("/products/:id", productController.getProductById);

// ─── REVIEWS ──────────────────────────────────────────────────────────────────
router.get("/products/:productId/reviews", reviewController.getReviews);
router.post("/products/:productId/reviews", protect, reviewController.addReview);
router.delete("/products/:productId/reviews", protect, reviewController.deleteReview);

// ─── CART ─────────────────────────────────────────────────────────────────────
// The cart always belongs to the logged-in user.
router.get("/cart", protect, cartController.getCart);
router.post("/cart", protect, cartController.addToCart);
router.put("/cart", protect, cartController.updateCartItem);
router.delete("/cart/:itemId", protect, cartController.removeCartItem);
// Legacy routes with the user id in the URL: only the owner (or an admin) may use them.
router.get("/cart/:userId", protect, requireSelf(), cartController.getCart);
router.post("/cart/:userId", protect, requireSelf(), cartController.addToCart);
router.put("/cart/:userId", protect, requireSelf(), cartController.updateCartItem);
router.delete("/cart/:userId/:itemId", protect, requireSelf(), cartController.removeCartItem);

// ─── ORDERS ───────────────────────────────────────────────────────────────────
router.post("/orders", orderController.placeOrder);
router.get("/orders/my", protect, orderController.getMyOrders);
router.get("/orders/:id", protect, orderController.getOrderById);
router.put("/orders/:id/cancel", protect, orderController.cancelOrder);
router.put("/orders/:id/return", protect, orderController.returnOrder);
router.get("/orders/:id/invoice", protect, orderController.getInvoice);

// ─── ACCOUNT UTILS ────────────────────────────────────────────────────────────
router.get("/account/download-data", protect, authController.downloadData);

// ─── PAYMENTS (STRIPE) ────────────────────────────────────────────────────────
router.post("/payment/create-intent", paymentController.createPaymentIntent);
router.post("/payment/order", paymentController.placeOrderAfterPayment);
// Webhook needs raw body — handled in index.js

// ─── ADDRESSES ────────────────────────────────────────────────────────────────
router.get("/addresses", protect, addressController.getAddresses);
router.post("/addresses", protect, addressController.addAddress);
router.put("/addresses/:id", protect, addressController.updateAddress);
router.delete("/addresses/:id", protect, addressController.deleteAddress);
router.patch("/addresses/:id/default", protect, addressController.setDefault);

// ─── WISHLIST ─────────────────────────────────────────────────────────────────
router.get("/wishlist", protect, wishlistController.getWishlist);
router.post("/wishlist", protect, wishlistController.addToWishlist);
router.delete("/wishlist/:productId", protect, wishlistController.removeFromWishlist);

// ─── PROMOTIONS ──────────────────────────────────────────────────────────────
const promoController = require("../controllers/promoController");
router.post("/promo/validate", promoController.validateCoupon);
router.get("/promo/flash-sales", promoController.getFlashSales);

// ─── ADMIN ────────────────────────────────────────────────────────────────────
router.use("/admin", protect, restrictTo("admin"));

router.get("/admin/users", adminController.getAllUsers);
router.put("/admin/users/:id", adminController.updateUserStatus);
router.put("/admin/users/:id/kyc", adminController.verifyKYC);

router.get("/admin/products", adminController.getAllProductsAdmin);
router.put("/admin/products/:id/moderate", adminController.moderateProduct);

router.get("/admin/orders", adminController.getAllOrdersAdmin);
router.put("/admin/orders/:id", adminController.updateOrderStatusAdmin);

router.get("/admin/dashboard", adminController.getDashboardStats);

module.exports = router;
