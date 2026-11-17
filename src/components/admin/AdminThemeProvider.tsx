'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

type AdminTheme = 'light' | 'dark';

interface AdminThemeContextType {
  theme: AdminTheme;
  toggleTheme: () => void;
  setTheme: (theme: AdminTheme) => void;
}

const AdminThemeContext = createContext<AdminThemeContextType | undefined>(undefined);

export function AdminThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<AdminTheme>('light');

  useEffect(() => {
    // Read stored theme from localStorage on initial mount
    const savedTheme = typeof window !== 'undefined' ? (localStorage.getItem('admin_theme') as AdminTheme | null) : null;
    if (savedTheme === 'dark' || savedTheme === 'light') {
      document.documentElement.setAttribute('data-admin-theme', savedTheme);
      if (savedTheme === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      queueMicrotask(() => {
        setThemeState(savedTheme);
      });
    } else {
      // Default to light (pleasant off-white)
      document.documentElement.setAttribute('data-admin-theme', 'light');
      document.documentElement.classList.remove('dark');
    }
  }, []);

  const setTheme = useCallback((newTheme: AdminTheme) => {
    // Enable smooth animation transition class
    document.documentElement.classList.add('admin-theme-transition');
    document.documentElement.setAttribute('data-admin-theme', newTheme);
    if (newTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('admin_theme', newTheme);
    setThemeState(newTheme);

    // Remove transition class after animation finishes so normal repaints are fast
    setTimeout(() => {
      document.documentElement.classList.remove('admin-theme-transition');
    }, 400);
  }, []);

  const toggleTheme = useCallback(() => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
  }, [theme, setTheme]);

  return (
    <AdminThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      <div
        data-admin-root
        className={`min-h-screen flex flex-col antialiased transition-colors duration-300 ${
          theme === 'dark'
            ? 'bg-[#090D16] text-[#F8FAFC]'
            : 'bg-[#F4F6F9] text-[#0F172A]'
        }`}
      >
        {children}
      </div>
    </AdminThemeContext.Provider>
  );
}

export function useAdminTheme() {
  const context = useContext(AdminThemeContext);
  if (!context) {
    // Graceful fallback if used outside provider
    return {
      theme: 'light' as AdminTheme,
      toggleTheme: () => {},
      setTheme: () => {},
    };
  }
  return context;
}
