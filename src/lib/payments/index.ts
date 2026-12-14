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
 * Production fails closed unless PAYMENT_MODE is "razorpay" (with Razorpay secrets)
 * or explicitly opted into simulated mode via ALLOW_SIMULATED_PAYMENTS="true".
 */
export function getPaymentMode(): PaymentMode {
  const rawMode = process.env.PAYMENT_MODE?.trim();
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    if (rawMode === 'razorpay') {
      requireNonEmptyEnv('RAZORPAY_KEY_ID');
      requireNonEmptyEnv('RAZORPAY_KEY_SECRET');
      requireNonEmptyEnv('RAZORPAY_WEBHOOK_SECRET');
      return 'razorpay';
    }
    if (rawMode === 'simulated' && process.env.ALLOW_SIMULATED_PAYMENTS?.trim() === 'true') {
      return 'simulated';
    }
    throw new Error(
      'PAYMENT_MODE must be set to "razorpay" in production (or "simulated" with ALLOW_SIMULATED_PAYMENTS="true").'
    );
  }

  if (!rawMode || rawMode === 'simulated') {
    return 'simulated';
  }
  if (rawMode === 'razorpay') {
    return 'razorpay';
  }

  throw new Error(`Invalid PAYMENT_MODE "${rawMode}". Expected "razorpay" or "simulated".`);
}

export function getPaymentProvider(): PaymentProvider {
  const mode = getPaymentMode();
  if (mode === 'razorpay') {
    return new RealRazorpayProvider();
  }
  return new SimulatedRazorpayProvider();
}

export * from './provider.interface';
export { SimulatedRazorpayProvider, RealRazorpayProvider };

