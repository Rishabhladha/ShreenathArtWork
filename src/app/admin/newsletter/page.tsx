import React from 'react';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { Mail, Download } from 'lucide-react';

export default async function AdminNewsletterPage() {
  const session = await requireAdminSession();
  if (!session) {
    redirect('/admin/login');
  }

  const subscribers = await prisma.newsletterSubscriber.findMany({
    orderBy: { createdAt: 'desc' },
  });

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[#0F172A]">
            Gallery Dispatch Subscribers ({subscribers.length})
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Verified email subscribers for seasonal collection launches and exhibition announcements.
          </p>
        </div>
      </div>

      <div className="admin-card overflow-hidden">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#F8FAFC] text-slate-500 border-b border-[#E2E8F0] font-semibold text-[11px] uppercase tracking-wider">
            <tr>
              <th className="py-2.5 px-3 font-semibold">Subscriber Email</th>
              <th className="py-2.5 px-3 font-semibold">Subscribed Date</th>
              <th className="py-2.5 px-3 font-semibold text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {subscribers.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-8 text-center text-slate-400">
                  No newsletter subscribers registered yet.
                </td>
              </tr>
            ) : (
              subscribers.map((s) => (
                <tr key={s.id} className="hover:bg-[#F8FAFC] transition-colors">
                  <td className="py-2.5 px-3 font-medium text-[#0F172A]">{s.email}</td>
                  <td className="py-2.5 px-3 text-slate-500">
                    {new Date(s.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <span
                      className={`px-2 py-0.5 text-[10px] rounded-xs font-semibold border ${
                        s.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {s.isActive ? 'Active' : 'Unsubscribed'}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
