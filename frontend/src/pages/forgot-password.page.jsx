import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Mail, Leaf, AlertCircle, CheckCircle } from "lucide-react";
import { useDispatch } from "react-redux";
import { forgotPassword } from "../store/slices/authSlice";
import toast from "react-hot-toast";

export default function ForgotPasswordPage() {
  const dispatch = useDispatch();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true); setError("");
    const resultAction = await dispatch(forgotPassword(email));
    if (forgotPassword.fulfilled.match(resultAction)) {
      setSent(true);
    } else {
      setError(resultAction.payload);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-green-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
          <div className="bg-gradient-to-br from-primary-800 to-primary-700 px-8 py-10 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-white/10 rounded-2xl mb-4">
              <Leaf className="h-8 w-8 text-white" />
            </div>
            <h1 className="text-2xl font-display font-bold text-white">Forgot Password?</h1>
            <p className="text-primary-200 text-sm mt-1">No worries! We'll send you reset instructions.</p>
          </div>
          <div className="px-8 py-8">
            {sent ? (
              <div className="text-center py-4 animate-fade-in">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-5">
                  <CheckCircle className="h-9 w-9 text-green-600" />
                </div>
                <h2 className="font-display font-bold text-gray-900 text-xl mb-2">Check your email</h2>
                <p className="text-gray-500 text-sm mb-6">We sent a reset link to <strong>{email}</strong>. It expires in 1 hour.</p>
                <Link to="/login" className="flex items-center justify-center gap-2 text-sm text-primary-700 font-medium hover:text-primary-900">
                  <ArrowLeft className="h-4 w-4" /> Back to Login
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {error && (
                  <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-100 rounded-2xl text-red-700 text-sm animate-fade-in">
                    <AlertCircle className="h-4 w-4 flex-shrink-0" />{error}
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
                  <div className="relative">
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-100 text-sm transition-all" />
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  </div>
                </div>
                <button type="submit" disabled={loading}
                  className="w-full py-3.5 bg-primary-700 hover:bg-primary-600 disabled:opacity-60 text-white font-semibold rounded-xl transition-all flex items-center justify-center gap-2">
                  {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : "Send Reset Link"}
                </button>
                <Link to="/login" className="flex items-center justify-center gap-2 text-sm text-gray-400 hover:text-gray-600">
                  <ArrowLeft className="h-4 w-4" /> Back to Login
                </Link>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
