import { PaymentProvider } from './provider.interface';
import { SimulatedRazorpayProvider } from './simulated-razorpay';
import { RealRazorpayProvider } from './real-razorpay';
import { resolvePaymentMode } from './config';

export function getPaymentProvider(modeOverride?: string | null): PaymentProvider {
  if (resolvePaymentMode(modeOverride) === 'razorpay') {
    return new RealRazorpayProvider();
  }
  return new SimulatedRazorpayProvider();
}

export * from './config';
export * from './provider.interface';
export { SimulatedRazorpayProvider, RealRazorpayProvider };

