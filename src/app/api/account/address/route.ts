import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getServerAuthSession } from '@/lib/auth';
import { savedAddressSchema } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getServerAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const address = await prisma.address.findFirst({
      where: { userId: session.user.id },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        name: true,
        phone: true,
        addressLine1: true,
        addressLine2: true,
        landmark: true,
        city: true,
        state: true,
        postalCode: true,
        isDefault: true,
      },
    });

    return NextResponse.json({ address: address ?? null });
  } catch (error) {
    console.error('Fetch default address error:', error);
    return NextResponse.json(
      { error: 'Failed to load saved address' },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  try {
    const session = await getServerAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }
    const parsed = savedAddressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid address details' },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const addressPayload = {
      name: data.name,
      phone: data.phone,
      addressLine1: data.addressLine1,
      addressLine2: data.addressLine2 || null,
      landmark: data.landmark || null,
      city: data.city,
      state: data.state,
      postalCode: data.postalCode,
      isDefault: true,
    };

    const existing = await prisma.address.findFirst({
      where: { userId: session.user.id },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
      select: { id: true },
    });

    const address = existing
      ? await prisma.address.update({
          where: { id: existing.id },
          data: addressPayload,
          select: {
            id: true,
            name: true,
            phone: true,
            addressLine1: true,
            addressLine2: true,
            landmark: true,
            city: true,
            state: true,
            postalCode: true,
            isDefault: true,
          },
        })
      : await prisma.address.create({
          data: {
            userId: session.user.id,
            ...addressPayload,
          },
          select: {
            id: true,
            name: true,
            phone: true,
            addressLine1: true,
            addressLine2: true,
            landmark: true,
            city: true,
            state: true,
            postalCode: true,
            isDefault: true,
          },
        });

    return NextResponse.json({ address });
  } catch (error) {
    console.error('Save default address error:', error);
    return NextResponse.json(
      { error: 'Failed to save delivery address' },
      { status: 500 }
    );
  }
}
