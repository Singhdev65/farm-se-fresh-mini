import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, ArrowRight, AlertCircle, CheckCircle, User, Mail, Phone, Lock } from "lucide-react";
import BrandMark from "../components/app/BrandMark";
import { useDispatch } from "react-redux";
import { registerUser, verifyRegisterOTP, googleLogin } from "../store/slices/authSlice";
import { GoogleLogin } from "@react-oauth/google";

const GOOGLE_ENABLED = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);
import toast from "react-hot-toast";
import { useSite } from "../site/context";

// Steps: 0 = account info, 1 = verify OTP
export default function RegisterPage() {
  const site = useSite();
  const dispatch = useDispatch();
  const [step, setStep] = useState(0);
  const [userId, setUserId] = useState(null);
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", confirmPassword: "" });
  const [otp, setOtp] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleRegister = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) return setError("Passwords do not match");
    if (form.password.length < 6) return setError("Password must be at least 6 characters");
    setLoading(true); setError("");
    try {
      const resultAction = await dispatch(registerUser(form));
      if (registerUser.fulfilled.match(resultAction)) {
        setUserId(resultAction.payload.userId);
        setStep(1);
        toast.success("OTP sent to your email!");
      } else {
        setError(resultAction.payload);
      }
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    setLoading(true); setError("");
    try {
      const resultAction = await dispatch(verifyRegisterOTP({ userId, otp }));
      if (verifyRegisterOTP.fulfilled.match(resultAction)) {
        toast.success(`Account created! Welcome to ${site.name}`);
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
      if (googleLogin.fulfilled.match(resultAction)) {
        toast.success("Registered with Google!");
        navigate("/");
      } else {
        setError(resultAction.payload);
      }
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-green-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-br from-primary-800 to-primary-700 px-8 py-8 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-white/10 rounded-2xl mb-4">
              <BrandMark />
            </div>
            {/* Steps indicator */}
            <div className="flex items-center justify-center gap-3 mb-3">
              {["Account Info", "Verify Email"].map((label, i) => (
                <div key={label} className="flex items-center gap-2">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 ${i < step ? "bg-secondary-500 border-secondary-500 text-white" : i === step ? "bg-white border-white text-primary-800" : "bg-transparent border-white/40 text-white/40"}`}>
                    {i < step ? <CheckCircle className="h-4 w-4" /> : i + 1}
                  </div>
                  <span className={`text-xs font-medium ${i === step ? "text-white" : "text-primary-300"}`}>{label}</span>
                  {i === 0 && <div className={`w-8 h-0.5 ${step > 0 ? "bg-secondary-400" : "bg-white/20"}`} />}
                </div>
              ))}
            </div>
            <h1 className="text-xl font-display font-bold text-white">{step === 0 ? "Create Your Account" : "Verify Your Email"}</h1>
          </div>

          <div className="px-8 py-8">
            {error && (
              <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-100 rounded-2xl text-red-700 text-sm mb-5 animate-fade-in">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />{error}
              </div>
            )}

            {/* Step 0: Account Info */}
            {step === 0 && (
              <>
                <form onSubmit={handleRegister} className="space-y-4">
                  {[
                    { label: "Full Name", name: "name", type: "text", placeholder: "John Doe", icon: User },
                    { label: "Email Address", name: "email", type: "email", placeholder: "you@example.com", icon: Mail },
                    { label: "Phone (Optional)", name: "phone", type: "tel", placeholder: "+91 98765 43210", icon: Phone },
                  ].map(({ label, name, type, placeholder, icon: Icon }) => (
                    <div key={name}>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>
                      <div className="relative">
                        <input type={type} name={name} value={form[name]} onChange={handleChange}
                          required={name !== "phone"} placeholder={placeholder}
                          className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-100 text-sm transition-all" />
                        <Icon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                      </div>
                    </div>
                  ))}
                  {[
                    { label: "Password", name: "password", placeholder: "Min. 6 characters" },
                    { label: "Confirm Password", name: "confirmPassword", placeholder: "Re-enter password" },
                  ].map(({ label, name, placeholder }) => (
                    <div key={name}>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>
                      <div className="relative">
                        <input type={showPass ? "text" : "password"} name={name} value={form[name]} onChange={handleChange} required placeholder={placeholder}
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
                  <button type="submit" disabled={loading}
                    className="w-full py-3.5 bg-primary-700 hover:bg-primary-600 disabled:opacity-60 text-white font-semibold rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm">
                    {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <>Create Account <ArrowRight className="h-4 w-4" /></>}
                  </button>
                </form>
                {GOOGLE_ENABLED && (
                  <>
                    <div className="flex items-center gap-3 my-5">
                      <div className="flex-1 h-px bg-gray-200" />
                      <span className="text-xs text-gray-400 font-medium">OR SIGN UP WITH</span>
                      <div className="flex-1 h-px bg-gray-200" />
                    </div>
                    <div className="flex justify-center">
                      <GoogleLogin onSuccess={handleGoogle} onError={() => setError("Google sign-up failed")} theme="outline" size="large" shape="pill" />
                    </div>
                  </>
                )}
                <p className="text-center text-sm text-gray-500 mt-5">
                  Already have an account? <Link to="/login" className="text-primary-700 font-semibold">Sign In</Link>
                </p>
              </>
            )}

            {/* Step 1: OTP Verify */}
            {step === 1 && (
              <form onSubmit={handleVerifyOTP} className="space-y-5">
                <div className="text-center mb-2">
                  <div className="w-16 h-16 bg-primary-50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Mail className="h-8 w-8 text-primary-700" />
                  </div>
                  <p className="text-gray-600 text-sm">We sent a 6-digit code to <strong className="text-gray-900">{form.email}</strong></p>
                </div>
                <input type="text" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} required
                  placeholder="0 0 0 0 0 0"
                  className="w-full px-4 py-4 text-center text-3xl font-mono tracking-[1rem] rounded-2xl border border-gray-200 bg-gray-50 focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100" />
                <button type="submit" disabled={loading || otp.length !== 6}
                  className="w-full py-3.5 bg-primary-700 hover:bg-primary-600 disabled:opacity-60 text-white font-semibold rounded-xl transition-all flex items-center justify-center gap-2">
                  {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <>Verify & Continue <ArrowRight className="h-4 w-4" /></>}
                </button>
                <button type="button" onClick={() => setStep(0)} className="w-full text-sm text-gray-400 hover:text-gray-600">← Back</button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
