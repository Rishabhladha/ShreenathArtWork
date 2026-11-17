import { NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { getServerAuthSession } from '@/lib/auth';
import { checkoutAddressSchema, checkoutItemsSchema } from '@/lib/validators';
import { calculateCartPricing } from '@/lib/commerce/pricing';
import { reserveStockForOrder, InsufficientStockError } from '@/lib/commerce/stock-reservation';
import { markOrderPaid } from '@/lib/commerce/payment-completion';
import { getPaymentProvider } from '@/lib/payments';
import { checkRateLimit } from '@/lib/rate-limit';
import { logActivityEvent } from '@/lib/events';
import { OrderStatus, PaymentStatus } from '@prisma/client';

export async function POST(req: Request) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
    const rateCheck = checkRateLimit(`checkout:${ip}`, 15, 60);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: 'Too many checkout attempts. Please wait a minute before trying again.' },
        { status: 429 }
      );
    }

    const body = await req.json();
    const { items, address, idempotencyKey } = body as {
      items: unknown;
      address: unknown;
      idempotencyKey?: string;
    };

    // Check idempotency if client passed an idempotency key
    if (idempotencyKey) {
      const existingKey = await prisma.idempotencyKey.findUnique({
        where: { key: idempotencyKey },
      });
      if (existingKey && existingKey.response) {
        return NextResponse.json(JSON.parse(existingKey.response));
      }
    }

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
        { error: addressParsed.error.issues[0]?.message || 'Invalid delivery details' },
        { status: 400 }
      );
    }
    const shippingInfo = addressParsed.data;

    // Load site settings
    const settings = await prisma.siteSettings.findFirst();

    // Check account requirement setting (default: guest checkout allowed)
    const session = await getServerAuthSession();
    const requireAccount = settings?.requireAccountForCheckout ?? false;
    if (requireAccount && !session?.user?.id) {
      return NextResponse.json(
        { error: 'Please sign in or create an account to complete your purchase.' },
        { status: 401 }
      );
    }
    const userId = session?.user?.id || null;

    // Pricing & Shipping Settings
    const freeShippingThreshold = settings?.freeShippingThreshold ?? 500000;
    const standardShippingCharge = settings?.standardShippingCharge ?? 25000;
    const gstEnabled = settings?.gstEnabled ?? true;
    const gstRatePercent = settings?.gstRatePercent ?? 12;
    const gstInclusive = settings?.gstInclusive ?? true;
    const codEnabled = settings?.codEnabled ?? true;
    const codMaxAmount = settings?.codMaxAmount ?? 2500000; // ₹25,000 max cap

    if (shippingInfo.paymentMethod === 'COD' && !codEnabled) {
      return NextResponse.json(
        { error: 'Cash on Delivery is currently disabled by gallery administration.' },
        { status: 400 }
      );
    }

    // Aggregate requested quantities by variantId
    const aggregatedQuantities = new Map<string, number>();
    for (const item of validatedItems) {
      aggregatedQuantities.set(
        item.variantId,
        (aggregatedQuantities.get(item.variantId) || 0) + item.quantity
      );
    }

    // Verify all products and variants from database directly
    const variantIds = Array.from(aggregatedQuantities.keys());
    const dbVariants = await prisma.productVariant.findMany({
      where: { id: { in: variantIds } },
      include: { product: true },
    });

    const variantMap = new Map(dbVariants.map((v) => [v.id, v]));

    // Check available stock (stock - reserved)
    for (const [variantId, totalQty] of aggregatedQuantities.entries()) {
      const v = variantMap.get(variantId);
      if (!v) {
        return NextResponse.json(
          { error: 'One or more items in your cart is no longer available in the workshop.' },
          { status: 400 }
        );
      }
      if (v.product.status !== 'ACTIVE') {
        return NextResponse.json(
          { error: `"${v.product.title}" is currently not active for purchase.` },
          { status: 400 }
        );
      }
      const available = v.stock - (v.reserved || 0);
      if (available < totalQty) {
        return NextResponse.json(
          {
            error: `Insufficient stock for "${v.product.title}" (${v.size}, ${v.frame}). Only ${Math.max(
              0,
              available
            )} piece(s) available right now.`,
          },
          { status: 400 }
        );
      }
    }

    // Build line items snapshots with server authoritative prices
    const pricingItems = validatedItems.map((item) => {
      const v = variantMap.get(item.variantId)!;
      return {
        variantId: item.variantId,
        unitPrice: v.price,
        quantity: item.quantity,
      };
    });

    // Validate coupon if applied
    let couponRecord: { id: string; code: string } | null = null;
    let couponPricingObj = null;

    if (shippingInfo.couponCode && shippingInfo.couponCode.trim()) {
      const cleanCode = shippingInfo.couponCode.trim().toUpperCase();
      const coupon = await prisma.coupon.findUnique({
        where: { code: cleanCode },
      });

      const rawSubtotal = pricingItems.reduce((acc, i) => acc + i.unitPrice * i.quantity, 0);

      if (
        !coupon ||
        !coupon.isActive ||
        (coupon.expiresAt && coupon.expiresAt < new Date()) ||
        (coupon.usageLimit && coupon.usageCount >= coupon.usageLimit) ||
        rawSubtotal < coupon.minOrderValue
      ) {
        return NextResponse.json(
          { error: `Coupon "${cleanCode}" is invalid, expired, or minimum cart spend was not met.` },
          { status: 400 }
        );
      }

      couponRecord = { id: coupon.id, code: coupon.code };
      couponPricingObj = {
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        minOrderValue: coupon.minOrderValue,
        maxDiscount: coupon.maxDiscount,
      };
    }

    // Authoritative Server-side Pricing Calculation
    const pricingResult = calculateCartPricing({
      items: pricingItems,
      coupon: couponPricingObj,
      freeShippingThreshold,
      standardShippingCharge,
      gstEnabled,
      gstRatePercent,
      gstInclusive,
      buyerState: shippingInfo.state,
      studioState: settings?.studioState || 'Rajasthan',
    });

    // Validate COD cap
    if (shippingInfo.paymentMethod === 'COD' && pricingResult.total > codMaxAmount) {
      return NextResponse.json(
        {
          error: `Cash on Delivery is limited to orders up to ₹${(codMaxAmount / 100).toLocaleString(
            'en-IN'
          )}. For high-value sacred artwork (totaling ₹${(
            pricingResult.total / 100
          ).toLocaleString('en-IN')}), please choose online prepayment.`,
        },
        { status: 400 }
      );
    }

    // Generate unique order number and signed guest token
    const randomSuffix = crypto.randomBytes(4).toString('hex').toUpperCase();
    const orderNumber = `ORD-2026-${randomSuffix}`;
    const guestAccessToken = crypto.randomBytes(16).toString('hex');

    // Build OrderItem snapshot data
    const orderItemsData = validatedItems.map((item) => {
      const v = variantMap.get(item.variantId)!;
      return {
        productId: v.productId,
        variantId: v.id,
        titleSnapshot: v.product.title,
        sizeSnapshot: v.size,
        frameSnapshot: v.frame,
        priceSnapshot: v.price,
        quantity: item.quantity,
        subtotal: v.price * item.quantity,
      };
    });

    // 1. Create Order in DB
    const newOrder = await prisma.order.create({
      data: {
        orderNumber,
        userId,
        customerName: shippingInfo.customerName,
        customerEmail: shippingInfo.customerEmail.toLowerCase().trim(),
        customerPhone: shippingInfo.customerPhone,
        shippingAddress: JSON.stringify({
          customerName: shippingInfo.customerName,
          customerPhone: shippingInfo.customerPhone,
          addressLine1: shippingInfo.addressLine1,
          addressLine2: shippingInfo.addressLine2 || '',
          landmark: shippingInfo.landmark || '',
          city: shippingInfo.city,
          state: shippingInfo.state,
          postalCode: shippingInfo.postalCode,
        }),
        orderNotes: shippingInfo.orderNotes || null,
        idempotencyKey: idempotencyKey || null,
        guestAccessToken,
        subtotal: pricingResult.subtotal,
        discount: pricingResult.discount,
        shippingFee: pricingResult.shippingFee,
        tax: pricingResult.tax,
        total: pricingResult.total,
        status: shippingInfo.paymentMethod === 'COD' ? OrderStatus.CONFIRMED : OrderStatus.PENDING_PAYMENT,
        paymentMethod: shippingInfo.paymentMethod,
        paymentStatus: shippingInfo.paymentMethod === 'COD' ? PaymentStatus.PENDING : PaymentStatus.CREATED,
        items: {
          create: orderItemsData,
        },
        statusHistory: {
          create: {
            status: shippingInfo.paymentMethod === 'COD' ? OrderStatus.CONFIRMED : OrderStatus.PENDING_PAYMENT,
            note: `Order initialized via ${shippingInfo.paymentMethod}`,
            changedBy: userId ? 'CUSTOMER' : 'GUEST',
          },
        },
        ...(couponRecord
          ? {
              couponRedemptions: {
                create: {
                  couponId: couponRecord.id,
                  userId,
                  discountAmount: pricingResult.discount,
                },
              },
            }
          : {}),
      },
    });

    // 2. Reserve Stock (15-Minute Expiry)
    try {
      await reserveStockForOrder(
        validatedItems.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        newOrder.id,
        settings?.stockReservationMinutes ?? 15
      );
    } catch (reserveError) {
      // Rollback order if stock reservation failed
      await prisma.order.delete({ where: { id: newOrder.id } });
      if (reserveError instanceof InsufficientStockError) {
        return NextResponse.json(
          { error: 'An item in your cart was just reserved by another collector. Please adjust your cart.' },
          { status: 409 }
        );
      }
      throw reserveError;
    }

    // 3. Save address to user address book if authenticated
    if (userId) {
      const existingAddr = await prisma.address.findFirst({
        where: {
          userId,
          addressLine1: shippingInfo.addressLine1,
          postalCode: shippingInfo.postalCode,
        },
      });
      if (!existingAddr) {
        const userAddressCount = await prisma.address.count({ where: { userId } });
        await prisma.address.create({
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

    // Handle COD Order
    if (shippingInfo.paymentMethod === 'COD') {
      // For COD, commit stock hold immediately as order is confirmed
      const paidResult = await markOrderPaid({
        orderId: newOrder.id,
        method: 'COD',
        amount: newOrder.total,
        source: 'VERIFY_API',
      });

      const responsePayload = {
        success: true,
        orderId: newOrder.id,
        orderNumber: newOrder.orderNumber,
        guestAccessToken: newOrder.guestAccessToken,
        paymentMethod: 'COD',
      };

      if (idempotencyKey) {
        await prisma.idempotencyKey.create({
          data: {
            key: idempotencyKey,
            orderId: newOrder.id,
            response: JSON.stringify(responsePayload),
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        });
      }

      return NextResponse.json(responsePayload);
    }

    // Handle Online Payment (Razorpay Order Creation)
    const provider = getPaymentProvider();
    let paymentOrder;
    try {
      paymentOrder = await provider.createOrder(newOrder.total, 'INR', newOrder.orderNumber);
    } catch (providerError) {
      console.error('Payment gateway order creation failed:', providerError);
      return NextResponse.json(
        { error: 'Payment gateway initialization failed. Your reserved items will be released. Please try again.' },
        { status: 502 }
      );
    }

    // Save payment record
    await prisma.payment.create({
      data: {
        orderId: newOrder.id,
        provider: 'razorpay',
        providerOrderId: paymentOrder.providerOrderId,
        amount: newOrder.total,
        status: PaymentStatus.CREATED,
      },
    });

    const responsePayload = {
      success: true,
      orderId: newOrder.id,
      orderNumber: newOrder.orderNumber,
      providerOrderId: paymentOrder.providerOrderId,
      amount: newOrder.total,
      currency: 'INR',
      guestAccessToken: newOrder.guestAccessToken,
      paymentMethod: 'ONLINE',
    };

    if (idempotencyKey) {
      await prisma.idempotencyKey.create({
        data: {
          key: idempotencyKey,
          orderId: newOrder.id,
          response: JSON.stringify(responsePayload),
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });
    }

    return NextResponse.json(responsePayload);
  } catch (error) {
    console.error('Checkout create-order error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'An error occurred during order creation' },
      { status: 500 }
    );
  }
}
