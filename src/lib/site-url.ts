const DEFAULT_SITE_URL = 'https://kcartworks.com';

function normalizeSiteOrigin(raw?: string | null): string | undefined {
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
    const isLocal = value.startsWith('localhost') || value.startsWith('127.0.0.1');
    value = `${isLocal ? 'http' : 'https'}://${value}`;
  }
  try {
    return new URL(value).origin;
  } catch {
    return undefined;
  }
}

export function getSiteUrl(): string {
  return (
    normalizeSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL) ||
    normalizeSiteOrigin(process.env.BETTER_AUTH_URL) ||
    normalizeSiteOrigin(process.env.NEXTAUTH_URL) ||
    normalizeSiteOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
    DEFAULT_SITE_URL
  );
}

export function toAbsoluteSiteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }
  const base = getSiteUrl();
  const normalizedPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${base}${normalizedPath}`;
}
