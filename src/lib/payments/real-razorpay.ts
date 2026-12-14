import crypto from 'crypto';
import { cleanEnvValue, getRazorpayCredentials } from './config';
import {
  PaymentProvider,
  CreateOrderResult,
  VerifyPaymentPayload,
  VerifyPaymentResult,
  FetchPaymentResult,
  RefundResult,
} from './provider.interface';

// Real Razorpay Provider (supports both Test Mode rzp_test_* and Live Mode rzp_live_* keys).
// Set PAYMENT_MODE="razorpay" (or omit PAYMENT_MODE) and provide RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env.
export class RealRazorpayProvider implements PaymentProvider {
  private keyId: string;
  private keySecret: string;

  constructor() {
    const { keyId, keySecret } = getRazorpayCredentials();
    if (!keyId || !keySecret) {
      throw new Error('Razorpay API keys not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.');
    }
    this.keyId = keyId;
    this.keySecret = keySecret;
  }

  private getAuthHeader(): string {
    return `Basic ${Buffer.from(`${this.keyId}:${this.keySecret}`).toString('base64')}`;
  }

  private async extractErrorMessage(res: Response): Promise<string> {
    const errText = await res.text().catch(() => '');
    try {
      const parsed = JSON.parse(errText) as {
        error?: { description?: string; code?: string; reason?: string; field?: string };
      };
      if (parsed?.error?.description) {
        const parts = [
          parsed.error.code,
          parsed.error.description,
          parsed.error.reason ? `(${parsed.error.reason})` : undefined,
        ].filter(Boolean);
        return parts.join(': ');
      }
    } catch {
      // Fall back to raw response text
    }
    return errText || res.statusText || `HTTP ${res.status}`;
  }

  async createOrder(
    amount: number,
    currency: string = 'INR',
    receipt: string
  ): Promise<CreateOrderResult> {
    if (!this.keyId || !this.keySecret) {
      throw new Error('Razorpay API keys not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.');
    }

    if (!Number.isInteger(amount) || amount < 100) {
      throw new Error('Razorpay order amount must be an integer of at least 100 paise (Rs 1).');
    }

    const cleanReceipt = receipt.trim().slice(0, 40) || `rcpt_${Date.now()}`;

    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: this.getAuthHeader(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount,
        currency,
        receipt: cleanReceipt,
        payment_capture: 1,
        notes: { receipt: cleanReceipt },
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      const message = await this.extractErrorMessage(res);
      throw new Error(`Razorpay order creation failed (${res.status}): ${message}`);
    }

    const data = await res.json();
    return {
      providerOrderId: data.id,
      amount: data.amount,
      currency: data.currency,
      receipt: data.receipt,
    };
  }

  generateSimulatedSignature(): string {
    throw new Error('Not available in RealRazorpayProvider.');
  }

  async verifyPayment(payload: VerifyPaymentPayload): Promise<VerifyPaymentResult> {
    const { orderId, paymentId, signature } = payload;
    if (
      !orderId ||
      !paymentId ||
      !signature ||
      typeof signature !== 'string' ||
      !this.keySecret
    ) {
      return { isValid: false, paymentId, orderId };
    }

    const body = `${orderId}|${paymentId}`;
    const expectedSignature = crypto
      .createHmac('sha256', this.keySecret)
      .update(body)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedSignature, 'utf-8');
    const actualBuf = Buffer.from(signature.trim(), 'utf-8');

    if (expectedBuf.length !== actualBuf.length) {
      return { isValid: false, paymentId, orderId };
    }

    const isValid = crypto.timingSafeEqual(expectedBuf, actualBuf);
    if (!isValid) {
      return {
        isValid: false,
        paymentId,
        orderId,
      };
    }

    try {
      const fetched = await this.fetchPayment(paymentId);
      if (fetched.orderId && fetched.orderId !== orderId) {
        return {
          isValid: false,
          paymentId,
          orderId,
        };
      }
      if (fetched.status === 'failed') {
        return {
          isValid: false,
          paymentId,
          orderId,
        };
      }
      return {
        isValid: true,
        paymentId,
        orderId,
        method: fetched.method ? fetched.method.toUpperCase() : 'ONLINE',
        fee: typeof fetched.fee === 'number' ? fetched.fee : 0,
      };
    } catch (lookupError) {
      console.warn('Razorpay payment detail lookup failed after valid signature:', lookupError);
      return {
        isValid: true,
        paymentId,
        orderId,
        method: 'ONLINE',
        fee: 0,
      };
    }
  }

  async fetchPayment(id: string): Promise<FetchPaymentResult> {
    if (!this.keyId || !this.keySecret) {
      throw new Error('Razorpay credentials missing.');
    }
    const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(id)}`, {
      headers: { Authorization: this.getAuthHeader() },
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      const message = await this.extractErrorMessage(res);
      throw new Error(`Failed to fetch payment from Razorpay (${res.status}): ${message}`);
    }

    const data = await res.json();
    return {
      id: data.id,
      orderId: data.order_id || '',
      status: data.status,
      amount: data.amount,
      method: data.method,
      fee: typeof data.fee === 'number' ? data.fee : undefined,
      createdAt: data.created_at,
    };
  }

  async refund(paymentId: string, amount: number): Promise<RefundResult> {
    if (!this.keyId || !this.keySecret) {
      throw new Error('Razorpay credentials missing.');
    }
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new Error('Refund amount must be a positive integer in paise.');
    }

    const res = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`,
      {
        method: 'POST',
        headers: {
          Authorization: this.getAuthHeader(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ amount }),
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!res.ok) {
      const message = await this.extractErrorMessage(res);
      throw new Error(`Razorpay refund failed (${res.status}): ${message}`);
    }

    const data = await res.json();
    return {
      success: true,
      refundId: data.id,
      amount: data.amount,
      status: data.status,
    };
  }

  verifyWebhook(rawBody: string, signature: string): boolean {
    const secret = cleanEnvValue(process.env.RAZORPAY_WEBHOOK_SECRET);
    if (!secret) {
      throw new Error('RAZORPAY_WEBHOOK_SECRET is not configured.');
    }
    if (!signature || typeof signature !== 'string') return false;
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedSignature, 'utf-8');
    const actualBuf = Buffer.from(signature.trim(), 'utf-8');
    if (expectedBuf.length !== actualBuf.length) return false;

    try {
      return crypto.timingSafeEqual(expectedBuf, actualBuf);
    } catch {
      return false;
    }
  }
}

