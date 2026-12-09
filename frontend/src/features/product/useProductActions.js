import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import toast from "react-hot-toast";
import { addToCart, updateQuantity, selectCartLine, lineKey } from "../../store/slices/cartSlice";
import { toggleWishlist, selectIsWishlisted } from "../../store/slices/wishlistSlice";
import { useRequireSignIn } from "../../hooks/useSignedIn";

/**
 * Cart and wishlist actions for one product (and optionally one variant), shared by the
 * product card and the product page. Subscribes only to this product's cart line and
 * wishlist flag, so other products changing never re-renders this one.
 */
export default function useProductActions(product, variantId = null) {
  const dispatch = useDispatch();
  const requireSignIn = useRequireSignIn();
  const key = product ? lineKey(product._id, variantId) : null;
  const cartLine = useSelector((state) => (key ? selectCartLine(state, key) : undefined));
  const wishlisted = useSelector((state) => (product ? selectIsWishlisted(state, product._id) : false));

  const add = useCallback(async () => {
    if (!requireSignIn("Please log in to add items")) return;
    const result = await dispatch(addToCart(variantId ? { product, variantId } : product));
    if (addToCart.fulfilled.match(result)) toast.success("Added to cart");
    else toast.error(result.payload || "Could not add to cart");
  }, [dispatch, requireSignIn, product, variantId]);

  const changeQuantity = useCallback((amount) => dispatch(updateQuantity({ key, amount })), [dispatch, key]);

  const toggleWish = useCallback(async () => {
    if (!requireSignIn("Please log in to use your wishlist")) return;
    const result = await dispatch(toggleWishlist(product));
    if (toggleWishlist.fulfilled.match(result)) toast.success(wishlisted ? "Removed from wishlist" : "Added to wishlist");
  }, [dispatch, requireSignIn, product, wishlisted]);

  return { cartLine, wishlisted, add, changeQuantity, toggleWish };
}
