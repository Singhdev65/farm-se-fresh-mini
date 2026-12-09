import { useDispatch } from "react-redux";
import { LogOut, CheckCircle, Camera, Mail, Zap, BadgeCheck } from "lucide-react";
import toast from "react-hot-toast";
import { logout, updateProfile } from "../../store/slices/authSlice";
import { useSite } from "../../site/context";
import { assetUrl } from "../../config";

export default function ProfileHeader({ user }) {
  const site = useSite();
  const dispatch = useDispatch();

  const uploadPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("profilePicture", file);
    const result = await dispatch(updateProfile(formData));
    if (updateProfile.fulfilled.match(result)) toast.success("Photo updated!");
    else toast.error(result.payload || "Could not update your photo");
  };

  return (
    <div className="bg-gradient-to-r from-primary-900 to-primary-800 text-white relative overflow-hidden">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 relative z-10">
        <div className="flex flex-col md:flex-row items-center gap-6">
          <div className="relative group">
            <div className="w-24 h-24 rounded-full border-4 border-white/20 overflow-hidden bg-primary-700 flex items-center justify-center text-4xl font-bold">
              {user.profilePicture ? <img src={assetUrl(user.profilePicture)} alt="" className="w-full h-full object-cover" /> : user.name?.[0]}
            </div>
            <label className="absolute bottom-0 right-0 w-8 h-8 bg-secondary-500 rounded-full flex items-center justify-center cursor-pointer hover:bg-secondary-400 transition-colors shadow-lg">
              <Camera className="h-4 w-4 text-white" aria-hidden="true" />
              <span className="sr-only">Change profile photo</span>
              <input type="file" accept="image/*" className="hidden" onChange={uploadPhoto} />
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
              <Mail className="h-4 w-4" aria-hidden="true" /> {user.email}
            </p>
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 mt-4">
              <span className="px-3 py-1 bg-white/10 rounded-full text-xs font-semibold backdrop-blur-sm">Member since {new Date(user.createdAt).getFullYear()}</span>
              {user.isEmailVerified && (
                <span className="px-3 py-1 bg-green-500/20 text-green-300 rounded-full text-xs font-semibold border border-green-500/30 flex items-center gap-1">
                  <CheckCircle className="h-3 w-3" /> Verified
                </span>
              )}
              <span className="px-3 py-1 bg-white/10 rounded-full text-xs font-semibold backdrop-blur-sm flex items-center gap-1">
                <BadgeCheck className="h-3.5 w-3.5 text-blue-400" /> {user.rewardPoints || 0} Reward Points
              </span>
            </div>
          </div>
          <button type="button" onClick={() => dispatch(logout())} className="px-6 py-2.5 bg-white/10 hover:bg-white/20 rounded-full text-sm font-semibold transition-all backdrop-blur-sm flex items-center gap-2">
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
