'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Role } from '@prisma/client';
import { AlertTriangle, ExternalLink, Menu, X, Store } from 'lucide-react';
import { PATHS, isPathActive } from '@/lib/paths';
import { ADMIN_NAV_SECTIONS } from './adminNavConfig';

interface AdminHeaderProps {
  user?: {
    name?: string | null;
    email?: string | null;
    role?: Role;
  };
  lowStockCount?: number;
}

export function AdminHeader({ user, lowStockCount = 0 }: AdminHeaderProps) {
  const pathname = usePathname();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [pathname]);

  const isLoginPage = pathname === PATHS.admin.login();
  if (isLoginPage) return null;

  // Derive dynamic page title and category
  let pageTitle = 'Operations Portal';
  let categoryName = 'Overview';

  if (pathname === PATHS.admin.dashboard) {
    pageTitle = 'Dashboard';
    categoryName = 'Core & Insights';
  } else if (pathname.startsWith('/admin/products')) {
    pageTitle = 'Artworks & Products';
    categoryName = 'Art Catalog';
  } else if (pathname.startsWith('/admin/categories')) {
    pageTitle = 'Categories & Series';
    categoryName = 'Art Catalog';
  } else if (pathname.startsWith('/admin/inventory')) {
    pageTitle = 'Stock & Inventory Management';
    categoryName = 'Art Catalog';
  } else if (pathname.startsWith('/admin/orders')) {
    pageTitle = 'Orders & Commerce';
    categoryName = 'Commerce & Logistics';
  } else if (pathname.startsWith('/admin/delivery')) {
    pageTitle = 'Delivery & Shipments Hub';
    categoryName = 'Commerce & Logistics';
  } else if (pathname.startsWith('/admin/payments')) {
    pageTitle = 'Payments & Revenue Ledger';
    categoryName = 'Commerce & Logistics';
  } else if (pathname.startsWith('/admin/coupons')) {
    pageTitle = 'Discount Coupons';
    categoryName = 'Commerce & Logistics';
  } else if (pathname.startsWith('/admin/customers')) {
    pageTitle = 'Collectors & Patrons Directory';
    categoryName = 'Collectors & Relations';
  } else if (pathname.startsWith('/admin/enquiries')) {
    pageTitle = 'Inquiries & Custom Commissions';
    categoryName = 'Collectors & Relations';
  } else if (pathname.startsWith('/admin/reviews')) {
    pageTitle = 'Reviews Moderation';
    categoryName = 'Collectors & Relations';
  } else if (pathname.startsWith('/admin/newsletter')) {
    pageTitle = 'Newsletter Subscribers';
    categoryName = 'Collectors & Relations';
  } else if (pathname.startsWith('/admin/activity')) {
    pageTitle = 'Activity & Conversion Funnel';
    categoryName = 'Core & Insights';
  } else if (pathname.startsWith('/admin/audit-log')) {
    pageTitle = 'Security & Audit Trail';
    categoryName = 'Core & Insights';
  } else if (pathname.startsWith('/admin/settings')) {
    pageTitle = 'Store Settings & Policies';
    categoryName = 'System';
  }

  return (
    <>
      <header
        className="flex items-center justify-between px-6 shrink-0 z-20"
        style={{
          height: '56px',
          background: '#FFFFFF',
          borderBottom: '1px solid var(--edge)',
        }}
      >
        {/* Left: Mobile hamburger + Page Breadcrumb & Title */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(!mobileDrawerOpen)}
            className="p-1.5 md:hidden rounded-lg transition-colors hover:bg-slate-100"
            style={{ color: 'var(--ink-soft)' }}
            aria-label="Toggle menu"
          >
            {mobileDrawerOpen ? <X size={18} /> : <Menu size={18} />}
          </button>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 font-medium hidden sm:inline">
              {categoryName}
            </span>
            <span className="text-xs text-slate-300 hidden sm:inline">/</span>
            <h1
              className="font-display font-semibold text-sm sm:text-base text-slate-900"
            >
              {pageTitle}
            </h1>
          </div>
        </div>

        {/* Right controls */}
        <div className="flex items-center gap-3">
          {/* Low-stock warning chip */}
          {lowStockCount > 0 && (
            <Link
              href="/admin/inventory"
              className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-colors"
              style={{ background: '#FFFBEB', color: '#B45309', border: '1px solid #FDE68A' }}
            >
              <AlertTriangle size={12} strokeWidth={2.5} />
              <span>{lowStockCount} Low Stock</span>
            </Link>
          )}

          {/* Storefront Link */}
          <Link
            href={PATHS.home}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost text-xs gap-1.5 hidden sm:inline-flex"
            style={{ padding: '6px 12px' }}
          >
            <Store size={13} className="text-slate-500" />
            <span>Live Storefront</span>
            <ExternalLink size={11} className="opacity-60" />
          </Link>

          {/* Role chip */}
          {user && (
            <div
              className="font-mono text-[11px] px-2.5 py-1 rounded-md font-semibold tracking-wide"
              style={{ background: '#F1F5F9', color: '#334155', border: '1px solid #E2E8F0' }}
            >
              {user.role}
            </div>
          )}
        </div>
      </header>

      {/* Mobile drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div
            className="relative w-64 h-full flex flex-col p-4 shadow-2xl z-10 drawer-panel"
            style={{ background: '#FFFFFF', borderRight: '1px solid var(--edge)' }}
          >
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200">
              <span className="font-display font-bold text-sm tracking-wider text-slate-900">
                SHREENATH
              </span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-1 rounded text-slate-500"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-4">
              {ADMIN_NAV_SECTIONS.map((sec) => (
                <div key={sec.title}>
                  <div className="text-[10px] font-bold uppercase font-mono text-slate-400 px-2 pb-1">
                    {sec.title}
                  </div>
                  {sec.items.map((it) => {
                    const isActive = isPathActive(pathname, it.href, it.exact);
                    const Icon = it.icon;
                    return (
                      <Link
                        key={it.href}
                        href={it.href}
                        onClick={() => setMobileDrawerOpen(false)}
                        className={`nav-item ${isActive ? 'active' : ''}`}
                      >
                        <Icon size={15} className="nav-icon" />
                        <span>{it.label}</span>
                      </Link>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
