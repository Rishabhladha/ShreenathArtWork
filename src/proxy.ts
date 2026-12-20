import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { PATHS } from '@/lib/paths';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const CSRF_EXEMPT_API_PATHS = new Set(['/api/payments/webhook', '/api/payments/callback']);

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://checkout.razorpay.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://media.kcarts.in https://*.r2.dev https://*.public.blob.vercel-storage.com https://res.cloudinary.com",
  "font-src 'self' data:",
  "connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com https://media.kcarts.in https://*.r2.dev https://*.public.blob.vercel-storage.com",
  "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self' https://api.razorpay.com https://checkout.razorpay.com",
].join('; ');

export function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  response.headers.set('Content-Security-Policy', CONTENT_SECURITY_POLICY);
  if (process.env.NODE_ENV === 'production') {
    response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  return response;
}

function isSameOriginApiMutation(request: NextRequest): boolean {
  const secFetchSite = request.headers.get('sec-fetch-site')?.toLowerCase().trim();
  if (secFetchSite === 'cross-site') {
    return false;
  }

  const expectedHost =
    request.headers.get('x-forwarded-host')?.split(',')[0].trim() ||
    request.headers.get('host')?.split(',')[0].trim() ||
    request.nextUrl.host;

  const originHeader = request.headers.get('origin')?.trim();
  if (originHeader) {
    try {
      return new URL(originHeader).host.toLowerCase() === expectedHost.toLowerCase();
    } catch {
      return false;
    }
  }

  const refererHeader = request.headers.get('referer')?.trim();
  if (refererHeader) {
    try {
      return new URL(refererHeader).host.toLowerCase() === expectedHost.toLowerCase();
    } catch {
      return false;
    }
  }

  return true;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith('/api/') &&
    MUTATING_METHODS.has(request.method.toUpperCase()) &&
    !CSRF_EXEMPT_API_PATHS.has(pathname) &&
    !isSameOriginApiMutation(request)
  ) {
    return applySecurityHeaders(
      NextResponse.json({ error: 'Forbidden cross-origin request' }, { status: 403 })
    );
  }

  const isAdminPage =
    pathname === PATHS.admin.dashboard ||
    pathname.startsWith(`${PATHS.admin.dashboard}/`);

  // Protect admin paths except /admin/login
  if (isAdminPage && pathname !== PATHS.admin.login()) {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user) {
      const requestedPath = `${pathname}${request.nextUrl.search}`;
      const loginUrl = new URL(PATHS.admin.login(requestedPath), request.url);
      return applySecurityHeaders(NextResponse.redirect(loginUrl));
    }

    if (
      (session.user.role !== 'OWNER' && session.user.role !== 'STAFF') ||
      session.user.isActive === false
    ) {
      const loginUrl = new URL(PATHS.admin.login(undefined, 'unauthorized'), request.url);
      return applySecurityHeaders(NextResponse.redirect(loginUrl));
    }
  }

  // Protect admin API paths
  if (pathname === '/api/admin' || pathname.startsWith('/api/admin/')) {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (
      !session?.user ||
      (session.user.role !== 'OWNER' && session.user.role !== 'STAFF') ||
      session.user.isActive === false
    ) {
      return applySecurityHeaders(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }));
    }
  }

  // Security headers for all matched responses
  return applySecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)',
  ],
};
