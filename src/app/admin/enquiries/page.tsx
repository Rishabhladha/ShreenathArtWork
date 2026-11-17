import React from 'react';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { AdminEnquiryManager } from '@/components/admin/AdminEnquiryManager';
import { MailQuestion } from 'lucide-react';

export default async function AdminEnquiriesPage() {
  const session = await requireAdminSession();
  if (!session) {
    redirect('/admin/login');
  }

  const [messages, customOrders] = await Promise.all([
    prisma.contactMessage.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.customOrderRequest.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
  ]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-semibold text-2xl text-slate-900 tracking-tight flex items-center gap-2">
            <MailQuestion className="w-6 h-6 text-blue-600" />
            <span>Patron Inquiries & Bespoke Commissions</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Review custom Pichwai inquiries, temple specifications, dimensions, and curator communications.
          </p>
        </div>
      </div>

      <AdminEnquiryManager messages={messages} customOrders={customOrders} />
    </div>
  );
}
