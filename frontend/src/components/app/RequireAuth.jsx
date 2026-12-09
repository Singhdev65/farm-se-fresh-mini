import { useSelector } from "react-redux";
import { Navigate, useLocation } from "react-router-dom";

// Sends signed-out visitors to /login and brings them back afterwards.
export default function RequireAuth({ children }) {
  const token = useSelector((state) => state.auth.token);
  const location = useLocation();
  if (!token) {
    sessionStorage.setItem("redirectAfterLogin", location.pathname + location.search);
    return <Navigate to="/login" replace />;
  }
  return children;
}
