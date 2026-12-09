// Helpers for editing product options and variants in the admin form.

export const MAX_OPTIONS = 3;
export const MAX_VARIANTS = 250;

export const parseValues = (text) => {
  const seen = new Set();
  return String(text || "")
    .split(",")
    .map((v) => v.trim())
    .filter((v) => v && !seen.has(v.toLowerCase()) && seen.add(v.toLowerCase()));
};

export const comboKey = (values) => values.map((v) => v.toLowerCase()).join("\u0000");

const cartesian = (lists) => lists.reduce((acc, list) => acc.flatMap((combo) => list.map((v) => [...combo, v])), [[]]);

/** Options as typed in the form → [{ name, values: [] }], skipping empty rows. */
export const cleanOptions = (options) =>
  options.map((o) => ({ name: o.name.trim(), values: parseValues(o.values) })).filter((o) => o.name && o.values.length);

/**
 * The variant rows for the current options. Rows for combinations that still
 * exist keep what was typed (stock, price, SKU, image, id).
 */
export const buildVariants = (options, previous) => {
  const clean = cleanOptions(options);
  if (clean.length === 0) return [];
  const byKey = new Map(previous.map((v) => [v.key, v]));
  return cartesian(clean.map((o) => o.values))
    .slice(0, MAX_VARIANTS)
    .map((values) => {
      const key = comboKey(values);
      return byKey.get(key) ? { ...byKey.get(key), options: values } : { key, options: values, stock: "0", price: "", sku: "", image: "" };
    });
};

/** From a product loaded from the API. */
export const optionsFromProduct = (p) => ({
  options: (p.options || []).map((o) => ({ name: o.name, values: o.values.join(", ") })),
  variants: (p.variants || []).map((v) => ({
    _id: v._id,
    key: comboKey(v.options),
    options: v.options,
    stock: String(v.stock ?? 0),
    price: v.price ?? "",
    sku: v.sku || "",
    image: v.image || "",
  })),
  attributes: (p.attributes || []).map((a) => ({ name: a.name, value: a.value })),
});

/** For the API. */
export const optionsToBody = (form) => {
  const options = cleanOptions(form.options);
  return {
    options,
    variants: options.length
      ? form.variants.map((v) => ({
          ...(v._id && { _id: v._id }),
          options: v.options,
          stock: v.stock,
          price: v.price,
          sku: v.sku.trim(),
          image: v.image.trim() || undefined,
        }))
      : [],
    attributes: form.attributes.map((a) => ({ name: a.name.trim(), value: a.value.trim() })).filter((a) => a.name),
  };
};
