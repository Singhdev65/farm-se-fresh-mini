import { useState } from "react";
import { Plus, Trash2, Save } from "lucide-react";
import toast from "react-hot-toast";
import api, { errorMessage } from "../api";
import useCategories from "../useAdminCategories";
import { PageHeader, Card, Empty } from "../ui";
import { inputClass, buttonClass } from "../styles";

function CategoryRow({ category, onChanged }) {
  const [form, setForm] = useState({ name: category.name, emoji: category.emoji || "", sortOrder: category.sortOrder ?? 0, isActive: category.isActive });
  const dirty = form.name !== category.name || form.emoji !== (category.emoji || "") || Number(form.sortOrder) !== (category.sortOrder ?? 0) || form.isActive !== category.isActive;

  const save = async () => {
    try {
      await api.put(`/admin/categories/${category._id}`, { ...form, sortOrder: Number(form.sortOrder) });
      toast.success("Category saved");
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const remove = async () => {
    if (!window.confirm(`Delete "${category.name}"?`)) return;
    try {
      await api.delete(`/admin/categories/${category._id}`);
      toast.success("Category deleted");
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <tr>
      <td className="px-4 py-2"><input className={`${inputClass} w-16 text-center`} value={form.emoji} onChange={(e) => setForm({ ...form, emoji: e.target.value })} maxLength={8} aria-label="Emoji" /></td>
      <td className="px-4 py-2"><input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={50} aria-label="Name" /></td>
      <td className="px-4 py-2"><input type="number" className={`${inputClass} w-20`} value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} aria-label="Order" /></td>
      <td className="px-4 py-2">
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Shown
        </label>
      </td>
      <td className="px-4 py-2 text-right whitespace-nowrap space-x-2">
        <button className={buttonClass.primary} disabled={!dirty} onClick={save}><Save className="h-4 w-4" /> Save</button>
        <button className={buttonClass.danger} onClick={remove} aria-label={`Delete ${category.name}`}><Trash2 className="h-4 w-4" /></button>
      </td>
    </tr>
  );
}

export default function Categories() {
  const { categories, reload } = useCategories();
  const [name, setName] = useState("");

  const add = async (e) => {
    e.preventDefault();
    try {
      await api.post("/admin/categories", { name, sortOrder: categories.length });
      setName("");
      toast.success("Category added");
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader title="Categories" subtitle="Lower numbers show first. Renaming a category moves its products with it." />
      <Card>
        <form onSubmit={add} className="flex gap-2 p-4 border-b border-gray-100">
          <input required className={inputClass} placeholder="New category name" value={name} onChange={(e) => setName(e.target.value)} maxLength={50} />
          <button className={buttonClass.primary}><Plus className="h-4 w-4" /> Add</button>
        </form>
        {categories.length === 0 ? (
          <Empty>No categories yet.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-gray-500 bg-gray-50">
                <tr><th className="px-4 py-2 font-medium">Icon</th><th className="px-4 py-2 font-medium">Name</th><th className="px-4 py-2 font-medium">Order</th><th className="px-4 py-2 font-medium">Visibility</th><th /></tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {categories.map((c) => <CategoryRow key={`${c._id}-${c.updatedAt}`} category={c} onChanged={reload} />)}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
