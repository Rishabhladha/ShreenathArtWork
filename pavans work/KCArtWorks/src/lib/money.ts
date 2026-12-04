export function formatPrice(paise: number): string {
  const rupees = Math.round(paise / 100);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(rupees);
}

export const FLAT_SHIPPING_CHARGE = 19900; // ₹199 in paise

export function calculateOrderTotals(params: {
  subtotal: number; // in paise
  discount: number; // in paise
  freeShippingThreshold?: number; // deprecated: flat shipping applies to all orders
  standardShippingCharge: number; // in paise
  gstEnabled: boolean;
  gstRatePercent: number; // e.g. 12
}) {
  const discountedSubtotal = Math.max(0, params.subtotal - params.discount);

  // Flat shipping fee applies to all non-empty orders
  const shippingFee = params.subtotal > 0 ? params.standardShippingCharge : 0;

  // Prices in KC Art Works are inclusive of GST when enabled.
  const tax =
    params.gstEnabled && params.gstRatePercent > 0
      ? Math.round(
          discountedSubtotal - discountedSubtotal / (1 + params.gstRatePercent / 100)
        )
      : 0;

  const total = discountedSubtotal + shippingFee;

  return {
    subtotal: params.subtotal,
    discount: params.discount,
    discountedSubtotal,
    shippingFee,
    tax,
    total,
  };
}

export function calculateCouponDiscount(
  coupon: {
    discountType: 'PERCENT' | 'FLAT' | string;
    discountValue: number;
    minOrderValue?: number | null;
    maxDiscount?: number | null;
  },
  subtotal: number
): number {
  if (subtotal <= 0) return 0;
  if (coupon.minOrderValue && subtotal < coupon.minOrderValue) {
    return 0;
  }

  let discount = 0;
  if (coupon.discountType === 'PERCENT') {
    const safePercent = Math.min(100, Math.max(0, coupon.discountValue));
    discount = Math.round((subtotal * safePercent) / 100);
    if (coupon.maxDiscount && discount > coupon.maxDiscount) {
      discount = coupon.maxDiscount;
    }
  } else {
    discount = Math.min(coupon.discountValue, subtotal);
  }

  return Math.max(0, Math.min(discount, subtotal));
}

