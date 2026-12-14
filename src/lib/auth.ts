import { cache } from 'react';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { APIError } from 'better-auth/api';
import { headers } from 'next/headers';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/prisma';
import { Role } from '@prisma/client';
import {
  isIpOrLocalHostname,
  isLocalHost,
  normalizeOrigin,
  resolvePort,
} from '@/lib/site-url';

const authSecret =
  process.env.BETTER_AUTH_SECRET ||
  process.env.NEXTAUTH_SECRET ||
  (process.env.NODE_ENV === 'production' ? undefined : 'dev_secret_key_change_in_production');

export function normalizeAuthOrigin(raw?: string | null): string | undefined {
  return normalizeOrigin(raw);
}

export function resolveTrustedOrigins(request?: Request): string[] {
  const origins = new Set<string>();

  const addOriginWithVariants = (origin?: string) => {
    if (!origin) return;
    origins.add(origin);
    try {
      const parsed = new URL(origin);
      const portSuffix = parsed.port ? `:${parsed.port}` : '';

      if (parsed.hostname === 'localhost') {
        origins.add(`${parsed.protocol}//127.0.0.1${portSuffix}`);
      } else if (parsed.hostname === '127.0.0.1') {
        origins.add(`${parsed.protocol}//localhost${portSuffix}`);
      } else if (parsed.hostname.startsWith('www.')) {
        origins.add(`${parsed.protocol}//${parsed.hostname.slice(4)}${portSuffix}`);
      } else if (!isIpOrLocalHostname(parsed.hostname) && parsed.hostname.includes('.')) {
        origins.add(`${parsed.protocol}//www.${parsed.hostname}${portSuffix}`);
      }
    } catch {
      // Ignore malformed origin
    }
  };

  addOriginWithVariants(normalizeAuthOrigin(process.env.BETTER_AUTH_URL));
  addOriginWithVariants(normalizeAuthOrigin(process.env.NEXTAUTH_URL));
  addOriginWithVariants(normalizeAuthOrigin(process.env.NEXT_PUBLIC_SITE_URL));
  addOriginWithVariants(normalizeAuthOrigin(process.env.VERCEL_URL));
  addOriginWithVariants(normalizeAuthOrigin(process.env.VERCEL_BRANCH_URL));
  addOriginWithVariants(normalizeAuthOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL));

  if (request) {
    const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0].trim();
    const hostHeader = request.headers.get('host')?.split(',')[0].trim();
    const requestHost = forwardedHost || hostHeader;
    if (requestHost) {
      const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim();
      const proto = forwardedProto || (isLocalHost(requestHost) ? 'http' : 'https');
      addOriginWithVariants(normalizeAuthOrigin(`${proto}://${requestHost}`));
    }
  }

  return Array.from(origins);
}

const resolvedBaseURL =
  normalizeAuthOrigin(process.env.BETTER_AUTH_URL) ||
  normalizeAuthOrigin(process.env.NEXTAUTH_URL) ||
  normalizeAuthOrigin(process.env.NEXT_PUBLIC_SITE_URL) ||
  normalizeAuthOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
  normalizeAuthOrigin(process.env.VERCEL_URL) ||
  (process.env.NODE_ENV !== 'production'
    ? `http://localhost:${resolvePort(process.env.PORT, '3000')}`
    : undefined);

export const auth = betterAuth({
  baseURL: resolvedBaseURL,
  trustedOrigins: (request) => resolveTrustedOrigins(request),
  secret: authSecret,
  rateLimit: {
    enabled: process.env.NODE_ENV !== 'test',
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

export const getServerAuthSession = cache(async () => {
  return await auth.api.getSession({
    headers: await headers(),
  });
});

export async function requireAdminSession() {
  const session = await getServerAuthSession();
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
  const session = await getServerAuthSession();
  if (!session || !session.user || session.user.role !== Role.OWNER) {
    return null;
  }
  if (session.user.isActive === false) {
    return null;
  }
  return session;
}
