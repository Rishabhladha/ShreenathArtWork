import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockPrisma = vi.hoisted(() => ({
  $transaction: vi.fn(),
  siteSettings: { findFirst: vi.fn() },
  productVariant: { findMany: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
  coupon: { findUnique: vi.fn(), updateMany: vi.fn() },
  couponRedemption: { findMany: vi.fn(), deleteMany: vi.fn() },
  order: { findUnique: vi.fn(), create: vi.fn(), updateMany: vi.fn() },
  payment: { create: vi.fn(), updateMany: vi.fn() },
  orderStatusHistory: { create: vi.fn() },
  address: { findFirst: vi.fn(), count: vi.fn(), create: vi.fn() },
}));

const mockGetServerAuthSession = vi.hoisted(() => vi.fn());
const mockRequireAdminSession = vi.hoisted(() => vi.fn());
const mockCheckRateLimit = vi.hoisted(() => vi.fn());
const mockPaymentProvider = vi.hoisted(() => ({
  createOrder: vi.fn(),
  verifyPayment: vi.fn(),
}));
const mockSendOrderConfirmationEmail = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockLogActivityEvent = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockLogAuditAction = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock('@/lib/prisma', () => ({ default: mockPrisma }));
vi.mock('@/lib/auth', () => ({
  getServerAuthSession: mockGetServerAuthSession,
  requireAdminSession: mockRequireAdminSession,
}));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: mockCheckRateLimit }));
vi.mock('@/lib/payments', () => ({ getPaymentProvider: () => mockPaymentProvider }));
vi.mock('@/lib/email', () => ({ sendOrderConfirmationEmail: mockSendOrderConfirmationEmail }));
vi.mock('@/lib/events', () => ({ logActivityEvent: mockLogActivityEvent }));
vi.mock('@/lib/audit', () => ({ logAuditAction: mockLogAuditAction }));

// Intentionally DO NOT mock @/lib/payments/reservation — real releaseOrderReservation is exercised
import { checkoutItemsSchema } from '@/lib/validators';
import { releaseOrderReservation } from '@/lib/payments/reservation';
import { POST as createOrderPOST } from '@/app/api/payments/create-order/route';
import { POST as verifyPaymentPOST } from '@/app/api/payments/verify/route';
import { POST as failPaymentPOST } from '@/app/api/payments/fail/route';
import { PUT as adminOrderPUT } from '@/app/api/admin/orders/[id]/route';

const baseAddress = {
  customerName: 'Asha Devi',
  customerEmail: 'asha@example.com',
  customerPhone: '9876543210',
  addressLine1: '12 Temple Gate Road',
  city: 'Nathdwara',
  state: 'Rajasthan',
  postalCode: '313301',
  paymentMethod: 'ONLINE' as const,
};

function makeJsonReq(url: string, body: unknown, method: 'POST' | 'PUT' = 'POST') {
  return new Request(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('Inventory Stock Decrement and Rollback Logic (Real Handlers + Real releaseOrderReservation)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRateLimit.mockResolvedValue({ success: true, remaining: 9, resetAt: Date.now() + 60_000 });
    mockGetServerAuthSession.mockResolvedValue({ user: { id: 'usr_1', email: 'asha@example.com' } });
    mockRequireAdminSession.mockResolvedValue({
      user: { id: 'admin_1', email: 'owner@kcartworks.com', name: 'Owner', role: 'OWNER' },
    });
    mockPrisma.siteSettings.findFirst.mockResolvedValue({
      freeShippingThreshold: 500000,
      standardShippingCharge: 25000,
      gstEnabled: true,
      gstRatePercent: 12,
      codEnabled: true,
    });
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockPrisma) => Promise<unknown>) =>
      cb(mockPrisma)
    );
  });

  it('validates authentic checkout items schema', () => {
    const validItems = [
      { productId: 'prod_1', variantId: 'var_1', quantity: 2 },
      { productId: 'prod_2', variantId: 'var_2', quantity: 1 },
    ];
    expect(checkoutItemsSchema.safeParse(validItems).success).toBe(true);
  });

  it('rejects negative, zero, and non-integer quantities', () => {
    expect(checkoutItemsSchema.safeParse([{ productId: 'p1', variantId: 'v1', quantity: -2 }]).success).toBe(false);
    expect(checkoutItemsSchema.safeParse([{ productId: 'p1', variantId: 'v1', quantity: 0 }]).success).toBe(false);
    expect(checkoutItemsSchema.safeParse([{ productId: 'p1', variantId: 'v1', quantity: 1.5 }]).success).toBe(false);
  });

  it('aggregates duplicate variantId quantities in create-order, rejects insufficient stock (400), and handles concurrent race (409)', async () => {
    const duplicateItems = [
      { productId: 'prod_1', variantId: 'var_1', quantity: 2 },
      { productId: 'prod_1', variantId: 'var_1', quantity: 3 },
    ];

    // 1) Stock = 4 < aggregated 5 -> 400 before $transaction
    mockPrisma.productVariant.findMany.mockResolvedValueOnce([
      {
        id: 'var_1',
        productId: 'prod_1',
        size: '18x24',
        frame: 'Teak',
        price: 100000,
        stock: 4,
        product: { id: 'prod_1', title: 'Shreenathji Pichwai', status: 'ACTIVE' },
      },
    ]);

    const resInsufficient = await createOrderPOST(
      makeJsonReq('http://localhost/api/payments/create-order', {
        items: duplicateItems,
        address: baseAddress,
      })
    );
    const jsonInsufficient = await resInsufficient.json();
    expect(resInsufficient.status).toBe(400);
    expect(jsonInsufficient.error).toContain('Only 4 remaining');
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();

    // 2) Stock = 5 == aggregated 5 -> decrements var_1 ONCE with gte: 5
    const variantStock5 = {
      id: 'var_1',
      productId: 'prod_1',
      size: '18x24',
      frame: 'Teak',
      price: 100000,
      stock: 5,
      product: { id: 'prod_1', title: 'Shreenathji Pichwai', status: 'ACTIVE' },
    };
    mockPrisma.productVariant.findMany.mockResolvedValueOnce([variantStock5]);
    mockPrisma.productVariant.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.order.create.mockResolvedValueOnce({
      id: 'ord_dup',
      orderNumber: 'ORD-2026-DUP',
      total: 500000,
      customerName: 'Asha Devi',
      customerEmail: 'asha@example.com',
      items: [{ variantId: 'var_1', quantity: 5 }],
      couponRedemptions: [],
    });
    mockPrisma.address.findFirst.mockResolvedValueOnce({ id: 'addr_1' });
    mockPaymentProvider.createOrder.mockResolvedValueOnce({
      providerOrderId: 'order_SIM_dup',
      amount: 500000,
      currency: 'INR',
      receipt: 'ORD-2026-DUP',
    });
    mockPrisma.payment.create.mockResolvedValueOnce({ id: 'pay_dup' });

    const resOk = await createOrderPOST(
      makeJsonReq('http://localhost/api/payments/create-order', {
        items: duplicateItems,
        address: baseAddress,
      })
    );
    expect(resOk.status).toBe(200);
    expect(mockPrisma.productVariant.updateMany).toHaveBeenCalledTimes(1);
    expect(mockPrisma.productVariant.updateMany).toHaveBeenCalledWith({
      where: { id: 'var_1', stock: { gte: 5 } },
      data: { stock: { decrement: 5 } },
    });

    // 3) Concurrent checkout race: updateMany returns count: 0 -> 409
    mockPrisma.productVariant.findMany.mockResolvedValueOnce([variantStock5]);
    mockPrisma.productVariant.updateMany.mockResolvedValueOnce({ count: 0 });
    const resRace = await createOrderPOST(
      makeJsonReq('http://localhost/api/payments/create-order', {
        items: duplicateItems,
        address: baseAddress,
      })
    );
    expect(resRace.status).toBe(409);
  });

  it('restores stock and coupon reservation via real releaseOrderReservation on gateway failure (502), fail route, and admin CANCELLED', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    // A) Gateway failure during create-order -> 502 + rollback via real releaseOrderReservation
    mockPrisma.productVariant.findMany.mockResolvedValueOnce([
      {
        id: 'var_1',
        productId: 'prod_1',
        size: '18x24',
        frame: 'Teak',
        price: 100000,
        stock: 3,
        product: { id: 'prod_1', title: 'Pichwai', status: 'ACTIVE' },
      },
    ]);
    mockPrisma.coupon.findUnique.mockResolvedValueOnce({
      id: 'coup_1',
      code: 'FESTIVE10',
      discountType: 'FLAT',
      discountValue: 10000,
      minOrderValue: 0,
      maxDiscount: null,
      usageLimit: 5,
      usageCount: 1,
      expiresAt: null,
      isActive: true,
    });
    mockPrisma.productVariant.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.coupon.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.order.create.mockResolvedValueOnce({
      id: 'ord_gw_fail',
      orderNumber: 'ORD-2026-GWF',
      total: 115000,
      customerName: 'Asha Devi',
      customerEmail: 'asha@example.com',
      items: [{ variantId: 'var_1', quantity: 2 }],
      couponRedemptions: [{ couponId: 'coup_1' }],
    });
    mockPrisma.address.findFirst.mockResolvedValueOnce({ id: 'addr_1' });
    mockPaymentProvider.createOrder.mockRejectedValueOnce(new Error('Gateway 500'));
    mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.productVariant.update.mockResolvedValueOnce({});
    mockPrisma.coupon.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.couponRedemption.deleteMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.orderStatusHistory.create.mockResolvedValueOnce({});

    const res502 = await createOrderPOST(
      makeJsonReq('http://localhost/api/payments/create-order', {
        items: [{ productId: 'prod_1', variantId: 'var_1', quantity: 2 }],
        address: { ...baseAddress, couponCode: 'FESTIVE10' },
      })
    );
    expect(res502.status).toBe(502);
    expect(mockPrisma.productVariant.update).toHaveBeenCalledWith({
      where: { id: 'var_1' },
      data: { stock: { increment: 2 } },
    });
    expect(mockPrisma.coupon.updateMany).toHaveBeenCalledWith({
      where: { id: 'coup_1', usageCount: { gt: 0 } },
      data: { usageCount: { decrement: 1 } },
    });
    expect(mockPrisma.couponRedemption.deleteMany).toHaveBeenCalledWith({
      where: { orderId: 'ord_gw_fail' },
    });

    vi.clearAllMocks();
    mockCheckRateLimit.mockResolvedValue({ success: true, remaining: 9, resetAt: Date.now() + 60_000 });
    mockGetServerAuthSession.mockResolvedValue({ user: { id: 'usr_1', email: 'asha@example.com' } });
    mockRequireAdminSession.mockResolvedValue({
      user: { id: 'admin_1', email: 'owner@kcartworks.com', name: 'Owner', role: 'OWNER' },
    });
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockPrisma) => Promise<unknown>) =>
      cb(mockPrisma)
    );

    // B) POST /api/payments/fail -> real releaseOrderReservation restores stock & coupon
    mockPrisma.order.findUnique.mockResolvedValueOnce({
      id: 'ord_fail_1',
      orderNumber: 'ORD-2026-FAIL',
      userId: 'usr_1',
      paymentMethod: 'ONLINE',
      paymentStatus: 'CREATED',
      status: 'PLACED',
      items: [{ variantId: 'var_2', quantity: 3 }],
      couponRedemptions: [{ couponId: 'coup_2' }],
    });
    mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.productVariant.update.mockResolvedValueOnce({});
    mockPrisma.coupon.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.couponRedemption.deleteMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.payment.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.orderStatusHistory.create.mockResolvedValueOnce({});

    const failRes = await failPaymentPOST(
      makeJsonReq('http://localhost/api/payments/fail', {
        orderId: 'ord_fail_1',
        reason: 'cancelled',
      })
    );
    expect(failRes.status).toBe(200);
    expect(mockPrisma.productVariant.update).toHaveBeenCalledWith({
      where: { id: 'var_2' },
      data: { stock: { increment: 3 } },
    });
    expect(mockPrisma.coupon.updateMany).toHaveBeenCalledWith({
      where: { id: 'coup_2', usageCount: { gt: 0 } },
      data: { usageCount: { decrement: 1 } },
    });
    expect(mockPrisma.couponRedemption.deleteMany).toHaveBeenCalledWith({
      where: { orderId: 'ord_fail_1' },
    });

    // C) PUT /api/admin/orders/[id] CANCELLED restores aggregated duplicate variants once; repeat cancel -> 400
    const orderToCancel = {
      id: 'ord_cancel_1',
      orderNumber: 'ORD-2026-CANC',
      status: 'CONFIRMED',
      courierName: null,
      trackingNumber: null,
      items: [
        { variantId: 'var_3', quantity: 2 },
        { variantId: 'var_3', quantity: 1 },
      ],
      payments: [],
      refunds: [],
    };
    mockPrisma.order.findUnique
      .mockResolvedValueOnce(orderToCancel)
      .mockResolvedValueOnce({ ...orderToCancel, status: 'CANCELLED' });
    mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.productVariant.update.mockResolvedValueOnce({});
    mockPrisma.orderStatusHistory.create.mockResolvedValueOnce({});

    const cancelRes = await adminOrderPUT(
      makeJsonReq('http://localhost/api/admin/orders/ord_cancel_1', {
        action: 'update_status',
        status: 'CANCELLED',
      }, 'PUT'),
      { params: Promise.resolve({ id: 'ord_cancel_1' }) }
    );
    expect(cancelRes.status).toBe(200);
    expect(mockPrisma.productVariant.update).toHaveBeenLastCalledWith({
      where: { id: 'var_3' },
      data: { stock: { increment: 3 } },
    });

    // Repeat cancel loses atomic updateMany guard (count: 0) -> 400, no extra increment
    const callsBeforeRepeat = mockPrisma.productVariant.update.mock.calls.length;
    mockPrisma.order.findUnique.mockResolvedValueOnce({ ...orderToCancel, status: 'CANCELLED' });
    mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 0 });
    const repeatCancelRes = await adminOrderPUT(
      makeJsonReq('http://localhost/api/admin/orders/ord_cancel_1', {
        action: 'update_status',
        status: 'CANCELLED',
      }, 'PUT'),
      { params: Promise.resolve({ id: 'ord_cancel_1' }) }
    );
    expect(repeatCancelRes.status).toBe(400);
    expect(mockPrisma.productVariant.update).toHaveBeenCalledTimes(callsBeforeRepeat);

    // Direct sanity check on releaseOrderReservation helper export
    expect(typeof releaseOrderReservation).toBe('function');
    errSpy.mockRestore();
  });

  it('prevents stock inflation on repeated invalid verify and repeated fail calls', async () => {
    const createdOrder = {
      id: 'ord_verify_1',
      orderNumber: 'ORD-2026-VER1',
      userId: 'usr_1',
      paymentMethod: 'ONLINE',
      paymentStatus: 'CREATED',
      status: 'PLACED',
      items: [{ variantId: 'var_10', quantity: 2 }],
      payments: [{ id: 'pay_10', providerOrderId: 'order_SIM_10' }],
      couponRedemptions: [],
    };

    // Step 1: First verify with invalid signature rolls back stock ONCE
    mockPrisma.order.findUnique.mockResolvedValueOnce(createdOrder);
    mockPaymentProvider.verifyPayment.mockResolvedValueOnce({ isValid: false });
    mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.productVariant.update.mockResolvedValueOnce({});
    mockPrisma.payment.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.orderStatusHistory.create.mockResolvedValueOnce({});

    const firstVerify = await verifyPaymentPOST(
      makeJsonReq('http://localhost/api/payments/verify', {
        orderId: 'ord_verify_1',
        providerOrderId: 'order_SIM_10',
        paymentId: 'pay_SIM_10',
        signature: 'bad_sig',
      })
    );
    expect(firstVerify.status).toBe(400);
    expect(mockPrisma.productVariant.update).toHaveBeenCalledTimes(1);

    // Step 2: Second verify on now-CANCELLED/FAILED order stops at pre-check before $transaction
    mockPrisma.order.findUnique.mockResolvedValueOnce({
      ...createdOrder,
      paymentStatus: 'FAILED',
      status: 'CANCELLED',
    });
    const secondVerify = await verifyPaymentPOST(
      makeJsonReq('http://localhost/api/payments/verify', {
        orderId: 'ord_verify_1',
        providerOrderId: 'order_SIM_10',
        paymentId: 'pay_SIM_10',
        signature: 'bad_sig',
      })
    );
    expect(secondVerify.status).toBe(400);
    expect(mockPrisma.productVariant.update).toHaveBeenCalledTimes(1);

    // Step 3: Concurrent invalid verify race where updateMany loses claim (count: 0) -> no stock inflation
    mockPrisma.order.findUnique.mockResolvedValueOnce(createdOrder);
    mockPaymentProvider.verifyPayment.mockResolvedValueOnce({ isValid: false });
    mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 0 });

    const raceVerify = await verifyPaymentPOST(
      makeJsonReq('http://localhost/api/payments/verify', {
        orderId: 'ord_verify_1',
        providerOrderId: 'order_SIM_10',
        paymentId: 'pay_SIM_10',
        signature: 'bad_sig',
      })
    );
    expect(raceVerify.status).toBe(400);
    expect(mockPrisma.productVariant.update).toHaveBeenCalledTimes(1);

    // Step 4: Repeated fail call on already-FAILED order (updateMany returns count: 0) -> 200 idempotent, no stock inflation
    mockPrisma.order.findUnique
      .mockResolvedValueOnce({ ...createdOrder, paymentStatus: 'FAILED', status: 'CANCELLED' })
      .mockResolvedValueOnce({ paymentStatus: 'FAILED' });
    mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 0 });

    const repeatFail = await failPaymentPOST(
      makeJsonReq('http://localhost/api/payments/fail', {
        orderId: 'ord_verify_1',
        reason: 'failed',
      })
    );
    expect(repeatFail.status).toBe(200);
    expect(mockPrisma.productVariant.update).toHaveBeenCalledTimes(1);
  });
});
