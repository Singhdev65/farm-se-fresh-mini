import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff, Lock, ArrowRight, CheckCircle } from "lucide-react";
import { useDispatch } from "react-redux";
import { resetPassword } from "../store/slices/authSlice";
import toast from "react-hot-toast";

export default function ResetPasswordPage() {
  const dispatch = useDispatch();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) return setError("Passwords do not match");
    if (password.length < 6) return setError("Password must be at least 6 characters");
    setLoading(true); setError("");
    const resultAction = await dispatch(resetPassword({ token, password }));
    if (resetPassword.fulfilled.match(resultAction)) {
      setDone(true);
      toast.success("Password reset successfully!");
      setTimeout(() => navigate("/login"), 2500);
    } else {
      setError(resultAction.payload);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-green-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
        <div className="bg-gradient-to-br from-primary-800 to-primary-700 px-8 py-10 text-center">
          <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Lock className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-2xl font-display font-bold text-white">Reset Password</h1>
          <p className="text-primary-200 text-sm mt-1">Create a strong new password</p>
        </div>
        <div className="px-8 py-8">
          {done ? (
            <div className="text-center py-4">
              <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
              <h2 className="font-display font-bold text-gray-900 text-xl mb-2">Password Reset!</h2>
              <p className="text-gray-500 text-sm mb-4">Redirecting you to login...</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {!token && <div className="p-4 bg-red-50 border border-red-100 rounded-2xl text-red-700 text-sm">Invalid or missing reset token. Please request a new link.</div>}
              {error && <div className="p-4 bg-red-50 border border-red-100 rounded-2xl text-red-700 text-sm animate-fade-in">{error}</div>}
              {["password", "confirmPassword"].map((name) => (
                <div key={name}>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{name === "password" ? "New Password" : "Confirm Password"}</label>
                  <div className="relative">
                    <input type={showPass ? "text" : "password"} required value={name === "password" ? password : confirmPassword}
                      onChange={(e) => name === "password" ? setPassword(e.target.value) : setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-11 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-100 text-sm transition-all" />
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    {name === "confirmPassword" && (
                      <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                        {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    )}
                  </div>
                </div>
              ))}
              <button type="submit" disabled={loading || !token}
                className="w-full py-3.5 bg-primary-700 hover:bg-primary-600 disabled:opacity-60 text-white font-semibold rounded-xl transition-all flex items-center justify-center gap-2">
                {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <>Reset Password <ArrowRight className="h-4 w-4" /></>}
              </button>
              <Link to="/login" className="block text-center text-sm text-gray-400 hover:text-gray-600">← Back to Login</Link>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
