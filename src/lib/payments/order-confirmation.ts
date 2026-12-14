import prisma from '@/lib/prisma';
import { sendOrderConfirmationEmail } from '@/lib/email';

export interface ConfirmableOrder {
  orderNumber?: string | null;
  userId?: string | null;
  customerName?: string | null;
  customerEmail?: string | null;
  shippingAddress?: string | null;
  total?: number | null;
  items?: Array<{
    titleSnapshot: string;
    sizeSnapshot: string;
    frameSnapshot: string;
    quantity: number;
    priceSnapshot: number;
  }>;
}

/**
 * Performs post-confirmation cleanup (clearing the user's persisted cart and
 * dispatching the order confirmation email) once an online order transitions to PAID.
 */
export async function finalizeOnlineOrderConfirmation(
  order: ConfirmableOrder,
  options?: { swallowEmailErrors?: boolean }
): Promise<void> {
  if (order.userId) {
    await prisma.cartItem?.deleteMany?.({ where: { userId: order.userId } }).catch(() => {});
  }

  if (!order.orderNumber || !order.customerEmail || !Array.isArray(order.items)) {
    return;
  }

  let addressSnapshot: {
    addressLine1: string;
    city: string;
    state: string;
    postalCode: string;
  } = { addressLine1: '', city: '', state: '', postalCode: '' };

  if (order.shippingAddress) {
    try {
      addressSnapshot = JSON.parse(order.shippingAddress);
    } catch {
      // Use fallback empty
    }
  }

  try {
    await sendOrderConfirmationEmail({
      orderNumber: order.orderNumber,
      customerName: order.customerName || 'Patron',
      customerEmail: order.customerEmail,
      items: order.items.map((i) => ({
        title: i.titleSnapshot,
        size: i.sizeSnapshot,
        frame: i.frameSnapshot,
        quantity: i.quantity,
        price: i.priceSnapshot,
      })),
      total: order.total ?? 0,
      paymentMethod: 'Online Payment (Razorpay)',
      shippingAddress: addressSnapshot,
    });
  } catch (err) {
    if (options?.swallowEmailErrors) {
      console.error('Failed to send order confirmation email:', err);
      return;
    }
    throw err;
  }
}
