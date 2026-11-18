import React from 'react';
import type { Metadata } from 'next';
import { getServerAuthSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminHeader } from '@/components/admin/AdminHeader';
import '@/styles/admin-fundsroom.css';

export const metadata: Metadata = {
  title: 'Operations & Commerce Admin | SHREENATH ART WORK',
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = 'force-dynamic';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerAuthSession();

  if (!session || !session.user || (session.user.role !== 'OWNER' && session.user.role !== 'STAFF')) {
    return (
      <div className="min-h-screen flex flex-col antialiased" style={{ background: 'var(--canvas)' }}>
        <main className="flex-1 flex items-center justify-center p-4">
          {children}
        </main>
      </div>
    );
  }

  // Count low stock items for the FundsRoom header badge
  let lowStockCount = 0;
  try {
    lowStockCount = await prisma.productVariant.count({
      where: { stock: { lte: 2 } },
    });
  } catch {
    // ignore
  }

  return (
    <div className="flex h-screen overflow-hidden antialiased" style={{ background: 'var(--canvas)' }}>
      {/* Full-height Left Sidebar */}
      <AdminSidebar
        role={session.user.role}
        userName={session.user.name}
        userEmail={session.user.email}
      />

      {/* Main viewport with TopBar & Content */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <AdminHeader user={session.user} lowStockCount={lowStockCount} />
        <main className="flex-1 overflow-y-auto p-6" style={{ background: 'var(--canvas)' }}>
          {children}
        </main>
      </div>
    </div>
  );
}
