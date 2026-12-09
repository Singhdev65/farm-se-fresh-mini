import { useGetCategoriesQuery } from "../api/catalogApi";

const NONE = [];

/** Active categories from GET /categories, in the shop's display order. Empty until loaded. */
export default function useCategories() {
  const { data = NONE } = useGetCategoriesQuery();
  return data;
}
