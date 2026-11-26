import { PrismaClient } from '@prisma/client';
const g = globalThis as unknown as { p?: PrismaClient };

function makePrismaClient(): PrismaClient {
  return new PrismaClient({
    // Suppress verbose query logs in production; keep warnings and errors
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  }) as PrismaClient;
}

// Lazy singleton: created on first use so `next build` never needs a live DB.
// Loosely typed (any) so the app compiles before `prisma generate`; the generated client is used at runtime.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const prisma: any = new Proxy({}, { get: (_t, k) => (g.p ??= makePrismaClient()) && (g.p as any)[k] });
