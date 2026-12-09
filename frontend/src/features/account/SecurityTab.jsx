import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Smartphone, Key, Monitor } from "lucide-react";
import toast from "react-hot-toast";
import { fetchSessions, logoutAll, changePassword, setup2FA, verify2FA, disable2FA } from "../../store/slices/authSlice";

const INPUT = "px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:bg-white focus:border-primary-500";
const EMPTY_PASSWORDS = { current: "", next: "", confirm: "" };

function TwoFactor({ initiallyEnabled }) {
  const dispatch = useDispatch();
  const [enabled, setEnabled] = useState(initiallyEnabled);
  const [setup, setSetup] = useState(null); // { qrCode, secret } while enrolling
  const [code, setCode] = useState("");

  const start = async () => {
    const result = await dispatch(setup2FA());
    if (setup2FA.fulfilled.match(result)) setSetup({ qrCode: result.payload.qrCode, secret: result.payload.secret });
    else toast.error(result.payload);
  };

  const verify = async () => {
    const result = await dispatch(verify2FA(code));
    if (verify2FA.fulfilled.match(result)) {
      setEnabled(true);
      setSetup(null);
      setCode("");
      toast.success("2FA enabled!");
    } else toast.error(result.payload);
  };

  const disable = async () => {
    const entered = window.prompt("Enter your 2FA code to turn it off:");
    if (!entered) return;
    const result = await dispatch(disable2FA(entered));
    if (disable2FA.fulfilled.match(result)) {
      setEnabled(false);
      toast.success("2FA disabled");
    } else toast.error(result.payload);
  };

  return (
    <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8">
      <div className="flex items-start justify-between gap-4 mb-6">
        <div className="flex gap-4">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${enabled ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}><Smartphone className="h-6 w-6" /></div>
          <div>
            <h3 className="font-bold text-gray-900">Two-Factor Authentication (2FA)</h3>
            <p className="text-sm text-gray-500 mt-1">{enabled ? "On: you'll be asked for a code from your authenticator app." : "Add an extra layer of security to your account."}</p>
          </div>
        </div>
        {enabled
          ? <button type="button" onClick={disable} className="px-6 py-2 border border-red-200 text-red-600 text-xs font-bold rounded-full hover:bg-red-50 transition-all">Disable</button>
          : <button type="button" onClick={start} className="px-6 py-2 bg-primary-700 text-white text-xs font-bold rounded-full hover:bg-primary-600 transition-all">Setup 2FA</button>}
      </div>

      {setup && (
        <div className="bg-gray-50 rounded-2xl p-6 border border-gray-100 animate-slide-up">
          <div className="flex flex-col md:flex-row gap-8 items-center">
            <div className="bg-white p-4 rounded-2xl shadow-sm"><img src={setup.qrCode} alt="QR code for your authenticator app" className="w-40 h-40" /></div>
            <div className="flex-1 space-y-4">
              <h4 className="font-bold text-gray-800">Scan QR Code</h4>
              <p className="text-xs text-gray-500 leading-relaxed">Scan this QR code with your authenticator app (Google Authenticator, Authy). If you can&apos;t scan, use this secret: <code className="block mt-2 bg-white px-3 py-1.5 rounded-lg border font-mono text-primary-700">{setup.secret}</code></p>
              <div className="flex gap-2">
                <input type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="Enter 6-digit code" aria-label="6-digit code" value={code} onChange={(e) => setCode(e.target.value)}
                  className="flex-1 px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary-100 outline-none" />
                <button type="button" onClick={verify} className="bg-primary-700 text-white px-6 rounded-xl font-bold text-xs">Verify</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function ChangePassword() {
  const dispatch = useDispatch();
  const [form, setForm] = useState(EMPTY_PASSWORDS);
  const [saving, setSaving] = useState(false);
  const bind = (name) => ({ value: form[name], onChange: (e) => setForm((f) => ({ ...f, [name]: e.target.value })) });

  const submit = async (e) => {
    e.preventDefault();
    if (form.next !== form.confirm) return toast.error("New passwords do not match");
    setSaving(true);
    const result = await dispatch(changePassword({ currentPassword: form.current, newPassword: form.next }));
    setSaving(false);
    if (changePassword.fulfilled.match(result)) {
      toast.success("Password changed!");
      setForm(EMPTY_PASSWORDS);
    } else toast.error(result.payload);
  };

  return (
    <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8">
      <div className="flex items-center gap-4 mb-6"><div className="w-12 h-12 bg-primary-50 rounded-2xl flex items-center justify-center text-primary-700"><Key className="h-6 w-6" /></div><h3 className="font-bold text-gray-900">Change Password</h3></div>
      <form onSubmit={submit} className="grid md:grid-cols-2 gap-4">
        {/* Not required: accounts made with Google or a sign-in code have no password yet and can set one. */}
        <input type="password" placeholder="Current Password" aria-label="Current password" autoComplete="current-password" {...bind("current")} className={`${INPUT} md:col-span-2`} />
        <input type="password" placeholder="New Password" aria-label="New password" autoComplete="new-password" required {...bind("next")} className={INPUT} />
        <input type="password" placeholder="Confirm New Password" aria-label="Confirm new password" autoComplete="new-password" required {...bind("confirm")} className={INPUT} />
        <button type="submit" disabled={saving} className="md:col-span-2 bg-primary-700 text-white font-bold text-sm rounded-xl py-3 hover:bg-primary-600 disabled:opacity-60 transition-colors shadow-sm">
          {saving ? "Updating..." : "Update Password"}
        </button>
      </form>
    </section>
  );
}

function Sessions() {
  const dispatch = useDispatch();
  const [sessions, setSessions] = useState([]);
  useEffect(() => {
    let cancelled = false;
    dispatch(fetchSessions()).then((res) => {
      if (!cancelled && fetchSessions.fulfilled.match(res)) setSessions(res.payload);
    });
    return () => {
      cancelled = true;
    };
  }, [dispatch]);

  return (
    <section className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="p-8 border-b border-gray-100 flex items-center justify-between">
        <div><h3 className="font-bold text-gray-900">Active Devices</h3><p className="text-xs text-gray-500 mt-1">Manage your logged-in sessions across all devices.</p></div>
        <button type="button" onClick={() => dispatch(logoutAll())} className="text-xs font-bold text-red-500 hover:underline">Logout from all devices</button>
      </div>
      <ul className="divide-y divide-gray-50">
        {sessions.map((s, i) => (
          <li key={s._id || `${s.device}-${s.lastUsed}`} className="p-6 flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-gray-50 flex items-center justify-center text-gray-400">
              {s.device?.includes("Mobile") ? <Smartphone className="h-5 w-5" /> : <Monitor className="h-5 w-5" />}
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold text-gray-900">{s.device} {i === 0 && <span className="ml-2 px-2 py-0.5 bg-green-100 text-green-700 text-[10px] rounded-full uppercase">Current</span>}</p>
              <p className="text-xs text-gray-400 mt-0.5">{s.ip} • Last active {new Date(s.lastUsed).toLocaleString()}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function SecurityTab({ user }) {
  return (
    <div className="space-y-6 animate-fade-in">
      <h2 className="text-2xl font-display font-bold text-gray-900">Login & Security</h2>
      <TwoFactor initiallyEnabled={Boolean(user.twoFactorEnabled)} />
      <ChangePassword />
      <Sessions />
    </div>
  );
}
