import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from "../../api/client";

export const fetchWishlist = createAsyncThunk(
  "wishlist/fetchWishlist",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get("/wishlist");
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to fetch wishlist");
    }
  }
);

export const toggleWishlist = createAsyncThunk(
  "wishlist/toggleWishlist",
  async (product, { getState, rejectWithValue }) => {
    try {
      const state = getState();
      const isWishlisted = state.wishlist.items.some((p) => p._id === product._id);
      
      if (isWishlisted) {
        const res = await api.delete(`/wishlist/${product._id}`);
        return res.data;
      } else {
        const res = await api.post("/wishlist", { productId: product._id });
        return res.data;
      }
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to toggle wishlist");
    }
  }
);

const wishlistSlice = createSlice({
  name: "wishlist",
  initialState: {
    items: [],
    loading: false,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchWishlist.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchWishlist.fulfilled, (state, action) => {
        state.items = action.payload;
        state.loading = false;
      })
      .addCase(fetchWishlist.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(toggleWishlist.fulfilled, (state, action) => {
        state.items = action.payload;
      });
  },
});

export default wishlistSlice.reducer;

/** Whether a product is on the wishlist (a boolean, so a card only re-renders when its own answer changes). */
export const selectIsWishlisted = (state, productId) => state.wishlist.items.some((p) => p._id === productId);
