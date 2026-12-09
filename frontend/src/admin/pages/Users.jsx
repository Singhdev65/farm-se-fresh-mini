import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Search } from "lucide-react";
import toast from "react-hot-toast";
import api, { getPage, errorMessage } from "../api";
import { PageHeader, Card, Spinner, Empty, Badge, Pagination } from "../ui";
import { inputClass, buttonClass } from "../styles";

const LIMIT = 25;

export default function Users() {
  const me = useSelector((s) => s.auth.user);
  const [filters, setFilters] = useState({ search: "", role: "" });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);

  const load = useCallback(() => {
    getPage("/admin/users", { ...filters, page, limit: LIMIT }).then(setData).catch((e) => toast.error(errorMessage(e)));
  }, [filters, page]);
  useEffect(() => {
    load();
  }, [load]);

  const update = async (u, body, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return;
    try {
      await api.put(`/admin/users/${u._id}`, body);
      toast.success("Account updated");
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div>
      <PageHeader title="Customers" subtitle={data ? `${data.total} account(s)` : ""} />
      <Card>
        <div className="flex flex-col md:flex-row gap-3 p-4 border-b border-gray-100">
          <form className="relative flex-1" onSubmit={(e) => { e.preventDefault(); setPage(1); setFilters({ ...filters, search }); }}>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input className={`${inputClass} pl-9`} placeholder="Name, email or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
          </form>
          <select className={`${inputClass} md:w-40`} value={filters.role} onChange={(e) => { setPage(1); setFilters({ ...filters, role: e.target.value }); }} aria-label="Role">
            <option value="">Everyone</option>
            <option value="user">Customers</option>
            <option value="admin">Admins</option>
          </select>
        </div>
        {!data ? (
          <Spinner />
        ) : data.items.length === 0 ? (
          <Empty>No accounts match.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-gray-500 bg-gray-50">
                <tr><th className="px-4 py-2 font-medium">Name</th><th className="px-4 py-2 font-medium">Joined</th><th className="px-4 py-2 font-medium">Status</th><th /></tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {data.items.map((u) => {
                  const isMe = u._id === me?._id;
                  return (
                    <tr key={u._id}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">{u.name} {isMe && <span className="text-xs text-gray-400">(you)</span>}</p>
                        <p className="text-xs text-gray-400">{u.email}{u.phone ? ` · ${u.phone}` : ""}</p>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{new Date(u.createdAt).toLocaleDateString()}</td>
                      <td className="px-4 py-3 space-x-1">
                        {u.role === "admin" && <Badge color="purple">Admin</Badge>}
                        {u.isBlocked ? <Badge color="red">Blocked</Badge> : <Badge color="green">Active</Badge>}
                        {u.isEmailVerified && <Badge color="blue">Verified</Badge>}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                        {!isMe && (
                          <>
                            <button className={buttonClass.secondary} onClick={() => update(u, { role: u.role === "admin" ? "user" : "admin" }, u.role === "admin" ? `Remove admin access from ${u.name}?` : `Give ${u.name} full admin access to this store?`)}>
                              {u.role === "admin" ? "Remove admin" : "Make admin"}
                            </button>
                            <button className={u.isBlocked ? buttonClass.secondary : buttonClass.danger} onClick={() => update(u, { isBlocked: !u.isBlocked }, u.isBlocked ? null : `Block ${u.name}? They will be signed out and can't sign in.`)}>
                              {u.isBlocked ? "Unblock" : "Block"}
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination page={page} total={data.total} limit={LIMIT} onChange={setPage} />}
      </Card>
    </div>
  );
}
