import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import prisma from '@/lib/prisma';
import { getServerAuthSession } from '@/lib/auth';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { PrintInvoiceButton } from '@/components/shop/PrintInvoiceButton';
import { CopyReferenceButton } from '@/components/shop/CopyReferenceButton';
import { ClearCartOnOrderConfirmed } from '@/components/shop/ClearCartOnOrderConfirmed';
import {
  CheckCircle2,
  PackageCheck,
  MapPin,
  Phone,
  Truck,
  ShieldCheck,
} from 'lucide-react';

interface OrderConfirmedProps {
  searchParams: Promise<{ orderNumber?: string | string[] }>;
}

export default async function OrderConfirmedPage({ searchParams }: OrderConfirmedProps) {
  const resolvedParams = await searchParams;
  const orderNumber =
    typeof resolvedParams.orderNumber === 'string' ? resolvedParams.orderNumber.trim() : '';

  if (!orderNumber) {
    notFound();
  }

  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    notFound();
  }

  const [order, settings] = await Promise.all([
    prisma.order.findUnique({
      where: { orderNumber },
      include: {
        items: true,
        payments: true,
      },
    }),
    prisma.siteSettings.findFirst(),
  ]);

  if (!order || order.userId !== session.user.id) {
    notFound();
  }

  const galleryPhone = settings?.phone || '9079901405';
  const galleryEmail = settings?.email || 'kcartworks@gmail.com';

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
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-6">
      <ClearCartOnOrderConfirmed />
      <div className="text-center space-y-2.5">
        <div className="w-12 h-12 bg-emerald-50 text-emerald-700 rounded-full flex items-center justify-center mx-auto border border-emerald-200">
          <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          Thank you for your order
        </h1>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Your order has been received by our Nathdwara gallery. We will prepare and pack your artwork safely.
        </p>
      </div>

      {/* Order Details */}
      <div className="p-5 sm:p-6 bg-white border border-slate-200 rounded-lg space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="space-y-1">
            <span className="text-xs text-slate-500 block">Order Reference</span>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xl sm:text-2xl font-bold text-slate-900">
                {order.orderNumber}
              </span>
              <CopyReferenceButton value={order.orderNumber} label="Copy ID" />
            </div>
          </div>
          <div className="sm:text-right space-y-1">
            <span className="text-xs text-slate-500 block">Payment</span>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md border ${
                order.paymentStatus === 'PAID'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-50 text-slate-800 border-slate-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {order.paymentStatus === 'PAID'
                  ? 'Paid Online'
                  : order.paymentMethod === 'COD'
                  ? 'Cash on Delivery'
                  : order.paymentStatus}
              </span>
            </span>
          </div>
        </div>

        <div className="space-y-2.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Items ({order.items.length})
          </h2>
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-md bg-white">
            {order.items.map((item) => (
              <div key={item.id} className="p-3.5 flex justify-between text-xs text-slate-600 gap-4">
                <div>
                  <p className="font-semibold text-slate-900 text-sm">{item.titleSnapshot}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Size: {item.sizeSnapshot} • Frame: {item.frameSnapshot} • Qty: {item.quantity}
                  </p>
                </div>
                <span className="font-semibold text-sm text-slate-900 shrink-0">
                  {formatPrice(item.subtotal)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-slate-200 pt-4 space-y-2 text-xs sm:text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-medium text-slate-900">{formatPrice(order.subtotal)}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-emerald-700 font-medium">
              <span>Discount</span>
              <span>- {formatPrice(order.discount)}</span>
            </div>
          )}
          <div className="flex justify-between text-slate-600">
            <span>Shipping</span>
            <span className="font-medium text-slate-900">
              {formatPrice(order.shippingFee)}
            </span>
          </div>
          {order.tax > 0 && (
            <div className="flex justify-between text-slate-500 text-xs">
              <span>GST Included</span>
              <span>{formatPrice(order.tax)}</span>
            </div>
          )}
          <div className="border-t border-slate-200 pt-3 flex justify-between text-base font-bold text-slate-900">
            <span>Total</span>
            <span>{formatPrice(order.total)}</span>
          </div>
        </div>

        <div className="border-t border-slate-200 pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-1">
            <h3 className="font-semibold text-sm text-slate-900 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>Delivery Address</span>
            </h3>
            <p className="text-slate-600 leading-relaxed">
              <strong className="text-slate-900">{addressData.customerName}</strong>
              {addressData.addressLine1 && (
                <>
                  <br />
                  {addressData.addressLine1}
                </>
              )}
              {addressData.addressLine2 && (
                <>
                  <br />
                  {addressData.addressLine2}
                </>
              )}
              {addressData.landmark && (
                <>
                  <br />
                  Landmark: {addressData.landmark}
                </>
              )}
              <br />
              {addressData.city}, {addressData.state} - {addressData.postalCode}
              <br />
              Contact:{' '}
              {addressData.customerPhone
                ? `${addressData.customerPhone.slice(0, 2)}******${addressData.customerPhone.slice(-2)}`
                : ''}
            </p>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-1">
            <h3 className="font-semibold text-sm text-slate-900 flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>Dispatch &amp; Packaging</span>
            </h3>
            <p className="text-slate-600 leading-relaxed">
              Dispatched from Nathdwara via insured courier in protective multi-layer wooden crating.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 justify-center pt-1 no-print">
        <Link
          href={PATHS.account.orderDetail(order.id)}
          className="btn-primary text-xs min-h-[44px] px-5 inline-flex items-center gap-2"
        >
          <PackageCheck className="w-4 h-4" aria-hidden="true" />
          <span>View Order</span>
        </Link>
        <PrintInvoiceButton />
        <Link
          href={PATHS.catalog()}
          className="btn-secondary text-xs min-h-[44px] px-5"
        >
          Continue Shopping
        </Link>
      </div>

      <div className="text-center text-xs text-slate-600 space-y-1 p-4 bg-slate-50 border border-slate-200 rounded-lg">
        <p>Need help with your order?</p>
        <p className="text-slate-900 font-semibold flex flex-wrap items-center justify-center gap-2">
          <Phone className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
          <span>{galleryPhone} | {galleryEmail}</span>
        </p>
      </div>
    </div>
  );
}
