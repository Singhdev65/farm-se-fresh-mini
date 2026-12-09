import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ImagePlus, Loader2, X } from "lucide-react";
import toast from "react-hot-toast";
import api, { errorMessage, uploadImage } from "../api";
import { useSite } from "../../site/context";
import { OptionsEditor, AttributesEditor } from "../components/ProductOptions";
import { buildVariants, optionsFromProduct, optionsToBody } from "../productOptions";
import useCategories from "../useAdminCategories";
import { PageHeader, Card, Spinner, Field } from "../ui";
import { inputClass, buttonClass } from "../styles";

const EMPTY = {
  name: "", sku: "", price: "", unit: "", category: "", stock: "0", discount: "0",
  brand: "", tags: "", description: "", image: "", images: [], isApproved: true, taxRate: "", hsnCode: "",
  options: [], variants: [], attributes: [],
  flashSale: { isActive: false, discountPrice: "", startTime: "", endTime: "" },
};

// <input type="datetime-local"> wants local time without a zone.
const toLocalInput = (d) => {
  if (!d) return "";
  const date = new Date(d);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const fromProduct = (p) => ({
  ...EMPTY,
  ...p,
  sku: p.sku || "",
  taxRate: p.taxRate ?? "",
  hsnCode: p.hsnCode || "",
  price: String(p.price ?? ""),
  stock: String(p.stock ?? 0),
  discount: String(p.discount ?? 0),
  tags: (p.tags || []).join(", "),
  ...optionsFromProduct(p),
  images: p.images || [],
  isApproved: p.isApproved !== false,
  flashSale: {
    isActive: Boolean(p.flashSale?.isActive),
    discountPrice: p.flashSale?.discountPrice ?? "",
    startTime: toLocalInput(p.flashSale?.startTime),
    endTime: toLocalInput(p.flashSale?.endTime),
  },
});

function ImageUpload({ onUploaded, children }) {
  const [busy, setBusy] = useState(false);
  return (
    <label className={`${buttonClass.secondary} cursor-pointer`}>
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
      {children}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        disabled={busy}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setBusy(true);
          try {
            onUploaded(await uploadImage(file));
          } catch (err) {
            toast.error(errorMessage(err, "Upload failed"));
          } finally {
            setBusy(false);
          }
        }}
      />
    </label>
  );
}

export default function ProductForm() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const site = useSite();
  const { categories } = useCategories();
  const [form, setForm] = useState(isNew ? EMPTY : null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isNew) return;
    api.get(`/admin/products/${id}`)
      .then((r) => setForm(fromProduct(r.data)))
      .catch((e) => {
        toast.error(errorMessage(e));
        navigate("/admin/products");
      });
  }, [id, isNew, navigate]);

  if (!form) return <Spinner />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const setFlash = (k) => (e) =>
    setForm((f) => ({ ...f, flashSale: { ...f.flashSale, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value } }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    const body = {
      name: form.name,
      sku: form.sku.trim(),
      price: form.price,
      unit: form.unit,
      category: form.category,
      stock: form.stock,
      discount: form.discount || 0,
      brand: form.brand,
      tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
      description: form.description,
      image: form.image,
      images: form.images,
      isApproved: form.isApproved,
    };
    if (isNew && !body.sku) delete body.sku;
    Object.assign(body, optionsToBody(form));
    if (body.variants.length) delete body.stock; // the server adds up the variants
    if (site.tax.enabled) {
      // Blank rate means "use the store default" (sent as null so an edit can clear it).
      body.taxRate = form.taxRate === "" ? null : form.taxRate;
      body.hsnCode = form.hsnCode.trim();
    }
    if (site.features.flashSales) {
      const fs = form.flashSale;
      body.flashSale = fs.isActive
        ? { isActive: true, discountPrice: fs.discountPrice, startTime: new Date(fs.startTime).toISOString(), endTime: new Date(fs.endTime).toISOString() }
        : { isActive: false };
    }
    try {
      const res = isNew ? await api.post("/admin/products", body) : await api.put(`/admin/products/${id}`, body);
      toast.success(isNew ? "Product added" : "Product saved");
      if (isNew) navigate(`/admin/products/${res.data._id}`, { replace: true });
      else setForm(fromProduct(res.data));
    } catch (err) {
      toast.error(errorMessage(err, "Could not save"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save}>
      <Link to="/admin/products" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 mb-3">
        <ArrowLeft className="h-4 w-4" /> Products
      </Link>
      <PageHeader
        title={isNew ? "Add product" : form.name || "Edit product"}
        actions={
          <>
            {!isNew && !form.archived && (
              <Link to={`/product/${id}`} target="_blank" className={buttonClass.secondary}>View in shop</Link>
            )}
            <button type="submit" disabled={saving} className={buttonClass.primary}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} {isNew ? "Add product" : "Save"}
            </button>
          </>
        }
      />

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="p-5 space-y-4">
            <Field label="Name *"><input required className={inputClass} value={form.name} onChange={set("name")} maxLength={200} /></Field>
            <Field label="Description"><textarea rows={5} className={inputClass} value={form.description} onChange={set("description")} maxLength={5000} /></Field>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Brand"><input className={inputClass} value={form.brand} onChange={set("brand")} maxLength={80} /></Field>
              <Field label="Tags" hint="Separate with commas"><input className={inputClass} value={form.tags} onChange={set("tags")} /></Field>
            </div>
          </Card>

          <Card className="p-5 space-y-4">
            <h2 className="font-semibold text-gray-900">Images</h2>
            <div className="flex flex-wrap gap-3">
              {[form.image, ...form.images].filter(Boolean).map((src, i) => (
                <div key={src} className="relative w-24 h-24 rounded-xl overflow-hidden border border-gray-200 bg-gray-50">
                  <img loading="lazy" decoding="async" src={src} alt="" className="w-full h-full object-cover" />
                  {i === 0 && <span className="absolute bottom-0 inset-x-0 bg-black/50 text-white text-[10px] text-center">Main</span>}
                  <button
                    type="button"
                    aria-label="Remove image"
                    onClick={() =>
                      setForm((f) =>
                        i === 0 ? { ...f, image: f.images[0] || "", images: f.images.slice(1) } : { ...f, images: f.images.filter((x) => x !== src) }
                      )
                    }
                    className="absolute top-1 right-1 bg-white/90 rounded-full p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 items-center">
              <ImageUpload onUploaded={(url) => setForm((f) => (f.image ? { ...f, images: [...f.images, url].slice(0, 10) } : { ...f, image: url }))}>
                Upload image
              </ImageUpload>
              <span className="text-xs text-gray-400">JPG, PNG, WebP or GIF up to 5 MB. The first image is the main one.</span>
            </div>
            <Field label="Or paste an image link" hint="Used as the main image">
              <input className={inputClass} value={form.image} onChange={set("image")} placeholder="https://..." />
            </Field>
          </Card>

          <OptionsEditor
            options={form.options}
            variants={form.variants}
            currency={site.currency.code}
            suggestions={site.catalog.optionSuggestions}
            onChange={(patch) =>
              setForm((f) => {
                const next = { ...f, ...patch };
                if (patch.options) next.variants = buildVariants(patch.options, f.variants);
                return next;
              })
            }
          />

          <AttributesEditor
            attributes={form.attributes}
            suggestions={site.catalog.attributeSuggestions}
            onChange={(attributes) => setForm((f) => ({ ...f, attributes }))}
          />

          {site.features.flashSales && (
            <Card className="p-5 space-y-4">
              <label className="flex items-center gap-2 font-semibold text-gray-900">
                <input type="checkbox" checked={form.flashSale.isActive} onChange={setFlash("isActive")} /> Flash sale
              </label>
              {form.flashSale.isActive && (
                <div className="grid sm:grid-cols-3 gap-4">
                  <Field label="Sale price *"><input required type="number" min="0" step="0.01" className={inputClass} value={form.flashSale.discountPrice} onChange={setFlash("discountPrice")} /></Field>
                  <Field label="Starts *"><input required type="datetime-local" className={inputClass} value={form.flashSale.startTime} onChange={setFlash("startTime")} /></Field>
                  <Field label="Ends *"><input required type="datetime-local" className={inputClass} value={form.flashSale.endTime} onChange={setFlash("endTime")} /></Field>
                </div>
              )}
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card className="p-5 space-y-4">
            <Field label="Category *" hint={categories.length === 0 ? "Create a category first" : undefined}>
              <select required className={inputClass} value={form.category} onChange={set("category")}>
                <option value="">Choose...</option>
                {categories.map((c) => <option key={c._id} value={c.name}>{c.name}{c.isActive ? "" : " (hidden)"}</option>)}
                {form.category && !categories.some((c) => c.name.toLowerCase() === form.category.toLowerCase()) && (
                  <option value={form.category}>{form.category}</option>
                )}
              </select>
            </Field>
            <Field label="SKU" hint="Your product code. Used to match rows in CSV imports">
              <input className={inputClass} value={form.sku} onChange={set("sku")} maxLength={64} />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label={`Price (${site.currency.code}) *`}><input required type="number" min="0" step="0.01" className={inputClass} value={form.price} onChange={set("price")} /></Field>
              <Field label="Unit" hint={site.catalog.showUnit ? "Shown after the price, e.g. 1 kg, each" : "Not shown in this shop"}><input className={inputClass} value={form.unit} onChange={set("unit")} maxLength={40} /></Field>
              {form.variants.length > 0 ? (
                <Field label="Stock" hint="Set per variant under Options">
                  <input disabled className={inputClass} value={form.variants.reduce((s, v) => s + (Number(v.stock) || 0), 0)} />
                </Field>
              ) : (
                <Field label="Stock *"><input required type="number" min="0" step="1" className={inputClass} value={form.stock} onChange={set("stock")} /></Field>
              )}
              <Field label="Discount %" hint="Shown as a sale badge"><input type="number" min="0" max="100" className={inputClass} value={form.discount} onChange={set("discount")} /></Field>
            </div>
            {site.tax.enabled && (
              <div className="grid grid-cols-2 gap-4">
                <Field label={`${site.tax.label} rate %`} hint={`Blank uses the store default (${site.tax.defaultRate}%)`}>
                  <input type="number" min="0" max="100" step="0.01" className={inputClass} value={form.taxRate} onChange={set("taxRate")} />
                </Field>
                {/GST/i.test(site.tax.label) && (
                  <Field label="HSN code" hint="Printed on tax invoices">
                    <input className={inputClass} value={form.hsnCode} onChange={set("hsnCode")} maxLength={10} pattern="[0-9A-Za-z]*" />
                  </Field>
                )}
              </div>
            )}
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={form.isApproved} onChange={set("isApproved")} /> Visible in the shop
            </label>
          </Card>
        </div>
      </div>
    </form>
  );
}
