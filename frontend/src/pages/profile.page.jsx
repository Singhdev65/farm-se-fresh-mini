import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { 
  User, Package, MapPin, Shield, Bell, Settings, LogOut, 
  Trash2, Edit2, Plus, CheckCircle, AlertCircle, Camera, 
  ChevronRight, Smartphone, Globe, CreditCard, Key, Monitor,
  Info, X, Mail, ArrowRight, Download, Zap, RefreshCw, BadgeCheck
} from "lucide-react";
import { useSelector, useDispatch } from "react-redux";
import { 
  logout, logoutAll, updateProfile, fetchSessions, 
  changePassword, setup2FA, verify2FA, disable2FA, 
  deactivateAccount, deleteAccount
} from "../store/slices/authSlice";
import { fetchMyOrders, returnOrder } from "../store/slices/orderSlice";
import { 
  addAddress, updateAddress, 
  deleteAddress, setDefaultAddress 
} from "../store/slices/addressSlice";
import toast from "react-hot-toast";

import api from "../api/axios";
import { usePrice, useSite } from "../site/context";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

const TABS = [
  { id: "orders", label: "Your Orders", icon: Package },
  { id: "account", label: "Login & Security", icon: Shield },
  { id: "profile", label: "Personal Info", icon: User },
  { id: "addresses", label: "Your Addresses", icon: MapPin },
  { id: "preferences", label: "Preferences", icon: Settings },
];

export default function ProfilePage() {
  const price = usePrice();
  const site = useSite();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  
  const { user } = useSelector((state) => state.auth);
  const { items: addresses } = useSelector((state) => state.address);
  const { orders } = useSelector((state) => state.order);
  
  const [activeTab, setActiveTab] = useState("orders");
  const [, setLoading] = useState(false);
  
  // States for various forms
  const [sessions, setSessions] = useState([]);
  const [passForm, setPassForm] = useState({ current: "", new: "", confirm: "" });
  const [twoFA, setTwoFA] = useState({ enabled: false, qrCode: "", secret: "", step: 0, code: "" });
  const [addrForm, setAddrForm] = useState({ open: false, editId: null, data: { label: "Home", name: "", phone: "", addressLine1: "", addressLine2: "", city: "", state: "", pincode: "", isDefault: false } });

  useEffect(() => {
    if (!user) { navigate("/login"); return; }
    if (activeTab === "orders") dispatch(fetchMyOrders());
    if (activeTab === "account") {
      dispatch(fetchSessions()).then(res => {
        if (fetchSessions.fulfilled.match(res)) setSessions(res.payload);
      });
      setTwoFA(prev => ({ ...prev, enabled: !!user?.twoFactorEnabled }));
    }
  }, [activeTab, user, dispatch, navigate]);

  const handleDownloadData = async () => {
    try {
      const res = await api.get("/auth/account/download-data", { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${site.shortName.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_data_${user._id}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast.success("Data export started!");
    } catch (err) { toast.error(err.message); }
  };

  const handleReturnOrder = async (orderId) => {
     if (!window.confirm("Do you want to request a return for this order?")) return;
     const resultAction = await dispatch(returnOrder(orderId));
     if (returnOrder.fulfilled.match(resultAction)) {
       toast.success("Return request submitted!");
     } else {
       toast.error(resultAction.payload);
     }
  };

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setLoading(true);
    const formData = new FormData(e.target);
    const resultAction = await dispatch(updateProfile(formData));
    if (updateProfile.fulfilled.match(resultAction)) {
      toast.success("Profile updated!");
    } else {
      toast.error(resultAction.payload);
    }
    setLoading(false);
  };

  const handleChangePass = async (e) => {
    e.preventDefault();
    if (passForm.new !== passForm.confirm) return toast.error("Passwords do not match");
    setLoading(true);
    const resultAction = await dispatch(changePassword({ currentPassword: passForm.current, newPassword: passForm.new }));
    if (changePassword.fulfilled.match(resultAction)) {
      toast.success("Password changed!");
      setPassForm({ current: "", new: "", confirm: "" });
    } else {
      toast.error(resultAction.payload);
    }
    setLoading(false);
  };

  const handleSetup2FA = async () => {
    const resultAction = await dispatch(setup2FA());
    if (setup2FA.fulfilled.match(resultAction)) {
      setTwoFA(prev => ({ ...prev, qrCode: resultAction.payload.qrCode, secret: resultAction.payload.secret, step: 1 }));
    } else {
      toast.error(resultAction.payload);
    }
  };

  const handleVerify2FA = async () => {
    const resultAction = await dispatch(verify2FA(twoFA.code));
    if (verify2FA.fulfilled.match(resultAction)) {
      setTwoFA(prev => ({ ...prev, enabled: true, step: 0, code: "" }));
      toast.success("2FA enabled!");
    } else {
      toast.error(resultAction.payload);
    }
  };

  const handleDisable2FA = async () => {
    const code = prompt("Enter 2FA code to disable:");
    if (!code) return;
    const resultAction = await dispatch(disable2FA(code));
    if (disable2FA.fulfilled.match(resultAction)) {
      setTwoFA(prev => ({ ...prev, enabled: false }));
      toast.success("2FA disabled");
    } else {
      toast.error(resultAction.payload);
    }
  };

  const handleAddressAction = async (e) => {
    e.preventDefault();
    let resultAction;
    if (addrForm.editId) {
      resultAction = await dispatch(updateAddress({ id: addrForm.editId, addressData: addrForm.data }));
    } else {
      resultAction = await dispatch(addAddress(addrForm.data));
    }

    if (addAddress.fulfilled.match(resultAction) || updateAddress.fulfilled.match(resultAction)) {
      setAddrForm({ open: false, editId: null, data: { label: "Home", name: "", phone: "", addressLine1: "", addressLine2: "", city: "", state: "", pincode: "", isDefault: false } });
    } else {
      toast.error(resultAction.payload);
    }
  };

  if (!user) return null;

  return (
    <div className="bg-gray-50 min-h-screen pb-20">
      {/* Profile Header */}
      <div className="bg-gradient-to-r from-primary-900 to-primary-800 text-white relative overflow-hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 relative z-10">
          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="relative group">
              <div className="w-24 h-24 rounded-full border-4 border-white/20 overflow-hidden bg-primary-700 flex items-center justify-center text-4xl font-bold">
                {user.profilePicture ? <img loading="lazy" decoding="async" src={user.profilePicture.startsWith("http") ? user.profilePicture : `${API_BASE}${user.profilePicture}`} className="w-full h-full object-cover" /> : user.name[0]}
              </div>
              <label className="absolute bottom-0 right-0 w-8 h-8 bg-secondary-500 rounded-full flex items-center justify-center cursor-pointer hover:bg-secondary-400 transition-colors shadow-lg">
                <Camera className="h-4 w-4 text-white" />
                <input type="file" className="hidden" onChange={(e) => {
                  const formData = new FormData();
                  formData.append("profilePicture", e.target.files[0]);
                  dispatch(updateProfile(formData)).then(() => toast.success("Photo updated!"));
                }} />
              </label>
            </div>
            <div className="text-center md:text-left flex-1">
              <div className="flex flex-col md:flex-row items-center gap-3">
                <h1 className="text-3xl font-display font-bold text-white">{user.name}</h1>
                {site.features.premiumMembership && user.isPremium && (
                  <span className="bg-amber-100 text-amber-700 text-[10px] font-black uppercase px-2 py-0.5 rounded-full flex items-center gap-1 border border-amber-200">
                    <Zap className="h-3 w-3 fill-amber-500" /> Premium Member
                  </span>
                )}
              </div>
              <p className="text-primary-200 mt-1 flex items-center justify-center md:justify-start gap-2">
                <Mail className="h-4 w-4" /> {user.email}
              </p>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 mt-4">
                <span className="px-3 py-1 bg-white/10 rounded-full text-xs font-semibold backdrop-blur-sm">Member since {new Date(user.createdAt).getFullYear()}</span>
                {user.isEmailVerified && <span className="px-3 py-1 bg-green-500/20 text-green-300 rounded-full text-xs font-semibold border border-green-500/30 flex items-center gap-1">
                  <CheckCircle className="h-3 w-3" /> Verified
                </span>}
                <span className="px-3 py-1 bg-white/10 rounded-full text-xs font-semibold backdrop-blur-sm flex items-center gap-1">
                  <BadgeCheck className="h-3.5 w-3.5 text-blue-400" /> {user.rewardPoints || 0} Reward Points
                </span>
              </div>
            </div>
            <button onClick={() => dispatch(logout())} className="px-6 py-2.5 bg-white/10 hover:bg-white/20 rounded-full text-sm font-semibold transition-all backdrop-blur-sm flex items-center gap-2">
              <LogOut className="h-4 w-4" /> Sign Out
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 mt-8 relative z-20">
        <div className="grid lg:grid-cols-4 gap-8">
          {/* Sidebar Nav */}
          <aside className="lg:col-span-1 border-gray-100">
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden sticky top-24">
              <div className="p-2 space-y-1">
                {TABS.map((t) => (
                  <button key={t.id} onClick={() => setActiveTab(t.id)}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium transition-all rounded-2xl ${activeTab === t.id ? "bg-primary-50 text-primary-700 shadow-sm" : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"}`}>
                    <t.icon className={`h-5 w-5 ${activeTab === t.id ? "text-primary-700" : "text-gray-400"}`} />
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="border-t border-gray-100 p-2 mt-2">
                <button onClick={handleDownloadData} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-gray-500 hover:bg-primary-50 hover:text-primary-700 rounded-2xl transition-all">
                  <Download className="h-5 w-5 text-gray-400" />
                  Request Data Export
                </button>
                <button onClick={() => navigate("/cart")} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-gray-500 hover:bg-gray-50 rounded-2xl transition-all">
                  <CreditCard className="h-5 w-5 text-gray-400" />
                  Payment Methods
                </button>
                <button onClick={() => setActiveTab("danger")} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-red-500 hover:bg-red-50 rounded-2xl transition-all">
                  <AlertCircle className="h-5 w-5 text-red-400" />
                  Danger Zone
                </button>
              </div>
            </div>
          </aside>

          {/* Main Content */}
          <main className="lg:col-span-3 space-y-6">
            
            {/* 📦 ORDERS TAB */}
            {activeTab === "orders" && (
              <div className="space-y-6 animate-fade-in">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-display font-bold text-gray-900">Your Orders</h2>
                  <div className="flex gap-2">
                    <select className="bg-white border border-gray-200 rounded-xl text-sm px-3 py-1.5 focus:ring-2 focus:ring-primary-100 focus:border-primary-500 outline-none">
                      <option>Last 3 months</option>
                      <option>Last 6 months</option>
                      <option>2023</option>
                    </select>
                  </div>
                </div>
                {orders.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-20 text-center">
                    <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-6">
                      <Package className="h-10 w-10 text-gray-200" />
                    </div>
                    <h3 className="text-xl font-display font-bold text-gray-800">No orders placed yet</h3>
                    <p className="text-gray-500 mt-2 mb-8 max-w-xs mx-auto">Browse the shop and place your first order!</p>
                    <Link to="/products" className="inline-flex items-center gap-2 px-8 py-3 bg-primary-700 text-white font-semibold rounded-full hover:bg-primary-600 transition-all shadow-md">
                      Start Shopping <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {orders.map((o) => (
                      <div key={o._id} className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md transition-shadow">
                        <div className="bg-gray-50 px-6 py-4 flex flex-wrap items-center justify-between gap-4 border-b border-gray-100">
                          <div className="flex gap-6 sm:gap-12">
                            <div><p className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Order Placed</p><p className="text-sm font-semibold text-gray-700">{new Date(o.createdAt).toLocaleDateString()}</p></div>
                            <div><p className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Total</p><p className="text-sm font-semibold text-gray-700">{price(o.totalPrice, o.currency)}</p></div>
                            <div><p className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Ship To</p><p className="text-sm font-semibold text-primary-700 hover:underline cursor-pointer">{o.shippingAddress?.name}</p></div>
                          </div>
                          <div><p className="text-[10px] uppercase font-bold text-gray-400 tracking-wider text-right">Order # {o.orderId || o._id.slice(-8)}</p><Link to={`/order/${o._id}`} className="text-xs font-semibold text-primary-700 hover:text-primary-900 block text-right mt-1">View Details</Link></div>
                        </div>
                        <div className="p-6">
                          <div className="flex flex-col md:flex-row gap-6">
                            <div className="flex-1 space-y-4">
                              <h4 className="font-bold text-gray-900">Items ({o.items?.length})</h4>
                              <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
                                {o.items?.map((item, i) => (
                                  <div key={i} className="flex-shrink-0 group relative">
                                    <div className="w-16 h-16 rounded-xl border border-gray-100 overflow-hidden bg-gray-50">
                                      <img loading="lazy" decoding="async" src={item.product?.image} className="w-full h-full object-cover group-hover:scale-110 transition-transform" />
                                    </div>
                                    <span className="absolute -top-2 -right-2 bg-primary-700 text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center border-2 border-white">{item.quantity}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                            <div className="w-full md:w-48 space-y-3">
                              <div className={`px-4 py-2 rounded-xl text-center text-[10px] font-black uppercase tracking-widest ${
                                o.status === "delivered" ? "bg-green-100 text-green-700" : 
                                o.status === "cancelled" ? "bg-red-100 text-red-700" : 
                                o.status === "returned_requested" ? "bg-orange-100 text-orange-700" :
                                "bg-blue-100 text-blue-700"
                              }`}>
                                {o.status.replace("_", " ")}
                              </div>
                              <button onClick={() => navigate(`/order/${o._id}`)} className="w-full py-2 bg-primary-50 text-primary-700 text-[10px] font-black uppercase rounded-xl hover:bg-primary-100 transition-colors">Track Shipment</button>
                              
                              {o.status === "delivered" && (
                                <button onClick={() => handleReturnOrder(o._id)} className="w-full py-2 border border-orange-200 text-orange-600 text-[10px] font-black uppercase rounded-xl hover:bg-orange-50 transition-colors flex items-center justify-center gap-1">
                                  <RefreshCw className="h-3 w-3" /> Return Order
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 🔐 ACCOUNT (Login & Security) TAB */}
            {activeTab === "account" && (
              <div className="space-y-6 animate-fade-in">
                <h2 className="text-2xl font-display font-bold text-gray-900">Login & Security</h2>
                
                {/* 2FA Section */}
                <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8">
                  <div className="flex items-start justify-between gap-4 mb-6">
                    <div className="flex gap-4">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${twoFA.enabled ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}>
                        <Smartphone className="h-6 w-6" />
                      </div>
                      <div>
                        <h3 className="font-bold text-gray-900">Two-Factor Authentication (2FA)</h3>
                        <p className="text-sm text-gray-500 mt-1">Add an extra layer of security to your account.</p>
                      </div>
                    </div>
                    {!twoFA.enabled ? (
                      <button onClick={handleSetup2FA} className="px-6 py-2 bg-primary-700 text-white text-xs font-bold rounded-full hover:bg-primary-600 transition-all">Setup 2FA</button>
                    ) : (
                      <button onClick={handleDisable2FA} className="px-6 py-2 border border-red-200 text-red-600 text-xs font-bold rounded-full hover:bg-red-50 transition-all">Disable</button>
                    )}
                  </div>

                  {twoFA.step === 1 && (
                    <div className="bg-gray-50 rounded-2xl p-6 border border-gray-100 animate-slide-up">
                      <div className="flex flex-col md:flex-row gap-8 items-center">
                        <div className="bg-white p-4 rounded-2xl shadow-sm"><img loading="lazy" decoding="async" src={twoFA.qrCode} className="w-40 h-40" /></div>
                        <div className="flex-1 space-y-4">
                          <h4 className="font-bold text-gray-800">Scan QR Code</h4>
                          <p className="text-xs text-gray-500 leading-relaxed">Scan this QR code with your authenticator app (Google Authenticator, Authy). If you can't scan, use this secret: <code className="block mt-2 bg-white px-3 py-1.5 rounded-lg border font-mono text-primary-700">{twoFA.secret}</code></p>
                          <div className="flex gap-2">
                            <input type="text" placeholder="Enter 6-digit code" value={twoFA.code} onChange={(e) => setTwoFA(p => ({ ...p, code: e.target.value }))}
                              className="flex-1 px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary-100 outline-none" />
                            <button onClick={handleVerify2FA} className="bg-primary-700 text-white px-6 rounded-xl font-bold text-xs">Verify</button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Change Password */}
                <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8">
                  <div className="flex items-center gap-4 mb-6"><div className="w-12 h-12 bg-primary-50 rounded-2xl flex items-center justify-center text-primary-700"><Key className="h-6 w-6" /></div><h3 className="font-bold text-gray-900">Change Password</h3></div>
                  <form onSubmit={handleChangePass} className="grid md:grid-cols-3 gap-4">
                    <input type="password" placeholder="Current Password" required value={passForm.current} onChange={(e) => setPassForm(p => ({ ...p, current: e.target.value }))} className="px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:bg-white focus:border-primary-500" />
                    <input type="password" placeholder="New Password" required value={passForm.new} onChange={(e) => setPassForm(p => ({ ...p, new: e.target.value }))} className="px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:bg-white focus:border-primary-500" />
                    <button type="submit" className="bg-primary-700 text-white font-bold text-sm rounded-xl py-3 hover:bg-primary-600 transition-colors shadow-sm">Update Password</button>
                  </form>
                </div>

                {/* Active Sessions */}
                <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                  <div className="p-8 border-b border-gray-100 flex items-center justify-between">
                    <div><h3 className="font-bold text-gray-900">Active Devices</h3><p className="text-xs text-gray-500 mt-1">Manage your logged-in sessions across all devices.</p></div>
                    <button onClick={() => dispatch(logoutAll())} className="text-xs font-bold text-red-500 hover:underline">Logout from all devices</button>
                  </div>
                  <div className="divide-y divide-gray-50">
                    {sessions.map((s, i) => (
                      <div key={i} className="p-6 flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-gray-50 flex items-center justify-center text-gray-400">
                          {s.device.includes("Mobile") ? <Smartphone className="h-5 w-5" /> : <Monitor className="h-5 w-5" />}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-bold text-gray-900">{s.device} {i === 0 && <span className="ml-2 px-2 py-0.5 bg-green-100 text-green-700 text-[10px] rounded-full uppercase">Current</span>}</p>
                          <p className="text-xs text-gray-400 mt-0.5">{s.ip} • Last active {new Date(s.lastUsed).toLocaleString()}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 👤 PERSONAL INFO TAB */}
            {activeTab === "profile" && (
              <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8 animate-fade-in">
                <h2 className="text-2xl font-display font-bold text-gray-900 mb-8">Personal Information</h2>
                <form onSubmit={handleProfileUpdate} className="space-y-8">
                  <div className="flex flex-col md:flex-row gap-8 items-start">
                    <div className="w-32 h-32 rounded-3xl border-4 border-gray-50 overflow-hidden bg-gray-100 relative group flex-shrink-0">
                      <img loading="lazy" decoding="async" src={user.profilePicture ? (user.profilePicture.startsWith("http") ? user.profilePicture : `${API_BASE}${user.profilePicture}`) : "https://via.placeholder.com/150"} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer">
                        <Camera className="text-white h-6 w-6" /><input type="file" name="profilePicture" className="absolute inset-0 opacity-0 cursor-pointer" />
                      </div>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-5 flex-1 w-full">
                      {[
                        { label: "Full Name", name: "name", value: user.name, type: "text" },
                        { label: "Email Address", name: "email", value: user.email, type: "email", disabled: true },
                        { label: "Phone Number", name: "phone", value: user.phone, type: "tel" },
                        { label: "Birthday", name: "birthday", value: user.birthday?.split("T")[0], type: "date" },
                      ].map((field) => (
                        <div key={field.name}>
                          <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">{field.label}</label>
                          <input type={field.type} name={field.name} defaultValue={field.value} disabled={field.disabled}
                            className="w-full px-4 py-3 rounded-2xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm" />
                        </div>
                      ))}
                      <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Gender</label>
                        <select name="gender" defaultValue={user.gender} className="w-full px-4 py-3 rounded-2xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm">
                          <option value="prefer_not_to_say">Prefer not to say</option>
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                          <option value="other">Other</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end gap-3 pt-4 border-t border-gray-50">
                    <button type="submit" className="px-8 py-3 bg-primary-700 text-white font-bold rounded-2xl hover:bg-primary-600 transition-all shadow-md">Save Changes</button>
                    <button type="button" className="px-8 py-3 border border-gray-200 text-gray-600 font-bold rounded-2xl hover:bg-gray-50 transition-all">Cancel</button>
                  </div>
                </form>
              </div>
            )}

            {/* 📍 ADDRESSES TAB */}
            {activeTab === "addresses" && (
              <div className="space-y-6 animate-fade-in">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-display font-bold text-gray-900">Your Addresses</h2>
                  <button onClick={() => setAddrForm({ open: true, editId: null, data: { label: "Home", name: "", phone: "", addressLine1: "", addressLine2: "", city: "", state: "", pincode: "", isDefault: false } })}
                    className="flex items-center gap-2 px-6 py-2.5 bg-primary-700 text-white text-sm font-bold rounded-full hover:bg-primary-600 transition-all shadow-sm">
                    <Plus className="h-4 w-4" /> Add New
                  </button>
                </div>
                
                <div className="grid md:grid-cols-2 gap-4">
                  {addresses.map((addr) => (
                    <div key={addr._id} className={`bg-white rounded-3xl border-2 p-6 transition-all relative group ${addr.isDefault ? "border-primary-500" : "border-gray-100 hover:border-gray-200"}`}>
                      {addr.isDefault && <span className="absolute top-4 right-6 px-2 py-0.5 bg-primary-700 text-white text-[10px] font-bold rounded-full uppercase">Default</span>}
                      <span className="text-[10px] font-bold uppercase tracking-widest text-primary-600 bg-primary-50 px-2.5 py-1 rounded-lg inline-block mb-4">{addr.label}</span>
                      <h4 className="font-bold text-gray-900 text-lg">{addr.name}</h4>
                      <p className="text-sm text-gray-500 mt-2 leading-relaxed">{addr.addressLine1}{addr.addressLine2 ? `, ${addr.addressLine2}` : ""}<br />{addr.city}, {addr.state} - {addr.pincode}</p>
                      <p className="text-xs text-gray-400 mt-3 font-medium">Phone: {addr.phone}</p>
                      
                      <div className="flex gap-4 mt-6 pt-4 border-t border-gray-50">
                        <button onClick={() => setAddrForm({ open: true, editId: addr._id, data: { ...addr } })} className="text-xs font-bold text-primary-700 hover:underline flex items-center gap-1"><Edit2 className="h-3 w-3" /> Edit</button>
                        <button onClick={() => dispatch(deleteAddress(addr._id))} className="text-xs font-bold text-red-500 hover:underline flex items-center gap-1"><Trash2 className="h-3 w-3" /> Delete</button>
                        {!addr.isDefault && <button onClick={() => dispatch(setDefaultAddress(addr._id))} className="text-xs font-bold text-gray-400 hover:text-gray-600 ml-auto">Set as Default</button>}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Address Modal (simplified) */}
                {addrForm.open && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden animate-slide-up">
                      <div className="px-8 py-6 border-b border-gray-100 flex items-center justify-between bg-primary-900 text-white">
                        <h3 className="text-xl font-display font-bold">{addrForm.editId ? "Edit Address" : "Add New Address"}</h3>
                        <button onClick={() => setAddrForm({ ...addrForm, open: false })} className="p-2 hover:bg-white/10 rounded-full"><X className="h-5 w-5" /></button>
                      </div>
                      <form onSubmit={handleAddressAction} className="p-8 space-y-4 max-h-[70vh] overflow-y-auto">
                        <div className="grid grid-cols-2 gap-4">
                          <div><label className="text-xs font-bold text-gray-400 block mb-1.5 uppercase">Label</label><select className="w-full px-4 py-2 bg-gray-50 border rounded-xl outline-none" value={addrForm.data.label} onChange={(e) => setAddrForm(p => ({ ...p, data: { ...p.data, label: e.target.value } }))}><option>Home</option><option>Work</option><option>Other</option></select></div>
                          <div><label className="text-xs font-bold text-gray-400 block mb-1.5 uppercase">Full Name</label><input type="text" className="w-full px-4 py-2 bg-gray-50 border rounded-xl outline-none" value={addrForm.data.name} onChange={(e) => setAddrForm(p => ({ ...p, data: { ...p.data, name: e.target.value } }))} required /></div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div><label className="text-xs font-bold text-gray-400 block mb-1.5 uppercase">Phone</label><input type="tel" className="w-full px-4 py-2 bg-gray-50 border rounded-xl outline-none" value={addrForm.data.phone} onChange={(e) => setAddrForm(p => ({ ...p, data: { ...p.data, phone: e.target.value } }))} required /></div>
                          <div><label className="text-xs font-bold text-gray-400 block mb-1.5 uppercase">{site.copy.postalCodeLabel || "PIN code"}</label><input type="text" className="w-full px-4 py-2 bg-gray-50 border rounded-xl outline-none" value={addrForm.data.pincode} onChange={(e) => setAddrForm(p => ({ ...p, data: { ...p.data, pincode: e.target.value } }))} required /></div>
                        </div>
                        <div><label className="text-xs font-bold text-gray-400 block mb-1.5 uppercase">Address Line 1</label><input type="text" className="w-full px-4 py-2 bg-gray-50 border rounded-xl outline-none" value={addrForm.data.addressLine1} onChange={(e) => setAddrForm(p => ({ ...p, data: { ...p.data, addressLine1: e.target.value } }))} required /></div>
                        <div><label className="text-xs font-bold text-gray-400 block mb-1.5 uppercase">Address Line 2 (Optional)</label><input type="text" className="w-full px-4 py-2 bg-gray-50 border rounded-xl outline-none" value={addrForm.data.addressLine2} onChange={(e) => setAddrForm(p => ({ ...p, data: { ...p.data, addressLine2: e.target.value } }))} /></div>
                        <div className="grid grid-cols-2 gap-4">
                          <div><label className="text-xs font-bold text-gray-400 block mb-1.5 uppercase">City</label><input type="text" className="w-full px-4 py-2 bg-gray-50 border rounded-xl outline-none" value={addrForm.data.city} onChange={(e) => setAddrForm(p => ({ ...p, data: { ...p.data, city: e.target.value } }))} required /></div>
                          <div><label className="text-xs font-bold text-gray-400 block mb-1.5 uppercase">{site.copy.stateLabel || "State"}</label><input type="text" className="w-full px-4 py-2 bg-gray-50 border rounded-xl outline-none" value={addrForm.data.state} onChange={(e) => setAddrForm(p => ({ ...p, data: { ...p.data, state: e.target.value } }))} required /></div>
                        </div>
                        <label className="flex items-center gap-3 py-2 cursor-pointer"><input type="checkbox" checked={addrForm.data.isDefault} onChange={(e) => setAddrForm(p => ({ ...p, data: { ...p.data, isDefault: e.target.checked } }))} className="w-5 h-5 accent-primary-700" /><span className="text-sm font-medium text-gray-600">Set as default delivery address</span></label>
                        <div className="flex gap-4 pt-4"><button type="submit" className="flex-1 py-3 bg-primary-700 text-white font-bold rounded-2xl">Save Address</button><button type="button" onClick={() => setAddrForm({ ...addrForm, open: false })} className="flex-1 py-3 border border-gray-200 text-gray-600 font-bold rounded-2xl">Cancel</button></div>
                      </form>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 🛠️ PREFERENCES TAB */}
            {activeTab === "preferences" && (
              <div className="space-y-6 animate-fade-in">
                <h2 className="text-2xl font-display font-bold text-gray-900">Preferences</h2>
                
                <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                  <div className="p-8 border-b border-gray-100"><h3 className="font-bold text-gray-900">Localization</h3><p className="text-xs text-gray-500 mt-1">Set your preferred language and currency.</p></div>
                  <div className="p-8 grid md:grid-cols-2 gap-8">
                    <div className="space-y-4">
                      <div className="flex items-center gap-3"><Globe className="h-5 w-5 text-primary-700" /><h4 className="font-semibold text-gray-800">Language</h4></div>
                      <select defaultValue={user.language} className="w-full px-4 py-3 rounded-2xl border border-gray-200 bg-gray-50 text-sm outline-none focus:bg-white focus:border-primary-500 transition-all">
                        <option value="en">English (US)</option><option value="hi">Hindi (India)</option><option value="es">Spanish</option><option value="fr">French</option>
                      </select>
                    </div>
                    <div className="space-y-4">
                      <div className="flex items-center gap-3"><CreditCard className="h-5 w-5 text-primary-700" /><h4 className="font-semibold text-gray-800">Currency</h4></div>
                      <select defaultValue={user.currency} className="w-full px-4 py-3 rounded-2xl border border-gray-200 bg-gray-50 text-sm outline-none focus:bg-white focus:border-primary-500 transition-all">
                        <option value="INR">INR (₹)</option><option value="USD">USD ($)</option><option value="EUR">EUR (€)</option><option value="GBP">GBP (£)</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                  <div className="p-8 border-b border-gray-100"><h3 className="font-bold text-gray-900">Notifications</h3><p className="text-xs text-gray-500 mt-1">Manage how we stay in touch with you.</p></div>
                  <div className="p-8 space-y-4">
                    {[
                      { id: "email", label: "Email Notifications", desc: "Receive order updates and special offers via email.", icon: Mail },
                      { id: "sms", label: "SMS Alerts", desc: "Get critical delivery updates directly to your phone.", icon: Smartphone },
                      { id: "promo", label: "Promotional Content", desc: "Be the first to know about discounts and new arrivals.", icon: Bell },
                    ].map((n) => (
                      <label key={n.id} className="flex items-center justify-between group cursor-pointer">
                        <div className="flex gap-4">
                          <div className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center text-gray-400 group-hover:bg-primary-50 group-hover:text-primary-700 transition-colors"><n.icon className="h-5 w-5" /></div>
                          <div><p className="text-sm font-bold text-gray-900">{n.label}</p><p className="text-xs text-gray-400">{n.desc}</p></div>
                        </div>
                        <div className="relative inline-flex items-center cursor-pointer">
                          <input type="checkbox" className="sr-only peer" defaultChecked={n.id !== "sms"} />
                          <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-700"></div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ⚠️ DANGER ZONE TAB */}
            {activeTab === "danger" && (
              <div className="space-y-6 animate-fade-in text-center py-10">
                <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6"><AlertCircle className="h-10 w-10 text-red-600" /></div>
                <h2 className="text-2xl font-display font-bold text-gray-900">Danger Zone</h2>
                <p className="text-gray-500 max-w-lg mx-auto mb-10">Manage the permanent status of your account. These actions are either semi-permanent or completely irreversible.</p>
                
                <div className="grid md:grid-cols-2 gap-6 max-w-3xl mx-auto">
                  <div className="bg-white rounded-3xl border border-red-100 p-8 flex flex-col items-center text-center">
                    <h3 className="font-bold text-gray-900 mb-2">Deactivate Account</h3>
                    <p className="text-xs text-gray-400 mb-6">Hide your profile and orders. You can reactivate at any time by logging in.</p>
                    <button onClick={deactivateAccount} className="w-full py-3 border-2 border-red-100 text-red-600 font-bold rounded-2xl hover:bg-red-50 transition-colors">Deactivate</button>
                  </div>
                  <div className="bg-red-50 rounded-3xl border border-red-100 p-8 flex flex-col items-center text-center">
                    <h3 className="font-bold text-red-900 mb-2">Delete Permanently</h3>
                    <p className="text-xs text-red-700/60 mb-6">This will erase all your orders, addresses, and personal data forever.</p>
                    <button onClick={deleteAccount} className="w-full py-3 bg-red-600 text-white font-bold rounded-2xl hover:bg-red-700 transition-colors shadow-lg shadow-red-200">Delete Account</button>
                  </div>
                </div>
              </div>
            )}

          </main>
        </div>
      </div>
    </div>
  );
}
