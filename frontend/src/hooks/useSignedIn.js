import { useCallback } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

/** Signed in = holds a session token. True before /auth/me has answered, so actions don't flicker to "please log in". */
export const selectSignedIn = (state) => Boolean(state.auth.token);

/**
 * For actions that need an account (add to cart, wishlist, review).
 * const requireSignIn = useRequireSignIn(); if (!requireSignIn("Please log in to add items")) return;
 */
export function useRequireSignIn() {
  const signedIn = useSelector(selectSignedIn);
  const navigate = useNavigate();
  return useCallback(
    (message = "Please log in first") => {
      if (signedIn) return true;
      toast.error(message);
      navigate("/login");
      return false;
    },
    [signedIn, navigate]
  );
}
