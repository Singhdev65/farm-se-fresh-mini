const express = require("express");
const router = express.Router();
const rateLimit = require("express-rate-limit");
const multer = require("multer");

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
const storeController = require("../controllers/storeController");
const catalogController = require("../controllers/catalogController");
const couponController = require("../controllers/couponController");

// Middleware
const { protect, requireSelf } = require("../middleware/authMiddleware");
const { restrictTo } = require("../middleware/adminMiddleware");

// Rate limiters
const limiter = (windowMinutes, limit, message) =>
  rateLimit({ windowMs: windowMinutes * 60 * 1000, limit, standardHeaders: "draft-8", legacyHeaders: false, message: { message } });

// Sends an email/OTP: keep low.
const otpLimiter = limiter(10, 5, "Too many OTP requests. Wait 10 minutes.");
const loginLimiter = limiter(15, 20, "Too many login attempts. Wait 15 minutes.");
// Guesses a secret code or token (OTP, 2FA, reset token): keep low so 6-digit codes cannot be brute forced.
const codeLimiter = limiter(15, 10, "Too many attempts. Wait 15 minutes.");
const signupLimiter = limiter(60, 10, "Too many sign-ups from this network. Try again later.");
// Expensive or abusable writes (orders, payments, reviews, uploads).
const writeLimiter = limiter(15, 60, "Too many requests. Please slow down.");
const promoLimiter = limiter(15, 30, "Too many coupon attempts. Wait 15 minutes.");
// Checkout re-prices on every change (speed, coupon, gift wrap).
const quoteLimiter = limiter(15, 300, "Too many requests. Please slow down.");
const refreshLimiter = limiter(15, 100, "Too many requests. Please slow down.");

// Image uploads are held in memory, checked by their content, then saved by
// storageService (local uploads/ folder or S3). The stored extension comes from
// the detected type, never from the client's file name.
const { IMAGE_TYPES } = require("../services/storageService");
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 20 },
  fileFilter: (req, file, cb) => {
    if (IMAGE_TYPES[file.mimetype]) return cb(null, true);
    const err = new Error("Only JPG, PNG, WebP or GIF images are allowed");
    err.isUploadRejection = true;
    cb(err, false);
  },
});

// Routes that call protect require a valid access token and a non-blocked user.

// ─── AUTH ─────────────────────────────────────────────────────────────────────
router.post("/auth/register", signupLimiter, authController.register);
router.post("/auth/verify-otp", codeLimiter, authController.verifyRegisterOTP);
router.post("/auth/login", loginLimiter, authController.login);
router.post("/auth/login-otp/send", otpLimiter, authController.sendLoginOTP);
router.post("/auth/login-otp/verify", codeLimiter, authController.loginWithOTP);
router.post("/auth/google", loginLimiter, authController.googleLogin);
router.post("/auth/forgot-password", otpLimiter, authController.forgotPassword);
router.post("/auth/reset-password", codeLimiter, authController.resetPassword);
router.post("/auth/refresh-token", refreshLimiter, authController.refreshToken);
router.get("/auth/me", protect, authController.getMe);
router.get("/auth/sessions", protect, authController.getSessions);
router.post("/auth/logout-all", protect, authController.logoutAll);
router.put("/auth/profile", writeLimiter, protect, upload.single("profilePicture"), authController.updateProfile);
router.put("/auth/change-password", codeLimiter, protect, authController.changePassword);
router.delete("/auth/deactivate", protect, authController.deactivateAccount);
router.delete("/auth/delete-account", protect, authController.deleteAccount);

// ─── 2FA ──────────────────────────────────────────────────────────────────────
router.post("/auth/2fa/setup", protect, twoFactorController.setup2FA);
router.post("/auth/2fa/verify", codeLimiter, protect, twoFactorController.verify2FA);
router.post("/auth/2fa/disable", codeLimiter, protect, twoFactorController.disable2FA);
router.post("/auth/2fa/validate", codeLimiter, twoFactorController.validateLogin2FA);

// ─── PRODUCTS ─────────────────────────────────────────────────────────────────
router.get("/categories", catalogController.listCategories);
router.get("/products", productController.getAllProducts);
router.get("/products/:id", productController.getProductById);

// ─── REVIEWS ──────────────────────────────────────────────────────────────────
router.get("/products/:productId/reviews", reviewController.getReviews);
router.post("/products/:productId/reviews", writeLimiter, protect, reviewController.addReview);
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
// ─── STORE ────────────────────────────────────────────────────────────────────
router.get("/store", storeController.getStore);

router.post("/orders/quote", quoteLimiter, protect, storeController.quote);
router.post("/orders", writeLimiter, protect, orderController.placeOrder);
router.get("/orders/my", protect, orderController.getMyOrders);
router.get("/orders/:id", protect, orderController.getOrderById);
router.put("/orders/:id/cancel", protect, orderController.cancelOrder);
router.put("/orders/:id/return", protect, orderController.returnOrder);
router.get("/orders/:id/invoice", protect, orderController.getInvoice);

// ─── ACCOUNT UTILS ────────────────────────────────────────────────────────────
router.get("/account/download-data", protect, authController.downloadData);
router.get("/auth/account/download-data", protect, authController.downloadData);

// ─── PAYMENTS (STRIPE) ────────────────────────────────────────────────────────
router.post("/payment/create-intent", writeLimiter, protect, paymentController.createPaymentIntent);
router.post("/payment/order", writeLimiter, protect, paymentController.placeOrderAfterPayment);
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
router.post("/promo/validate", promoLimiter, promoController.validateCoupon);
router.get("/promo/flash-sales", promoController.getFlashSales);

// ─── ADMIN ────────────────────────────────────────────────────────────────────
router.use("/admin", protect, restrictTo("admin"));

router.get("/admin/users", adminController.getAllUsers);
router.put("/admin/users/:id", adminController.updateUserStatus);
router.put("/admin/users/:id/kyc", adminController.verifyKYC);

// Catalog
router.get("/admin/categories", catalogController.adminListCategories);
router.post("/admin/categories", catalogController.createCategory);
router.put("/admin/categories/:id", catalogController.updateCategory);
router.delete("/admin/categories/:id", catalogController.deleteCategory);

router.get("/admin/products", catalogController.adminListProducts);
router.post("/admin/products", catalogController.createProduct);
router.get("/admin/products/export", catalogController.exportProducts);
router.get("/admin/products/import-template", catalogController.csvTemplate);
router.post(
  "/admin/products/import",
  writeLimiter,
  express.text({ type: ["text/csv", "text/plain", "application/csv"], limit: "5mb" }),
  catalogController.importProducts
);
router.get("/admin/products/:id", catalogController.adminGetProduct);
router.put("/admin/products/:id", catalogController.updateProduct);
router.delete("/admin/products/:id", catalogController.deleteProduct);
router.put("/admin/products/:id/moderate", adminController.moderateProduct);

router.post("/admin/uploads", writeLimiter, upload.single("image"), catalogController.uploadImage);

router.get("/admin/coupons", couponController.list);
router.post("/admin/coupons", couponController.create);
router.put("/admin/coupons/:id", couponController.update);
router.delete("/admin/coupons/:id", couponController.remove);

router.get("/admin/orders", adminController.getAllOrdersAdmin);
router.put("/admin/orders/:id", adminController.updateOrderStatusAdmin);

router.get("/admin/dashboard", adminController.getDashboardStats);
router.get("/admin/email", adminController.getEmailStatus);
router.post("/admin/email/test", writeLimiter, adminController.sendTestEmail);

module.exports = router;
