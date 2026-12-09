import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from "../../api/client";

export const fetchMyOrders = createAsyncThunk(
  "order/fetchMyOrders",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get("/orders/my");
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to fetch orders");
    }
  }
);

export const fetchOrderById = createAsyncThunk(
  "order/fetchById",
  async (id, { rejectWithValue }) => {
    try {
      const response = await api.get(`/orders/${id}`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to fetch order details");
    }
  }
);

export const placeOrder = createAsyncThunk(
  "order/placeOrder",
  async (orderData, { rejectWithValue }) => {
    try {
      const response = await api.post("/orders", orderData);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to place order");
    }
  }
);

export const returnOrder = createAsyncThunk(
  "order/return",
  async (orderId, { dispatch, rejectWithValue }) => {
    try {
      const response = await api.put(`/orders/${orderId}/return`);
      dispatch(fetchMyOrders());
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Return request failed");
    }
  }
);

export const cancelOrder = createAsyncThunk(
  "order/cancel",
  async (orderId, { dispatch, rejectWithValue }) => {
    try {
      const response = await api.put(`/orders/${orderId}/cancel`);
      dispatch(fetchOrderById(orderId));
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Cancellation failed");
    }
  }
);

export const validatePromo = createAsyncThunk(
  "order/validatePromo",
  async ({ code, totalPrice }, { rejectWithValue }) => {
    try {
      const response = await api.post("/promo/validate", { code, totalPrice });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Invalid coupon");
    }
  }
);

const orderSlice = createSlice({
  name: "order",
  initialState: {
    orders: [],
    currentOrder: null,
    loading: false,
    error: null,
  },
  reducers: {
    clearCurrentOrder: (state) => {
      state.currentOrder = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMyOrders.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchMyOrders.fulfilled, (state, action) => {
        state.orders = action.payload;
        state.loading = false;
      })
      .addCase(fetchMyOrders.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchOrderById.fulfilled, (state, action) => {
        state.currentOrder = action.payload;
      });
  },
});

export const { clearCurrentOrder } = orderSlice.actions;
export default orderSlice.reducer;
