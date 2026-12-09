import { useState } from "react";
import { useDispatch } from "react-redux";
import { Camera, User } from "lucide-react";
import toast from "react-hot-toast";
import { updateProfile } from "../../store/slices/authSlice";
import { assetUrl } from "../../config";

const INPUT = "w-full px-4 py-3 rounded-2xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm";

export default function PersonalInfoTab({ user }) {
  const dispatch = useDispatch();
  const [saving, setSaving] = useState(false);
  const fields = [
    { label: "Full Name", name: "name", value: user.name, type: "text", autoComplete: "name" },
    { label: "Email Address", name: "email", value: user.email, type: "email", disabled: true },
    { label: "Phone Number", name: "phone", value: user.phone, type: "tel", autoComplete: "tel" },
    { label: "Birthday", name: "birthday", value: user.birthday?.split("T")[0], type: "date", autoComplete: "bday" },
  ];

  // Uncontrolled form: the browser holds the values and FormData reads them on submit.
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const result = await dispatch(updateProfile(new FormData(e.currentTarget)));
    setSaving(false);
    if (updateProfile.fulfilled.match(result)) toast.success("Profile updated!");
    else toast.error(result.payload);
  };

  return (
    <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8 animate-fade-in">
      <h2 className="text-2xl font-display font-bold text-gray-900 mb-8">Personal Information</h2>
      <form onSubmit={submit} className="space-y-8">
        <div className="flex flex-col md:flex-row gap-8 items-start">
          <label className="w-32 h-32 rounded-3xl border-4 border-gray-50 overflow-hidden bg-gray-100 relative group flex-shrink-0 flex items-center justify-center cursor-pointer">
            {user.profilePicture
              ? <img src={assetUrl(user.profilePicture)} alt="" className="w-full h-full object-cover" />
              : <User className="h-12 w-12 text-gray-300" aria-hidden="true" />}
            <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <Camera className="text-white h-6 w-6" aria-hidden="true" />
            </span>
            <span className="sr-only">Profile photo</span>
            <input type="file" name="profilePicture" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" />
          </label>
          <div className="grid sm:grid-cols-2 gap-5 flex-1 w-full">
            {fields.map((f) => (
              <div key={f.name}>
                <label htmlFor={`profile-${f.name}`} className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">{f.label}</label>
                <input id={`profile-${f.name}`} type={f.type} name={f.name} defaultValue={f.value} disabled={f.disabled} autoComplete={f.autoComplete} className={INPUT} />
              </div>
            ))}
            <div>
              <label htmlFor="profile-gender" className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Gender</label>
              <select id="profile-gender" name="gender" defaultValue={user.gender} className={INPUT}>
                <option value="prefer_not_to_say">Prefer not to say</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-3 pt-4 border-t border-gray-50">
          <button type="reset" className="px-8 py-3 border border-gray-200 text-gray-600 font-bold rounded-2xl hover:bg-gray-50 transition-all">Reset</button>
          <button type="submit" disabled={saving} className="px-8 py-3 bg-primary-700 text-white font-bold rounded-2xl hover:bg-primary-600 disabled:opacity-60 transition-all shadow-md">{saving ? "Saving..." : "Save Changes"}</button>
        </div>
      </form>
    </div>
  );
}
