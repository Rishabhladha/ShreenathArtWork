import type { PrismaClient } from '@prisma/client';
import { createD1PrismaClient } from '@/lib/db/d1-prisma';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma: PrismaClient =
  globalForPrisma.prisma ?? (createD1PrismaClient() as unknown as PrismaClient);

globalForPrisma.prisma = prisma;

export default prisma;
