import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShoppingBag, Package, Users, Wallet, AlertTriangle } from "lucide-react";
import api, { errorMessage } from "../api";
import { usePrice } from "../../site/context";
import { PageHeader, Card, Spinner, Badge } from "../ui";
import { statusLabel, statusColor } from "../styles";

export default function Dashboard() {
  const price = usePrice();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/admin/dashboard").then((r) => setData(r.data)).catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) return <Card className="p-6 text-red-600 text-sm">{error}</Card>;
  if (!data) return <Spinner />;

  const { stats, recentOrders, ordersByStatus = {}, lowStock = [] } = data;
  const needsAction = (ordersByStatus.pending || 0) + (ordersByStatus.confirmed || 0) + (ordersByStatus.returned_requested || 0);
  const tiles = [
    { label: "Revenue (not cancelled)", value: price(stats.totalRevenue), icon: Wallet },
    { label: "Orders", value: stats.totalOrders, icon: ShoppingBag, to: "/admin/orders" },
    { label: "Products", value: stats.totalProducts, icon: Package, to: "/admin/products" },
    { label: "Customers", value: stats.totalUsers, icon: Users, to: "/admin/users" },
  ];

  return (
    <div>
      <PageHeader title="Dashboard" subtitle={needsAction ? `${needsAction} order(s) need attention` : "Everything is up to date"} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {tiles.map(({ label, value, icon: Icon, to }) => {
          const body = (
            <Card className="p-5 h-full hover:border-primary-200 transition-colors">
              <Icon className="h-5 w-5 text-primary-700 mb-3" />
              <p className="text-2xl font-display font-bold text-gray-900">{value}</p>
              <p className="text-xs text-gray-500 mt-1">{label}</p>
            </Card>
          );
          return to ? <Link key={label} to={to}>{body}</Link> : <div key={label}>{body}</div>;
        })}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h2 className="font-semibold text-gray-900">Recent orders</h2>
            <Link to="/admin/orders" className="text-sm text-primary-700 font-medium hover:underline">All orders</Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="p-5 text-sm text-gray-400">No orders yet.</p>
          ) : (
            <ul className="divide-y divide-gray-50">
              {recentOrders.map((o) => (
                <li key={o._id}>
                  <Link to={`/order/${o._id}`} className="flex items-center justify-between px-5 py-3 hover:bg-gray-50 text-sm">
                    <div>
                      <p className="font-medium text-gray-900">#{o.orderId || o._id.slice(-6)}</p>
                      <p className="text-xs text-gray-500">{o.user?.name || "Deleted user"} · {new Date(o.createdAt).toLocaleDateString()}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-gray-900">{price(o.totalPrice, o.currency)}</p>
                      <Badge color={statusColor(o.status)}>{statusLabel(o.status)}</Badge>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            <h2 className="font-semibold text-gray-900">Low stock</h2>
          </div>
          {lowStock.length === 0 ? (
            <p className="p-5 text-sm text-gray-400">Nothing is running low.</p>
          ) : (
            <ul className="divide-y divide-gray-50">
              {lowStock.map((p) => (
                <li key={p._id}>
                  <Link to={`/admin/products/${p._id}`} className="flex items-center justify-between px-5 py-3 hover:bg-gray-50 text-sm">
                    <span className="truncate text-gray-800">{p.name}</span>
                    <Badge color={p.stock === 0 ? "red" : "amber"}>{p.stock} left</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
