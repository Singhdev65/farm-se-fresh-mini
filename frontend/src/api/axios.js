import axios from "axios";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request Interceptor: Attach token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("ff_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: refresh the access token once on 401.
// Concurrent 401s share one refresh request instead of each starting their own.
let refreshPromise = null;

const refreshAccessToken = () => {
  if (!refreshPromise) {
    const refreshToken = localStorage.getItem("ff_refresh");
    refreshPromise = (refreshToken
      ? axios.post(`${API_BASE}/auth/refresh-token`, { refreshToken }).then((res) => {
          localStorage.setItem("ff_token", res.data.accessToken);
          if (res.data.refreshToken) localStorage.setItem("ff_refresh", res.data.refreshToken);
          return res.data.accessToken;
        })
      : Promise.reject(new Error("No refresh token"))
    ).finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && localStorage.getItem("ff_refresh")) {
      originalRequest._retry = true;
      try {
        const accessToken = await refreshAccessToken();
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        // Session is over: clear it and send the user to log in.
        localStorage.removeItem("ff_token");
        localStorage.removeItem("ff_refresh");
        if (window.location.pathname !== "/login") window.location.href = "/login";
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default api;
