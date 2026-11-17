import React from 'react';
import type { Metadata } from 'next';
import { getServerAuthSession } from '@/lib/auth';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { AdminThemeProvider } from '@/components/admin/AdminThemeProvider';

export const metadata: Metadata = {
  title: 'Admin Management | SHREENATH ART WORK',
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
      <AdminThemeProvider>
        <main className="flex-1">
          {children}
        </main>
      </AdminThemeProvider>
    );
  }

  return (
    <AdminThemeProvider>
      <AdminHeader user={session.user} />
      <div className="flex-1 flex overflow-hidden">
        <AdminSidebar role={session.user.role} />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </AdminThemeProvider>
  );
}

