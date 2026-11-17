export { calculateCartPricing } from './commerce/pricing';
export type { OrderPricingResult, PricingItem, PricingCoupon } from './commerce/pricing';

export function formatPrice(paise: number): string {
  const rupees = Math.round(paise / 100);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(rupees);
}

export function formatPriceExact(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function calculateOrderTotals(params: {
  subtotal: number; // in paise
  discount: number; // in paise
  freeShippingThreshold: number; // in paise
  standardShippingCharge: number; // in paise
  gstEnabled: boolean;
  gstRatePercent: number; // e.g. 12
  gstInclusive?: boolean;
  buyerState?: string;
  studioState?: string;
}) {
  const discountedSubtotal = Math.max(0, params.subtotal - params.discount);
  
  // Free shipping if discounted subtotal is >= threshold
  const shippingFee =
    discountedSubtotal >= params.freeShippingThreshold ? 0 : params.standardShippingCharge;

  // By default in Indian handicraft retail, artwork prices are inclusive of GST
  const gstInclusive = params.gstInclusive ?? true;
  let tax = 0;
  let taxableAmount = discountedSubtotal;

  if (params.gstEnabled && params.gstRatePercent > 0 && discountedSubtotal > 0) {
    if (gstInclusive) {
      taxableAmount = Math.round(discountedSubtotal / (1 + params.gstRatePercent / 100));
      tax = discountedSubtotal - taxableAmount;
    } else {
      tax = Math.round((discountedSubtotal * params.gstRatePercent) / 100);
    }
  }

  const total = gstInclusive
    ? discountedSubtotal + shippingFee
    : discountedSubtotal + shippingFee + tax;

  return {
    subtotal: params.subtotal,
    discount: params.discount,
    discountedSubtotal,
    shippingFee,
    tax,
    taxableAmount,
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
