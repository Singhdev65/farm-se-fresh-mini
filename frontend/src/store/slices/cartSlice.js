import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from "../../api/axios";

// The backend scopes /cart to the logged-in user from the auth token.
//
// Each cart item is the product with the line's details added:
//   key        product id + variant id, unique per line
//   lineId     the cart line's id on the server
//   variantId  the chosen variant (size, colour...) or null
//   variantLabel "8 / Black"
//   price, stock, image  for the chosen variant when there is one

export const lineKey = (productId, variantId) => `${productId}:${variantId || ""}`;

const isFlashSale = (p) => p.flashSale?.isActive && new Date() < new Date(p.flashSale.endTime);

/** Price, stock and image for a product, or for one of its variants. */
export const priceFor = (product, variant) => {
  if (isFlashSale(product)) return product.flashSale.discountPrice;
  return typeof variant?.price === "number" ? variant.price : product.price;
};

const toItems = (cart) =>
  (cart.items || [])
    .filter((line) => line.product)
    .map((line) => {
      const product = line.product;
      const variant = line.variant ? product.variants?.find((v) => v._id === line.variant) : null;
      return {
        ...product,
        quantity: line.quantity,
        key: lineKey(product._id, line.variant),
        lineId: line._id,
        variantId: line.variant || null,
        variantLabel: variant ? variant.options.join(" / ") : "",
        price: priceFor(product, variant),
        stock: variant ? variant.stock : product.stock,
        image: variant?.image || product.image,
        // A variant that was removed from the product can't be bought any more.
        unavailable: Boolean(line.variant && !variant),
      };
    });

const failure = (error, fallback) => error.response?.data?.message || fallback;

export const fetchCart = createAsyncThunk("cart/fetchCart", async (_, { rejectWithValue }) => {
  try {
    return toItems((await api.get("/cart")).data);
  } catch (error) {
    if (error.response?.status === 404) return [];
    return rejectWithValue(failure(error, "Failed to fetch cart"));
  }
});

/** addToCart(product) or addToCart({ product, variantId }) */
export const addToCart = createAsyncThunk("cart/addToCart", async (arg, { rejectWithValue }) => {
  const product = arg.product || arg;
  try {
    const res = await api.post("/cart", { productId: product._id, variantId: arg.variantId || undefined, quantity: 1 });
    return toItems(res.data);
  } catch (error) {
    return rejectWithValue(failure(error, "Failed to add to cart"));
  }
});

/** updateQuantity({ key, amount }). `productId` still works for products without options. */
export const updateQuantity = createAsyncThunk("cart/updateQuantity", async ({ key, productId, amount }, { getState, rejectWithValue }) => {
  try {
    const k = key || lineKey(productId, null);
    const item = getState().cart.items.find((i) => i.key === k);
    if (!item) return undefined;
    const newQty = item.quantity + amount;
    if (newQty <= 0) return toItems((await api.delete(`/cart/${item.lineId}`)).data);
    const res = await api.put("/cart", { productId: item._id, variantId: item.variantId || undefined, quantity: newQty });
    return toItems(res.data);
  } catch (error) {
    return rejectWithValue(failure(error, "Failed to update quantity"));
  }
});

/** removeItem(key) */
export const removeItem = createAsyncThunk("cart/removeItem", async (key, { getState, rejectWithValue }) => {
  try {
    const item = getState().cart.items.find((i) => i.key === key || i._id === key);
    if (!item) return undefined;
    return toItems((await api.delete(`/cart/${item.lineId}`)).data);
  } catch (error) {
    return rejectWithValue(failure(error, "Failed to remove item"));
  }
});

const cartSlice = createSlice({
  name: "cart",
  initialState: {
    items: [],
    loading: false,
    error: null,
  },
  reducers: {
    clearCart: (state) => {
      state.items = [];
    },
  },
  extraReducers: (builder) => {
    const set = (state, action) => {
      if (action.payload) state.items = action.payload;
    };
    builder
      .addCase(fetchCart.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchCart.fulfilled, (state, action) => {
        state.items = action.payload;
        state.loading = false;
      })
      .addCase(fetchCart.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(addToCart.fulfilled, set)
      .addCase(updateQuantity.fulfilled, set)
      .addCase(removeItem.fulfilled, set);
  },
});

export const { clearCart } = cartSlice.actions;

export const selectCartTotal = (state) =>
  state.cart.items.reduce((total, item) => total + item.price * item.quantity, 0);

export const selectCartCount = (state) =>
  state.cart.items.reduce((total, item) => total + item.quantity, 0);

export default cartSlice.reducer;
