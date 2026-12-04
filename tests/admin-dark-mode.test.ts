import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockStorage = vi.hoisted(() => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    },
  };
  vi.stubGlobal('window', { localStorage: storage });
  vi.stubGlobal('localStorage', storage);
  return store;
});

vi.mock('next/navigation', () => ({
  usePathname: () => '/admin',
}));

vi.mock('@/lib/auth-client', () => ({
  signOut: vi.fn(),
}));

import {
  ADMIN_THEME_STORAGE_KEY,
  AdminThemeProvider,
  persistAdminThemeToggle,
  resolveAdminTheme,
} from '@/components/admin/AdminThemeProvider';
import { AdminThemeToggle } from '@/components/admin/AdminThemeToggle';
import { AdminHeader } from '@/components/admin/AdminHeader';

describe('Admin Panel Dark Mode', () => {
  beforeEach(() => {
    mockStorage.clear();
  });

  describe('Theme resolution and storage persistence', () => {
    it('follows system preference when no manual override is stored', () => {
      expect(resolveAdminTheme(null, 'light')).toBe('light');
      expect(resolveAdminTheme(null, 'dark')).toBe('dark');
    });

    it('respects stored override regardless of system preference', () => {
      expect(resolveAdminTheme('dark', 'light')).toBe('dark');
      expect(resolveAdminTheme('light', 'dark')).toBe('light');
    });

    it('persists explicit override when target differs from system and clears when matching system', () => {
      persistAdminThemeToggle('dark', 'light');
      expect(mockStorage.get(ADMIN_THEME_STORAGE_KEY)).toBe('dark');

      persistAdminThemeToggle('light', 'light');
      expect(mockStorage.has(ADMIN_THEME_STORAGE_KEY)).toBe(false);

      persistAdminThemeToggle('light', 'dark');
      expect(mockStorage.get(ADMIN_THEME_STORAGE_KEY)).toBe('light');

      persistAdminThemeToggle('dark', 'dark');
      expect(mockStorage.has(ADMIN_THEME_STORAGE_KEY)).toBe(false);
    });
  });

  describe('AdminThemeToggle & AdminHeader UI', () => {
    it('renders both Moon and Sun icons with accessible mode labels and transition classes', () => {
      const html = renderToStaticMarkup(
        React.createElement(
          AdminThemeProvider,
          null,
          React.createElement(AdminThemeToggle)
        )
      );

      expect(html).toContain('Switch to dark mode');
      expect(html).toContain('Switch to light mode');
      expect(html).toContain('lucide-moon');
      expect(html).toContain('lucide-sun');
      expect(html).toContain('duration-300');
    });

    it('renders the theme toggle in the AdminHeader top bar', () => {
      const html = renderToStaticMarkup(
        React.createElement(
          AdminThemeProvider,
          null,
          React.createElement(AdminHeader, {
            user: {
              name: 'Gallery Owner',
              email: 'owner@kcartworks.com',
              role: 'OWNER',
            },
          })
        )
      );

      expect(html).toContain('Switch to dark mode');
      expect(html).toContain('View Store');
      expect(html).toContain('Sign Out');
    });
  });

  describe('Scoped CSS & View Transitions configuration', () => {
    const globalsCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/app/globals.css'),
      'utf-8'
    );

    it('scopes dark custom-variant strictly to .admin-shell so storefront stays light', () => {
      expect(globalsCss).toContain(
        '@custom-variant dark (&:where([data-admin-theme="dark"] .admin-shell, [data-admin-theme="dark"] .admin-shell *));'
      );
      expect(globalsCss).toContain(':root[data-admin-theme="dark"]:has(.admin-shell)');
    });

    it('defines smooth view-transition and color-transition rules with reduced-motion support', () => {
      expect(globalsCss).toContain('::view-transition-new(root)');
      expect(globalsCss).toContain('html.theme-color-transition .admin-shell');
      expect(globalsCss).toContain('@media (prefers-reduced-motion: reduce)');
    });
  });
});
