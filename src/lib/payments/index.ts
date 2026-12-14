import { PaymentProvider } from './provider.interface';
import { SimulatedRazorpayProvider } from './simulated-razorpay';
import { RealRazorpayProvider } from './real-razorpay';
import { cleanEnvValue, getRazorpayCredentials } from './config';

export type PaymentMode = 'razorpay' | 'simulated';

/**
 * Resolves and validates the active payment mode.
 * Production requires Razorpay keys (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) when using
 * "razorpay" (or auto-detects "razorpay" when both keys are present unless ALLOW_SIMULATED_PAYMENTS="true").
 * RAZORPAY_WEBHOOK_SECRET is only enforced when processing incoming webhooks.
 */
export function getPaymentMode(): PaymentMode {
  const rawValue = cleanEnvValue(process.env.PAYMENT_MODE);
  const normalizedMode = rawValue.toLowerCase();
  const isProd = process.env.NODE_ENV === 'production';
  const allowSimulated = cleanEnvValue(process.env.ALLOW_SIMULATED_PAYMENTS).toLowerCase() === 'true';
  const { keyId, keySecret } = getRazorpayCredentials();

  if (isProd) {
    if (normalizedMode === 'razorpay') {
      if (!keyId) {
        throw new Error('RAZORPAY_KEY_ID must be configured.');
      }
      if (!keySecret) {
        throw new Error('RAZORPAY_KEY_SECRET must be configured.');
      }
      return 'razorpay';
    }
    if (normalizedMode === 'simulated' && allowSimulated) {
      return 'simulated';
    }
    if ((!normalizedMode || normalizedMode === 'simulated') && keyId && keySecret) {
      return 'razorpay';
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

