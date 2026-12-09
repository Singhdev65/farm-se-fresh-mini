import { useEffect, useState } from "react";
import api from "../api/axios";

let cache = null;

/** Active categories from GET /categories, in the shop's display order. Empty until loaded. */
export default function useCategories() {
  const [categories, setCategories] = useState(cache || []);
  useEffect(() => {
    if (cache) return;
    let cancelled = false;
    api
      .get("/categories")
      .then((res) => {
        cache = res.data;
        if (!cancelled) setCategories(res.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return categories;
}
