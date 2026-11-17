import { NextRequest, NextResponse } from 'next/server';
import { getServerAuthSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { generateTaxInvoiceForOrder } from '@/lib/commerce/tax-invoice';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const token = searchParams.get('token');

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
        payments: true,
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Auth check: Staff/Owner, Or order owner, Or valid guest token
    const session = await getServerAuthSession();
    const isStaffOrOwner = session?.user?.role === 'OWNER' || session?.user?.role === 'STAFF';
    const isOrderBuyer = session?.user?.id && session.user.id === order.userId;
    const isGuestAuthorized = token && token === order.guestAccessToken;

    if (!isStaffOrOwner && !isOrderBuyer && !isGuestAuthorized) {
      return NextResponse.json({ error: 'Unauthorized to view this invoice' }, { status: 403 });
    }

    // Ensure invoice exists
    let invoice = await prisma.invoice.findFirst({
      where: { orderId: order.id },
    });

    if (!invoice) {
      invoice = await generateTaxInvoiceForOrder(order.id);
    }

    return NextResponse.json({
      success: true,
      invoice,
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        paymentStatus: order.paymentStatus,
        paymentMethod: order.paymentMethod,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerPhone: order.customerPhone,
        shippingAddress: order.shippingAddress,
        items: order.items,
        subtotal: order.subtotal,
        discount: order.discount,
        shippingFee: order.shippingFee,
        tax: order.tax,
        total: order.total,
        createdAt: order.createdAt,
      },
    });
  } catch (error) {
    console.error('Invoice fetch error:', error);
    return NextResponse.json({ error: 'Failed to retrieve invoice' }, { status: 500 });
  }
}
