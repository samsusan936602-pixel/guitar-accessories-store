interface VariantWithStock {
  stock: number;
}

export function toVariantDto<T extends VariantWithStock>(variant: T) {
  return { ...variant, available: variant.stock > 0 };
}

export function toProductDto<
  V extends VariantWithStock,
  P extends { variants: V[] },
>(product: P) {
  return {
    ...product,
    variants: product.variants.map(toVariantDto),
  };
}
