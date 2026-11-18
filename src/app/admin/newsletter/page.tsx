import React from 'react';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Mail, Download, Users } from 'lucide-react';

export default async function AdminNewsletterPage() {
  const session = await requireAdminSession();
  if (!session) {
    redirect('/admin/login');
  }

  const subscribers = await prisma.newsletterSubscriber.findMany({
    orderBy: { createdAt: 'desc' },
  });

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-semibold text-2xl text-slate-900 tracking-tight flex items-center gap-2">
            <Mail className="w-6 h-6 text-blue-600" />
            <span>Newsletter Subscribers ({subscribers.length})</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Verified email subscribers for seasonal collection launches and exhibition announcements.
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 text-[10px] font-mono uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4 font-semibold">Subscriber Email</th>
                <th className="py-3 px-4 font-semibold">Subscribed Date</th>
                <th className="py-3 px-4 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {subscribers.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-12 text-center text-slate-400">
                    <Mail className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                    <p className="font-semibold text-slate-700">No newsletter subscribers yet</p>
                  </td>
                </tr>
              ) : (
                subscribers.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-900">
                      {s.email}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-500">
                      {new Date(s.createdAt).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <StatusBadge status={s.isActive ? 'ACTIVE' : 'INACTIVE'} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
