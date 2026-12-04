import React from 'react';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { getServerAuthSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { PrintInvoiceButton } from '@/components/shop/PrintInvoiceButton';
import { CopyReferenceButton } from '@/components/shop/CopyReferenceButton';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Package,
  Truck,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

interface OrderDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function CustomerOrderDetailPage({ params }: OrderDetailPageProps) {
  const { id } = await params;
  const session = await getServerAuthSession();

  if (!session || !session.user) {
    redirect(PATHS.account.login(`/account/orders/${id}`));
  }

  if (!/^[a-fA-F0-9]{24}$/.test(id)) {
    notFound();
  }

  const [order, settings] = await Promise.all([
    prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
        payments: true,
        statusHistory: { orderBy: { createdAt: 'desc' } },
      },
    }),
    prisma.siteSettings.findFirst(),
  ]);

  if (!order || order.userId !== session.user.id) {
    notFound();
  }

  const gstEnabled = settings?.gstEnabled ?? true;
  const gstRatePercent = settings?.gstRatePercent ?? 12;
  const businessName = settings?.businessName || 'KC Art Works';
  const businessAddress =
    settings?.address || 'Opposite Temple Gate, Nathdwara, Rajasthan 313301';
  const businessPhone = settings?.phone || '9079901405';
  const businessEmail = settings?.email || 'kcartworks@gmail.com';

  const FULFILLMENT_STEPS = [
    { key: 'PLACED', label: 'Placed' },
    { key: 'CONFIRMED', label: 'Confirmed' },
    { key: 'PACKED', label: 'Packed' },
    { key: 'SHIPPED', label: 'Shipped' },
    { key: 'DELIVERED', label: 'Delivered' },
  ] as const;

  const activeStepIndex = FULFILLMENT_STEPS.findIndex((s) => s.key === order.status);
  const isTerminalNegative = order.status === 'CANCELLED' || order.status === 'RETURNED';

  const statusBadgeClass =
    order.status === 'DELIVERED'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : isTerminalNegative
      ? 'bg-red-50 text-red-700 border-red-200'
      : 'bg-[#F8EED3] text-[#8C6205] border-[#DEC99C]';

  let addressData: {
    customerName: string;
    customerPhone: string;
    addressLine1: string;
    addressLine2?: string;
    landmark?: string;
    city: string;
    state: string;
    postalCode: string;
  } = {
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    addressLine1: '',
    city: '',
    state: '',
    postalCode: '',
  };

  try {
    addressData = JSON.parse(order.shippingAddress);
  } catch {
    // Keep defaults
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <Link
          href={PATHS.account.orders}
          className="min-h-[40px] inline-flex items-center gap-1.5 text-xs text-[#7A694F] hover:text-[#8C6205] focus-ring rounded-md px-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Orders</span>
        </Link>
        <div className="flex flex-wrap items-center gap-2.5">
          <PrintInvoiceButton />
        </div>
      </div>

      {/* Fulfillment & Shipment Tracking (Hidden when printing invoice) */}
      <section
        aria-label="Order tracking and shipment updates"
        className="p-5 sm:p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-5 no-print"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DEC99C] pb-4">
          <div className="space-y-0.5">
            <p className="text-xs text-[#7A694F]">Order Status &amp; Tracking</p>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-base sm:text-lg font-bold text-[#231C10]">
                {order.orderNumber}
              </span>
              <span className={`text-xs px-2.5 py-0.5 rounded-md font-semibold border ${statusBadgeClass}`}>
                {order.status}
              </span>
            </div>
          </div>
          <CopyReferenceButton value={order.orderNumber} label="Copy Order ID" />
        </div>

        {isTerminalNegative ? (
          <div className="p-4 bg-red-50 border border-red-200 rounded-md flex items-start gap-2.5 text-xs text-red-700">
            <XCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                Order {order.status === 'CANCELLED' ? 'Cancelled' : 'Returned'}
              </p>
              <p className="text-red-600 mt-0.5">
                If you have questions about a refund or replacement, contact our Nathdwara gallery at{' '}
                {businessPhone}.
              </p>
            </div>
          </div>
        ) : (
          <ol className="grid grid-cols-2 sm:grid-cols-5 gap-2.5" aria-label="Fulfillment progress">
            {FULFILLMENT_STEPS.map((step, index) => {
              const isCompleted = activeStepIndex >= index;
              const isCurrent = activeStepIndex === index;
              return (
                <li
                  key={step.key}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`p-3 rounded-md border text-xs flex items-center gap-2 ${
                    isCurrent
                      ? 'bg-[#F8EED3] border-[#9E7205] text-[#8C6205] font-semibold'
                      : isCompleted
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700 font-medium'
                      : 'bg-[#F5EFE0] border-[#DEC99C] text-[#7A694F]'
                  }`}
                >
                  {isCompleted ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{step.label}</span>
                </li>
              );
            })}
          </ol>
        )}

        {/* Courier & Tracking Info */}
        <div className="p-4 bg-[#F5EFE0] border border-[#DEC99C] rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <Truck className="w-4 h-4 text-[#8C6205] shrink-0 mt-0.5" aria-hidden="true" />
            {order.courierName || order.trackingNumber ? (
              <div className="space-y-0.5">
                <p className="font-semibold text-[#231C10]">
                  {order.courierName ? `Courier: ${order.courierName}` : 'Courier Dispatch Details'}
                </p>
                {order.trackingNumber ? (
                  <p className="text-[#4A3E2D] font-mono">
                    Tracking ID: <strong className="text-[#231C10]">{order.trackingNumber}</strong>
                  </p>
                ) : (
                  <p className="text-[#7A694F]">Tracking number will appear shortly.</p>
                )}
              </div>
            ) : (
              <div className="space-y-0.5">
                <p className="font-semibold text-[#231C10]">Insured Wooden Crate Dispatch</p>
                <p className="text-[#4A3E2D]">
                  Courier partner and tracking number will appear here once dispatched from Nathdwara.
                </p>
              </div>
            )}
          </div>
          {order.trackingNumber && (
            <CopyReferenceButton value={order.trackingNumber} label="Copy Tracking" />
          )}
        </div>

        {/* Status Timeline Updates */}
        {order.statusHistory.length > 0 && (
          <div className="space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#7A694F] flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-[#8C6205]" aria-hidden="true" />
              <span>Order Updates</span>
            </h2>
            <ul className="divide-y divide-[#DEC99C] border border-[#DEC99C] rounded-md bg-[#FFFDF8]">
              {order.statusHistory.map((entry) => (
                <li
                  key={entry.id}
                  className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                >
                  <div className="flex items-start gap-2">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#8C6205] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <span className="font-semibold text-[#231C10]">{entry.status}</span>
                      {entry.note && <span className="text-[#4A3E2D]"> — {entry.note}</span>}
                    </div>
                  </div>
                  <time
                    dateTime={new Date(entry.createdAt).toISOString()}
                    className="text-[11px] text-[#7A694F] shrink-0 pl-5 sm:pl-0 lining-nums tabular-nums"
                  >
                    {new Date(entry.createdAt).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </time>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Invoice Container */}
      <div className="p-6 sm:p-10 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-8 print:border-none print:p-0">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 border-b border-[#231C10] pb-6">
          <div>
            <span className="text-xl font-bold text-[#231C10] block">
              {businessName}
            </span>
            <p className="text-xs text-[#4A3E2D] mt-1">
              {businessAddress}
            </p>
            <p className="text-xs text-[#4A3E2D]">
              Phone: {businessPhone} | Email: {businessEmail}
            </p>
          </div>

          <div className="sm:text-right space-y-1">
            <span className="text-xs uppercase tracking-wider text-[#8C6205] block font-semibold">
              Tax Invoice
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-[#231C10]">
              {order.orderNumber}
            </h1>
            <p className="text-xs text-[#4A3E2D]">
              Date:{' '}
              {new Date(order.createdAt).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </p>
            <p className="text-xs text-[#4A3E2D]">
              Payment: {order.paymentMethod} ({order.paymentStatus})
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 text-xs text-[#4A3E2D]">
          <div className="space-y-1">
            <p className="font-semibold text-xs text-[#231C10] uppercase tracking-wider">
              Billed To:
            </p>
            <p className="font-semibold text-[#231C10]">{order.customerName}</p>
            <p>{order.customerEmail}</p>
            <p>Phone: {order.customerPhone}</p>
          </div>

          <div className="space-y-1">
            <p className="font-semibold text-xs text-[#231C10] uppercase tracking-wider">
              Ship To:
            </p>
            <p className="font-semibold text-[#231C10]">{addressData.customerName}</p>
            <p>{addressData.addressLine1}</p>
            {addressData.addressLine2 && <p>{addressData.addressLine2}</p>}
            <p>
              {addressData.city}, {addressData.state} - {addressData.postalCode}
            </p>
            <p>Phone: {addressData.customerPhone}</p>
          </div>
        </div>

        <div className="border border-[#DEC99C] overflow-x-auto rounded-md">
          <table className="w-full text-xs text-left">
            <caption className="sr-only">
              Ordered artworks and pricing breakdown for {order.orderNumber}
            </caption>
            <thead className="bg-[#F5EFE0] text-[#231C10] border-b border-[#DEC99C]">
              <tr>
                <th scope="col" className="py-3 px-3.5 font-semibold">Item</th>
                <th scope="col" className="py-3 px-3 font-semibold text-center">Size</th>
                <th scope="col" className="py-3 px-3 font-semibold text-center">Framing</th>
                <th scope="col" className="py-3 px-3 font-semibold text-right">Price</th>
                <th scope="col" className="py-3 px-3 font-semibold text-center">Qty</th>
                <th scope="col" className="py-3 px-3.5 font-semibold text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DEC99C]">
              {order.items.map((i) => (
                <tr key={i.id} className="text-[#4A3E2D]">
                  <td className="py-3 px-3.5 font-semibold text-[#231C10]">
                    {i.titleSnapshot}
                  </td>
                  <td className="py-3 px-3 text-center">{i.sizeSnapshot}</td>
                  <td className="py-3 px-3 text-center">{i.frameSnapshot}</td>
                  <td className="py-3 px-3 text-right">{formatPrice(i.priceSnapshot)}</td>
                  <td className="py-3 px-3 text-center">{i.quantity}</td>
                  <td className="py-3 px-3.5 text-right font-semibold text-[#231C10]">
                    {formatPrice(i.subtotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end text-xs">
          <div className="w-full sm:w-64 space-y-2">
            <div className="flex justify-between text-[#4A3E2D]">
              <span>Subtotal:</span>
              <span>{formatPrice(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Discount:</span>
                <span>- {formatPrice(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#4A3E2D]">
              <span>Shipping:</span>
              <span>{order.shippingFee === 0 ? 'FREE' : formatPrice(order.shippingFee)}</span>
            </div>
            {gstEnabled && gstRatePercent > 0 && (
              <div className="flex justify-between text-[#7A694F] text-[11px]">
                <span>GST Included ({gstRatePercent}%):</span>
                <span>{formatPrice(order.tax)}</span>
              </div>
            )}
            <div className="border-t border-[#231C10] pt-2.5 flex justify-between font-bold text-sm text-[#231C10]">
              <span>Total:</span>
              <span className="text-base">{formatPrice(order.total)}</span>
            </div>
          </div>
        </div>

        <div className="border-t border-[#DEC99C] pt-5 text-[11px] text-[#7A694F] space-y-1">
          <p className="font-semibold text-[#231C10]">Authenticity Certification</p>
          <p>
            Certified handcrafted devotional artworks executed in Nathdwara, Rajasthan.
          </p>
          <p>Support: {businessPhone} | {businessEmail}</p>
        </div>
      </div>
    </div>
  );
}
