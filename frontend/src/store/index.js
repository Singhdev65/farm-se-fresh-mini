import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./slices/authSlice";
import cartReducer from "./slices/cartSlice";
import wishlistReducer from "./slices/wishlistSlice";
import addressReducer from "./slices/addressSlice";
import orderReducer from "./slices/orderSlice";
import { catalogApi } from "../api/catalogApi";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    cart: cartReducer,
    wishlist: wishlistReducer,
    address: addressReducer,
    order: orderReducer,
    [catalogApi.reducerPath]: catalogApi.reducer,
  },
  middleware: (getDefault) => getDefault().concat(catalogApi.middleware),
});
