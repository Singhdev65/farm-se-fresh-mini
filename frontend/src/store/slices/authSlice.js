import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from "../../api/client";

export const fetchCurrentUser = createAsyncThunk(
  "auth/fetchCurrentUser",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get("/auth/me");
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to fetch user");
    }
  }
);

export const loginUser = createAsyncThunk(
  "auth/login",
  async ({ email, password }, { dispatch, rejectWithValue }) => {
    try {
      const response = await api.post("/auth/login", { email, password });
      if (response.data.require2FA) return response.data;
      dispatch(setSession(response.data));
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Login failed");
    }
  }
);

export const registerUser = createAsyncThunk(
  "auth/register",
  async ({ name, email, password, phone }, { rejectWithValue }) => {
    try {
      const response = await api.post("/auth/register", { name, email, password, phone });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Registration failed");
    }
  }
);

export const verifyRegisterOTP = createAsyncThunk(
  "auth/verifyOTP",
  async ({ userId, otp }, { dispatch, rejectWithValue }) => {
    try {
      const response = await api.post("/auth/verify-otp", { userId, otp });
      dispatch(setSession(response.data));
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "OTP verification failed");
    }
  }
);

export const googleLogin = createAsyncThunk(
  "auth/googleLogin",
  async (credential, { dispatch, rejectWithValue }) => {
    try {
      const response = await api.post("/auth/google", { credential });
      if (response.data.require2FA) return response.data;
      dispatch(setSession(response.data));
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Google login failed");
    }
  }
);

export const sendLoginOTP = createAsyncThunk(
  "auth/sendLoginOTP",
  async (email, { rejectWithValue }) => {
    try {
      const response = await api.post("/auth/login-otp/send", { email });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to send OTP");
    }
  }
);

export const loginWithOTP = createAsyncThunk(
  "auth/loginWithOTP",
  async ({ email, otp }, { dispatch, rejectWithValue }) => {
    try {
      const response = await api.post("/auth/login-otp/verify", { email, otp });
      if (response.data.require2FA) return response.data;
      dispatch(setSession(response.data));
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "OTP Login failed");
    }
  }
);

export const verify2FALogin = createAsyncThunk(
  "auth/verify2FALogin",
  async ({ tempToken, code }, { dispatch, rejectWithValue }) => {
    try {
      const response = await api.post("/auth/2fa/validate", { tempToken, code });
      dispatch(setSession(response.data));
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "2FA verification failed");
    }
  }
);

export const logoutAll = createAsyncThunk(
  "auth/logoutAll",
  async (_, { dispatch, rejectWithValue }) => {
    try {
      await api.post("/auth/logout-all");
      dispatch(logout());
      return true;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Logout all failed");
    }
  }
);

export const fetchSessions = createAsyncThunk(
  "auth/fetchSessions",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get("/auth/sessions");
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to fetch sessions");
    }
  }
);

export const updateProfile = createAsyncThunk(
  "auth/updateProfile",
  async (formData, { dispatch, rejectWithValue }) => {
    try {
      const response = await api.put("/auth/profile", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      dispatch(setUser(response.data.user));
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Profile update failed");
    }
  }
);

export const changePassword = createAsyncThunk(
  "auth/changePassword",
  async ({ currentPassword, newPassword }, { dispatch, rejectWithValue }) => {
    try {
      const response = await api.put("/auth/change-password", { currentPassword, newPassword });
      // Changing the password signs out every session; keep this one with the new tokens.
      if (response.data.accessToken) dispatch(setTokens(response.data));
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Password change failed");
    }
  }
);

export const setup2FA = createAsyncThunk(
  "auth/setup2FA",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.post("/auth/2fa/setup");
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "2FA setup failed");
    }
  }
);

export const verify2FA = createAsyncThunk(
  "auth/verify2FA",
  async (token, { dispatch, rejectWithValue }) => {
    try {
      const response = await api.post("/auth/2fa/verify", { token });
      dispatch(fetchCurrentUser());
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "2FA verification failed");
    }
  }
);

export const disable2FA = createAsyncThunk(
  "auth/disable2FA",
  async (token, { dispatch, rejectWithValue }) => {
    try {
      const response = await api.post("/auth/2fa/disable", { token });
      dispatch(fetchCurrentUser());
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "2FA disable failed");
    }
  }
);

export const deactivateAccount = createAsyncThunk(
  "auth/deactivateAccount",
  async (_, { dispatch, rejectWithValue }) => {
    try {
      await api.delete("/auth/deactivate");
      dispatch(logout());
      return true;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Deactivation failed");
    }
  }
);

export const deleteAccount = createAsyncThunk(
  "auth/deleteAccount",
  async (_, { dispatch, rejectWithValue }) => {
    try {
      await api.delete("/auth/delete-account");
      dispatch(logout());
      return true;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Deletion failed");
    }
  }
);

export const forgotPassword = createAsyncThunk(
  "auth/forgotPassword",
  async (email, { rejectWithValue }) => {
    try {
      const response = await api.post("/auth/forgot-password", { email });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to send reset link");
    }
  }
);

export const resetPassword = createAsyncThunk(
  "auth/resetPassword",
  async ({ token, password }, { rejectWithValue }) => {
    try {
      const response = await api.post("/auth/reset-password", { token, password });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Password reset failed");
    }
  }
);

const initialState = {
  user: null,
  token: localStorage.getItem("ff_token"),
  refreshToken: localStorage.getItem("ff_refresh"),
  loading: !!localStorage.getItem("ff_token"),
  error: null,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setSession: (state, action) => {
      const { accessToken, refreshToken, user } = action.payload;
      state.token = accessToken;
      state.refreshToken = refreshToken;
      state.user = user;
      state.loading = false;
      localStorage.setItem("ff_token", accessToken);
      if (refreshToken) localStorage.setItem("ff_refresh", refreshToken);
    },
    setTokens: (state, action) => {
      const { accessToken, refreshToken } = action.payload;
      state.token = accessToken;
      localStorage.setItem("ff_token", accessToken);
      if (refreshToken) {
        state.refreshToken = refreshToken;
        localStorage.setItem("ff_refresh", refreshToken);
      }
    },
    logout: (state) => {
      state.token = null;
      state.refreshToken = null;
      state.user = null;
      state.loading = false;
      localStorage.removeItem("ff_token");
      localStorage.removeItem("ff_refresh");
    },
    setUser: (state, action) => {
      state.user = action.payload;
      state.loading = false;
    },
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCurrentUser.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchCurrentUser.fulfilled, (state, action) => {
        state.user = action.payload;
        state.loading = false;
      })
      .addCase(fetchCurrentUser.rejected, (state, action) => {
        state.user = null;
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { setSession, setTokens, logout, setUser, setLoading } = authSlice.actions;
export default authSlice.reducer;
