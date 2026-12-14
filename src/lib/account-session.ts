import { PATHS } from '@/lib/paths';

export const CART_STORAGE_KEY = 'kcartworks_cart_v1';
export const WISHLIST_STORAGE_KEY = 'kcartworks_wishlist_v1';
export const AUTH_USER_STORAGE_KEY = 'kcartworks_auth_user_id';
export const CHECKOUT_DRAFT_KEY = 'kc_checkout_draft';

export function getActiveAuthUserId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(AUTH_USER_STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

export function setActiveAuthUserId(userId: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (userId) {
      window.localStorage.setItem(AUTH_USER_STORAGE_KEY, userId);
    } else {
      window.localStorage.removeItem(AUTH_USER_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota/security errors
  }
}

export function clearAuthBoundStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CART_STORAGE_KEY);
    window.localStorage.removeItem(WISHLIST_STORAGE_KEY);
    window.localStorage.removeItem(AUTH_USER_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  try {
    window.sessionStorage.removeItem(CHECKOUT_DRAFT_KEY);
    window.sessionStorage.removeItem('art_session_id');
  } catch {
    // Ignore storage errors
  }
}

export function syncAccountCart(
  method: 'POST' | 'PATCH' | 'DELETE',
  payload?: unknown,
  query = ''
): void {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;
  if (!getActiveAuthUserId()) return;

  void fetch(`${PATHS.api.account.cart}${query}`, {
    method,
    headers: payload !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: payload !== undefined ? JSON.stringify(payload) : undefined,
    keepalive: true,
  }).catch(() => {});
}

export function syncAccountWishlist(
  method: 'POST' | 'DELETE',
  payload?: unknown,
  query = ''
): void {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;
  if (!getActiveAuthUserId()) return;

  void fetch(`${PATHS.api.account.wishlist}${query}`, {
    method,
    headers: payload !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: payload !== undefined ? JSON.stringify(payload) : undefined,
    keepalive: true,
  }).catch(() => {});
}
