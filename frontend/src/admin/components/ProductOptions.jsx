import { Plus, Trash2 } from "lucide-react";
import { Card, Field } from "../ui";
import { inputClass, buttonClass } from "../styles";
import { parseValues, MAX_OPTIONS } from "../productOptions";

// Options (Size, Colour...) and the variant table generated from them.
export function OptionsEditor({ options, variants, currency, suggestions, onChange }) {
  const setOption = (i, patch) => onChange({ options: options.map((o, j) => (j === i ? { ...o, ...patch } : o)) });
  const setVariant = (key, patch) => onChange({ variants: variants.map((v) => (v.key === key ? { ...v, ...patch } : v)) });
  const total = variants.reduce((s, v) => s + (Number(v.stock) || 0), 0);

  return (
    <Card className="p-5 space-y-4">
      <div>
        <h2 className="font-semibold text-gray-900">Options</h2>
        <p className="text-xs text-gray-500">For products that come in sizes, colours or other choices. Each combination gets its own stock, and optionally its own price, SKU and image.</p>
      </div>
      <datalist id="option-suggestions">
        {suggestions.map((s) => <option key={s} value={s} />)}
      </datalist>
      {options.map((o, i) => (
        <div key={i} className="grid sm:grid-cols-[10rem_1fr_auto] gap-3 items-end">
          <Field label="Option name">
            <input className={inputClass} list="option-suggestions" value={o.name} maxLength={30} placeholder="Size" onChange={(e) => setOption(i, { name: e.target.value })} />
          </Field>
          <Field label="Values" hint="Separate with commas">
            <input className={inputClass} value={o.values} placeholder="S, M, L, XL" onChange={(e) => setOption(i, { values: e.target.value })} />
          </Field>
          <button type="button" className={buttonClass.secondary} aria-label={`Remove option ${o.name}`} onClick={() => onChange({ options: options.filter((_, j) => j !== i) })}>
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}
      {options.length < MAX_OPTIONS && (
        <button type="button" className={buttonClass.secondary} onClick={() => onChange({ options: [...options, { name: suggestions[options.length] || "", values: "" }] })}>
          <Plus className="h-4 w-4" /> Add option
        </button>
      )}

      {variants.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-gray-500 bg-gray-50">
              <tr>
                <th className="px-3 py-2 font-medium">Variant</th>
                <th className="px-3 py-2 font-medium">Stock *</th>
                <th className="px-3 py-2 font-medium">Price ({currency})</th>
                <th className="px-3 py-2 font-medium">SKU</th>
                <th className="px-3 py-2 font-medium">Image link</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {variants.map((v) => (
                <tr key={v.key}>
                  <td className="px-3 py-2 font-medium text-gray-900 whitespace-nowrap">{v.options.join(" / ")}</td>
                  <td className="px-3 py-2"><input required type="number" min="0" step="1" className={`${inputClass} w-24`} value={v.stock} onChange={(e) => setVariant(v.key, { stock: e.target.value })} aria-label={`Stock for ${v.options.join(" / ")}`} /></td>
                  <td className="px-3 py-2"><input type="number" min="0" step="0.01" className={`${inputClass} w-28`} value={v.price} placeholder="Same" onChange={(e) => setVariant(v.key, { price: e.target.value })} aria-label={`Price for ${v.options.join(" / ")}`} /></td>
                  <td className="px-3 py-2"><input className={`${inputClass} w-36`} value={v.sku} maxLength={64} onChange={(e) => setVariant(v.key, { sku: e.target.value })} aria-label={`SKU for ${v.options.join(" / ")}`} /></td>
                  <td className="px-3 py-2"><input className={`${inputClass} w-48`} value={v.image} placeholder="https://..." onChange={(e) => setVariant(v.key, { image: e.target.value })} aria-label={`Image for ${v.options.join(" / ")}`} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-gray-500 mt-2">{variants.length} variant(s), {total} in stock in total. Leave price blank to use the product price.</p>
        </div>
      )}
      {options.some((o) => o.name.trim() && parseValues(o.values).length === 0) && (
        <p className="text-xs text-amber-700">Add at least one value to each option.</p>
      )}
    </Card>
  );
}

// Product details shown on the product page (Author, ISBN, Material...).
export function AttributesEditor({ attributes, suggestions, onChange }) {
  const set = (i, patch) => onChange(attributes.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  return (
    <Card className="p-5 space-y-3">
      <div>
        <h2 className="font-semibold text-gray-900">Details</h2>
        <p className="text-xs text-gray-500">Shown as a table on the product page and searchable in the shop, e.g. Author and ISBN for books, Material and Care for clothes.</p>
      </div>
      <datalist id="attribute-suggestions">
        {suggestions.map((s) => <option key={s} value={s} />)}
      </datalist>
      {attributes.map((a, i) => (
        <div key={i} className="grid grid-cols-[10rem_1fr_auto] gap-3">
          <input className={inputClass} list="attribute-suggestions" value={a.name} maxLength={40} placeholder="Name" aria-label="Detail name" onChange={(e) => set(i, { name: e.target.value })} />
          <input className={inputClass} value={a.value} maxLength={500} placeholder="Value" aria-label={`${a.name || "Detail"} value`} onChange={(e) => set(i, { value: e.target.value })} />
          <button type="button" className={buttonClass.secondary} aria-label={`Remove ${a.name || "detail"}`} onClick={() => onChange(attributes.filter((_, j) => j !== i))}>
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}
      {attributes.length < 30 && (
        <button type="button" className={buttonClass.secondary} onClick={() => onChange([...attributes, { name: suggestions.find((s) => !attributes.some((a) => a.name === s)) || "", value: "" }])}>
          <Plus className="h-4 w-4" /> Add detail
        </button>
      )}
    </Card>
  );
}

