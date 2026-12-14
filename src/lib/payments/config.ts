export type PaymentMode = 'razorpay' | 'simulated';
export type PublicPaymentGatewayMode = 'simulated' | 'razorpay_test' | 'razorpay_live';

export function cleanEnvValue(value?: string | null): string {
  const trimmed = (value || '').trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function getRazorpayCredentials() {
  return {
    keyId: cleanEnvValue(process.env.RAZORPAY_KEY_ID),
    keySecret: cleanEnvValue(process.env.RAZORPAY_KEY_SECRET),
    webhookSecret: cleanEnvValue(process.env.RAZORPAY_WEBHOOK_SECRET),
  };
}

export function isRazorpayTestKey(keyId?: string | null): boolean {
  return cleanEnvValue(keyId).startsWith('rzp_test_');
}

export function resolvePaymentMode(modeOverride?: string | null): PaymentMode {
  const normalizedOverride = cleanEnvValue(modeOverride).toLowerCase();
  if (normalizedOverride === 'razorpay') return 'razorpay';
  if (normalizedOverride === 'simulated') return 'simulated';

  const envMode = cleanEnvValue(process.env.PAYMENT_MODE).toLowerCase();
  if (envMode === 'razorpay') return 'razorpay';
  if (envMode === 'simulated') {
    if (
      process.env.NODE_ENV === 'production' &&
      cleanEnvValue(process.env.ALLOW_SIMULATED_PAYMENTS).toLowerCase() !== 'true'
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
