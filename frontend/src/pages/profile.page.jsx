import { useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import { User, Package, MapPin, Shield, AlertCircle, Download } from "lucide-react";
import toast from "react-hot-toast";
import api from "../api/client";
import { useSite } from "../site/context";
import ProfileHeader from "../features/account/ProfileHeader";
import OrdersTab from "../features/account/OrdersTab";
import SecurityTab from "../features/account/SecurityTab";
import PersonalInfoTab from "../features/account/PersonalInfoTab";
import AddressesTab from "../features/account/AddressesTab";
import DangerZoneTab from "../features/account/DangerZoneTab";

const TABS = [
  { id: "orders", label: "Your Orders", icon: Package },
  { id: "account", label: "Login & Security", icon: Shield },
  { id: "profile", label: "Personal Info", icon: User },
  { id: "addresses", label: "Your Addresses", icon: MapPin },
];

export default function ProfilePage() {
  const site = useSite();
  const user = useSelector((state) => state.auth.user);
  // The open tab lives in the URL (?tab=addresses), so it survives a refresh and can be linked to.
  const [params, setParams] = useSearchParams();
  const activeTab = [...TABS.map((t) => t.id), "danger"].includes(params.get("tab")) ? params.get("tab") : "orders";
  const openTab = (id) => setParams(id === "orders" ? {} : { tab: id });

  const downloadData = async () => {
    try {
      const res = await api.get("/auth/account/download-data", { responseType: "blob" });
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${site.shortName.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_data_${user._id}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Data export started!");
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (!user) return null;

  const navButton = (active) =>
    `w-full flex items-center gap-3 px-4 py-3 text-sm font-medium transition-all rounded-2xl ${active ? "bg-primary-50 text-primary-700 shadow-sm" : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"}`;

  return (
    <div className="bg-gray-50 min-h-screen pb-20">
      <ProfileHeader user={user} />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 mt-8 relative z-20">
        <div className="grid lg:grid-cols-4 gap-8">
          <aside className="lg:col-span-1">
            <nav aria-label="Account" className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden sticky top-24">
              <div className="p-2 space-y-1">
                {TABS.map((t) => (
                  <button key={t.id} type="button" onClick={() => openTab(t.id)} aria-current={activeTab === t.id ? "page" : undefined} className={navButton(activeTab === t.id)}>
                    <t.icon className={`h-5 w-5 ${activeTab === t.id ? "text-primary-700" : "text-gray-400"}`} aria-hidden="true" />
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="border-t border-gray-100 p-2 mt-2">
                <button type="button" onClick={downloadData} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-gray-500 hover:bg-primary-50 hover:text-primary-700 rounded-2xl transition-all">
                  <Download className="h-5 w-5 text-gray-400" aria-hidden="true" /> Request Data Export
                </button>
                <button type="button" onClick={() => openTab("danger")} aria-current={activeTab === "danger" ? "page" : undefined} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-red-500 hover:bg-red-50 rounded-2xl transition-all">
                  <AlertCircle className="h-5 w-5 text-red-400" aria-hidden="true" /> Danger Zone
                </button>
              </div>
            </nav>
          </aside>

          <main className="lg:col-span-3 space-y-6">
            {activeTab === "orders" && <OrdersTab />}
            {activeTab === "account" && <SecurityTab user={user} />}
            {activeTab === "profile" && <PersonalInfoTab user={user} />}
            {activeTab === "addresses" && <AddressesTab />}
            {activeTab === "danger" && <DangerZoneTab />}
          </main>
        </div>
      </div>
    </div>
  );
}
