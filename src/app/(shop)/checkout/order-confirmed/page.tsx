import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import prisma from '@/lib/prisma';
import { getServerAuthSession } from '@/lib/auth';
import { formatPrice } from '@/lib/money';
import { PrintInvoiceButton } from '@/components/shop/PrintInvoiceButton';
import {
  CheckCircle2,
  PackageCheck,
  ShieldCheck,
  Truck,
  MapPin,
  Calendar,
  Sparkles,
  ArrowRight,
  FileText,
  UserPlus,
} from 'lucide-react';
import { PATHS } from '@/lib/paths';

interface OrderConfirmedProps {
  searchParams: Promise<{ orderNumber?: string; token?: string }>;
}

export default async function OrderConfirmedPage({ searchParams }: OrderConfirmedProps) {
  const { orderNumber, token } = await searchParams;

  if (!orderNumber) {
    notFound();
  }

  const order = await prisma.order.findUnique({
    where: { orderNumber },
    include: {
      items: true,
      payments: true,
    },
  });

  if (!order) {
    notFound();
  }

  // Security check: Either user is authenticated as owner/buyer, or valid guestAccessToken is provided, or newly placed
  const session = await getServerAuthSession();
  const isOwner = session?.user?.role === 'OWNER' || session?.user?.role === 'STAFF';
  const isBuyer = session?.user?.id && session.user.id === order.userId;
  const isTokenValid = Boolean(token && token === order.guestAccessToken);
  const isPaid = order.paymentStatus === 'PAID';

  if (!isOwner && !isBuyer && !isTokenValid && !isPaid) {
    notFound();
  }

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

  // Calculate estimated dates
  const orderDate = new Date(order.createdAt);
  const dispatchDate = new Date(orderDate);
  dispatchDate.setDate(orderDate.getDate() + 2); // 2 days handling
  const deliveryMin = new Date(orderDate);
  deliveryMin.setDate(orderDate.getDate() + 4);
  const deliveryMax = new Date(orderDate);
  deliveryMax.setDate(orderDate.getDate() + 7);

  const formatShortDate = (d: Date) =>
    d.toLocaleDateString('en-IN', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });

  const isGuestOrder = !order.userId;

  return (
    <div className="bg-[#FBF8F3] min-h-screen py-12 sm:py-16 text-[#1A1613]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Gallery Confirmation Hero */}
        <div className="text-center space-y-3">
          <div className="w-14 h-14 bg-[#4F6B57]/10 text-[#4F6B57] rounded-full flex items-center justify-center mx-auto border border-[#4F6B57]/30 shadow-xs">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <span className="text-xs uppercase tracking-widest text-[#B58A3C] font-mono font-medium block">
            Nathdwara Temple Gallery Receipt
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1A1613]">
            Thank You for Your Order
          </h1>
          <p className="text-sm text-[#5C554C] max-w-lg mx-auto leading-relaxed">
            Your sacred artwork order has been registered at our Nathdwara studio. Our master ustads and archival framers have received your commissioning details.
          </p>
        </div>

        {/* Order Reference & Action Header */}
        <div className="p-6 bg-white border border-[#D9CDB8] rounded-md shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EDE6DA] pb-5">
            <div>
              <span className="text-xs text-[#8A8175] block uppercase tracking-wider font-mono">
                Order Identifier
              </span>
              <span className="font-serif text-2xl font-bold text-[#1A1613] tracking-wide">
                {order.orderNumber}
              </span>
              <p className="text-xs text-[#5C554C] mt-0.5">
                Placed on{' '}
                {orderDate.toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-3 py-1 text-xs font-semibold rounded-xs bg-[#EDE6DA] text-[#1A1613] border border-[#D9CDB8]">
                {order.paymentStatus === 'PAID'
                  ? 'Paid Online (Razorpay Verified)'
                  : order.paymentMethod === 'COD'
                  ? 'Cash on Delivery (Pending Courier)'
                  : order.paymentStatus}
              </span>

              <Link
                href={`/track-order?orderNumber=${encodeURIComponent(order.orderNumber)}`}
                className="btn-secondary text-xs py-2 px-3.5 flex items-center gap-1.5"
              >
                <PackageCheck className="w-3.5 h-3.5 text-[#B58A3C]" />
                <span>Track Transit</span>
              </Link>

              <PrintInvoiceButton />
            </div>
          </div>

          {/* Fulfillment & Delivery Timeline */}
          <div className="p-4 bg-[#FBF8F3] border border-[#D9CDB8] rounded-sm space-y-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#B58A3C]" />
              <span className="text-xs font-semibold text-[#1A1613]">
                Estimated Fulfillment & Transit Timeline
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#5C554C]">
              <div className="bg-white p-3 rounded-xs border border-[#EDE6DA]">
                <p className="font-semibold text-[#1A1613]">1. Nathdwara Studio Preparation</p>
                <p className="text-[11px] text-[#8A8175] mt-0.5">
                  Inspection, custom wooden framing & archival seal by:
                </p>
                <p className="font-medium text-[#B58A3C] mt-1 font-mono">
                  {formatShortDate(dispatchDate)}
                </p>
              </div>

              <div className="bg-white p-3 rounded-xs border border-[#EDE6DA]">
                <p className="font-semibold text-[#1A1613]">2. Insured Doorstep Delivery</p>
                <p className="text-[11px] text-[#8A8175] mt-0.5">
                  Expected arrival at your delivery address:
                </p>
                <p className="font-medium text-[#4F6B57] mt-1 font-mono">
                  {formatShortDate(deliveryMin)} – {formatShortDate(deliveryMax)}
                </p>
              </div>
            </div>
          </div>

          {/* Ordered Artworks */}
          <div className="space-y-3">
            <h2 className="font-serif text-sm font-semibold uppercase tracking-wider text-[#1A1613]">
              Acquired Artwork Pieces
            </h2>
            <div className="divide-y divide-[#EDE6DA] border border-[#D9CDB8] rounded-sm bg-[#FBF8F3] p-4 space-y-3">
              {order.items.map((item) => (
                <div key={item.id} className="pt-3 first:pt-0 flex items-center justify-between text-xs">
                  <div className="space-y-1">
                    <p className="font-medium text-[#1A1613] text-sm">{item.titleSnapshot}</p>
                    <p className="text-[11px] text-[#8A8175]">
                      Dimensions: <span className="text-[#1A1613]">{item.sizeSnapshot}</span> | Framing:{' '}
                      <span className="text-[#1A1613]">{item.frameSnapshot}</span> | Quantity:{' '}
                      <span className="text-[#1A1613]">{item.quantity}</span>
                    </p>
                  </div>
                  <span className="font-medium font-mono text-[#1A1613]">
                    {formatPrice(item.subtotal)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Pricing Summary Breakdown */}
          <div className="border-t border-[#EDE6DA] pt-4 space-y-2 text-xs">
            <div className="flex justify-between text-[#5C554C]">
              <span>Artwork Subtotal</span>
              <span className="font-mono">{formatPrice(order.subtotal)}</span>
            </div>

            {order.discount > 0 && (
              <div className="flex justify-between text-[#4F6B57]">
                <span>Promotional Discount</span>
                <span className="font-mono">- {formatPrice(order.discount)}</span>
              </div>
            )}

            <div className="flex justify-between text-[#5C554C]">
              <span>Archival Insured Transit</span>
              <span className="font-mono">
                {order.shippingFee === 0 ? 'COMPLIMENTARY' : formatPrice(order.shippingFee)}
              </span>
            </div>

            <div className="flex justify-between text-[11px] text-[#8A8175]">
              <span>GST Included (12% Art HSN 9701)</span>
              <span className="font-mono">{formatPrice(order.tax)}</span>
            </div>

            <div className="border-t border-[#1A1613] pt-3 flex justify-between font-bold text-sm text-[#1A1613]">
              <span>Total Amount</span>
              <span className="text-base font-serif text-[#B58A3C]">{formatPrice(order.total)}</span>
            </div>
          </div>

          {/* Delivery Destination */}
          <div className="border-t border-[#EDE6DA] pt-4 space-y-1 text-xs">
            <div className="flex items-center gap-1.5 text-[#1A1613] font-semibold">
              <MapPin className="w-3.5 h-3.5 text-[#B58A3C]" />
              <span>Insured Shipping Address</span>
            </div>
            <p className="text-[#5C554C]">
              {addressData.customerName} (Ph: {addressData.customerPhone})
            </p>
            <p className="text-[#5C554C]">
              {addressData.addressLine1}
              {addressData.addressLine2 ? `, ${addressData.addressLine2}` : ''}
              {addressData.landmark ? `, Near ${addressData.landmark}` : ''}
            </p>
            <p className="text-[#5C554C]">
              {addressData.city}, {addressData.state} - {addressData.postalCode}
            </p>
          </div>
        </div>

        {/* Guest Buyer Account Creation Option */}
        {isGuestOrder && (
          <div className="p-6 bg-white border border-[#B58A3C] rounded-md shadow-xs space-y-4">
            <div className="flex items-start gap-3">
              <UserPlus className="w-5 h-5 text-[#B58A3C] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-serif text-base font-semibold text-[#1A1613]">
                  Create an Account to Track Your Artwork
                </h3>
                <p className="text-xs text-[#5C554C] mt-1 leading-relaxed">
                  You placed this order as a guest using <span className="font-medium text-[#1A1613]">{order.customerEmail}</span>.
                  Registering an account allows you to save your address, download official GST tax invoices, and request returns at any time.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Link
                href={`/account/register?email=${encodeURIComponent(order.customerEmail)}&name=${encodeURIComponent(
                  order.customerName
                )}`}
                className="btn-primary text-xs py-2 px-5 flex items-center gap-2"
              >
                <span>Set Password for {order.customerEmail}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}

        {/* Gallery Authenticity Guarantee Footer */}
        <div className="p-5 bg-[#EDE6DA]/60 border border-[#D9CDB8] rounded-md flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-6 h-6 text-[#B58A3C] shrink-0" />
            <div>
              <p className="font-semibold text-[#1A1613]">Temple Certificate of Authenticity</p>
              <p className="text-[#5C554C] text-[11px]">
                A signed and sealed provenance deed accompanies your shipment from Nathdwara, Rajasthan.
              </p>
            </div>
          </div>

          <Link
            href={PATHS.catalog()}
            className="btn-secondary text-xs py-2 px-4 shrink-0 hidden sm:inline-flex"
          >
            Explore More Artworks
          </Link>
        </div>
      </div>
    </div>
  );
}
