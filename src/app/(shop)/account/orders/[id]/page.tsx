import React from 'react';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { getServerAuthSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { formatPrice } from '@/lib/money';
import { PrintInvoiceButton } from '@/components/shop/PrintInvoiceButton';
import { generateTaxInvoiceForOrder, numberToWordsINR } from '@/lib/commerce/tax-invoice';
import { ArrowLeft, PackageCheck, ShieldCheck, MapPin } from 'lucide-react';

interface OrderDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function CustomerOrderDetailPage({ params }: OrderDetailPageProps) {
  const { id } = await params;
  const session = await getServerAuthSession();

  if (!session || !session.user) {
    redirect('/account/login');
  }

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: true,
      payments: true,
      statusHistory: { orderBy: { createdAt: 'desc' } },
    },
  });

  const isStaffOrOwner = session.user.role === 'OWNER' || session.user.role === 'STAFF';
  if (!order || (!isStaffOrOwner && order.userId !== session.user.id)) {
    notFound();
  }

  // Retrieve or generate tax invoice
  let invoice = await prisma.invoice.findFirst({
    where: { orderId: order.id },
  });
  if (!invoice) {
    try {
      invoice = await generateTaxInvoiceForOrder(order.id);
    } catch {
      // fallback
    }
  }

  let addressData = {
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    addressLine1: '',
    addressLine2: '',
    landmark: '',
    city: '',
    state: 'Rajasthan',
    postalCode: '',
  };

  try {
    const parsed = JSON.parse(order.shippingAddress);
    addressData = { ...addressData, ...parsed };
  } catch {
    // Keep defaults
  }

  const amountInWords = invoice?.amountInWords || numberToWordsINR(Math.round(order.total / 100));

  return (
    <div className="bg-[#FBF8F3] min-h-screen py-10 sm:py-16 text-[#1A1613]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Top Action Bar */}
        <div className="flex items-center justify-between no-print border-b border-[#D9CDB8] pb-4">
          <Link
            href="/account/orders"
            className="text-xs text-[#8A8175] hover:text-[#1A1613] flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to All Orders</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href={`/track-order?orderNumber=${encodeURIComponent(order.orderNumber)}`}
              className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
            >
              <PackageCheck className="w-3.5 h-3.5 text-[#B58A3C]" />
              <span>Track Courier</span>
            </Link>
            <PrintInvoiceButton />
          </div>
        </div>

        {/* Formal GST Tax Invoice Sheet */}
        <div className="p-8 sm:p-12 bg-white border border-[#D9CDB8] rounded-md space-y-8 shadow-xs print:border-none print:shadow-none print:p-0">
          {/* Gallery Invoice Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 border-b-2 border-[#1A1613] pb-6">
            <div>
              <span className="font-serif text-2xl sm:text-3xl font-bold tracking-wider text-[#1A1613] block">
                SHREENATH ART WORK
              </span>
              <p className="text-xs text-[#5C554C] mt-1">
                Opposite Temple Gate, Nathdwara, Rajsamand District, Rajasthan 313301
              </p>
              <p className="text-xs text-[#5C554C]">
                Concierge: +91 9079901405 | Email: shreenathartwork@gmail.com
              </p>
              <p className="text-xs font-mono font-semibold text-[#1A1613] mt-1.5">
                GSTIN: {invoice?.sellerGstin || '08AAAFS1234F1Z5'}
              </p>
              <span className="inline-block mt-1 text-[10px] bg-[#EDE6DA] text-[#1A1613] px-2 py-0.5 rounded-xs font-mono">
                State: Rajasthan (State Code: 08)
              </span>
            </div>

            <div className="sm:text-right space-y-1">
              <span className="text-xs uppercase tracking-widest text-[#B58A3C] block font-mono font-bold">
                Tax Invoice (Original for Recipient)
              </span>
              <p className="font-mono text-lg font-bold text-[#1A1613]">
                {invoice?.invoiceNumber || `SAW/2026-27/${order.orderNumber}`}
              </p>
              <p className="text-xs text-[#5C554C]">
                Invoice Date:{' '}
                {new Date(order.createdAt).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
              <p className="text-xs text-[#5C554C] font-mono">
                Order Ref: {order.orderNumber}
              </p>
              <p className="text-xs text-[#5C554C]">
                Payment: {order.paymentMethod} ({order.paymentStatus})
              </p>
            </div>
          </div>

          {/* Billed To & Shipped To Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 text-xs text-[#5C554C] border-b border-[#EDE6DA] pb-6">
            <div className="space-y-1">
              <p className="font-semibold text-xs text-[#1A1613] uppercase tracking-wider font-mono">
                Billed To (Collector):
              </p>
              <p className="font-medium text-[#1A1613] text-sm">{order.customerName}</p>
              <p>{order.customerEmail}</p>
              <p>Phone: +91 {order.customerPhone}</p>
              {invoice?.buyerGstin && (
                <p className="font-mono font-semibold text-[#1A1613] pt-1">
                  Buyer GSTIN: {invoice.buyerGstin}{' '}
                  {invoice.buyerBusinessName ? `(${invoice.buyerBusinessName})` : ''}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <p className="font-semibold text-xs text-[#1A1613] uppercase tracking-wider font-mono">
                Place of Supply & Delivery Address:
              </p>
              <p className="font-medium text-[#1A1613] text-sm">{addressData.customerName}</p>
              <p>{addressData.addressLine1}</p>
              {addressData.addressLine2 && <p>{addressData.addressLine2}</p>}
              {addressData.landmark && <p>Near {addressData.landmark}</p>}
              <p>
                {addressData.city}, {addressData.state} - {addressData.postalCode}
              </p>
              <p className="font-mono text-[#1A1613] pt-0.5">
                State: {addressData.state} (Place of Supply)
              </p>
            </div>
          </div>

          {/* Line Items Table with HSN 9701 */}
          <div className="border border-[#D9CDB8] overflow-hidden rounded-xs">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FBF8F3] text-[#1A1613] border-b border-[#D9CDB8] font-mono">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Description of Artwork</th>
                  <th className="py-2.5 px-3 font-semibold text-center">HSN</th>
                  <th className="py-2.5 px-3 font-semibold text-center">Size / Framing</th>
                  <th className="py-2.5 px-3 font-semibold text-center">Qty</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Taxable Value</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Total (Inc. GST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE6DA]">
                {order.items.map((i) => {
                  const taxable = Math.round(i.subtotal / 1.12);
                  return (
                    <tr key={i.id} className="text-[#5C554C]">
                      <td className="py-3 px-3 font-medium text-[#1A1613]">
                        {i.titleSnapshot}
                      </td>
                      <td className="py-3 px-3 text-center font-mono">9701</td>
                      <td className="py-3 px-3 text-center">
                        {i.sizeSnapshot} • {i.frameSnapshot}
                      </td>
                      <td className="py-3 px-3 text-center font-mono">{i.quantity}</td>
                      <td className="py-3 px-3 text-right font-mono">{formatPrice(taxable)}</td>
                      <td className="py-3 px-3 text-right font-medium text-[#1A1613] font-mono">
                        {formatPrice(i.subtotal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pricing Breakdown & GST Split */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-6 text-xs">
            {/* Amount In Words & Declaration */}
            <div className="flex-1 space-y-2">
              <p className="text-[#8A8175] uppercase text-[10px] tracking-wider font-mono">
                Total Amount in Words:
              </p>
              <p className="font-semibold text-sm text-[#1A1613] italic font-serif">
                {amountInWords}
              </p>

              <div className="pt-3 text-[11px] text-[#8A8175] space-y-1">
                <p className="font-semibold text-[#1A1613]">Declaration:</p>
                <p>
                  Certified that the artworks described herein are original hand-painted works of art, executed entirely by hand using traditional stone pigments in Nathdwara, Rajasthan.
                </p>
              </div>
            </div>

            {/* Calculations Box */}
            <div className="w-full sm:w-72 space-y-2 bg-[#FBF8F3] p-4 border border-[#D9CDB8] rounded-xs">
              <div className="flex justify-between text-[#5C554C]">
                <span>Gross Artwork Total:</span>
                <span className="font-mono">{formatPrice(order.subtotal)}</span>
              </div>

              {order.discount > 0 && (
                <div className="flex justify-between text-[#4F6B57]">
                  <span>Promotional Discount:</span>
                  <span className="font-mono">- {formatPrice(order.discount)}</span>
                </div>
              )}

              <div className="flex justify-between text-[#5C554C]">
                <span>Archival Insured Transit:</span>
                <span className="font-mono">
                  {order.shippingFee === 0 ? 'FREE' : formatPrice(order.shippingFee)}
                </span>
              </div>

              {/* Tax Breakup: Rajasthan intra-state CGST+SGST vs Interstate IGST */}
              <div className="border-t border-[#EDE6DA] pt-2 space-y-1 text-[11px] text-[#8A8175]">
                {invoice ? (
                  invoice.igst > 0 ? (
                    <div className="flex justify-between">
                      <span>IGST (12%):</span>
                      <span className="font-mono">{formatPrice(invoice.igst)}</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between">
                        <span>CGST (6%):</span>
                        <span className="font-mono">{formatPrice(invoice.cgst)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>SGST (6%):</span>
                        <span className="font-mono">{formatPrice(invoice.sgst)}</span>
                      </div>
                    </>
                  )
                ) : (
                  <div className="flex justify-between">
                    <span>GST (12% Included):</span>
                    <span className="font-mono">{formatPrice(order.tax)}</span>
                  </div>
                )}
              </div>

              <div className="border-t-2 border-[#1A1613] pt-2 flex justify-between font-bold text-sm text-[#1A1613]">
                <span>Total Invoice Value:</span>
                <span className="font-serif text-[#B58A3C]">{formatPrice(order.total)}</span>
              </div>
            </div>
          </div>

          {/* Footer Gallery Signature Seal */}
          <div className="border-t border-[#D9CDB8] pt-6 flex flex-col sm:flex-row justify-between items-end gap-4 text-xs text-[#8A8175]">
            <div className="space-y-1">
              <p className="font-semibold text-[#1A1613]">Shreenath Art Work Haveli Studio</p>
              <p>Opposite Temple Gate, Nathdwara, Rajasthan 313301</p>
              <p>Authorized Signature & Gallery Curator Seal</p>
            </div>

            <div className="text-right">
              <div className="w-36 h-12 border-b border-[#1A1613] mb-1" />
              <span className="font-mono text-[10px] text-[#8A8175]">
                For SHREENATH ART WORK
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
