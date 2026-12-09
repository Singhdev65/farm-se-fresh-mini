import { useDispatch } from "react-redux";
import { AlertCircle } from "lucide-react";
import toast from "react-hot-toast";
import { deactivateAccount, deleteAccount } from "../../store/slices/authSlice";

export default function DangerZoneTab() {
  const dispatch = useDispatch();

  const run = async (thunk, question) => {
    if (!window.confirm(question)) return;
    const result = await dispatch(thunk());
    if (thunk.rejected.match(result)) toast.error(result.payload);
  };

  return (
    <div className="space-y-6 animate-fade-in text-center py-10">
      <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6"><AlertCircle className="h-10 w-10 text-red-600" /></div>
      <h2 className="text-2xl font-display font-bold text-gray-900">Danger Zone</h2>
      <p className="text-gray-500 max-w-lg mx-auto mb-10">Manage the permanent status of your account. These actions are either semi-permanent or completely irreversible.</p>
      <div className="grid md:grid-cols-2 gap-6 max-w-3xl mx-auto">
        <div className="bg-white rounded-3xl border border-red-100 p-8 flex flex-col items-center text-center">
          <h3 className="font-bold text-gray-900 mb-2">Deactivate Account</h3>
          <p className="text-xs text-gray-400 mb-6">Hide your profile and orders. You can reactivate at any time by logging in.</p>
          <button type="button" onClick={() => run(deactivateAccount, "Deactivate your account? You can come back by logging in again.")}
            className="w-full py-3 border-2 border-red-100 text-red-600 font-bold rounded-2xl hover:bg-red-50 transition-colors">Deactivate</button>
        </div>
        <div className="bg-red-50 rounded-3xl border border-red-100 p-8 flex flex-col items-center text-center">
          <h3 className="font-bold text-red-900 mb-2">Delete Permanently</h3>
          <p className="text-xs text-red-700/60 mb-6">This will erase all your orders, addresses, and personal data forever.</p>
          <button type="button" onClick={() => run(deleteAccount, "Delete your account and all its data permanently? This cannot be undone.")}
            className="w-full py-3 bg-red-600 text-white font-bold rounded-2xl hover:bg-red-700 transition-colors shadow-lg shadow-red-200">Delete Account</button>
        </div>
      </div>
    </div>
  );
}
