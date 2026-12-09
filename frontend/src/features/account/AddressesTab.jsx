import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Plus, Edit2, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import { addAddress, updateAddress, deleteAddress, setDefaultAddress } from "../../store/slices/addressSlice";
import { useSite } from "../../site/context";

const EMPTY = { label: "Home", name: "", phone: "", addressLine1: "", addressLine2: "", city: "", state: "", pincode: "", isDefault: false };
const INPUT = "w-full px-4 py-2 bg-gray-50 border rounded-xl outline-none";
const LABEL = "text-xs font-bold text-gray-400 block mb-1.5 uppercase";

function AddressModal({ initial, onClose }) {
  const dispatch = useDispatch();
  const { copy } = useSite();
  const [data, setData] = useState(initial.data);
  const firstField = useRef(null);
  const bind = (name) => ({ id: `addr-${name}`, value: data[name] ?? "", onChange: (e) => setData((d) => ({ ...d, [name]: e.target.value })) });

  // Focus the form when it opens; Escape closes it.
  useEffect(() => {
    firstField.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = async (e) => {
    e.preventDefault();
    const action = initial.editId ? updateAddress({ id: initial.editId, addressData: data }) : addAddress(data);
    const result = await dispatch(action);
    if (addAddress.fulfilled.match(result) || updateAddress.fulfilled.match(result)) onClose();
    else toast.error(result.payload);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in" role="dialog" aria-modal="true" aria-labelledby="address-dialog-title">
      <div className="bg-white rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden animate-slide-up">
        <div className="px-8 py-6 border-b border-gray-100 flex items-center justify-between bg-primary-900 text-white">
          <h3 id="address-dialog-title" className="text-xl font-display font-bold">{initial.editId ? "Edit Address" : "Add New Address"}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="p-2 hover:bg-white/10 rounded-full"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={submit} className="p-8 space-y-4 max-h-[70vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-4">
            <div><label htmlFor="addr-label" className={LABEL}>Label</label><select ref={firstField} {...bind("label")} className={INPUT}><option>Home</option><option>Work</option><option>Other</option></select></div>
            <div><label htmlFor="addr-name" className={LABEL}>Full Name</label><input type="text" autoComplete="name" {...bind("name")} className={INPUT} required /></div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><label htmlFor="addr-phone" className={LABEL}>Phone</label><input type="tel" autoComplete="tel" {...bind("phone")} className={INPUT} required /></div>
            <div><label htmlFor="addr-pincode" className={LABEL}>{copy.postalCodeLabel || "PIN code"}</label><input type="text" autoComplete="postal-code" {...bind("pincode")} className={INPUT} required /></div>
          </div>
          <div><label htmlFor="addr-addressLine1" className={LABEL}>Address Line 1</label><input type="text" autoComplete="address-line1" {...bind("addressLine1")} className={INPUT} required /></div>
          <div><label htmlFor="addr-addressLine2" className={LABEL}>Address Line 2 (Optional)</label><input type="text" autoComplete="address-line2" {...bind("addressLine2")} className={INPUT} /></div>
          <div className="grid grid-cols-2 gap-4">
            <div><label htmlFor="addr-city" className={LABEL}>City</label><input type="text" autoComplete="address-level2" {...bind("city")} className={INPUT} required /></div>
            <div><label htmlFor="addr-state" className={LABEL}>{copy.stateLabel || "State"}</label><input type="text" autoComplete="address-level1" {...bind("state")} className={INPUT} required /></div>
          </div>
          <label className="flex items-center gap-3 py-2 cursor-pointer">
            <input type="checkbox" checked={Boolean(data.isDefault)} onChange={(e) => setData((d) => ({ ...d, isDefault: e.target.checked }))} className="w-5 h-5 accent-primary-700" />
            <span className="text-sm font-medium text-gray-600">Set as default delivery address</span>
          </label>
          <div className="flex gap-4 pt-4">
            <button type="submit" className="flex-1 py-3 bg-primary-700 text-white font-bold rounded-2xl">Save Address</button>
            <button type="button" onClick={onClose} className="flex-1 py-3 border border-gray-200 text-gray-600 font-bold rounded-2xl">Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AddressesTab() {
  const dispatch = useDispatch();
  const addresses = useSelector((state) => state.address.items);
  const [editing, setEditing] = useState(null); // { editId, data } while the dialog is open
  const close = useCallback(() => setEditing(null), []);

  const remove = async (addr) => {
    if (!window.confirm(`Delete the address "${addr.label}"?`)) return;
    dispatch(deleteAddress(addr._id));
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-display font-bold text-gray-900">Your Addresses</h2>
        <button type="button" onClick={() => setEditing({ editId: null, data: EMPTY })}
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
            <address className="not-italic text-sm text-gray-500 mt-2 leading-relaxed">{addr.addressLine1}{addr.addressLine2 ? `, ${addr.addressLine2}` : ""}<br />{addr.city}, {addr.state} - {addr.pincode}</address>
            <p className="text-xs text-gray-400 mt-3 font-medium">Phone: {addr.phone}</p>
            <div className="flex gap-4 mt-6 pt-4 border-t border-gray-50">
              <button type="button" onClick={() => setEditing({ editId: addr._id, data: { ...EMPTY, ...addr } })} className="text-xs font-bold text-primary-700 hover:underline flex items-center gap-1"><Edit2 className="h-3 w-3" /> Edit</button>
              <button type="button" onClick={() => remove(addr)} className="text-xs font-bold text-red-500 hover:underline flex items-center gap-1"><Trash2 className="h-3 w-3" /> Delete</button>
              {!addr.isDefault && <button type="button" onClick={() => dispatch(setDefaultAddress(addr._id))} className="text-xs font-bold text-gray-400 hover:text-gray-600 ml-auto">Set as Default</button>}
            </div>
          </div>
        ))}
      </div>

      {editing && <AddressModal key={editing.editId || "new"} initial={editing} onClose={close} />}
    </div>
  );
}
