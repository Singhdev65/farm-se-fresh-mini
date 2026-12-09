import { useCallback, useMemo, useState } from "react";
import { priceFor } from "./pricing";

/**
 * The customer's option choices on a product page (Size, Colour...) and what follows from
 * them: the matching variant, its price and stock, and which values are still available.
 * Options with a single value count as chosen.
 */
export default function useVariantSelection(product) {
  const [selection, setSelection] = useState({});
  const options = useMemo(() => product?.options || [], [product]);
  const variants = useMemo(() => product?.variants || [], [product]);
  const hasOptions = variants.length > 0;

  const chosen = useCallback(
    (name) => selection[name] ?? options.find((o) => o.name === name && o.values.length === 1)?.values[0],
    [selection, options]
  );

  const selectedVariant = useMemo(
    () => (hasOptions ? variants.find((v) => v.options.every((val, i) => chosen(options[i].name) === val)) || null : null),
    [hasOptions, variants, options, chosen]
  );

  /** Is there stock for this value, given what else is chosen? */
  const isAvailable = useCallback(
    (index, value) =>
      variants.some(
        (v) =>
          v.stock > 0 &&
          v.options[index] === value &&
          v.options.every((val, i) => i === index || !chosen(options[i].name) || chosen(options[i].name) === val)
      ),
    [variants, options, chosen]
  );

  const choose = useCallback((name, value) => setSelection((sel) => ({ ...sel, [name]: value })), []);

  const missing = options.filter((o) => !chosen(o.name)).map((o) => o.name.toLowerCase());
  const stock = selectedVariant ? selectedVariant.stock : product?.stock ?? 0;

  const { price, showFrom } = useMemo(() => {
    if (!product) return { price: 0, showFrom: false };
    if (!hasOptions || selectedVariant) return { price: priceFor(product, selectedVariant), showFrom: false };
    const prices = variants.map((v) => priceFor(product, v));
    return { price: Math.min(...prices), showFrom: new Set(prices).size > 1 };
  }, [product, hasOptions, selectedVariant, variants]);

  return { options, hasOptions, chosen, choose, isAvailable, selectedVariant, missing, stock, price, showFrom };
}
