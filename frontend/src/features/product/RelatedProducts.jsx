import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useGetProductsQuery } from "../../api/catalogApi";
import ProductCard from "./ProductCard";

/** Up to four other products from the same category. */
export default function RelatedProducts({ category, excludeId }) {
  const { data = [] } = useGetProductsQuery({ category, limit: 5 }, { skip: !category });
  const related = data.filter((p) => p._id !== excludeId).slice(0, 4);
  if (!related.length) return null;
  return (
    <section className="border-t border-gray-100 pt-16">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-3xl font-display font-bold text-gray-900">Similar Products</h2>
        <Link to={`/products?category=${encodeURIComponent(category)}`} className="text-primary-700 font-bold text-sm hover:underline flex items-center gap-1">
          View all <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        {related.map((p) => <ProductCard key={p._id} product={p} />)}
      </div>
    </section>
  );
}
