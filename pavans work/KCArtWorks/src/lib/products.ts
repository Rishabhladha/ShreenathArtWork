export function getDefaultProductPrice(
  variants: Array<{ price: number; isDefault?: boolean }>
): number {
  if (variants.length === 0) return 0;
  const defaultVariant = variants.find((v) => v.isDefault);
  if (defaultVariant) return defaultVariant.price;
  return Math.min(...variants.map((v) => v.price));
}
