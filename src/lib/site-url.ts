const DEFAULT_SITE_URL = 'https://kcartworks.com';
const LOCAL_HOST_RE = /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i;
const IPV4_HOST_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;

export function isLocalHost(host: string): boolean {
  return LOCAL_HOST_RE.test(host.trim());
}

export function isIpOrLocalHostname(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase();
  return (
    clean === 'localhost' ||
    clean === '127.0.0.1' ||
    clean === '[::1]' ||
    clean === '::1' ||
    clean.includes(':') ||
    IPV4_HOST_RE.test(clean)
  );
}

export function normalizeOrigin(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  let value = raw.trim();
  if (!value) return undefined;

  if (
    value.length >= 2 &&
    ((value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'")))
  ) {
    value = value.slice(1, -1).trim();
  }
  if (!value) return undefined;

  if (!/^https?:\/\//i.test(value)) {
    value = `${isLocalHost(value) ? 'http' : 'https'}://${value}`;
  }

  try {
    return new URL(value).origin;
  } catch {
    return undefined;
  }
}

export function resolvePort(rawPort?: string | null, fallback = '3000'): string {
  const trimmed = rawPort?.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) return fallback;
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < 1 || num > 65535) return fallback;
  return String(num);
}

/**
 * Resolves the canonical site origin for metadata, sitemaps, robots.txt, and auth.
 */
export function resolveSiteUrl(fallback = DEFAULT_SITE_URL): string {
  const configured =
    normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL) ||
    normalizeOrigin(process.env.BETTER_AUTH_URL) ||
    normalizeOrigin(process.env.NEXTAUTH_URL) ||
    normalizeOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
    normalizeOrigin(process.env.VERCEL_URL);

  if (configured) {
    return configured;
  }

  if (
    process.env.NODE_ENV === 'development' ||
    (process.env.NODE_ENV !== 'production' && Boolean(process.env.PORT?.trim()))
  ) {
    const port = resolvePort(process.env.PORT, '3000');
    return `http://localhost:${port}`;
  }

  return fallback;
}

export function getSiteUrl(): string {
  return resolveSiteUrl(DEFAULT_SITE_URL);
}

export function toAbsoluteSiteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }
  const base = getSiteUrl();
  const normalizedPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${base}${normalizedPath}`;
}
