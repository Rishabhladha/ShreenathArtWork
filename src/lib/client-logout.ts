'use client';

import { signOut } from '@/lib/auth-client';
import { clearAuthBoundStorage } from '@/lib/account-session';
import { useCartStore } from '@/store/cart-store';
import { useWishlistStore } from '@/store/wishlist-store';
import { PATHS } from '@/lib/paths';

/**
 * Clears all client-side account-bound caches (local cart, wishlist, checkout draft, auth marker)
 * without deleting persisted server-side account data.
 */
export function clearClientAccountState(): void {
  useCartStore.getState().resetLocalCart();
  useWishlistStore.getState().resetLocalWishlist();
  clearAuthBoundStorage();
}

/**
 * Signs the user out on the server, wipes all local account/cart/wishlist state,
 * and performs a hard navigation so refreshed pages behave as an unregistered guest.
 */
export function performClientSignOut(options?: {
  redirectTo?: string;
  onSuccessBeforeRedirect?: () => void;
  onError?: () => void;
}): void {
  const targetUrl = options?.redirectTo || PATHS.home;

  signOut({
    fetchOptions: {
      onSuccess: () => {
        clearClientAccountState();
        options?.onSuccessBeforeRedirect?.();
        window.location.href = targetUrl;
      },
      onError: () => {
        options?.onError?.();
      },
    },
  });
}
