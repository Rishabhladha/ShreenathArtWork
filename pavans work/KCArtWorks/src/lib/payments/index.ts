import { PaymentProvider } from './provider.interface';
import { SimulatedRazorpayProvider } from './simulated-razorpay';
import { RealRazorpayProvider } from './real-razorpay';

export function getPaymentProvider(): PaymentProvider {
  const mode = process.env.PAYMENT_MODE || 'simulated';
  if (mode === 'razorpay') {
    return new RealRazorpayProvider();
  }
  return new SimulatedRazorpayProvider();
}

export * from './provider.interface';
export { SimulatedRazorpayProvider, RealRazorpayProvider };

