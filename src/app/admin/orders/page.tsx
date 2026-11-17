import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { Prisma, OrderStatus, PaymentStatus } from '@prisma/client';
import { requireAdminSession } from '@/lib/auth';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { Search, ShoppingBag, Eye, Clock, CheckCircle2, Truck, PackageCheck, AlertCircle } from 'lucide-react';

interface OrdersPageProps {
  searchParams: Promise<{
    status?: string;
    paymentStatus?: string;
    paymentMethod?: string;
    search?: string;
  }>;
}

export default async function AdminOrdersPage({ searchParams }: OrdersPageProps) {
  const session = await requireAdminSession();
  if (!session) {
    redirect(PATHS.admin.login());
  }

  const { status, paymentStatus, paymentMethod, search } = await searchParams;

  const where: Prisma.OrderWhereInput = {};
  if (status) {
    where.status = status as OrderStatus;
  }
  if (paymentStatus) {
    where.paymentStatus = paymentStatus as PaymentStatus;
  }
  if (paymentMethod) {
    where.paymentMethod = paymentMethod as Prisma.EnumPaymentMethodFilter['equals'];
  }
  if (search) {
    where.OR = [
      { orderNumber: { contains: search, mode: 'insensitive' } },
      { customerName: { contains: search, mode: 'insensitive' } },
      { customerPhone: { contains: search, mode: 'insensitive' } },
      { customerEmail: { contains: search, mode: 'insensitive' } },
    ];
  }

  const orders = await prisma.order.findMany({
    where,
    include: {
      items: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[#0F172A]">
            Orders & Shipments ({orders.length})
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Process payments, manage courier waybills, and update temple art shipments.
          </p>
        </div>
      </div>

      {/* Filter Tabs / Quick Stats */}
      <div className="admin-card p-4 flex flex-col sm:flex-row gap-3">
        <form className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              name="search"
              defaultValue={search || ''}
              placeholder="Search by order number (e.g. SAW-), customer name or phone..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors"
            />
          </div>
          <button type="submit" className="admin-btn-secondary text-xs py-1.5 px-3">
            Search
          </button>
        </form>

        <div className="flex items-center gap-2 text-xs">
          {['ALL', 'CONFIRMED', 'PACKED', 'SHIPPED', 'DELIVERED'].map((st) => (
            <a
              key={st}
              href={st === 'ALL' ? PATHS.admin.orders : `?status=${st}`}
              className={`px-2.5 py-1 rounded-md border font-medium transition-colors ${
                (st === 'ALL' && !status) || status === st
                  ? 'bg-[#0B132B] text-white border-[#0B132B] shadow-xs'
                  : 'bg-white text-[#64748B] border-[#E2E8F0] hover:bg-slate-50 hover:text-[#0F172A]'
              }`}
            >
              {st}
            </a>
          ))}
        </div>
      </div>

      {/* Orders Table */}
      <div className="admin-card overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] font-semibold text-[11px] uppercase tracking-wider">
              <th className="py-2.5 px-3">Order Number</th>
              <th className="py-2.5 px-3">Date</th>
              <th className="py-2.5 px-3">Customer</th>
              <th className="py-2.5 px-3">Artworks</th>
              <th className="py-2.5 px-3">Fulfillment Status</th>
              <th className="py-2.5 px-3">Payment</th>
              <th className="py-2.5 px-3 text-right">Total</th>
              <th className="py-2.5 px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {orders.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-[#94A3B8]">
                  No orders found matching the filter criteria.
                </td>
              </tr>
            ) : (
              orders.map((ord) => (
                <tr key={ord.id} className="hover:bg-[#F8FAFC] transition-colors">
                  <td className="py-2.5 px-3 font-mono font-semibold text-[#0F172A]">
                    {ord.orderNumber}
                  </td>
                  <td className="py-2.5 px-3 text-[#64748B]">
                    {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="py-2.5 px-3">
                    <p className="font-medium text-[#0F172A]">{ord.customerName}</p>
                    <p className="text-[11px] text-[#94A3B8]">{ord.customerPhone}</p>
                  </td>
                  <td className="py-2.5 px-3">
                    <p className="font-medium text-[#0F172A]">
                      {ord.items.length} item{ord.items.length > 1 ? 's' : ''}
                    </p>
                    <p className="text-[11px] text-[#94A3B8] truncate max-w-xs">
                      {ord.items.map((i) => i.titleSnapshot).join(', ')}
                    </p>
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`inline-block px-2 py-0.5 text-[10px] uppercase font-mono font-semibold rounded-xs border ${
                        ord.status === 'DELIVERED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : ord.status === 'SHIPPED'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : ord.status === 'CONFIRMED' || ord.status === 'PACKED'
                          ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                          : ord.status === 'CANCELLED'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {ord.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`inline-block px-2 py-0.5 text-[10px] uppercase font-mono font-semibold rounded-xs border ${
                        ord.paymentStatus === 'PAID'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : ord.paymentStatus === 'FAILED'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {ord.paymentStatus} ({ord.paymentMethod})
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-medium text-[#0F172A]">
                    {formatPrice(ord.total)}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <Link
                      href={PATHS.admin.orderDetail(ord.id)}
                      className="admin-btn-secondary text-xs py-1 px-2.5"
                    >
                      Manage
                    </Link>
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
