import { PrismaClientKnownRequestError } from '@/lib/db-types';

/**
 * Returns true when Prisma rejects a malformed MongoDB ObjectId (P2023).
 */
export function isPrismaMalformedIdError(error: unknown): boolean {
  if (error instanceof PrismaClientKnownRequestError) {
    return error.code === 'P2023';
  }
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2023';
}
