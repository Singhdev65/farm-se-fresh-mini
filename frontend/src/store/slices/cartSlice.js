import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from "../../api/axios";

const userId = "12345"; // Temporarily keeping the static userId as in context

export const fetchCart = createAsyncThunk(
  "cart/fetchCart",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get(`/cart/${userId}`);
      return response.data.items.map((item) => ({
        ...item.product,
        quantity: item.quantity,
      }));
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to fetch cart");
    }
  }
);

export const addToCart = createAsyncThunk(
  "cart/addToCart",
  async (product, { rejectWithValue }) => {
    try {
      const response = await api.post(`/cart/${userId}`, {
        productId: product._id,
        quantity: 1,
      });
      return response.data.items.map((item) => ({
        ...item.product,
        quantity: item.quantity,
      }));
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to add to cart");
    }
  }
);

export const updateQuantity = createAsyncThunk(
  "cart/updateQuantity",
  async ({ productId, amount }, { getState, rejectWithValue }) => {
    try {
      const state = getState();
      const item = state.cart.items.find((i) => i._id === productId);
      if (!item) return;

      const newQty = item.quantity + amount;
      if (newQty <= 0) {
        const res = await api.delete(`/cart/${userId}/${productId}`);
        return res.data.items.map((item) => ({
          ...item.product,
          quantity: item.quantity,
        }));
      }

      const res = await api.put(`/cart/${userId}`, {
        productId,
        quantity: newQty,
      });
      return res.data.items.map((item) => ({
        ...item.product,
        quantity: item.quantity,
      }));
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to update quantity");
    }
  }
);

export const removeItem = createAsyncThunk(
  "cart/removeItem",
  async (productId, { rejectWithValue }) => {
    try {
      const response = await api.delete(`/cart/${userId}/${productId}`);
      return response.data.items.map((item) => ({
        ...item.product,
        quantity: item.quantity,
      }));
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to remove item");
    }
  }
);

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
      .addCase(addToCart.fulfilled, (state, action) => {
        state.items = action.payload;
      })
      .addCase(updateQuantity.fulfilled, (state, action) => {
        if (action.payload) state.items = action.payload;
      })
      .addCase(removeItem.fulfilled, (state, action) => {
        state.items = action.payload;
      });
  },
});

export const { clearCart } = cartSlice.actions;

export const selectCartTotal = (state) =>
  state.cart.items.reduce((total, item) => total + item.price * item.quantity, 0);

export const selectCartCount = (state) =>
  state.cart.items.reduce((total, item) => total + item.quantity, 0);

export default cartSlice.reducer;
