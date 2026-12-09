import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from "../../api/axios";

export const fetchProductById = createAsyncThunk(
  "product/fetchById",
  async (id, { rejectWithValue }) => {
    try {
      const response = await api.get(`/products/${id}`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to fetch product");
    }
  }
);

export const fetchRelatedProducts = createAsyncThunk(
  "product/fetchRelated",
  async ({ category, currentId }, { rejectWithValue }) => {
    try {
      const response = await api.get("/products", { params: { category, limit: 5 } });
      return response.data.filter((p) => p._id !== currentId).slice(0, 4);
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to fetch related products");
    }
  }
);

export const submitProductReview = createAsyncThunk(
  "product/submitReview",
  async ({ id, reviewData }, { dispatch, rejectWithValue }) => {
    try {
      const response = await api.post(`/products/${id}/reviews`, reviewData);
      dispatch(fetchProductById(id));
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to submit review");
    }
  }
);

const productSlice = createSlice({
  name: "product",
  initialState: {
    currentProduct: null,
    relatedProducts: [],
    loading: false,
    error: null,
    submittingReview: false,
  },
  reducers: {
    clearProduct: (state) => {
      state.currentProduct = null;
      state.relatedProducts = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProductById.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchProductById.fulfilled, (state, action) => {
        state.currentProduct = action.payload;
        state.loading = false;
      })
      .addCase(fetchProductById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchRelatedProducts.fulfilled, (state, action) => {
        state.relatedProducts = action.payload;
      })
      .addCase(submitProductReview.pending, (state) => {
        state.submittingReview = true;
      })
      .addCase(submitProductReview.fulfilled, (state) => {
        state.submittingReview = false;
      })
      .addCase(submitProductReview.rejected, (state, action) => {
        state.submittingReview = false;
        state.error = action.payload;
      });
  },
});

export const { clearProduct } = productSlice.actions;
export default productSlice.reducer;
