import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import api, { errorMessage } from "../api";
import { usePrice } from "../../site/context";
import { PageHeader, Card, Spinner, Empty, Badge, Field } from "../ui";
import { inputClass, buttonClass } from "../styles";

const inAMonth = () => new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
const EMPTY = { code: "", discountType: "percentage", discountValue: "", minPurchase: "0", maxDiscount: "", expiryDate: inAMonth(), usageLimit: "1000" };

export default function Coupons() {
  const price = usePrice();
  const [coupons, setCoupons] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [open, setOpen] = useState(false);

  const load = useCallback(() => api.get("/admin/coupons").then((r) => setCoupons(r.data)).catch((e) => toast.error(errorMessage(e))), []);
  useEffect(() => {
    load();
  }, [load]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const create = async (e) => {
    e.preventDefault();
    try {
      await api.post("/admin/coupons", { ...form, maxDiscount: form.discountType === "percentage" ? form.maxDiscount : "" });
      toast.success("Coupon created");
      setForm(EMPTY);
      setOpen(false);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const toggle = async (c) => {
    try {
      await api.put(`/admin/coupons/${c._id}`, { isActive: !c.isActive });
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete coupon ${c.code}?`)) return;
    try {
      const res = await api.delete(`/admin/coupons/${c._id}`);
      toast.success(res.data.message);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const describe = (c) =>
    c.discountType === "percentage"
      ? `${c.discountValue}% off${c.maxDiscount ? ` (up to ${price(c.maxDiscount)})` : ""}`
      : `${price(c.discountValue)} off`;

  return (
    <div>
      <PageHeader
        title="Coupons"
        actions={<button className={buttonClass.primary} onClick={() => setOpen(!open)}><Plus className="h-4 w-4" /> New coupon</button>}
      />

      {open && (
        <Card className="p-5 mb-6">
          <form onSubmit={create} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            <Field label="Code *"><input required className={`${inputClass} uppercase`} value={form.code} onChange={set("code")} maxLength={30} /></Field>
            <Field label="Type">
              <select className={inputClass} value={form.discountType} onChange={set("discountType")}>
                <option value="percentage">Percentage off</option>
                <option value="fixed">Fixed amount off</option>
              </select>
            </Field>
            <Field label={form.discountType === "percentage" ? "Percent off *" : "Amount off *"}>
              <input required type="number" min="0.01" step="0.01" max={form.discountType === "percentage" ? 100 : undefined} className={inputClass} value={form.discountValue} onChange={set("discountValue")} />
            </Field>
            {form.discountType === "percentage" && (
              <Field label="Maximum discount"><input type="number" min="0" step="0.01" className={inputClass} value={form.maxDiscount} onChange={set("maxDiscount")} placeholder="No limit" /></Field>
            )}
            <Field label="Minimum order"><input type="number" min="0" step="0.01" className={inputClass} value={form.minPurchase} onChange={set("minPurchase")} /></Field>
            <Field label="Expires on *"><input required type="date" className={inputClass} value={form.expiryDate} onChange={set("expiryDate")} /></Field>
            <Field label="Total uses allowed"><input type="number" min="1" step="1" className={inputClass} value={form.usageLimit} onChange={set("usageLimit")} /></Field>
            <button className={buttonClass.primary}>Create coupon</button>
          </form>
        </Card>
      )}

      <Card>
        {!coupons ? (
          <Spinner />
        ) : coupons.length === 0 ? (
          <Empty>No coupons yet.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-gray-500 bg-gray-50">
                <tr><th className="px-4 py-2 font-medium">Code</th><th className="px-4 py-2 font-medium">Discount</th><th className="px-4 py-2 font-medium">Min. order</th><th className="px-4 py-2 font-medium">Used</th><th className="px-4 py-2 font-medium">Expires</th><th className="px-4 py-2 font-medium">Status</th><th /></tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {coupons.map((c) => {
                  const expired = new Date(c.expiryDate) < new Date();
                  return (
                    <tr key={c._id}>
                      <td className="px-4 py-3 font-mono font-semibold text-gray-900">{c.code}</td>
                      <td className="px-4 py-3">{describe(c)}</td>
                      <td className="px-4 py-3">{c.minPurchase ? price(c.minPurchase) : "None"}</td>
                      <td className="px-4 py-3">{c.usedCount} / {c.usageLimit}</td>
                      <td className="px-4 py-3">{new Date(c.expiryDate).toLocaleDateString()}</td>
                      <td className="px-4 py-3">
                        {expired ? <Badge color="gray">Expired</Badge> : (
                          <button onClick={() => toggle(c)}>{c.isActive ? <Badge color="green">Active</Badge> : <Badge color="amber">Off</Badge>}</button>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button className={buttonClass.danger} onClick={() => remove(c)} aria-label={`Delete ${c.code}`}><Trash2 className="h-4 w-4" /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
