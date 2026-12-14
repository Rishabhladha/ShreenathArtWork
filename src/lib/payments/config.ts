export type PaymentMode = 'razorpay' | 'simulated';
export type PublicPaymentGatewayMode = 'simulated' | 'razorpay_test' | 'razorpay_live';

export function getRazorpayCredentials() {
  return {
    keyId: (process.env.RAZORPAY_KEY_ID || '').trim(),
    keySecret: (process.env.RAZORPAY_KEY_SECRET || '').trim(),
    webhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim(),
  };
}

export function isRazorpayTestKey(keyId?: string | null): boolean {
  return (keyId || '').trim().startsWith('rzp_test_');
}

export function resolvePaymentMode(modeOverride?: string | null): PaymentMode {
  const normalizedOverride = (modeOverride || '').trim().toLowerCase();
  if (normalizedOverride === 'razorpay') return 'razorpay';
  if (normalizedOverride === 'simulated') return 'simulated';

  const envMode = (process.env.PAYMENT_MODE || '').trim().toLowerCase();
  if (envMode === 'razorpay') return 'razorpay';
  if (envMode === 'simulated') {
    if (
      process.env.NODE_ENV === 'production' &&
      process.env.ALLOW_SIMULATED_PAYMENTS?.trim() !== 'true'
    ) {
      const { keyId, keySecret } = getRazorpayCredentials();
      if (keyId && keySecret) {
        return 'razorpay';
      }
    }
    return 'simulated';
  }

  if (!envMode) {
    const { keyId, keySecret } = getRazorpayCredentials();
    if (keyId && keySecret) {
      return 'razorpay';
    }
  }

  return 'simulated';
}

export function getPublicPaymentGatewayMode(): PublicPaymentGatewayMode {
  if (resolvePaymentMode() === 'simulated') {
    return 'simulated';
  }
  const { keyId } = getRazorpayCredentials();
  return isRazorpayTestKey(keyId) ? 'razorpay_test' : 'razorpay_live';
}
