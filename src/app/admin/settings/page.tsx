import React from 'react';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { AdminSettingsForm } from '@/components/admin/AdminSettingsForm';
import { Settings } from 'lucide-react';

export default async function AdminSettingsPage() {
  const session = await requireAdminSession();
  if (!session) {
    redirect('/admin/login');
  }

  const settings = await prisma.siteSettings.findFirst();

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-semibold text-2xl text-slate-900 tracking-tight flex items-center gap-2">
            <Settings className="w-6 h-6 text-blue-600" />
            <span>Storefront & Operations Settings</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure business details, shipping thresholds, GST rates, Cash on Delivery, and announcement bar.
          </p>
        </div>
      </div>

      <AdminSettingsForm initialSettings={settings} />
    </div>
  );
}
