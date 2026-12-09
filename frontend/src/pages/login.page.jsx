import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, ArrowRight, AlertCircle, Mail, Phone, Shield } from "lucide-react";
import BrandMark from "../components/app/BrandMark";
import { useDispatch } from "react-redux";
import { loginUser, sendLoginOTP, loginWithOTP, googleLogin, verify2FALogin } from "../store/slices/authSlice";
import { GoogleLogin } from "@react-oauth/google";

const GOOGLE_ENABLED = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);
import toast from "react-hot-toast";
import { useSite } from "../site/context";

const TABS = ["email", "otp"];

export default function LoginPage() {
  const site = useSite();
  const dispatch = useDispatch();
  const [tab, setTab] = useState("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [twoFA, setTwoFA] = useState({ active: false, tempToken: "", code: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    setLoading(true); setError("");
    try {
      const resultAction = await dispatch(loginUser({ email, password }));
      if (loginUser.fulfilled.match(resultAction)) {
        const result = resultAction.payload;
        if (result?.require2FA) {
          setTwoFA({ active: true, tempToken: result.tempToken, code: "" });
        } else {
          toast.success("Welcome back!");
          navigate(sessionStorage.getItem("redirectAfterLogin") || "/");
        }
      } else {
        setError(resultAction.payload);
      }
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  const handleSendOTP = async (e) => {
    e.preventDefault();
    setLoading(true); setError("");
    try {
      const resultAction = await dispatch(sendLoginOTP(email));
      if (sendLoginOTP.fulfilled.match(resultAction)) {
        setOtpSent(true);
        toast.success("OTP sent to your email!");
      } else {
        setError(resultAction.payload);
      }
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  const handleOTPLogin = async (e) => {
    e.preventDefault();
    setLoading(true); setError("");
    try {
      const resultAction = await dispatch(loginWithOTP({ email, otp }));
      if (loginWithOTP.fulfilled.match(resultAction) && resultAction.payload?.require2FA) {
        setTwoFA({ active: true, tempToken: resultAction.payload.tempToken, code: "" });
      } else if (loginWithOTP.fulfilled.match(resultAction)) {
        toast.success("Welcome!");
        navigate(sessionStorage.getItem("redirectAfterLogin") || "/");
      } else {
        setError(resultAction.payload);
      }
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  const handle2FASubmit = async (e) => {
    e.preventDefault();
    setLoading(true); setError("");
    try {
      const resultAction = await dispatch(verify2FALogin({ tempToken: twoFA.tempToken, code: twoFA.code }));
      if (verify2FALogin.fulfilled.match(resultAction)) {
        toast.success("Welcome back!");
        navigate("/");
      } else {
        setError(resultAction.payload);
      }
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  const handleGoogle = async (credentialResponse) => {
    setLoading(true); setError("");
    try {
      const resultAction = await dispatch(googleLogin(credentialResponse.credential));
      if (googleLogin.fulfilled.match(resultAction) && resultAction.payload?.require2FA) {
        setTwoFA({ active: true, tempToken: resultAction.payload.tempToken, code: "" });
      } else if (googleLogin.fulfilled.match(resultAction)) {
        toast.success("Signed in with Google!");
        navigate("/");
      } else {
        setError(resultAction.payload);
      }
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  // 2FA verification screen
  if (twoFA.active) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-green-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
          <div className="bg-gradient-to-br from-primary-800 to-primary-700 px-8 py-10 text-center">
            <Shield className="h-12 w-12 text-white mx-auto mb-3" />
            <h1 className="text-2xl font-display font-bold text-white mb-1">Two-Factor Auth</h1>
            <p className="text-primary-200 text-sm">Enter the 6-digit code from your authenticator app</p>
          </div>
          <form onSubmit={handle2FASubmit} className="px-8 py-8 space-y-5">
            {error && <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-100 rounded-2xl text-red-700 text-sm"><AlertCircle className="h-4 w-4" />{error}</div>}
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={twoFA.code}
              onChange={(e) => setTwoFA(t => ({ ...t, code: e.target.value.replace(/\D/g, "") }))}
              placeholder="000000"
              required
              className="w-full px-4 py-4 text-center text-3xl font-mono tracking-[1rem] rounded-2xl border border-gray-200 bg-gray-50 focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
            />
            <button type="submit" disabled={loading || twoFA.code.length !== 6}
              className="w-full py-3.5 bg-primary-700 hover:bg-primary-600 disabled:opacity-60 text-white font-semibold rounded-xl transition-all flex items-center justify-center gap-2">
              {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <>Verify <ArrowRight className="h-4 w-4" /></>}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-green-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-br from-primary-800 to-primary-700 px-8 py-10 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-white/10 rounded-2xl mb-4">
              <BrandMark />
            </div>
            <h1 className="text-2xl font-display font-bold text-white mb-1">Welcome Back!</h1>
            <p className="text-primary-200 text-sm">Sign in to your {site.name} account</p>
          </div>

          <div className="px-8 py-8">
            {/* Tab switcher */}
            <div className="flex bg-gray-100 rounded-xl p-1 mb-6">
              <button onClick={() => { setTab("email"); setError(""); setOtpSent(false); }}
                className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-all flex items-center justify-center gap-2 ${tab === "email" ? "bg-white shadow-sm text-gray-900" : "text-gray-500 hover:text-gray-700"}`}>
                <Mail className="h-4 w-4" /> Email & Password
              </button>
              <button onClick={() => { setTab("otp"); setError(""); setOtpSent(false); }}
                className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-all flex items-center justify-center gap-2 ${tab === "otp" ? "bg-white shadow-sm text-gray-900" : "text-gray-500 hover:text-gray-700"}`}>
                <Phone className="h-4 w-4" /> OTP Login
              </button>
            </div>

            {error && (
              <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-100 rounded-2xl text-red-700 text-sm mb-5 animate-fade-in">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />{error}
              </div>
            )}

            {/* Email + Password */}
            {tab === "email" && (
              <form onSubmit={handleEmailLogin} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
                    placeholder="you@example.com"
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-100 text-sm transition-all" />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700">Password</label>
                    <Link to="/forgot-password" className="text-xs text-primary-600 hover:text-primary-800 font-medium">Forgot password?</Link>
                  </div>
                  <div className="relative">
                    <input type={showPass ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required
                      placeholder="••••••••"
                      className="w-full px-4 py-3 pr-11 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-100 text-sm transition-all" />
                    <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700">
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <button type="submit" disabled={loading}
                  className="w-full py-3.5 bg-primary-700 hover:bg-primary-600 disabled:opacity-60 text-white font-semibold rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm">
                  {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <>Sign In <ArrowRight className="h-4 w-4" /></>}
                </button>
              </form>
            )}

            {/* OTP Login */}
            {tab === "otp" && (
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
                    placeholder="you@example.com"
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-100 text-sm transition-all" />
                </div>
                {!otpSent ? (
                  <button onClick={handleSendOTP} disabled={loading || !email}
                    className="w-full py-3.5 bg-primary-700 hover:bg-primary-600 disabled:opacity-60 text-white font-semibold rounded-xl transition-all flex items-center justify-center gap-2">
                    {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : "Send OTP"}
                  </button>
                ) : (
                  <form onSubmit={handleOTPLogin} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Enter OTP</label>
                      <input type="text" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} required
                        placeholder="6-digit code"
                        className="w-full px-4 py-3 text-center text-xl font-mono tracking-widest rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100" />
                    </div>
                    <button type="submit" disabled={loading || otp.length !== 6}
                      className="w-full py-3.5 bg-primary-700 hover:bg-primary-600 disabled:opacity-60 text-white font-semibold rounded-xl transition-all flex items-center justify-center gap-2">
                      {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <>Verify & Login <ArrowRight className="h-4 w-4" /></>}
                    </button>
                    <button type="button" onClick={() => { setOtpSent(false); setOtp(""); }} className="w-full text-sm text-gray-400 hover:text-gray-600">
                      ← Resend OTP
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Google sign-in, only when the store has a Google client id */}
            {GOOGLE_ENABLED && (
              <>
            {/* Divider */}
            <div className="flex items-center gap-3 my-6">
              <div className="flex-1 h-px bg-gray-200" />
              <span className="text-xs text-gray-400 font-medium">OR CONTINUE WITH</span>
              <div className="flex-1 h-px bg-gray-200" />
            </div>

            {/* Google Login */}
            <div className="flex justify-center">
              <GoogleLogin
                onSuccess={handleGoogle}
                onError={() => setError("Google sign-in failed")}
                theme="outline"
                size="large"
                shape="pill"
                text="signin_with"
              />
            </div>

              </>
            )}

            <p className="text-center text-sm text-gray-500 mt-6">
              Don't have an account?{" "}
              <Link to="/register" className="text-primary-700 font-semibold hover:text-primary-900">Create one free</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
