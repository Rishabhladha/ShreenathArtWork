import { PaymentProvider } from './provider.interface';
import { SimulatedRazorpayProvider } from './simulated-razorpay';
import { RealRazorpayProvider } from './real-razorpay';

export type PaymentMode = 'razorpay' | 'simulated';

function requireNonEmptyEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} must be configured.`);
  }
  return value;
}

/**
 * Resolves and validates the active payment mode.
 * Production requires Razorpay keys (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) when using
 * "razorpay", or explicit ALLOW_SIMULATED_PAYMENTS="true" for "simulated".
 * RAZORPAY_WEBHOOK_SECRET is only enforced when processing incoming webhooks.
 */
export function getPaymentMode(): PaymentMode {
  const rawValue = process.env.PAYMENT_MODE?.trim();
  const normalizedMode = rawValue?.toLowerCase();
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    if (normalizedMode === 'razorpay') {
      requireNonEmptyEnv('RAZORPAY_KEY_ID');
      requireNonEmptyEnv('RAZORPAY_KEY_SECRET');
      return 'razorpay';
    }
    if (!normalizedMode) {
      const keyId = process.env.RAZORPAY_KEY_ID?.trim();
      const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
      if (keyId && keySecret) {
        return 'razorpay';
      }
    }
    if (normalizedMode === 'simulated' && process.env.ALLOW_SIMULATED_PAYMENTS?.trim() === 'true') {
      return 'simulated';
    }
    throw new Error(
      'PAYMENT_MODE must be set to "razorpay" in production (or "simulated" with ALLOW_SIMULATED_PAYMENTS="true").'
    );
  }

  if (normalizedMode === 'razorpay') {
    return 'razorpay';
  }
  if (normalizedMode === 'simulated') {
    return 'simulated';
  }
  if (!normalizedMode) {
    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (keyId && keySecret) {
      return 'razorpay';
    }
    return 'simulated';
  }

  throw new Error(`Invalid PAYMENT_MODE "${rawValue}". Expected "razorpay" or "simulated".`);
}

export function getPaymentProvider(modeOverride?: string | null): PaymentProvider {
  const normalizedOverride = modeOverride?.trim().toLowerCase();
  if (normalizedOverride === 'razorpay') {
    return new RealRazorpayProvider();
  }
  if (normalizedOverride === 'simulated') {
    return new SimulatedRazorpayProvider();
  }

  const mode = getPaymentMode();
  if (mode === 'razorpay') {
    return new RealRazorpayProvider();
  }
  return new SimulatedRazorpayProvider();
}

export * from './config';
export * from './provider.interface';
export { SimulatedRazorpayProvider, RealRazorpayProvider };

