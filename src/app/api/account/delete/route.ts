import { NextRequest, NextResponse } from 'next/server';
import { getServerAuthSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';

export async function POST(req: NextRequest) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { password, confirmationText } = body;

    if (confirmationText !== 'DELETE MY ACCOUNT') {
      return NextResponse.json(
        { error: 'Please enter "DELETE MY ACCOUNT" exactly to confirm permanent deletion.' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (user.role === 'OWNER') {
      return NextResponse.json(
        { error: 'Gallery Owner account cannot be deleted via customer portal.' },
        { status: 403 }
      );
    }

    // Verify password
    if (user.passwordHash) {
      if (!password) {
        return NextResponse.json({ error: 'Account password required to confirm deletion.' }, { status: 400 });
      }
      const match = await bcrypt.compare(password, user.passwordHash);
      if (!match) {
        return NextResponse.json({ error: 'Incorrect password entered.' }, { status: 400 });
      }
    }

    // DPDP Act 2023 Erasure:
    // 1. Delete user addresses, reviews, wishlist, cart
    await prisma.address.deleteMany({ where: { userId: user.id } });
    await prisma.cart.deleteMany({ where: { userId: user.id } });
    await prisma.review.deleteMany({ where: { userId: user.id } });

    // 2. Anonymize Orders for GST compliance: retain financial figures, redact personal contact details
    await prisma.order.updateMany({
      where: { userId: user.id },
      data: {
        userId: null,
        customerName: 'Anonymized Collector (DPDP Erasure)',
        customerEmail: `anonymized_${user.id.slice(-6)}@deleted.invalid`,
        customerPhone: '0000000000',
        shippingAddress: JSON.stringify({
          customerName: 'Anonymized Collector',
          customerPhone: '0000000000',
          addressLine1: 'Redacted per DPDP Act',
          city: 'Redacted',
          state: 'Rajasthan',
          postalCode: '000000',
        }),
      },
    });

    // 3. Delete user account record
    await prisma.user.delete({
      where: { id: user.id },
    });

    return NextResponse.json({
      success: true,
      message: 'Your account and personal data have been permanently erased in compliance with DPDP Act 2023.',
    });
  } catch (error) {
    console.error('DPDP account deletion error:', error);
    return NextResponse.json({ error: 'Failed to process account deletion' }, { status: 500 });
  }
}
