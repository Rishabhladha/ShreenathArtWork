'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from '@/lib/auth-client';
import {
  AUTH_USER_STORAGE_KEY,
  getActiveAuthUserId,
  setActiveAuthUserId,
} from '@/lib/account-session';
import { clearClientAccountState } from '@/lib/client-logout';
import { PATHS } from '@/lib/paths';
import { useCartStore } from '@/store/cart-store';
import { useWishlistStore } from '@/store/wishlist-store';

/**
 * Keeps browser cart/wishlist state strictly synchronized with the active authenticated user:
 * - On logout or expired session, wipes all local account-bound state so the browser behaves like a guest.
 * - On login (including across different browsers/devices), merges any genuine guest items and hydrates
 *   the user's persisted cart & wishlist from MongoDB.
 */
export function AccountSync() {
  const router = useRouter();
  const { data: session, isPending = false } = useSession();
  const syncedUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === AUTH_USER_STORAGE_KEY && !e.newValue) {
        syncedUserIdRef.current = null;
        clearClientAccountState();
        router.refresh();
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [router]);

  useEffect(() => {
    if (isPending) return;

    const userId = session?.user?.id || null;

    if (!userId) {
      syncedUserIdRef.current = null;
      if (getActiveAuthUserId()) {
        clearClientAccountState();
        router.refresh();
      }
      return;
    }

    if (syncedUserIdRef.current === userId) {
      return;
    }

    const previousAuthUserId = getActiveAuthUserId();
    const isGuestTransition = !previousAuthUserId;

    if (previousAuthUserId && previousAuthUserId !== userId) {
      clearClientAccountState();
    }

    const guestCart = isGuestTransition
      ? useCartStore.getState().items.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
        }))
      : [];

    const guestWishlistIds = isGuestTransition
      ? useWishlistStore.getState().items.map((item) => item.productId)
      : [];

    setActiveAuthUserId(userId);
    syncedUserIdRef.current = userId;

    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(PATHS.api.account.sync, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            cartItems: guestCart,
            wishlistProductIds: guestWishlistIds,
          }),
        });

        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled || getActiveAuthUserId() !== userId) return;

        if (Array.isArray(data.cartItems)) {
          useCartStore.getState().hydrateItems(data.cartItems);
        }
        if (Array.isArray(data.wishlistItems)) {
          useWishlistStore.getState().hydrateItems(data.wishlistItems);
        }
      } catch {
        // Non-blocking sync fallback
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isPending, session?.user?.id, router]);

  return null;
}
