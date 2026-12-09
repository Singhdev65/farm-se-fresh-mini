import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, Archive, RotateCcw } from "lucide-react";
import toast from "react-hot-toast";
import api, { getPage, errorMessage } from "../api";
import { usePrice } from "../../site/context";
import useCategories from "../useAdminCategories";
import { PageHeader, Card, Spinner, Empty, Badge, Pagination } from "../ui";
import { inputClass, buttonClass } from "../styles";

const LIMIT = 25;

export default function Products() {
  const price = usePrice();
  const { categories } = useCategories();
  const [filters, setFilters] = useState({ search: "", category: "", status: "active" });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);

  const load = useCallback(() => {
    getPage("/admin/products", { ...filters, page, limit: LIMIT })
      .then(setData)
      .catch((e) => toast.error(errorMessage(e)));
  }, [filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  const setFilter = (k, v) => {
    setPage(1);
    setFilters((f) => ({ ...f, [k]: v }));
  };

  const setArchived = async (p, archived) => {
    try {
      if (archived) await api.delete(`/admin/products/${p._id}`);
      else await api.put(`/admin/products/${p._id}`, { archived: false });
      toast.success(archived ? `${p.name} archived` : `${p.name} is back in the shop`);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div>
      <PageHeader
        title="Products"
        subtitle={data ? `${data.total} product(s)` : ""}
        actions={<Link to="/admin/products/new" className={buttonClass.primary}><Plus className="h-4 w-4" /> Add product</Link>}
      />
      <Card>
        <div className="flex flex-col md:flex-row gap-3 p-4 border-b border-gray-100">
          <form className="relative flex-1" onSubmit={(e) => { e.preventDefault(); setFilter("search", search); }}>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input className={`${inputClass} pl-9`} placeholder="Name, SKU or brand" value={search} onChange={(e) => setSearch(e.target.value)} />
          </form>
          <select className={`${inputClass} md:w-48`} value={filters.category} onChange={(e) => setFilter("category", e.target.value)} aria-label="Category">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c._id} value={c.name}>{c.name}</option>)}
          </select>
          <select className={`${inputClass} md:w-36`} value={filters.status} onChange={(e) => setFilter("status", e.target.value)} aria-label="Status">
            <option value="active">In the shop</option>
            <option value="archived">Archived</option>
            <option value="all">All</option>
          </select>
        </div>

        {!data ? (
          <Spinner />
        ) : data.items.length === 0 ? (
          <Empty>
            No products match. <Link to="/admin/products/new" className="text-primary-700 font-semibold">Add one</Link> or{" "}
            <Link to="/admin/import" className="text-primary-700 font-semibold">import a CSV</Link>.
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-gray-500 bg-gray-50">
                <tr>
                  <th className="px-4 py-2 font-medium">Product</th>
                  <th className="px-4 py-2 font-medium">Category</th>
                  <th className="px-4 py-2 font-medium">Price</th>
                  <th className="px-4 py-2 font-medium">Stock</th>
                  <th className="px-4 py-2 font-medium sr-only">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {data.items.map((p) => (
                  <tr key={p._id}>
                    <td className="px-4 py-3">
                      <Link to={`/admin/products/${p._id}`} className="flex items-center gap-3 group">
                        <div className="w-10 h-10 rounded-lg bg-gray-100 overflow-hidden shrink-0">
                          {p.image && <img loading="lazy" decoding="async" src={p.image} alt="" className="w-full h-full object-cover" />}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-gray-900 group-hover:text-primary-700 truncate">{p.name}</p>
                          <p className="text-xs text-gray-400">{p.sku || "No SKU"}{p.unit ? ` · ${p.unit}` : ""}</p>
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{p.category}</td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-gray-900">{price(p.price)}</span>
                      {p.discount > 0 && <Badge color="red">-{p.discount}%</Badge>}
                    </td>
                    <td className="px-4 py-3">
                      <Badge color={p.stock === 0 ? "red" : p.stock <= 5 ? "amber" : "green"}>{p.stock}</Badge>
                      {p.archived && <span className="ml-1"><Badge>Archived</Badge></span>}
                      {p.isApproved === false && <span className="ml-1"><Badge color="red">Hidden</Badge></span>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {p.archived ? (
                        <button onClick={() => setArchived(p, false)} className={buttonClass.secondary}><RotateCcw className="h-4 w-4" /> Restore</button>
                      ) : (
                        <button onClick={() => setArchived(p, true)} className={buttonClass.secondary}><Archive className="h-4 w-4" /> Archive</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination page={page} total={data.total} limit={LIMIT} onChange={setPage} />}
      </Card>
    </div>
  );
}
