import { useSelector } from "react-redux";
import { Navigate, useLocation } from "react-router-dom";
import PageLoader from "./PageLoader";

// Sends signed-out visitors to /login and brings them back afterwards.
// Signed-in visitors see a loader until their account has loaded.
export default function RequireAuth({ children }) {
  const { token, user, loading } = useSelector((state) => state.auth);
  const location = useLocation();
  if (!token) {
    sessionStorage.setItem("redirectAfterLogin", location.pathname + location.search);
    return <Navigate to="/login" replace />;
  }
  if (!user && loading) return <PageLoader />;
  return children;
}
