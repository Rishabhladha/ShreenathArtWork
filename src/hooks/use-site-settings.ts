'use client';

import { create } from 'zustand';
import { PATHS } from '@/lib/paths';

export type PublicPaymentGatewayMode = 'simulated' | 'razorpay_test' | 'razorpay_live';

export interface PublicSettings {
  freeShippingThreshold: number;
  standardShippingCharge: number;
  gstEnabled: boolean;
  gstRatePercent: number;
  codEnabled: boolean;
  paymentGatewayMode: PublicPaymentGatewayMode;
  announcementBarText: string | null;
  announcementBarActive: boolean;
  loaded: boolean;
}

const DEFAULT_SETTINGS: PublicSettings = {
  freeShippingThreshold: 0,
  standardShippingCharge: 19900,
  gstEnabled: true,
  gstRatePercent: 12,
  codEnabled: true,
  paymentGatewayMode: 'simulated',
  announcementBarText: null,
  announcementBarActive: false,
  loaded: false,
};

export const useSiteSettings = create<
  PublicSettings & {
    fetchSettings: (force?: boolean) => Promise<void>;
  }
>((set, get) => ({
  ...DEFAULT_SETTINGS,
  fetchSettings: async (force?: boolean) => {
    if (get().loaded && !force) return;
    try {
      const res = await fetch(PATHS.api.settings, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        set({ ...data, loaded: true });
      }
    } catch {
      // Keep defaults
    }
  },
}));
