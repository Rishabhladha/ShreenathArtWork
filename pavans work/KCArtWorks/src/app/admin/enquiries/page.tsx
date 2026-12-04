import React from 'react';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { AdminEnquiryManager } from '@/components/admin/AdminEnquiryManager';
import { PATHS } from '@/lib/paths';

export default async function AdminEnquiriesPage() {
  const session = await requireAdminSession();
  if (!session) {
    redirect(PATHS.admin.login());
  }

  const [messages, customOrders] = await Promise.all([
    prisma.contactMessage.findMany({ orderBy: { createdAt: 'desc' } }),
    prisma.customOrderRequest.findMany({ orderBy: { createdAt: 'desc' } }),
  ]);

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="border-b border-[#DEC99C] dark:border-neutral-800 pb-4">
        <h1 className="text-2xl font-bold text-[#231C10] dark:text-neutral-100">
          Inquiries &amp; Commission Requests
        </h1>
      </div>

      <AdminEnquiryManager messages={messages} customOrders={customOrders} />
    </div>
  );
}
