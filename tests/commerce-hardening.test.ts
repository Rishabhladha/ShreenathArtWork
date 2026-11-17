import { describe, it, expect } from 'vitest';
import { OrderStatus } from '@prisma/client';
import {
  canTransitionOrderStatus,
  shouldRestockOnStatusChange,
  InvalidStateTransitionError,
} from '@/lib/commerce/order-state-machine';
import {
  calculateOrderPricing,
  numberToWordsINR,
} from '@/lib/commerce/pricing';
import {
  formatTaxInvoiceNumber,
  generateInvoicePayload,
} from '@/lib/commerce/tax-invoice';

describe('Order State Machine', () => {
  it('allows valid forward lifecycle transitions', () => {
    expect(canTransitionOrderStatus(OrderStatus.PENDING_PAYMENT, OrderStatus.CONFIRMED)).toBe(true);
    expect(canTransitionOrderStatus(OrderStatus.CONFIRMED, OrderStatus.PROCESSING)).toBe(true);
    expect(canTransitionOrderStatus(OrderStatus.PROCESSING, OrderStatus.PACKED)).toBe(true);
    expect(canTransitionOrderStatus(OrderStatus.PACKED, OrderStatus.SHIPPED)).toBe(true);
    expect(canTransitionOrderStatus(OrderStatus.SHIPPED, OrderStatus.DELIVERED)).toBe(true);
  });

  it('allows return & refund lifecycle transitions', () => {
    expect(canTransitionOrderStatus(OrderStatus.DELIVERED, OrderStatus.RETURN_REQUESTED)).toBe(true);
    expect(canTransitionOrderStatus(OrderStatus.RETURN_REQUESTED, OrderStatus.RETURNED)).toBe(true);
    expect(canTransitionOrderStatus(OrderStatus.RETURNED, OrderStatus.REFUNDED)).toBe(true);
  });

  it('rejects illegal jumps or backward transitions', () => {
    expect(canTransitionOrderStatus(OrderStatus.PENDING_PAYMENT, OrderStatus.DELIVERED)).toBe(false);
    expect(canTransitionOrderStatus(OrderStatus.DELIVERED, OrderStatus.PROCESSING)).toBe(false);
    expect(canTransitionOrderStatus(OrderStatus.REFUNDED, OrderStatus.CONFIRMED)).toBe(false);

    expect(() => {
      if (!canTransitionOrderStatus(OrderStatus.PENDING_PAYMENT, OrderStatus.DELIVERED)) {
        throw new InvalidStateTransitionError(OrderStatus.PENDING_PAYMENT, OrderStatus.DELIVERED);
      }
    }).toThrowError(/Illegal order status transition/);
  });

  it('identifies inventory restock triggers on cancellation or return', () => {
    expect(shouldRestockOnStatusChange(OrderStatus.CONFIRMED, OrderStatus.CANCELLED)).toBe(true);
    expect(shouldRestockOnStatusChange(OrderStatus.PROCESSING, OrderStatus.CANCELLED)).toBe(true);
    expect(shouldRestockOnStatusChange(OrderStatus.RETURN_REQUESTED, OrderStatus.RETURNED)).toBe(true);
    expect(shouldRestockOnStatusChange(OrderStatus.PACKED, OrderStatus.SHIPPED)).toBe(false);
    expect(shouldRestockOnStatusChange(OrderStatus.PENDING_PAYMENT, OrderStatus.CANCELLED)).toBe(false);
  });
});

describe('Pricing & Indian GST Calculations', () => {
  it('calculates intra-state Rajasthan CGST and SGST split (12% inclusive)', () => {
    const items = [
      {
        unitPrice: 112000, // ₹1,120.00 in paise (inclusive of 12% GST: base 1000, GST 120)
        quantity: 1,
        hsnCode: '9701',
      },
    ];

    const pricing = calculateOrderPricing({
      items,
      customerState: 'Rajasthan',
      isStudioRajasthan: true,
      gstRatePercent: 12,
      isGstInclusive: true,
      shippingFeeRupees: 0,
      codFeeRupees: 0,
      discountAmountPaise: 0,
    });

    expect(pricing.grandTotalPaise).toBe(112000);
    // Base amount is 100,000 paise (₹1,000)
    expect(pricing.taxableAmountPaise).toBe(100000);
    // Total GST is 12,000 paise (₹120)
    expect(pricing.totalTaxPaise).toBe(12000);
    // Intra-state splits into CGST 6% + SGST 6%
    expect(pricing.isInterState).toBe(false);
    expect(pricing.cgstPaise).toBe(6000);
    expect(pricing.sgstPaise).toBe(6000);
    expect(pricing.igstPaise).toBe(0);
  });

  it('calculates inter-state IGST (12% inclusive) for deliveries outside Rajasthan', () => {
    const items = [
      {
        unitPrice: 224000, // ₹2,240.00
        quantity: 1,
        hsnCode: '9701',
      },
    ];

    const pricing = calculateOrderPricing({
      items,
      customerState: 'Maharashtra',
      isStudioRajasthan: true,
      gstRatePercent: 12,
      isGstInclusive: true,
      shippingFeeRupees: 250, // ₹250 shipping
      codFeeRupees: 50, // ₹50 COD fee
      discountAmountPaise: 0,
    });

    // Base: 200,000 paise. Tax: 24,000 paise IGST.
    expect(pricing.isInterState).toBe(true);
    expect(pricing.cgstPaise).toBe(0);
    expect(pricing.sgstPaise).toBe(0);
    expect(pricing.igstPaise).toBe(24000);
    // Grand total = 224000 (items) + 25000 (shipping) + 5000 (cod) = 254000 paise
    expect(pricing.grandTotalPaise).toBe(254000);
  });

  it('converts INR amounts to words accurately in Indian numbering', () => {
    expect(numberToWordsINR(1500)).toMatch(/One Thousand Five Hundred/i);
    expect(numberToWordsINR(18500)).toMatch(/Eighteen Thousand Five Hundred/i);
    expect(numberToWordsINR(125000)).toMatch(/One Lakh/i);
    expect(numberToWordsINR(0)).toBe('Rupees Zero Only');
  });
});

describe('Tax Invoice Generation & Sequence', () => {
  it('formats sequential tax invoice numbers per Indian Financial Year', () => {
    const nov2026 = new Date(2026, 10, 17); // Nov 17, 2026 (FY 2026-27)
    expect(formatTaxInvoiceNumber(1, nov2026)).toBe('SAW/2026-27/0001');
    expect(formatTaxInvoiceNumber(42, nov2026)).toBe('SAW/2026-27/0042');
    expect(formatTaxInvoiceNumber(1250, nov2026)).toBe('SAW/2026-27/1250');

    const jan2027 = new Date(2027, 0, 15); // Jan 15, 2027 (FY 2026-27)
    expect(formatTaxInvoiceNumber(5, jan2027)).toBe('SAW/2026-27/0005');

    const may2027 = new Date(2027, 4, 1); // May 1, 2027 (FY 2027-28)
    expect(formatTaxInvoiceNumber(1, may2027)).toBe('SAW/2027-28/0001');
  });

  it('generates complete tax invoice payload with all compliance fields', () => {
    const invoice = generateInvoicePayload({
      sequenceNumber: 8,
      order: {
        id: 'ord_123',
        orderNumber: 'SAW-2026-1008',
        customerName: 'Maharaja Collector',
        customerEmail: 'collector@example.com',
        customerPhone: '+91 98765 43210',
        shippingAddress: {
          line1: '10 Palace Road',
          city: 'Jaipur',
          state: 'Rajasthan',
          pincode: '302001',
        },
        items: [
          {
            title: 'Shreenathji Pichwai - Sharad Purnima',
            size: '36 x 48 in',
            frame: 'Teak Wood Frame',
            quantity: 1,
            unitPrice: 4500000, // ₹45,000
            hsnCode: '9701.10.00',
          },
        ],
        subtotal: 4500000,
        shippingFee: 0,
        codFee: 0,
        discount: 0,
        total: 4500000,
      },
      settings: {
        gstin: '08AAAAA0000A1Z5',
        legalEntityName: 'Shreenath Art Work Atelier LLP',
        studioAddress: 'Temple Lane, Nathdwara, Rajasthan 313301',
        studioState: 'Rajasthan',
      },
    });

    expect(invoice.invoiceNumber).toMatch(/^SAW\/\d{4}-\d{2}\/0008$/);
    expect(invoice.legalEntityName).toBe('Shreenath Art Work Atelier LLP');
    expect(invoice.gstin).toBe('08AAAAA0000A1Z5');
    expect(invoice.isInterState).toBe(false);
    expect(invoice.amountInWords).toContain('Rupees');
    expect(invoice.lineItems[0].hsnCode).toBe('9701.10.00');
  });
});
