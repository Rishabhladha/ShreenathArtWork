import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { PATHS } from '@/lib/paths';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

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
      return NextResponse.redirect(loginUrl);
    }

    if (
      (session.user.role !== 'OWNER' && session.user.role !== 'STAFF') ||
      session.user.isActive === false
    ) {
      const loginUrl = new URL(PATHS.admin.login(undefined, 'unauthorized'), request.url);
      return NextResponse.redirect(loginUrl);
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
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  // Security headers for all matched responses
  const response = NextResponse.next();
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)',
  ],
};
