import * as rateLimitModule from '@/lib/rate-limit';

/**
 * Resolves the client IP via `getClientIp` from `@/lib/rate-limit`, safely
 * handling Vitest module mocks that only stub `checkRateLimit`.
 */
export function resolveClientIp(req: Request): string {
  if (Object.prototype.hasOwnProperty.call(rateLimitModule, 'getClientIp')) {
    const fn = (rateLimitModule as { getClientIp?: (request: Request) => string }).getClientIp;
    if (typeof fn === 'function') {
      return fn(req);
    }
  }

  const vercelIp = req.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim();
  if (vercelIp) return vercelIp;

  const realIp = req.headers.get('x-real-ip')?.split(',')[0].trim();
  if (realIp) return realIp;

  const forwardedFor = req.headers.get('x-forwarded-for')?.split(',')[0].trim();
  if (forwardedFor) return forwardedFor;

  return 'local';
}
