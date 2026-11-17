import { numberToWordsINR } from './tax-invoice';
export { numberToWordsINR };

export interface PricingItem {
  variantId?: string;
  unitPrice: number; // in paise
  quantity: number;
  hsnCode?: string;
}

export interface PricingCoupon {
  discountType: 'PERCENT' | 'FLAT' | string;
  discountValue: number;
  minOrderValue?: number | null;
  maxDiscount?: number | null;
}

export interface OrderPricingResult {
  subtotal: number; // in paise
  discount: number; // in paise
  discountedSubtotal: number;
  shippingFee: number;
  taxableAmount: number;
  tax: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
  isRajasthanBuyer: boolean;
}

export interface CalculateOrderPricingParams {
  items: Array<{ unitPrice: number; quantity: number; hsnCode?: string; variantId?: string }>;
  customerState?: string;
  isStudioRajasthan?: boolean;
  gstRatePercent?: number;
  isGstInclusive?: boolean;
  shippingFeeRupees?: number;
  codFeeRupees?: number;
  discountAmountPaise?: number;
}

export function calculateOrderPricing(params: CalculateOrderPricingParams) {
  const {
    items,
    customerState = 'Rajasthan',
    isStudioRajasthan = true,
    gstRatePercent = 12,
    isGstInclusive = true,
    shippingFeeRupees = 0,
    codFeeRupees = 0,
    discountAmountPaise = 0,
  } = params;

  const subtotalPaise = items.reduce((acc, it) => acc + it.unitPrice * it.quantity, 0);
  const discountedSubtotal = Math.max(0, subtotalPaise - discountAmountPaise);

  let taxableAmountPaise = discountedSubtotal;
  let totalTaxPaise = 0;

  if (gstRatePercent > 0 && discountedSubtotal > 0) {
    if (isGstInclusive) {
      taxableAmountPaise = Math.round(discountedSubtotal / (1 + gstRatePercent / 100));
      totalTaxPaise = discountedSubtotal - taxableAmountPaise;
    } else {
      taxableAmountPaise = discountedSubtotal;
      totalTaxPaise = Math.round((discountedSubtotal * gstRatePercent) / 100);
    }
  }

  const isInterState = !isStudioRajasthan || customerState.trim().toLowerCase() !== 'rajasthan';
  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;

  if (totalTaxPaise > 0) {
    if (isInterState) {
      igstPaise = totalTaxPaise;
    } else {
      cgstPaise = Math.round(totalTaxPaise / 2);
      sgstPaise = totalTaxPaise - cgstPaise;
    }
  }

  const shippingFeePaise = Math.round(shippingFeeRupees * 100);
  const codFeePaise = Math.round(codFeeRupees * 100);
  const grandTotalPaise = isGstInclusive
    ? discountedSubtotal + shippingFeePaise + codFeePaise
    : discountedSubtotal + shippingFeePaise + codFeePaise + totalTaxPaise;

  return {
    subtotalPaise,
    taxableAmountPaise,
    totalTaxPaise,
    cgstPaise,
    sgstPaise,
    igstPaise,
    isInterState,
    shippingFeePaise,
    codFeePaise,
    grandTotalPaise,
  };
}

export function calculateCartPricing(params: {
  items: PricingItem[];
  coupon?: PricingCoupon | null;
  freeShippingThreshold: number; // in paise (e.g. 500000 = ₹5,000)
  standardShippingCharge: number; // in paise (e.g. 25000 = ₹250)
  gstEnabled: boolean;
  gstRatePercent: number; // e.g. 12
  gstInclusive?: boolean; // default true in retail art
  buyerState?: string; // e.g. "Rajasthan", "Maharashtra"
  studioState?: string; // default "Rajasthan"
}): OrderPricingResult {
  const {
    items,
    coupon,
    freeShippingThreshold,
    standardShippingCharge,
    gstEnabled,
    gstRatePercent,
    gstInclusive = true,
    buyerState = 'Rajasthan',
    studioState = 'Rajasthan',
  } = params;

  // 1. Calculate base subtotal
  const subtotal = items.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0);

  // 2. Calculate coupon discount
  let discount = 0;
  if (coupon && subtotal > 0) {
    if (!coupon.minOrderValue || subtotal >= coupon.minOrderValue) {
      if (coupon.discountType === 'PERCENT') {
        const safePercent = Math.min(100, Math.max(0, coupon.discountValue));
        discount = Math.round((subtotal * safePercent) / 100);
        if (coupon.maxDiscount && discount > coupon.maxDiscount) {
          discount = coupon.maxDiscount;
        }
      } else {
        discount = Math.min(coupon.discountValue, subtotal);
      }
    }
  }

  const discountedSubtotal = Math.max(0, subtotal - discount);

  // 3. Shipping fee calculation
  const shippingFee =
    items.length === 0 || discountedSubtotal >= freeShippingThreshold
      ? 0
      : standardShippingCharge;

  // 4. GST Tax Calculation
  let taxableAmount = discountedSubtotal;
  let tax = 0;

  if (gstEnabled && gstRatePercent > 0 && discountedSubtotal > 0) {
    if (gstInclusive) {
      // In inclusive pricing, prices displayed already embed GST
      taxableAmount = Math.round(discountedSubtotal / (1 + gstRatePercent / 100));
      tax = discountedSubtotal - taxableAmount;
    } else {
      // In exclusive pricing, GST is added on top of the taxable subtotal
      taxableAmount = discountedSubtotal;
      tax = Math.round((discountedSubtotal * gstRatePercent) / 100);
    }
  }

  // 5. Total calculation
  const total = gstInclusive
    ? discountedSubtotal + shippingFee
    : discountedSubtotal + shippingFee + tax;

  // 6. Tax split: Rajasthan intra-state (CGST + SGST) vs inter-state (IGST)
  const isRajasthanBuyer =
    buyerState.trim().toLowerCase() === studioState.trim().toLowerCase();

  let cgst = 0;
  let sgst = 0;
  let igst = 0;

  if (tax > 0) {
    if (isRajasthanBuyer) {
      cgst = Math.round(tax / 2);
      sgst = tax - cgst;
    } else {
      igst = tax;
    }
  }

  return {
    subtotal,
    discount,
    discountedSubtotal,
    shippingFee,
    taxableAmount,
    tax,
    cgst,
    sgst,
    igst,
    total,
    isRajasthanBuyer,
  };
}
