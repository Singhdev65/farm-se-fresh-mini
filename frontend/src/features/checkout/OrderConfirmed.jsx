import { Link } from "react-router-dom";
import { CheckCircle } from "lucide-react";

export default function OrderConfirmed({ orderId }) {
  return (
    <div className="bg-white rounded-[3rem] border border-gray-100 shadow-sm p-12 text-center animate-slide-up" role="status">
      <div className="w-24 h-24 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-6">
        <CheckCircle className="h-12 w-12 text-green-500" />
      </div>
      <h1 className="text-3xl font-display font-black text-gray-900 mb-2">Order Confirmed! 🎉</h1>
      <p className="text-gray-400 mb-10">Thank you for your order. We&apos;ve emailed you the details.</p>
      <div className="bg-gray-50 p-6 rounded-3xl border border-gray-100 inline-block mb-10">
        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Order ID</p>
        <p className="text-xl font-mono font-bold text-primary-700">{orderId}</p>
      </div>
      <div className="flex gap-4 justify-center">
        <Link to="/orders" className="px-10 py-5 bg-primary-700 text-white font-bold rounded-2xl shadow-xl">Track Order</Link>
        <Link to="/" className="px-10 py-5 bg-gray-50 text-gray-700 font-bold rounded-2xl">Home</Link>
      </div>
    </div>
  );
}
