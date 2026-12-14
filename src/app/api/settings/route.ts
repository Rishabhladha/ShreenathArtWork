import { NextResponse } from 'next/server';
import { getSiteSettings } from '@/lib/settings';
import { getPublicPaymentGatewayMode } from '@/lib/payments/config';

export async function GET() {
  const paymentGatewayMode = getPublicPaymentGatewayMode();
  try {
    const settings = await getSiteSettings();
    return NextResponse.json(
      {
        freeShippingThreshold: 0,
        standardShippingCharge: settings?.standardShippingCharge ?? 19900,
        gstEnabled: settings?.gstEnabled ?? true,
        gstRatePercent: settings?.gstRatePercent ?? 12,
        codEnabled: settings?.codEnabled ?? true,
        paymentModeDisplay: settings?.paymentModeDisplay ?? 'Razorpay Secure (UPI, Cards, Netbanking)',
        paymentGatewayMode,
        announcementBarText: settings?.announcementBarText ?? null,
        announcementBarActive: settings?.announcementBarActive ?? false,
      },
      {
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (error) {
    console.error('Failed to load settings:', error);
    return NextResponse.json(
      { error: 'Settings temporarily unavailable' },
      {
        status: 503,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  }
}
