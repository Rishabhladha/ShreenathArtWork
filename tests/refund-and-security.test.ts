import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockPrisma = vi.hoisted(() => ({
  $transaction: vi.fn(),
  order: {
    findUnique: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  refund: {
    create: vi.fn(),
    update: vi.fn(),
    findMany: vi.fn(),
  },
  orderStatusHistory: {
    create: vi.fn(),
  },
  contactMessage: {
    create: vi.fn(),
  },
}));

const mockRequireAdminSession = vi.hoisted(() => vi.fn());
const mockRefundGateway = vi.hoisted(() => vi.fn());
const mockLogAuditAction = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockUploadImage = vi.hoisted(() => vi.fn());
const mockCheckRateLimit = vi.hoisted(() => vi.fn());

vi.mock('@/lib/prisma', () => ({ default: mockPrisma }));
vi.mock('@/lib/auth', () => ({ requireAdminSession: mockRequireAdminSession }));
vi.mock('@/lib/payments', () => ({
  getPaymentProvider: () => ({
    refund: mockRefundGateway,
  }),
}));
vi.mock('@/lib/audit', () => ({ logAuditAction: mockLogAuditAction }));
vi.mock('@/lib/storage', () => ({ uploadImage: mockUploadImage }));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: mockCheckRateLimit }));

import { PUT as adminOrderPUT } from '@/app/api/admin/orders/[id]/route';
import { POST as uploadPOST } from '@/app/api/upload/route';
import { POST as contactPOST } from '@/app/api/contact/route';
import { orderStatusUpdateSchema, contactSchema } from '@/lib/validators';

function makeAdminPutReq(body: unknown) {
  return new Request('http://localhost/api/admin/orders/ord_1', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function makeUploadReq(file?: File) {
  const formData = new FormData();
  if (file) {
    formData.append('file', file);
  }
  return new Request('http://localhost/api/upload', {
    method: 'POST',
    body: formData,
  });
}

function makeContactReq(body: unknown, headers: Record<string, string> = {}) {
  return new Request('http://localhost/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

describe('Cumulative Refund and Security Validations (Real Handlers)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAdminSession.mockResolvedValue({
      user: { id: 'admin_1', email: 'owner@kcartworks.com', name: 'Owner', role: 'OWNER' },
    });
    mockCheckRateLimit.mockResolvedValue({
      success: true,
      remaining: 4,
      resetAt: Date.now() + 60_000,
    });
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockPrisma) => Promise<unknown>) =>
      cb(mockPrisma)
    );
  });

  describe('PUT /api/admin/orders/[id] — Refunds & Status Validation', () => {
    it('returns 401 when unauthenticated and 404 when order does not exist', async () => {
      mockRequireAdminSession.mockResolvedValueOnce(null);
      const res401 = await adminOrderPUT(
        makeAdminPutReq({ action: 'issue_refund', refundAmount: 10000 }),
        { params: Promise.resolve({ id: 'ord_1' }) }
      );
      expect(res401.status).toBe(401);

      mockPrisma.order.findUnique.mockResolvedValueOnce(null);
      const res404 = await adminOrderPUT(
        makeAdminPutReq({ action: 'issue_refund', refundAmount: 10000 }),
        { params: Promise.resolve({ id: 'ord_missing' }) }
      );
      expect(res404.status).toBe(404);
    });

    it('strictly caps cumulative refunds to order total across multiple partial refunds', async () => {
      const orderWithPartialRefunds = {
        id: 'ord_1',
        orderNumber: 'ORD-2026-0001',
        total: 250000,
        status: 'DELIVERED',
        paymentStatus: 'PARTIALLY_REFUNDED',
        paymentMethod: 'ONLINE',
        items: [],
        payments: [{ id: 'pay_1', providerPaymentId: 'rzp_pay_1' }],
        refunds: [
          { id: 'ref_1', amount: 100000, status: 'SUCCESS' },
          { id: 'ref_2', amount: 50000, status: 'FAILED' },
          { id: 'ref_3', amount: 50000, status: 'SUCCESS' },
        ],
      };

      // Attempt to refund Rs 1,200 (120000) when only Rs 1,000 (100000) remains -> 400
      mockPrisma.order.findUnique
        .mockResolvedValueOnce(orderWithPartialRefunds)
        .mockResolvedValueOnce(orderWithPartialRefunds);

      const overLimitRes = await adminOrderPUT(
        makeAdminPutReq({ action: 'issue_refund', refundAmount: 120000 }),
        { params: Promise.resolve({ id: 'ord_1' }) }
      );
      expect(overLimitRes.status).toBe(400);
      expect(mockPrisma.refund.create).not.toHaveBeenCalled();
      expect(mockRefundGateway).not.toHaveBeenCalled();

      // Refunding exact remaining Rs 1,000 (100000) succeeds and marks order REFUNDED
      mockPrisma.order.findUnique
        .mockResolvedValueOnce(orderWithPartialRefunds)
        .mockResolvedValueOnce(orderWithPartialRefunds);
      mockPrisma.order.update.mockResolvedValue({});
      mockPrisma.refund.create.mockResolvedValueOnce({
        id: 'ref_pending_1',
        amount: 100000,
        status: 'PENDING',
      });
      mockRefundGateway.mockResolvedValueOnce({
        success: true,
        refundId: 'rfnd_SIM_final',
        amount: 100000,
        status: 'processed',
      });
      mockPrisma.refund.update.mockResolvedValueOnce({
        id: 'ref_pending_1',
        status: 'SUCCESS',
        providerRefundId: 'rfnd_SIM_final',
      });
      mockPrisma.refund.findMany.mockResolvedValueOnce([
        { amount: 100000 },
        { amount: 50000 },
        { amount: 100000 },
      ]);

      const validRes = await adminOrderPUT(
        makeAdminPutReq({ action: 'issue_refund', refundAmount: 100000, reason: 'Frame damage' }),
        { params: Promise.resolve({ id: 'ord_1' }) }
      );
      const validJson = await validRes.json();

      expect(validRes.status).toBe(200);
      expect(validJson.refund).toEqual({
        refundId: 'rfnd_SIM_final',
        amount: 100000,
        status: 'SUCCESS',
      });
      expect(mockPrisma.refund.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          orderId: 'ord_1',
          paymentId: 'pay_1',
          amount: 100000,
          status: 'PENDING',
        }),
      });
      expect(mockRefundGateway).toHaveBeenCalledWith('rzp_pay_1', 100000);
      expect(mockPrisma.refund.update).toHaveBeenCalledWith({
        where: { id: 'ref_pending_1' },
        data: { status: 'SUCCESS', providerRefundId: 'rfnd_SIM_final' },
      });
      expect(mockPrisma.order.update).toHaveBeenLastCalledWith({
        where: { id: 'ord_1' },
        data: { paymentStatus: 'REFUNDED' },
      });
      expect(mockLogAuditAction).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'ISSUE_REFUND', entityId: 'ord_1' })
      );
    });

    it('counts PENDING refunds toward already-refunded balance', async () => {
      const orderWithPending = {
        id: 'ord_pend',
        orderNumber: 'ORD-2026-0002',
        total: 100000,
        status: 'DELIVERED',
        paymentStatus: 'PAID',
        paymentMethod: 'ONLINE',
        items: [],
        payments: [{ id: 'pay_1', providerPaymentId: 'rzp_pay_1' }],
        refunds: [{ id: 'ref_p', amount: 80000, status: 'PENDING' }],
      };

      mockPrisma.order.findUnique
        .mockResolvedValueOnce(orderWithPending)
        .mockResolvedValueOnce(orderWithPending);

      const res = await adminOrderPUT(
        makeAdminPutReq({ action: 'issue_refund', refundAmount: 30000 }),
        { params: Promise.resolve({ id: 'ord_pend' }) }
      );
      expect(res.status).toBe(400);
      expect(mockPrisma.refund.create).not.toHaveBeenCalled();
      expect(mockRefundGateway).not.toHaveBeenCalled();
    });

    it('rejects 0, negative, and non-integer refundAmount values with 400', async () => {
      const baseOrder = {
        id: 'ord_1',
        orderNumber: 'ORD-2026-0003',
        total: 100000,
        status: 'DELIVERED',
        paymentStatus: 'PAID',
        paymentMethod: 'ONLINE',
        items: [],
        payments: [],
        refunds: [],
      };

      for (const badAmount of [0, -500, 12.5, '0', '-10']) {
        mockPrisma.order.findUnique.mockResolvedValueOnce(baseOrder);
        const res = await adminOrderPUT(
          makeAdminPutReq({ action: 'issue_refund', refundAmount: badAmount }),
          { params: Promise.resolve({ id: 'ord_1' }) }
        );
        expect(res.status).toBe(400);
      }
      expect(mockPrisma.refund.create).not.toHaveBeenCalled();
    });

    it('refunds exact remaining maxRefundable when refundAmount is omitted', async () => {
      const order = {
        id: 'ord_omit',
        orderNumber: 'ORD-2026-0004',
        total: 200000,
        status: 'DELIVERED',
        paymentStatus: 'PARTIALLY_REFUNDED',
        paymentMethod: 'ONLINE',
        items: [],
        payments: [{ id: 'pay_omit', providerPaymentId: 'rzp_pay_omit' }],
        refunds: [{ id: 'ref_prev', amount: 75000, status: 'SUCCESS' }],
      };

      mockPrisma.order.findUnique.mockResolvedValueOnce(order).mockResolvedValueOnce(order);
      mockPrisma.order.update.mockResolvedValue({});
      mockPrisma.refund.create.mockResolvedValueOnce({
        id: 'ref_new',
        amount: 125000,
        status: 'PENDING',
      });
      mockRefundGateway.mockResolvedValueOnce({
        success: true,
        refundId: 'rfnd_SIM_rem',
        amount: 125000,
        status: 'processed',
      });
      mockPrisma.refund.update.mockResolvedValueOnce({ id: 'ref_new', status: 'SUCCESS' });
      mockPrisma.refund.findMany.mockResolvedValueOnce([{ amount: 75000 }, { amount: 125000 }]);

      const res = await adminOrderPUT(
        makeAdminPutReq({ action: 'issue_refund' }),
        { params: Promise.resolve({ id: 'ord_omit' }) }
      );
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.refund.amount).toBe(125000);
      expect(mockRefundGateway).toHaveBeenCalledWith('rzp_pay_omit', 125000);
    });

    it('rejects refunds for unpaid orders (PENDING, CREATED, FAILED) and permits PAID / PARTIALLY_REFUNDED', async () => {
      for (const unpaidStatus of ['PENDING', 'CREATED', 'FAILED']) {
        const unpaidOrder = {
          id: 'ord_unpaid',
          orderNumber: 'ORD-2026-0005',
          total: 100000,
          status: 'PLACED',
          paymentStatus: unpaidStatus,
          paymentMethod: 'ONLINE',
          items: [],
          payments: [],
          refunds: [],
        };
        mockPrisma.order.findUnique
          .mockResolvedValueOnce(unpaidOrder)
          .mockResolvedValueOnce(unpaidOrder);

        const res = await adminOrderPUT(
          makeAdminPutReq({ action: 'issue_refund', refundAmount: 50000 }),
          { params: Promise.resolve({ id: 'ord_unpaid' }) }
        );
        const json = await res.json();
        expect(res.status).toBe(400);
        expect(json.error).toBe('Cannot issue a refund for an unpaid or cancelled order.');
      }

      // Partial refund on PAID order sets PARTIALLY_REFUNDED
      const paidOrder = {
        id: 'ord_paid',
        orderNumber: 'ORD-2026-0006',
        total: 100000,
        status: 'DELIVERED',
        paymentStatus: 'PAID',
        paymentMethod: 'ONLINE',
        items: [],
        payments: [{ id: 'pay_paid', providerPaymentId: 'rzp_paid' }],
        refunds: [],
      };
      mockPrisma.order.findUnique.mockResolvedValueOnce(paidOrder).mockResolvedValueOnce(paidOrder);
      mockPrisma.order.update.mockResolvedValue({});
      mockPrisma.refund.create.mockResolvedValueOnce({ id: 'ref_part', amount: 40000, status: 'PENDING' });
      mockRefundGateway.mockResolvedValueOnce({
        success: true,
        refundId: 'rfnd_SIM_part',
        amount: 40000,
        status: 'processed',
      });
      mockPrisma.refund.update.mockResolvedValueOnce({ id: 'ref_part', status: 'SUCCESS' });
      mockPrisma.refund.findMany.mockResolvedValueOnce([{ amount: 40000 }]);

      const partialRes = await adminOrderPUT(
        makeAdminPutReq({ action: 'issue_refund', refundAmount: 40000 }),
        { params: Promise.resolve({ id: 'ord_paid' }) }
      );
      expect(partialRes.status).toBe(200);
      expect(mockPrisma.order.update).toHaveBeenLastCalledWith({
        where: { id: 'ord_paid' },
        data: { paymentStatus: 'PARTIALLY_REFUNDED' },
      });
    });

    it('marks PENDING refund as FAILED and returns 502 when payment gateway fails or rejects', async () => {
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const order = {
        id: 'ord_gw',
        orderNumber: 'ORD-2026-0007',
        total: 100000,
        status: 'DELIVERED',
        paymentStatus: 'PAID',
        paymentMethod: 'ONLINE',
        items: [],
        payments: [{ id: 'pay_gw', providerPaymentId: 'rzp_gw' }],
        refunds: [],
      };

      // Case 1: gateway returns { success: false }
      mockPrisma.order.findUnique.mockResolvedValueOnce(order).mockResolvedValueOnce(order);
      mockPrisma.order.update.mockResolvedValue({});
      mockPrisma.refund.create.mockResolvedValueOnce({ id: 'ref_gw_1', amount: 50000, status: 'PENDING' });
      mockRefundGateway.mockResolvedValueOnce({ success: false, refundId: '', amount: 50000, status: 'failed' });

      const resReject = await adminOrderPUT(
        makeAdminPutReq({ action: 'issue_refund', refundAmount: 50000 }),
        { params: Promise.resolve({ id: 'ord_gw' }) }
      );
      expect(resReject.status).toBe(502);
      expect(mockPrisma.refund.update).toHaveBeenCalledWith({
        where: { id: 'ref_gw_1' },
        data: { status: 'FAILED' },
      });

      // Case 2: gateway throws error
      mockPrisma.order.findUnique.mockResolvedValueOnce(order).mockResolvedValueOnce(order);
      mockPrisma.refund.create.mockResolvedValueOnce({ id: 'ref_gw_2', amount: 50000, status: 'PENDING' });
      mockRefundGateway.mockRejectedValueOnce(new Error('Razorpay timeout'));

      const resThrow = await adminOrderPUT(
        makeAdminPutReq({ action: 'issue_refund', refundAmount: 50000 }),
        { params: Promise.resolve({ id: 'ord_gw' }) }
      );
      expect(resThrow.status).toBe(502);
      expect(mockPrisma.refund.update).toHaveBeenCalledWith({
        where: { id: 'ref_gw_2' },
        data: { status: 'FAILED' },
      });
      errSpy.mockRestore();
    });

    it('processes COD manual refund without calling payment gateway', async () => {
      const codOrder = {
        id: 'ord_cod',
        orderNumber: 'ORD-2026-0008',
        total: 150000,
        status: 'DELIVERED',
        paymentStatus: 'PAID',
        paymentMethod: 'COD',
        items: [],
        payments: [{ id: 'pay_cod', providerPaymentId: null }],
        refunds: [],
      };

      mockPrisma.order.findUnique.mockResolvedValueOnce(codOrder).mockResolvedValueOnce(codOrder);
      mockPrisma.order.update.mockResolvedValue({});
      mockPrisma.refund.create.mockResolvedValueOnce({ id: 'ref_cod', amount: 150000, status: 'PENDING' });
      mockPrisma.refund.update.mockResolvedValueOnce({ id: 'ref_cod', status: 'SUCCESS' });
      mockPrisma.refund.findMany.mockResolvedValueOnce([{ amount: 150000 }]);

      const res = await adminOrderPUT(
        makeAdminPutReq({ action: 'issue_refund', refundAmount: 150000 }),
        { params: Promise.resolve({ id: 'ord_cod' }) }
      );
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(mockRefundGateway).not.toHaveBeenCalled();
      expect(json.refund.refundId).toMatch(/^rfnd_MANUAL_/);
      expect(json.refund.status).toBe('SUCCESS');
    });

    it('validates update_status via real orderStatusUpdateSchema', async () => {
      const order = {
        id: 'ord_st',
        orderNumber: 'ORD-2026-0009',
        status: 'PLACED',
        courierName: null,
        trackingNumber: null,
        items: [],
        payments: [],
        refunds: [],
      };
      expect(orderStatusUpdateSchema.safeParse({ status: 'INVALID_STATE' }).success).toBe(false);

      mockPrisma.order.findUnique.mockResolvedValueOnce(order);
      const res400 = await adminOrderPUT(
        makeAdminPutReq({ action: 'update_status', status: 'INVALID_STATE' }),
        { params: Promise.resolve({ id: 'ord_st' }) }
      );
      expect(res400.status).toBe(400);

      mockPrisma.order.findUnique
        .mockResolvedValueOnce(order)
        .mockResolvedValueOnce({ ...order, status: 'SHIPPED', trackingNumber: 'AWB123' });
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });
      const res200 = await adminOrderPUT(
        makeAdminPutReq({ action: 'update_status', status: 'SHIPPED', trackingNumber: 'AWB123' }),
        { params: Promise.resolve({ id: 'ord_st' }) }
      );
      expect(res200.status).toBe(200);
    });
  });

  describe('POST /api/upload — Raster Image & MIME Spoofing Security', () => {
    it('returns 401 when unauthenticated and 400 when file is missing', async () => {
      mockRequireAdminSession.mockResolvedValueOnce(null);
      const res401 = await uploadPOST(makeUploadReq(new File(['abc'], 'art.jpg', { type: 'image/jpeg' })));
      expect(res401.status).toBe(401);

      const res400 = await uploadPOST(makeUploadReq());
      expect(res400.status).toBe(400);
    });

    it('accepts valid raster image formats (.jpg, .JPEG, .png, .webp)', async () => {
      const jpegHeader = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
      const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const webpHeader = new Uint8Array([
        0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
      ]);

      const validFiles = [
        new File([jpegHeader], 'shreenathji-pichwai.jpg', { type: 'image/jpeg' }),
        new File([jpegHeader], 'sanctum-portrait.JPEG', { type: 'image/jpeg' }),
        new File([pngHeader], 'gold-leaf-artwork.png', { type: 'image/png' }),
        new File([webpHeader], 'nathdwara-utsav.webp', { type: 'image/webp' }),
      ];

      for (const file of validFiles) {
        mockUploadImage.mockResolvedValueOnce({ url: `/uploads/${file.name}` });
        const res = await uploadPOST(makeUploadReq(file));
        const json = await res.json();
        expect(res.status).toBe(200);
        expect(json.success).toBe(true);
        expect(json.url).toBe(`/uploads/${file.name}`);
      }
      expect(mockUploadImage).toHaveBeenCalledTimes(validFiles.length);
    });

    it('blocks dangerous extensions, MIME-spoofed uploads, magic-byte mismatches, and oversized files', async () => {
      const blockedFiles = [
        new File(['<?php echo 1; ?>'], 'malicious.php', { type: 'application/x-php' }),
        new File(['#!/bin/sh'], 'script.sh', { type: 'text/plain' }),
        new File(['<svg/>'], 'exploit.svg', { type: 'image/svg+xml' }),
        new File(['<svg/>'], 'exploit.svg', { type: 'image/jpeg' }), // spoofed MIME on .svg extension
        new File(['<svg/>'], 'evil.jpg', { type: 'image/svg+xml' }), // spoofed extension on image/svg+xml MIME
        new File(['<svg><script>alert(1)</script></svg>'], 'spoofed.jpg', { type: 'image/jpeg' }), // magic-byte mismatch
        new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], 'png-as-jpg.jpg', {
          type: 'image/jpeg',
        }), // PNG bytes disguised as JPEG
        new File(['<html>'], 'payload.html', { type: 'text/html' }),
        new File(['MZ'], 'malware.exe', { type: 'application/octet-stream' }),
        new File(['<html/>'], 'index.xhtml', { type: 'application/xhtml+xml' }),
      ];

      for (const file of blockedFiles) {
        const res = await uploadPOST(makeUploadReq(file));
        expect(res.status).toBe(400);
      }

      const oversized = new File([new Uint8Array(4 * 1024 * 1024 + 1)], 'huge.jpg', {
        type: 'image/jpeg',
      });
      const res413 = await uploadPOST(makeUploadReq(oversized));
      expect(res413.status).toBe(413);
      expect(mockUploadImage).not.toHaveBeenCalled();
    });

    it('blocks mark_cod_paid on non-COD, cancelled, and already-paid orders', async () => {
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: 'ord_online',
        orderNumber: 'ORD-1',
        paymentMethod: 'ONLINE',
        paymentStatus: 'CREATED',
        status: 'PLACED',
        total: 100000,
        items: [],
        payments: [],
        refunds: [],
      });
      expect(
        (
          await adminOrderPUT(makeAdminPutReq({ action: 'mark_cod_paid' }), {
            params: Promise.resolve({ id: 'ord_online' }),
          })
        ).status
      ).toBe(400);

      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: 'ord_cancelled',
        orderNumber: 'ORD-2',
        paymentMethod: 'COD',
        paymentStatus: 'PENDING',
        status: 'CANCELLED',
        total: 100000,
        items: [],
        payments: [],
        refunds: [],
      });
      expect(
        (
          await adminOrderPUT(makeAdminPutReq({ action: 'mark_cod_paid' }), {
            params: Promise.resolve({ id: 'ord_cancelled' }),
          })
        ).status
      ).toBe(400);

      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: 'ord_paid',
        orderNumber: 'ORD-3',
        paymentMethod: 'COD',
        paymentStatus: 'PAID',
        status: 'DELIVERED',
        total: 100000,
        items: [],
        payments: [],
        refunds: [],
      });
      expect(
        (
          await adminOrderPUT(makeAdminPutReq({ action: 'mark_cod_paid' }), {
            params: Promise.resolve({ id: 'ord_paid' }),
          })
        ).status
      ).toBe(400);
    });
  });

  describe('POST /api/contact — Client IP Extraction & Rate Limiting', () => {
    const validContactPayload = {
      name: 'Meera Bai',
      email: 'MEERA@Example.COM',
      phone: '9876543210',
      subject: 'Pichwai Commission Inquiry',
      message: 'Interested in a custom 36x48 inch Sharad Purnima Pichwai.',
    };

    it('correctly extracts client IP from multi-hop x-forwarded-for header', async () => {
      mockPrisma.contactMessage.create.mockResolvedValue({ id: 'msg_1' });

      await contactPOST(
        makeContactReq(validContactPayload, {
          'x-forwarded-for': '203.0.113.195, 70.41.3.18, 150.172.238.178',
        })
      );
      expect(mockCheckRateLimit).toHaveBeenLastCalledWith('contact:203.0.113.195', 5, 300);

      await contactPOST(
        makeContactReq(validContactPayload, {
          'x-forwarded-for': '  103.21.244.0  , 172.64.0.1',
        })
      );
      expect(mockCheckRateLimit).toHaveBeenLastCalledWith('contact:103.21.244.0', 5, 300);

      await contactPOST(makeContactReq(validContactPayload));
      expect(mockCheckRateLimit).toHaveBeenLastCalledWith('contact:local', 5, 300);

      await contactPOST(makeContactReq(validContactPayload, { 'x-forwarded-for': '' }));
      expect(mockCheckRateLimit).toHaveBeenLastCalledWith('contact:local', 5, 300);
    });

    it('enforces 429 rate limit and validates payloads via real contactSchema', async () => {
      expect(contactSchema.safeParse({ name: 'A', email: 'bad', subject: 'hi', message: 'short' }).success).toBe(false);

      mockCheckRateLimit.mockResolvedValueOnce({
        success: false,
        remaining: 0,
        resetAt: Date.now() + 60_000,
      });
      const res429 = await contactPOST(makeContactReq(validContactPayload));
      expect(res429.status).toBe(429);

      const res400 = await contactPOST(
        makeContactReq({ name: 'A', email: 'not-an-email', subject: 'Hi', message: 'short' })
      );
      expect(res400.status).toBe(400);
      expect(mockPrisma.contactMessage.create).not.toHaveBeenCalled();

      mockPrisma.contactMessage.create.mockResolvedValueOnce({ id: 'msg_2' });
      const res200 = await contactPOST(makeContactReq(validContactPayload));
      expect(res200.status).toBe(200);
      expect(mockPrisma.contactMessage.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          email: 'meera@example.com',
        }),
      });
    });
  });
});
