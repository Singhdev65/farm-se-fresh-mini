import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
      <p className="text-6xl font-display font-bold text-primary-700 mb-2">404</p>
      <h1 className="text-2xl font-display font-bold text-gray-900 mb-2">We couldn't find that page</h1>
      <p className="text-gray-500 mb-6">It may have moved, or the link may be wrong.</p>
      <Link to="/products" className="px-6 py-3 bg-primary-700 hover:bg-primary-600 text-white font-bold rounded-2xl transition-colors">
        Browse products
      </Link>
    </div>
  );
}
