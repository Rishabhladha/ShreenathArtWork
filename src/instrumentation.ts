export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { prisma } = await import('@/lib/prisma');
    try {
      await prisma.$connect();
      console.log('[Instrumentation] Prisma connection to MongoDB Atlas pre-warmed successfully.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[Instrumentation] Prisma pre-warm notice:', msg);
    }
  }
}
