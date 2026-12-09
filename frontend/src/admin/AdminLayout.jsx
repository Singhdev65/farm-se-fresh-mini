import { NavLink, Outlet } from "react-router-dom";
import { LayoutDashboard, ShoppingBag, Package, Tags, Ticket, Users, Settings, Upload } from "lucide-react";
import { useSite } from "../site/context";

const NAV = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { to: "/admin/products", label: "Products", icon: Package },
  { to: "/admin/import", label: "Import / export", icon: Upload },
  { to: "/admin/categories", label: "Categories", icon: Tags },
  { to: "/admin/coupons", label: "Coupons", icon: Ticket },
  { to: "/admin/users", label: "Customers", icon: Users },
  { to: "/admin/settings", label: "Store settings", icon: Settings },
];

export default function AdminLayout() {
  const site = useSite();
  return (
    <div className="bg-gray-50 min-h-[calc(100vh-4rem)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col lg:flex-row gap-6">
        <aside className="lg:w-56 shrink-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 px-3 mb-2">{site.shortName} admin</p>
          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors ${
                    isActive ? "bg-primary-700 text-white" : "text-gray-600 hover:bg-white"
                  }`
                }
              >
                <Icon className="h-4 w-4" /> {label}
              </NavLink>
            ))}
          </nav>
        </aside>
        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
