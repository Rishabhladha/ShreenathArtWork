'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

export type AdminTheme = 'light' | 'dark';

export const ADMIN_THEME_STORAGE_KEY = 'kc-admin-theme';
export const ADMIN_THEME_ATTR = 'data-admin-theme';

interface AdminThemeContextValue {
  theme: AdminTheme;
  mounted: boolean;
  toggleTheme: (event?: React.MouseEvent<HTMLButtonElement>) => void;
}

const AdminThemeContext = createContext<AdminThemeContextValue | null>(null);
const themeListeners = new Set<() => void>();

function emitThemeChange() {
  for (const listener of themeListeners) {
    listener();
  }
}

export function getSystemTheme(): AdminTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function readStoredAdminTheme(): AdminTheme | null {
  try {
    const stored = window.localStorage.getItem(ADMIN_THEME_STORAGE_KEY);
    return stored === 'dark' || stored === 'light' ? stored : null;
  } catch {
    return null;
  }
}

export function resolveAdminTheme(stored: AdminTheme | null, systemTheme: AdminTheme): AdminTheme {
  return stored ?? systemTheme;
}

export function persistAdminThemeToggle(targetTheme: AdminTheme, systemTheme: AdminTheme): void {
  try {
    if (targetTheme === systemTheme) {
      window.localStorage.removeItem(ADMIN_THEME_STORAGE_KEY);
    } else {
      window.localStorage.setItem(ADMIN_THEME_STORAGE_KEY, targetTheme);
    }
  } catch {
    // Ignore storage errors when site data is restricted
  }
}

function applyAdminThemeAttribute(theme: AdminTheme) {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute(ADMIN_THEME_ATTR, theme);
  }
}

function subscribeNoop() {
  return () => {};
}

function subscribeAdminTheme(listener: () => void) {
  themeListeners.add(listener);
  const mediaQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  const handleMediaChange = () => {
    // Only follow OS changes when the user has not pinned a manual override
    if (readStoredAdminTheme() === null) {
      applyAdminThemeAttribute(getSystemTheme());
      emitThemeChange();
    }
  };

  const handleStorage = (e: StorageEvent) => {
    if (e.key !== ADMIN_THEME_STORAGE_KEY && e.key !== null) return;
    applyAdminThemeAttribute(resolveAdminTheme(readStoredAdminTheme(), getSystemTheme()));
    emitThemeChange();
  };

  mediaQuery?.addEventListener('change', handleMediaChange);
  window.addEventListener('storage', handleStorage);

  return () => {
    themeListeners.delete(listener);
    mediaQuery?.removeEventListener('change', handleMediaChange);
    window.removeEventListener('storage', handleStorage);
  };
}

function getAdminThemeSnapshot(): AdminTheme {
  return resolveAdminTheme(readStoredAdminTheme(), getSystemTheme());
}

function getAdminThemeServerSnapshot(): AdminTheme {
  return 'light';
}

export function AdminThemeProvider({ children }: { children: React.ReactNode }) {
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
  const theme = useSyncExternalStore(
    subscribeAdminTheme,
    getAdminThemeSnapshot,
    getAdminThemeServerSnapshot
  );
  const transitionIdRef = useRef(0);
  const fallbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    applyAdminThemeAttribute(getAdminThemeSnapshot());

    return () => {
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
      }
      document.documentElement.removeAttribute(ADMIN_THEME_ATTR);
      document.documentElement.classList.remove('theme-view-transition', 'theme-color-transition');
    };
  }, []);

  const toggleTheme = useCallback(
    (event?: React.MouseEvent<HTMLButtonElement>) => {
      const currentTheme = getAdminThemeSnapshot();
      const nextTheme: AdminTheme = currentTheme === 'dark' ? 'light' : 'dark';
      persistAdminThemeToggle(nextTheme, getSystemTheme());

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const doc = document as Document & {
        startViewTransition?: (update: () => void) => {
          ready: Promise<void>;
          finished: Promise<void>;
        };
      };

      if (!prefersReducedMotion && typeof doc.startViewTransition === 'function') {
        const buttonRect = event?.currentTarget?.getBoundingClientRect();
        const x = buttonRect ? buttonRect.left + buttonRect.width / 2 : window.innerWidth - 48;
        const y = buttonRect ? buttonRect.top + buttonRect.height / 2 : 32;
        const endRadius = Math.hypot(
          Math.max(x, window.innerWidth - x),
          Math.max(y, window.innerHeight - y)
        );

        const currentId = ++transitionIdRef.current;
        const root = document.documentElement;
        root.classList.add('theme-view-transition');

        const transition = doc.startViewTransition(() => {
          flushSync(() => {
            applyAdminThemeAttribute(nextTheme);
            emitThemeChange();
          });
        });

        transition.ready
          .then(() => {
            if (transitionIdRef.current !== currentId) return;
            root.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: 480,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                pseudoElement: '::view-transition-new(root)',
              }
            );
          })
          .catch(() => {
            // Ignore AbortError when interrupted by rapid toggling
          });

        transition.finished
          .catch(() => {})
          .finally(() => {
            if (transitionIdRef.current === currentId) {
              root.classList.remove('theme-view-transition');
            }
          });

        return;
      }

      const root = document.documentElement;
      if (!prefersReducedMotion) {
        root.classList.add('theme-color-transition');
        if (fallbackTimerRef.current !== null) {
          window.clearTimeout(fallbackTimerRef.current);
        }
        fallbackTimerRef.current = window.setTimeout(() => {
          root.classList.remove('theme-color-transition');
          fallbackTimerRef.current = null;
        }, 400);
      }

      applyAdminThemeAttribute(nextTheme);
      emitThemeChange();
    },
    []
  );

  return (
    <AdminThemeContext.Provider value={{ theme, mounted, toggleTheme }}>
      {children}
    </AdminThemeContext.Provider>
  );
}

export function useAdminTheme() {
  const ctx = useContext(AdminThemeContext);
  if (!ctx) {
    throw new Error('useAdminTheme must be used within AdminThemeProvider');
  }
  return ctx;
}
