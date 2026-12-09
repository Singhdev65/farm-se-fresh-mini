import api from "../api/client";

// Error text from the API, or a fallback.
export const errorMessage = (err, fallback = "Something went wrong") => err?.response?.data?.message || err?.message || fallback;

// GET a paged admin list. Returns { items, total }.
export const getPage = async (path, params) => {
  const res = await api.get(path, { params });
  return { items: res.data, total: Number(res.headers["x-total-count"] ?? res.data.length) };
};

// Download a file the API returns (CSV export), keeping the auth header.
export const download = async (path, filename) => {
  const res = await api.get(path, { responseType: "blob" });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

export const uploadImage = async (file) => {
  const form = new FormData();
  form.append("image", file);
  const res = await api.post("/admin/uploads", form, { headers: { "Content-Type": "multipart/form-data" } });
  return res.data.url;
};

export default api;
