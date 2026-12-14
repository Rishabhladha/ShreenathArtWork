'use client';

import { useEffect } from 'react';
import { useCartStore } from '@/store/cart-store';

export function ClearCartOnOrderConfirmed() {
  const clearCart = useCartStore((state) => state.clearCart);

  useEffect(() => {
    clearCart();
    try {
      sessionStorage.removeItem('kc_checkout_draft');
    } catch {
      // Ignore storage errors
    }
  }, [clearCart]);

  return null;
}
