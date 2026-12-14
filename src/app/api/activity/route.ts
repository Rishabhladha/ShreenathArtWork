import { NextResponse } from 'next/server';
import { logActivityEvent, ActivityEventType } from '@/lib/events';
import { getServerAuthSession } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { resolveClientIp } from '@/lib/request-ip';

const ALLOWED_CLIENT_EVENTS: ActivityEventType[] = [
  'PRODUCT_VIEW',
  'ADD_TO_CART',
  'CHECKOUT_STARTED',
];

const MAX_METADATA_BYTES = 2048;

export async function POST(req: Request) {
  try {
    const ip = resolveClientIp(req);
    const rateCheck = await checkRateLimit(`activity:${ip}`, 60, 60);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: 'Too many activity requests. Please try again shortly.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const { eventType, sessionId, metadata } = body as {
      eventType?: unknown;
      sessionId?: unknown;
      metadata?: unknown;
    };

    if (
      typeof eventType !== 'string' ||
      !ALLOWED_CLIENT_EVENTS.includes(eventType as ActivityEventType)
    ) {
      return NextResponse.json({ error: 'Invalid event type' }, { status: 400 });
    }

    if (
      sessionId !== undefined &&
      sessionId !== null &&
      (typeof sessionId !== 'string' || sessionId.length > 128)
    ) {
      return NextResponse.json({ error: 'Invalid sessionId' }, { status: 400 });
    }

    if (metadata !== undefined && metadata !== null) {
      if (typeof metadata !== 'object' || Array.isArray(metadata)) {
        return NextResponse.json({ error: 'Invalid metadata format' }, { status: 400 });
      }
      let metadataBytes = 0;
      try {
        metadataBytes = Buffer.byteLength(JSON.stringify(metadata), 'utf8');
      } catch {
        return NextResponse.json({ error: 'Metadata is not serializable' }, { status: 400 });
      }
      if (metadataBytes > MAX_METADATA_BYTES) {
        return NextResponse.json({ error: 'Metadata exceeds size limit' }, { status: 400 });
      }
    }

    const session = await getServerAuthSession();

    await logActivityEvent({
      eventType: eventType as ActivityEventType,
      userId: session?.user?.id,
      sessionId: typeof sessionId === 'string' ? sessionId : undefined,
      metadata:
        metadata && typeof metadata === 'object' && !Array.isArray(metadata)
          ? (metadata as Record<string, unknown>)
          : undefined,
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

