import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { logAuditAction } from '@/lib/audit';
import { siteSettingsSchema } from '@/lib/validators';
import { revalidateSiteSettingsCache } from '@/lib/settings';

export async function GET() {
  const session = await requireOwnerSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const settings = await prisma.siteSettings.findFirst();
    return NextResponse.json({ settings });
  } catch (error) {
    console.error('Settings fetch error:', error);
    return NextResponse.json({ error: 'Failed to load settings' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const session = await requireOwnerSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
  }

  const parsed = siteSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid settings payload' },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const normalized = {
    businessName: data.businessName,
    address: data.address,
    phone: data.phone,
    email: data.email,
    openingHours: data.openingHours,
    instagramUrl: data.instagramUrl || null,
    facebookUrl: data.facebookUrl || null,
    freeShippingThreshold: data.freeShippingThreshold,
    standardShippingCharge: data.standardShippingCharge,
    gstEnabled: data.gstEnabled,
    gstRatePercent: data.gstRatePercent,
    codEnabled: data.codEnabled,
    paymentModeDisplay: data.paymentModeDisplay,
    announcementBarText: data.announcementBarText || null,
    announcementBarActive: data.announcementBarActive,
    policyTerms: data.policyTerms || null,
    policyPrivacy: data.policyPrivacy || null,
    policyShipping: data.policyShipping || null,
  };

  try {
    const updated = await prisma.siteSettings.upsert({
      where: { key: 'default' },
      update: normalized,
      create: {
        key: 'default',
        ...normalized,
      },
    });

    await logAuditAction({
      adminUserId: session.user.id,
      adminEmail: session.user.email || 'admin',
      action: 'UPDATE_SETTINGS',
      entity: 'SiteSettings',
      entityId: updated.id,
    });

    revalidateSiteSettingsCache();

    return NextResponse.json({ success: true, settings: updated });
  } catch (error) {
    console.error('Settings update error:', error);
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 });
  }
}

