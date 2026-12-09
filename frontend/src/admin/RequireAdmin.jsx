import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import RequireAuth from "../components/app/RequireAuth";

// Signed-out visitors go to login; signed-in non-admins see a short notice.
export default function RequireAdmin({ children }) {
  const user = useSelector((state) => state.auth.user);
  return (
    <RequireAuth>
      {user?.role === "admin" ? (
        children
      ) : (
        <div className="max-w-md mx-auto py-24 text-center">
          <h1 className="text-2xl font-display font-bold text-gray-900 mb-2">Admins only</h1>
          <p className="text-gray-500 mb-6">This area is for the store's staff. Ask the store owner if you need access.</p>
          <Link to="/" className="text-primary-700 font-semibold hover:underline">Back to the shop</Link>
        </div>
      )}
    </RequireAuth>
  );
}
