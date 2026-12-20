import type { PrismaClient } from '@prisma/client';
import { createMongoPrismaClient } from '@/lib/db/mongo-prisma';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma: PrismaClient =
  globalForPrisma.prisma ?? (createMongoPrismaClient() as unknown as PrismaClient);

globalForPrisma.prisma = prisma;

export default prisma;
