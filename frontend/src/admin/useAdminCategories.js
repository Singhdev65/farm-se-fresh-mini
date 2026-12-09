import { useCallback, useEffect, useState } from "react";
import api from "./api";

/** All categories (including hidden ones) for admin forms and filters. */
export default function useAdminCategories() {
  const [categories, setCategories] = useState([]);
  const reload = useCallback(() => api.get("/admin/categories").then((r) => setCategories(r.data)).catch(() => {}), []);
  useEffect(() => {
    reload();
  }, [reload]);
  return { categories, reload };
}
