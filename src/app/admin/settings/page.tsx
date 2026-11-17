import React from 'react';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { AdminSettingsForm } from '@/components/admin/AdminSettingsForm';

export default async function AdminSettingsPage() {
  const session = await requireAdminSession();
  if (!session) {
    redirect('/admin/login');
  }

  const settings = await prisma.siteSettings.findFirst();

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="border-b border-[#E2E8F0] pb-4">
        <h1 className="font-serif text-2xl font-bold text-[#0F172A]">
          Gallery & Store Settings
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Configure business details, shipping thresholds, GST rates, Cash on Delivery, and announcement bar.
        </p>
      </div>

      <AdminSettingsForm initialSettings={settings} />
    </div>
  );
}
