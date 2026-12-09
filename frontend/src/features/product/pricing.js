// Display-only price helpers. The server always prices the order itself.

export const isFlashSaleLive = (product) =>
  Boolean(product?.flashSale?.isActive && Date.now() < new Date(product.flashSale.endTime).getTime());

/** Price of a product, or of one of its variants: a live flash sale wins, then the variant's own price. */
export const priceFor = (product, variant) => {
  if (isFlashSaleLive(product)) return product.flashSale.discountPrice;
  if (variant && typeof variant.price === "number") return variant.price;
  return product.price;
};

/** Lowest price and whether prices differ, for "From $X" on products with options. */
export const priceRange = (product) => {
  const variants = product?.variants || [];
  if (!variants.length) return { from: priceFor(product), varies: false };
  const prices = variants.map((v) => priceFor(product, v));
  return { from: Math.min(...prices), varies: new Set(prices).size > 1 };
};
