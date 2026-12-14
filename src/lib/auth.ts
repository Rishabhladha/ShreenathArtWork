import { cache } from 'react';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { APIError } from 'better-auth/api';
import { headers } from 'next/headers';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/prisma';
import { checkRateLimit } from '@/lib/rate-limit';
import { Role } from '@prisma/client';

const DEV_FALLBACK_SECRET = 'dev_secret_key_change_in_production';

export function resolveAuthSecret(): string {
  const configured =
    process.env.BETTER_AUTH_SECRET?.trim() ||
    process.env.NEXTAUTH_SECRET?.trim();

  if (process.env.NODE_ENV === 'production') {
    if (!configured || configured === DEV_FALLBACK_SECRET) {
      throw new Error(
        'BETTER_AUTH_SECRET (or NEXTAUTH_SECRET) must be configured in production and cannot use the development fallback secret.'
      );
    }
    return configured;
  }

  return configured || DEV_FALLBACK_SECRET;
}

export function normalizeAuthOrigin(raw?: string | null): string | undefined {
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

export function resolveTrustedOrigins(request?: Request): string[] {
  const origins = new Set<string>();

  const addOriginWithWwwVariants = (origin?: string) => {
    if (!origin) return;
    origins.add(origin);
    try {
      const parsed = new URL(origin);
      if (parsed.hostname.startsWith('www.')) {
        origins.add(`${parsed.protocol}//${parsed.hostname.slice(4)}${parsed.port ? `:${parsed.port}` : ''}`);
      } else if (
        parsed.hostname !== 'localhost' &&
        parsed.hostname !== '127.0.0.1' &&
        parsed.hostname.includes('.')
      ) {
        origins.add(`${parsed.protocol}//www.${parsed.hostname}${parsed.port ? `:${parsed.port}` : ''}`);
      }
    } catch {
      // Ignore malformed origin
    }
  };

  addOriginWithWwwVariants(normalizeAuthOrigin(process.env.BETTER_AUTH_URL));
  addOriginWithWwwVariants(normalizeAuthOrigin(process.env.NEXTAUTH_URL));
  addOriginWithWwwVariants(normalizeAuthOrigin(process.env.VERCEL_URL));
  addOriginWithWwwVariants(normalizeAuthOrigin(process.env.VERCEL_BRANCH_URL));
  addOriginWithWwwVariants(normalizeAuthOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL));

  if (process.env.NODE_ENV !== 'production') {
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
    const devPort = process.env.PORT?.trim();
    if (devPort && /^\d+$/.test(devPort)) {
      origins.add(`http://localhost:${devPort}`);
      origins.add(`http://127.0.0.1:${devPort}`);
    }
    const maybeAddLocalhostOrigin = (candidate?: string | null) => {
      if (!candidate) return;
      try {
        const parsed = new URL(candidate);
        if (
          (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
          (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
        ) {
          origins.add(parsed.origin);
        }
      } catch {
        // Ignore malformed URL
      }
    };
    maybeAddLocalhostOrigin(request?.url);
    maybeAddLocalhostOrigin(request?.headers?.get('origin'));
  }

  return Array.from(origins);
}

const resolvedBaseURL =
  normalizeAuthOrigin(process.env.BETTER_AUTH_URL) ||
  normalizeAuthOrigin(process.env.NEXTAUTH_URL) ||
  normalizeAuthOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
  normalizeAuthOrigin(process.env.VERCEL_URL);

export const auth = betterAuth({
  baseURL: resolvedBaseURL,
  trustedOrigins: (request) => resolveTrustedOrigins(request),
  secret: resolveAuthSecret(),
  rateLimit: {
    enabled: process.env.NODE_ENV !== 'test',
    // Use customStorage (backed by MongoDB checkRateLimit) without `storage: 'database'`
    // so Better Auth's prismaAdapter does not enforce `lastRequest`/`resetAt` schema mismatch on `RateLimit`.
    storage: 'secondary-storage',
    customStorage: {
      consume: async (key, rule) => {
        const result = await checkRateLimit(`auth:${key}`, rule.max, rule.window);
        return {
          allowed: result.success,
          retryAfter: result.success
            ? null
            : Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000)),
        };
      },
    },
    window: 60,
    max: 30,
    customRules: {
      '/sign-in/*': { window: 60, max: 15 },
      '/sign-up/*': { window: 60, max: 15 },
      '/change-password': { window: 60, max: 15 },
    },
  },
  database: prismaAdapter(prisma, {
    provider: 'mongodb',
  }),
  advanced: {
    useSecureCookies: process.env.NODE_ENV === 'production',
    database: {
      // Let MongoDB generate ObjectId values for _id fields
      generateId: false,
    },
    ipAddress: {
      ipAddressHeaders: ['x-vercel-forwarded-for', 'x-real-ip', 'x-forwarded-for'],
    },
  },
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    requireEmailVerification: false,
    password: {
      hash: async (password) => bcrypt.hash(password, 10),
      verify: async ({ hash, password }) => bcrypt.compare(password, hash),
    },
  },
  user: {
    additionalFields: {
      role: {
        type: [Role.CUSTOMER, Role.STAFF, Role.OWNER] as const,
        required: true,
        defaultValue: Role.CUSTOMER,
        input: false,
      },
      phone: {
        type: 'string',
        required: false,
      },
      isActive: {
        type: 'boolean',
        required: false,
        defaultValue: true,
        input: false,
      },
    },
  },
  session: {
    expiresIn: 30 * 24 * 60 * 60, // 30 days
    updateAge: 24 * 60 * 60, // 1 day
    cookieCache: {
      enabled: true,
      maxAge: 2 * 60, // 2-minute signed cookie cache to avoid repeated MongoDB round-trips
    },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const user = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { isActive: true },
          });
          if (user && !user.isActive) {
            throw new APIError('FORBIDDEN', {
              message: 'This account has been disabled. Please contact the gallery.',
            });
          }
        },
      },
    },
  },
  plugins: [nextCookies()],
});

const fetchServerAuthSession = cache(async (disableCookieCache: boolean) => {
  const session = await auth.api.getSession({
    headers: await headers(),
    ...(disableCookieCache ? { query: { disableCookieCache: true } } : {}),
  });
  if (!session || !session.user || session.user.isActive === false) {
    return null;
  }
  return session;
});

export const getServerAuthSession = cache(
  async (options?: { disableCookieCache?: boolean }) => {
    return fetchServerAuthSession(options?.disableCookieCache ?? true);
  }
);

export async function requireAdminSession() {
  const session = await getServerAuthSession({ disableCookieCache: true });
  if (!session || !session.user) {
    return null;
  }
  const role = session.user.role;
  if (role !== Role.OWNER && role !== Role.STAFF) {
    return null;
  }
  if (session.user.isActive === false) {
    return null;
  }
  return session;
}

export async function requireOwnerSession() {
  const session = await getServerAuthSession({ disableCookieCache: true });
  if (!session || !session.user || session.user.role !== Role.OWNER) {
    return null;
  }
  if (session.user.isActive === false) {
    return null;
  }
  return session;
}
