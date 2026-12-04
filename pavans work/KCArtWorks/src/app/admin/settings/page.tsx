import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireAdminSession, requireOwnerSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { AdminSettingsForm } from '@/components/admin/AdminSettingsForm';
import { PATHS } from '@/lib/paths';
import { ShieldAlert } from 'lucide-react';

export default async function AdminSettingsPage() {
  const ownerSession = await requireOwnerSession();
  if (!ownerSession) {
    const adminSession = await requireAdminSession();
    if (!adminSession) {
      redirect(PATHS.admin.login());
    }

    return (
      <div className="max-w-xl bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-lg p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
            <ShieldAlert className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-neutral-100">
              Owner Access Required
            </h1>
            <p className="text-xs text-slate-600 dark:text-neutral-400 mt-0.5">
              Only the owner account can view or modify store settings.
            </p>
          </div>
        </div>
        <div>
          <Link
            href={PATHS.admin.dashboard}
            className="btn-secondary inline-flex items-center text-xs min-h-[44px] px-4 py-2 focus-ring"
          >
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const settings = await prisma.siteSettings.findFirst();

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="border-b border-slate-200 dark:border-neutral-800 pb-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-neutral-100">
          Gallery &amp; Store Settings
        </h1>
      </div>

      <AdminSettingsForm initialSettings={settings} />
    </div>
  );
}
