import { PrismaClientKnownRequestError } from '@/lib/db-types';
import prisma from '@/lib/prisma';

const CLEANUP_INTERVAL_MS = 60_000;
let lastCleanup = 0;

function hasPrismaErrorCode(err: unknown, code: string): boolean {
  if (err instanceof PrismaClientKnownRequestError) {
    return err.code === code;
  }
  return typeof err === 'object' && err !== null && (err as { code?: unknown }).code === code;
}

function scheduleExpiredCleanup(now: number, nowDate: Date) {
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
  lastCleanup = now;
  void prisma.rateLimit?.deleteMany?.({ where: { resetAt: { lt: nowDate } } })?.catch?.(() => {});
}

/**
 * Extracts the best-available client IP address from proxy headers, prioritizing
 * platform-verified headers before falling back to x-forwarded-for.
 */
export function getClientIp(req: Request): string {
  const cfIp = req.headers.get('cf-connecting-ip')?.split(',')[0].trim();
  if (cfIp) return cfIp;

  const vercelIp = req.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim();
  if (vercelIp) return vercelIp;

  const realIp = req.headers.get('x-real-ip')?.split(',')[0].trim();
  if (realIp) return realIp;

  const forwardedFor = req.headers.get('x-forwarded-for')?.split(',')[0].trim();
  if (forwardedFor) return forwardedFor;

  return 'local';
}

// Persistent MongoDB-backed fixed-window rate limiter
export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<{ success: boolean; remaining: number; resetAt: number }> {
  const now = Date.now();
  const windowMs = Math.max(0, windowSeconds) * 1000;
  if (limit <= 0) {
    return { success: false, remaining: 0, resetAt: now + windowMs };
  }

  if (typeof prisma.rateLimit?.update !== 'function') {
    return { success: true, remaining: limit, resetAt: now + windowMs };
  }

  const nowDate = new Date(now);
  const nextResetAt = new Date(now + windowMs);
  scheduleExpiredCleanup(now, nowDate);

  for (let attempt = 0; attempt < 3; attempt++) {
    // 1. Atomic increment on active window under limit
    try {
      const updated = await prisma.rateLimit.update({
        where: { key, resetAt: { gt: nowDate }, count: { lt: limit } },
        data: { count: { increment: 1 } },
      });
      return {
        success: true,
        remaining: Math.max(0, limit - updated.count),
        resetAt: updated.resetAt.getTime(),
      };
    } catch (err) {
      if (!hasPrismaErrorCode(err, 'P2025')) throw err;
    }

    // 2. Inspect current state to distinguish blocked vs cold-start vs expired
    const existing = await prisma.rateLimit.findUnique({ where: { key } });

    if (existing && existing.resetAt > nowDate) {
      if (existing.count >= limit) {
        return { success: false, remaining: 0, resetAt: existing.resetAt.getTime() };
      }
      continue;
    }

    if (!existing) {
      try {
        const created = await prisma.rateLimit.create({
          data: { key, count: 1, resetAt: nextResetAt },
        });
        return {
          success: true,
          remaining: Math.max(0, limit - 1),
          resetAt: created.resetAt.getTime(),
        };
      } catch (err) {
        if (!hasPrismaErrorCode(err, 'P2002')) throw err;
        continue;
      }
    }

    // 3. Atomic reset only if still expired
    try {
      const reset = await prisma.rateLimit.update({
        where: { key, resetAt: { lte: nowDate } },
        data: { count: 1, resetAt: nextResetAt },
      });
      return {
        success: true,
        remaining: Math.max(0, limit - 1),
        resetAt: reset.resetAt.getTime(),
      };
    } catch (err) {
      if (!hasPrismaErrorCode(err, 'P2025')) throw err;
    }
  }

  const finalRecord = await prisma.rateLimit.findUnique({ where: { key } });
  return {
    success: false,
    remaining: 0,
    resetAt:
      finalRecord && finalRecord.resetAt > nowDate
        ? finalRecord.resetAt.getTime()
        : nextResetAt.getTime(),
  };
}

