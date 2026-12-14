import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getServerAuthSession } from '@/lib/auth';
import { checkoutAddressSchema, checkoutItemsSchema } from '@/lib/validators';
import { calculateOrderTotals, calculateCouponDiscount } from '@/lib/money';
import * as paymentsModule from '@/lib/payments';
import { cleanEnvValue, getRazorpayCredentials, isRazorpayTestKey } from '@/lib/payments/config';
import { generateOrderNumber, isOrderNumberUniqueError } from '@/lib/payments/order-number';
import * as reservationModule from '@/lib/payments/reservation';
import { checkRateLimit } from '@/lib/rate-limit';
import { resolveClientIp } from '@/lib/request-ip';
import { isPrismaMalformedIdError } from '@/lib/prisma-errors';
import { sendOrderConfirmationEmail } from '@/lib/email';
import { finalizeOnlineOrderConfirmation } from '@/lib/payments/order-confirmation';
import { logActivityEvent } from '@/lib/events';

type ResolvedPaymentMode = 'razorpay' | 'simulated';

function resolvePaymentMode(): ResolvedPaymentMode {
  if (Object.prototype.hasOwnProperty.call(paymentsModule, 'getPaymentMode')) {
    const maybeGetPaymentMode = (paymentsModule as { getPaymentMode?: () => ResolvedPaymentMode })
      .getPaymentMode;
    if (typeof maybeGetPaymentMode === 'function') {
      return maybeGetPaymentMode();
    }
  }

  const rawMode = cleanEnvValue(process.env.PAYMENT_MODE).toLowerCase();
  const { keyId, keySecret } = getRazorpayCredentials();
  const allowSimulated = cleanEnvValue(process.env.ALLOW_SIMULATED_PAYMENTS).toLowerCase() === 'true';

  if (rawMode === 'razorpay') {
    return 'razorpay';
  }
  if (process.env.NODE_ENV === 'production') {
    if (rawMode === 'simulated' && allowSimulated) {
      return 'simulated';
    }
    if ((!rawMode || rawMode === 'simulated') && keyId && keySecret) {
      return 'razorpay';
    }
    throw new Error(
      'PAYMENT_MODE must be set to "razorpay" in production (unless ALLOW_SIMULATED_PAYMENTS=true).'
    );
  }
  if (!rawMode) {
    if (keyId && keySecret) {
      return 'razorpay';
    }
    return 'simulated';
  }
  if (rawMode === 'simulated') {
    return 'simulated';
  }
  throw new Error(`Invalid PAYMENT_MODE "${process.env.PAYMENT_MODE}". Expected "razorpay" or "simulated".`);
}

class CheckoutConflictError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function haveMatchingQuantities(
  existingItems: Array<{ variantId: string; quantity: number }>,
  requestedQuantities: Map<string, number>
): boolean {
  const existingMap = new Map<string, number>();
  for (const item of existingItems) {
    existingMap.set(item.variantId, (existingMap.get(item.variantId) || 0) + item.quantity);
  }
  if (existingMap.size !== requestedQuantities.size) return false;
  for (const [variantId, qty] of requestedQuantities.entries()) {
    if (existingMap.get(variantId) !== qty) return false;
  }
  return true;
}

async function upsertUserDefaultAddress(
  tx: {
    address: typeof prisma.address;
  },
  userId: string,
  shippingInfo: {
    customerName: string;
    customerPhone: string;
    addressLine1: string;
    addressLine2?: string | null;
    landmark?: string | null;
    city: string;
    state: string;
    postalCode: string;
  }
) {
  const existingAddr = await tx.address.findFirst({
    where: {
      userId,
      addressLine1: shippingInfo.addressLine1,
      postalCode: shippingInfo.postalCode,
    },
  });
  if (!existingAddr) {
    const userAddressCount = await tx.address.count({ where: { userId } });
    await tx.address.create({
      data: {
        userId,
        name: shippingInfo.customerName,
        phone: shippingInfo.customerPhone,
        addressLine1: shippingInfo.addressLine1,
        addressLine2: shippingInfo.addressLine2 || null,
        landmark: shippingInfo.landmark || null,
        city: shippingInfo.city,
        state: shippingInfo.state,
        postalCode: shippingInfo.postalCode,
        isDefault: userAddressCount === 0,
      },
    });
  }
}

async function rollbackCreatedOrder(
  order: {
    id: string;
    items: Array<{ variantId: string; quantity: number }>;
    couponRedemptions?: Array<{ couponId: string }>;
  },
  note: string
) {
  await prisma.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: {
        id: order.id,
        paymentStatus: 'CREATED',
        status: { not: 'CANCELLED' },
      },
      data: { status: 'CANCELLED', paymentStatus: 'FAILED' },
    });
    if (claimed.count === 0) return;

    await reservationModule.releaseOrderReservation(tx, order);

    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        status: 'CANCELLED',
        note,
        changedBy: 'GATEWAY',
      },
    });
  });
}

export async function POST(req: Request) {
  try {
    const ip = resolveClientIp(req);
    const rateCheck = await checkRateLimit(`checkout:${ip}`, 10, 60);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: 'Too many checkout requests. Please try again in a minute.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }
    const { items, address } = body as { items?: unknown; address?: unknown };

    const itemsParsed = checkoutItemsSchema.safeParse(items);
    if (!itemsParsed.success) {
      return NextResponse.json(
        { error: itemsParsed.error.issues[0]?.message || 'Cart contains invalid items or quantities' },
        { status: 400 }
      );
    }
    const validatedItems = itemsParsed.data;

    const addressParsed = checkoutAddressSchema.safeParse(address);
    if (!addressParsed.success) {
      return NextResponse.json(
        { error: addressParsed.error.issues[0]?.message || 'Invalid address details' },
        { status: 400 }
      );
    }

    const shippingInfo = addressParsed.data;
    const session = await getServerAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Please sign in or create an account to place an order.' },
        { status: 401 }
      );
    }
    const userId = session.user.id;

    // Load site settings
    const settings = await prisma.siteSettings.findFirst();

    const freeShippingThreshold = 0;
    const standardShippingCharge = settings?.standardShippingCharge ?? 19900;
    const gstEnabled = settings?.gstEnabled ?? true;
    const gstRatePercent = settings?.gstRatePercent ?? 12;
    const codEnabled = settings?.codEnabled ?? true;

    if (shippingInfo.paymentMethod === 'COD' && !codEnabled) {
      return NextResponse.json(
        { error: 'Cash on delivery is currently not available.' },
        { status: 400 }
      );
    }

    let paymentProvider: ReturnType<typeof paymentsModule.getPaymentProvider> | null = null;
    let resolvedMode: ResolvedPaymentMode = 'simulated';
    let razorpayKeyId = '';

    if (shippingInfo.paymentMethod === 'ONLINE') {
      try {
        resolvedMode = resolvePaymentMode();
        paymentProvider = paymentsModule.getPaymentProvider();
        if (resolvedMode === 'razorpay') {
          razorpayKeyId = getRazorpayCredentials().keyId;
          if (!razorpayKeyId) {
            throw new Error('RAZORPAY_KEY_ID is not configured.');
          }
        }
      } catch (configError) {
        console.error('Payment provider configuration error:', configError);
        return NextResponse.json(
          { error: 'Online payment gateway is currently unavailable. Please try again later.' },
          { status: 503 }
        );
      }
    }

    // Aggregate requested quantities by variantId to handle multiple or duplicate items safely
    const aggregatedQuantities = new Map<string, number>();
    for (const item of validatedItems) {
      aggregatedQuantities.set(
        item.variantId,
        (aggregatedQuantities.get(item.variantId) || 0) + item.quantity
      );
    }

    // Release expired unpaid ONLINE reservations before checking available stock
    if (
      Object.prototype.hasOwnProperty.call(reservationModule, 'releaseExpiredOrderReservations') &&
      typeof reservationModule.releaseExpiredOrderReservations === 'function' &&
      typeof prisma.order?.findMany === 'function'
    ) {
      try {
        await reservationModule.releaseExpiredOrderReservations(prisma);
      } catch (cleanupError) {
        console.error('Failed to release expired order reservations:', cleanupError);
      }
    }

    // Check if this user already has unpaid CREATED online orders to keep Order ID consistent on retry
    const pendingQuery = {
      where: {
        userId,
        paymentMethod: 'ONLINE' as const,
        paymentStatus: 'CREATED' as const,
        status: 'PLACED' as const,
      },
      orderBy: { createdAt: 'desc' as const },
      include: {
        items: { select: { variantId: true, quantity: true } },
        payments: {
          where: { status: 'CREATED' as const },
          orderBy: { createdAt: 'desc' as const },
        },
        couponRedemptions: { select: { couponId: true } },
      },
    };
    const firstPending = prisma.order.findFirst
      ? await prisma.order.findFirst(pendingQuery)
      : undefined;
    const pendingOrdersRaw = firstPending
      ? prisma.order.findMany
        ? await prisma.order.findMany(pendingQuery)
        : [firstPending]
      : [];

    const existingPendingOrder = pendingOrdersRaw[0];
    const extraPendingOrders = pendingOrdersRaw.slice(1);

    const heldByPendingOrder = new Map<string, number>();
    for (const pending of pendingOrdersRaw) {
      for (const item of pending.items) {
        heldByPendingOrder.set(
          item.variantId,
          (heldByPendingOrder.get(item.variantId) || 0) + item.quantity
        );
      }
    }

    // Verify all products and variants from database directly
    const variantIds = Array.from(aggregatedQuantities.keys());
    const dbVariants = await prisma.productVariant.findMany({
      where: { id: { in: variantIds } },
      include: { product: true },
    });

    const variantMap = new Map(dbVariants.map((v) => [v.id, v]));

    // Check stock availability and active product status against aggregated quantities
    for (const [variantId, totalQty] of aggregatedQuantities.entries()) {
      const v = variantMap.get(variantId);
      if (!v) {
        return NextResponse.json(
          { error: 'One or more items in your cart is no longer available.' },
          { status: 400 }
        );
      }
      if (v.product.status !== 'ACTIVE') {
        return NextResponse.json(
          { error: `"${v.product.title}" is currently not available for purchase.` },
          { status: 400 }
        );
      }
      const availableStock = v.stock + (heldByPendingOrder.get(variantId) ?? 0);
      if (availableStock < totalQty) {
        return NextResponse.json(
          {
            error: `Insufficient stock for "${v.product.title}" (${v.size}, ${v.frame}). Only ${availableStock} remaining.`,
          },
          { status: 400 }
        );
      }
    }

    // Compute subtotal from DB prices and verify product/variant alignment
    let subtotal = 0;
    const orderItemsData: Array<{
      productId: string;
      variantId: string;
      titleSnapshot: string;
      sizeSnapshot: string;
      frameSnapshot: string;
      priceSnapshot: number;
      quantity: number;
      subtotal: number;
    }> = [];
    for (const item of validatedItems) {
      const v = variantMap.get(item.variantId)!;
      if (v.productId !== item.productId) {
        return NextResponse.json(
          { error: 'Cart item product does not match the selected variant.' },
          { status: 400 }
        );
      }
      const lineTotal = v.price * item.quantity;
      subtotal += lineTotal;
      orderItemsData.push({
        productId: v.productId,
        variantId: v.id,
        titleSnapshot: v.product.title,
        sizeSnapshot: v.size,
        frameSnapshot: v.frame,
        priceSnapshot: v.price,
        quantity: item.quantity,
        subtotal: lineTotal,
      });
    }

    // Validate coupon if applied
    let discount = 0;
    let couponRecord: { id: string; code: string; usageLimit: number | null } | null = null;

    if (shippingInfo.couponCode) {
      const coupon = await prisma.coupon.findUnique({
        where: { code: shippingInfo.couponCode.toUpperCase() },
      });

      const heldCouponCount = pendingOrdersRaw.reduce(
        (count, pending) =>
          count + (pending.couponRedemptions?.some((r) => r.couponId === coupon?.id) ? 1 : 0),
        0
      );
      const effectiveUsageCount = coupon ? Math.max(0, coupon.usageCount - heldCouponCount) : 0;

      if (
        !coupon ||
        !coupon.isActive ||
        (coupon.expiresAt && new Date() > coupon.expiresAt) ||
        (coupon.usageLimit && effectiveUsageCount >= coupon.usageLimit) ||
        subtotal < coupon.minOrderValue
      ) {
        return NextResponse.json(
          { error: `Coupon "${shippingInfo.couponCode}" is invalid, expired, or minimum cart value is not met.` },
          { status: 400 }
        );
      }

      discount = calculateCouponDiscount(coupon, subtotal);
      couponRecord = { id: coupon.id, code: coupon.code, usageLimit: coupon.usageLimit };
    }

    // Calculate totals
    const totals = calculateOrderTotals({
      subtotal,
      discount,
      freeShippingThreshold,
      standardShippingCharge,
      gstEnabled,
      gstRatePercent,
    });

    const isSimulated = resolvedMode === 'simulated';
    const { keyId: credsKeyId, keySecret: razorpayKeySecret } = getRazorpayCredentials();
    if (!razorpayKeyId && credsKeyId) {
      razorpayKeyId = credsKeyId;
    }

    if (shippingInfo.paymentMethod === 'ONLINE' && !isSimulated) {
      if (!razorpayKeyId || !razorpayKeySecret) {
        return NextResponse.json(
          {
            error:
              'Razorpay payment gateway is not configured. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
          },
          { status: 503 }
        );
      }

      if (totals.total > 0 && totals.total < 100) {
        return NextResponse.json(
          { error: 'Online payment requires a minimum payable amount of Rs 1.' },
          { status: 400 }
        );
      }
    }

    const shippingAddressJson = JSON.stringify({
      customerName: shippingInfo.customerName,
      customerPhone: shippingInfo.customerPhone,
      addressLine1: shippingInfo.addressLine1,
      addressLine2: shippingInfo.addressLine2 || '',
      landmark: shippingInfo.landmark || '',
      city: shippingInfo.city,
      state: shippingInfo.state,
      postalCode: shippingInfo.postalCode,
    });

    // Reuse existing pending CREATED online order if cart, coupon, total, and provider match
    const existingPendingCouponId = existingPendingOrder?.couponRedemptions?.[0]?.couponId ?? null;
    const requestedCouponId = couponRecord?.id ?? null;
    const existingReusablePayment =
      shippingInfo.paymentMethod === 'ONLINE'
        ? existingPendingOrder?.payments?.find(
            (p) => p.provider === resolvedMode && Boolean(p.providerOrderId)
          )
        : undefined;

    if (
      existingPendingOrder &&
      extraPendingOrders.length === 0 &&
      existingReusablePayment?.providerOrderId &&
      shippingInfo.paymentMethod === 'ONLINE' &&
      existingPendingOrder.total === totals.total &&
      existingPendingCouponId === requestedCouponId &&
      haveMatchingQuantities(existingPendingOrder.items, aggregatedQuantities)
    ) {
      const reused = await prisma.$transaction(async (tx) => {
        const claimed = await tx.order.updateMany({
          where: {
            id: existingPendingOrder.id,
            paymentStatus: 'CREATED',
            status: 'PLACED',
          },
          data: {
            customerName: shippingInfo.customerName,
            customerEmail: shippingInfo.customerEmail.toLowerCase().trim(),
            customerPhone: shippingInfo.customerPhone,
            shippingAddress: shippingAddressJson,
            orderNotes: shippingInfo.orderNotes || null,
          },
        });
        if (claimed.count === 0) return false;
        await upsertUserDefaultAddress(tx, userId, shippingInfo);
        return true;
      });

      if (reused) {
        return NextResponse.json({
          success: true,
          orderId: existingPendingOrder.id,
          orderNumber: existingPendingOrder.orderNumber,
          providerOrderId: existingReusablePayment.providerOrderId,
          amount: existingReusablePayment.amount,
          currency: 'INR',
          paymentMethod: 'ONLINE',
          isSimulated,
          isTestMode: !isSimulated && isRazorpayTestKey(razorpayKeyId),
          keyId: isSimulated ? 'rzp_simulated_key' : razorpayKeyId,
        });
      }

      const latestPending = await prisma.order.findUnique?.({
        where: { id: existingPendingOrder.id },
        select: { paymentStatus: true, status: true },
      });
      if (latestPending?.paymentStatus === 'PAID' && latestPending.status !== 'CANCELLED') {
        return NextResponse.json(
          { error: 'Payment for this order has already been completed. Please check My Orders.' },
          { status: 409 }
        );
      }
    }

    // Execute in a database transaction with collision retry on orderNumber
    const MAX_ORDER_NUMBER_ATTEMPTS = 5;
    let wasReusedOrder = false;
    let result!: {
      id: string;
      orderNumber: string;
      customerName: string;
      customerEmail: string;
      total: number;
      items: Array<{ variantId: string; quantity: number }>;
      couponRedemptions: Array<{ couponId: string }>;
    };

    for (let attempt = 0; attempt < MAX_ORDER_NUMBER_ATTEMPTS; attempt++) {
      let orderNumber = generateOrderNumber();
      let reusedThisAttempt = false;

      try {
        result = await prisma.$transaction(async (tx) => {
          // Release any duplicate legacy CREATED orders beyond the primary one
          for (const extraOrder of extraPendingOrders) {
            const claimedExtra = await tx.order.updateMany({
              where: {
                id: extraOrder.id,
                paymentStatus: 'CREATED',
                status: 'PLACED',
              },
              data: { status: 'CANCELLED', paymentStatus: 'CANCELLED' },
            });
            if (claimedExtra.count === 1) {
              await reservationModule.releaseOrderReservation(tx, extraOrder);
              await tx.payment.updateMany({
                where: { orderId: extraOrder.id, status: 'CREATED' },
                data: {
                  status: 'CANCELLED',
                  failureReason: 'Superseded by active checkout session',
                },
              });
              await tx.orderStatusHistory.create({
                data: {
                  orderId: extraOrder.id,
                  status: 'CANCELLED',
                  note: 'Superseded by active checkout session',
                  changedBy: 'SYSTEM',
                },
              });
            }
          }

          let reusableOrderId: string | null = null;
          if (existingPendingOrder) {
            const claimedPending = await tx.order.updateMany({
              where: {
                id: existingPendingOrder.id,
                paymentStatus: 'CREATED',
                status: 'PLACED',
              },
              data: { updatedAt: new Date() },
            });
            if (claimedPending.count === 1) {
              await reservationModule.releaseOrderReservation(tx, existingPendingOrder);
              await tx.orderItem.deleteMany({ where: { orderId: existingPendingOrder.id } });
              await tx.payment.updateMany({
                where: { orderId: existingPendingOrder.id, status: 'CREATED' },
                data: {
                  status: 'CANCELLED',
                  failureReason: 'Replaced by updated checkout details',
                },
              });
              reusableOrderId = existingPendingOrder.id;
              orderNumber = existingPendingOrder.orderNumber;
              reusedThisAttempt = true;
            }
          }

          // 1. Decrement stock atomically with gte guard using aggregated quantities
          for (const [variantId, totalQty] of aggregatedQuantities.entries()) {
            const updateRes = await tx.productVariant.updateMany({
              where: {
                id: variantId,
                stock: { gte: totalQty },
              },
              data: {
                stock: { decrement: totalQty },
              },
            });
            if (updateRes.count === 0) {
              throw new CheckoutConflictError(
                409,
                'One or more items went out of stock during checkout. Please review your cart.'
              );
            }
          }

          // 2. Increment coupon usage atomically if used
          if (couponRecord) {
            const couponClaim = await tx.coupon.updateMany({
              where: {
                id: couponRecord.id,
                isActive: true,
                ...(couponRecord.usageLimit != null ? { usageCount: { lt: couponRecord.usageLimit } } : {}),
              },
              data: { usageCount: { increment: 1 } },
            });
            if (couponClaim.count === 0) {
              throw new CheckoutConflictError(
                409,
                `Coupon "${couponRecord.code}" is no longer available or has reached its usage limit.`
              );
            }
          }

          const orderMutationData = {
            customerName: shippingInfo.customerName,
            customerEmail: shippingInfo.customerEmail.toLowerCase().trim(),
            customerPhone: shippingInfo.customerPhone,
            shippingAddress: shippingAddressJson,
            orderNotes: shippingInfo.orderNotes || null,
            subtotal: totals.subtotal,
            discount: totals.discount,
            shippingFee: totals.shippingFee,
            tax: totals.tax,
            total: totals.total,
            status: 'PLACED' as const,
            paymentMethod: shippingInfo.paymentMethod,
            paymentStatus: (shippingInfo.paymentMethod === 'COD' ? 'PENDING' : 'CREATED') as
              | 'PENDING'
              | 'CREATED',
            items: {
              create: orderItemsData,
            },
            statusHistory: {
              create: {
                status: 'PLACED' as const,
                note: reusableOrderId
                  ? `Checkout details updated via ${shippingInfo.paymentMethod}`
                  : `Order placed via ${shippingInfo.paymentMethod}`,
                changedBy: 'CUSTOMER',
              },
            },
            ...(couponRecord
              ? {
                  couponRedemptions: {
                    create: {
                      couponId: couponRecord.id,
                      userId,
                      discountAmount: totals.discount,
                    },
                  },
                }
              : {}),
          };

          // 3. Update existing pending order (keeping Order ID consistent) or create a new Order
          const savedOrder = reusableOrderId
            ? await tx.order.update({
                where: { id: reusableOrderId },
                data: orderMutationData,
                include: {
                  items: { select: { variantId: true, quantity: true } },
                  couponRedemptions: { select: { couponId: true } },
                },
              })
            : await tx.order.create({
                data: {
                  orderNumber,
                  userId,
                  ...orderMutationData,
                },
                include: {
                  items: { select: { variantId: true, quantity: true } },
                  couponRedemptions: { select: { couponId: true } },
                },
              });

          // 4. Save address to Address model if authenticated user
          if (userId) {
            await upsertUserDefaultAddress(tx, userId, shippingInfo);
          }

          return savedOrder;
        });

        wasReusedOrder = reusedThisAttempt;
        break;
      } catch (txError) {
        if (isOrderNumberUniqueError(txError) && attempt < MAX_ORDER_NUMBER_ATTEMPTS - 1) {
          continue;
        }
        throw txError;
      }
    }

    if (!wasReusedOrder) {
      await logActivityEvent({
        eventType: 'ORDER_PLACED',
        userId: userId || undefined,
        metadata: { orderNumber: result.orderNumber, total: totals.total, method: shippingInfo.paymentMethod },
      });
    }

    // Handle COD order
    if (shippingInfo.paymentMethod === 'COD') {
      await prisma.cartItem?.deleteMany?.({ where: { userId } }).catch(() => {});

      // Dispatches confirmation email
      await sendOrderConfirmationEmail({
        orderNumber: result.orderNumber,
        customerName: result.customerName,
        customerEmail: result.customerEmail,
        items: orderItemsData.map((i) => ({
          title: i.titleSnapshot,
          size: i.sizeSnapshot,
          frame: i.frameSnapshot,
          quantity: i.quantity,
          price: i.priceSnapshot,
        })),
        total: result.total,
        paymentMethod: 'Cash on Delivery',
        shippingAddress: {
          addressLine1: shippingInfo.addressLine1,
          city: shippingInfo.city,
          state: shippingInfo.state,
          postalCode: shippingInfo.postalCode,
        },
      });

      return NextResponse.json({
        success: true,
        orderId: result.id,
        orderNumber: result.orderNumber,
        paymentMethod: 'COD',
      });
    }

    // Handle 100%-discounted online orders (total === 0) without calling payment gateway
    if (result.total === 0) {
      await prisma.$transaction(async (tx) => {
        await tx.order.updateMany({
          where: {
            id: result.id,
            paymentStatus: 'CREATED',
            status: { not: 'CANCELLED' },
          },
          data: {
            paymentStatus: 'PAID',
            status: 'CONFIRMED',
          },
        });

        await tx.payment.create({
          data: {
            orderId: result.id,
            provider: resolvedMode,
            amount: 0,
            status: 'PAID',
            method: 'COUPON_100',
          },
        });

        await tx.orderStatusHistory.create({
          data: {
            orderId: result.id,
            status: 'CONFIRMED',
            note: '100% discount applied; order confirmed without gateway charge.',
            changedBy: 'SYSTEM',
          },
        });
      });

      await finalizeOnlineOrderConfirmation({
        orderNumber: result.orderNumber,
        userId,
        customerName: result.customerName,
        customerEmail: result.customerEmail,
        shippingAddress: shippingAddressJson,
        total: result.total,
        items: orderItemsData,
      });

      return NextResponse.json({
        success: true,
        orderId: result.id,
        orderNumber: result.orderNumber,
        paymentMethod: 'ONLINE',
        zeroTotalConfirmed: true,
      });
    }

    // Handle Online Payment (Razorpay Simulator or Real Razorpay)
    let paymentOrder;
    try {
      paymentOrder = await paymentProvider!.createOrder(result.total, 'INR', result.orderNumber);
    } catch (providerError) {
      console.error('Payment gateway order creation failed, rolling back reserved stock:', providerError);
      await rollbackCreatedOrder(
        result,
        'Payment gateway initialization failed; stock and coupon reservation released.'
      ).catch((rollbackErr) => {
        console.error('Rollback after gateway order creation failure failed:', rollbackErr);
      });

      return NextResponse.json(
        { error: 'Payment gateway initialization failed. Your reserved items have been restored. Please try again.' },
        { status: 502 }
      );
    }

    // Save payment intent in DB; rollback reserved stock if persistence fails
    try {
      await prisma.payment.create({
        data: {
          orderId: result.id,
          provider: resolvedMode,
          providerOrderId: paymentOrder.providerOrderId,
          amount: result.total,
          status: 'CREATED',
          method: 'ONLINE',
        },
      });
    } catch (paymentPersistError) {
      console.error('Failed to persist payment intent, rolling back reserved stock:', paymentPersistError);
      await rollbackCreatedOrder(
        result,
        'Payment intent persistence failed; stock and coupon reservation released.'
      ).catch((rollbackErr) => {
        console.error('Rollback after payment persistence failure failed:', rollbackErr);
      });
      throw paymentPersistError;
    }

    return NextResponse.json({
      success: true,
      orderId: result.id,
      orderNumber: result.orderNumber,
      providerOrderId: paymentOrder.providerOrderId,
      amount: paymentOrder.amount,
      currency: paymentOrder.currency,
      paymentMethod: 'ONLINE',
      isSimulated,
      isTestMode: !isSimulated && isRazorpayTestKey(razorpayKeyId),
      keyId: isSimulated ? 'rzp_simulated_key' : razorpayKeyId,
    });
  } catch (error) {
    if (error instanceof CheckoutConflictError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (isPrismaMalformedIdError(error)) {
      return NextResponse.json({ error: 'Invalid product or variant ID format' }, { status: 400 });
    }
    console.error('Order creation error:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred while placing your order. Please try again.' },
      { status: 500 }
    );
  }
}

