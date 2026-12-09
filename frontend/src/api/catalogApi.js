import { createApi } from "@reduxjs/toolkit/query/react";
import api from "./client";

// RTK Query on top of the shared axios client (so auth headers and token refresh still apply).
// Catalog reads are cached and shared: the home page, the listing, a product page and its
// related products reuse each other's data instead of fetching the same thing again.
const axiosBaseQuery = async ({ url, method = "get", data, params }) => {
  try {
    const res = await api.request({ url, method, data, params });
    return { data: res.data, meta: { headers: res.headers } };
  } catch (err) {
    return { error: { status: err.response?.status, message: err.response?.data?.message || err.message } };
  }
};

const clean = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""));

export const PAGE_SIZE = 24;

export const catalogApi = createApi({
  reducerPath: "catalogApi",
  baseQuery: axiosBaseQuery,
  // Matches the API's Cache-Control (60 s): long enough to make back/forward instant.
  keepUnusedDataFor: 60,
  tagTypes: ["Product", "Category"],
  endpoints: (build) => ({
    /** A short list, e.g. { limit: 8 } for the home page or { category, limit: 5 } for related products. */
    getProducts: build.query({
      query: (params = {}) => ({ url: "/products", params: clean(params) }),
      providesTags: (result = []) => [...result.map((p) => ({ type: "Product", id: p._id })), { type: "Product", id: "LIST" }],
    }),

    /** The listing page: filters plus "Show more" paging, X-Total-Count and X-Price-Max. */
    browseProducts: build.infiniteQuery({
      infiniteQueryOptions: {
        initialPageParam: 1,
        getNextPageParam: (lastPage, allPages, lastPageParam) =>
          allPages.reduce((n, p) => n + p.items.length, 0) < lastPage.total ? lastPageParam + 1 : undefined,
      },
      query: ({ queryArg, pageParam }) => ({
        url: "/products",
        params: clean({ ...queryArg, page: pageParam, limit: PAGE_SIZE }),
      }),
      transformResponse: (items, meta) => ({
        items,
        total: Number(meta?.headers?.["x-total-count"]) || items.length,
        maxPrice: Number(meta?.headers?.["x-price-max"]) || 0,
      }),
      providesTags: [{ type: "Product", id: "LIST" }],
    }),

    getProduct: build.query({
      query: (id) => ({ url: `/products/${id}` }),
      providesTags: (result, error, id) => [{ type: "Product", id }],
    }),

    getCategories: build.query({
      query: () => ({ url: "/categories" }),
      keepUnusedDataFor: 300,
      providesTags: ["Category"],
    }),

    submitReview: build.mutation({
      query: ({ id, review }) => ({ url: `/products/${id}/reviews`, method: "post", data: review }),
      invalidatesTags: (result, error, { id }) => [{ type: "Product", id }],
    }),
  }),
});

export const {
  useGetProductsQuery,
  useBrowseProductsInfiniteQuery,
  useGetProductQuery,
  useGetCategoriesQuery,
  useSubmitReviewMutation,
  usePrefetch,
} = catalogApi;
