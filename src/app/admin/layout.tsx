import React from 'react';
import type { Metadata } from 'next';
import { getServerAuthSession } from '@/lib/auth';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { AdminThemeProvider } from '@/components/admin/AdminThemeProvider';

export const metadata: Metadata = {
  title: 'Admin Management',
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = 'force-dynamic';

const ADMIN_THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem("kc-admin-theme");var m=window.matchMedia("(prefers-color-scheme: dark)").matches;var t=(s==="dark"||s==="light")?s:(m?"dark":"light");document.documentElement.setAttribute("data-admin-theme",t);}catch(e){}})();`;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerAuthSession();

  if (
    !session ||
    !session.user ||
    (session.user.role !== 'OWNER' && session.user.role !== 'STAFF') ||
    session.user.isActive === false
  ) {
    return (
      <>
        <script dangerouslySetInnerHTML={{ __html: ADMIN_THEME_INIT_SCRIPT }} />
        <AdminThemeProvider>
          <div className="admin-shell min-h-screen bg-white dark:bg-neutral-950 text-slate-900 dark:text-neutral-100 flex flex-col antialiased [font-variant-numeric:lining-nums_tabular-nums]">
            <main className="flex-1">
              {children}
            </main>
          </div>
        </AdminThemeProvider>
      </>
    );
  }

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: ADMIN_THEME_INIT_SCRIPT }} />
      <AdminThemeProvider>
        <div className="admin-shell min-h-screen bg-white dark:bg-neutral-950 text-slate-900 dark:text-neutral-100 flex flex-col antialiased [font-variant-numeric:lining-nums_tabular-nums]">
          <AdminHeader user={session.user} />
          <div className="flex-1 flex overflow-hidden">
            <AdminSidebar role={session.user.role} />
            <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 print:p-0 print:overflow-visible">
              {children}
            </main>
          </div>
        </div>
      </AdminThemeProvider>
    </>
  );
}
