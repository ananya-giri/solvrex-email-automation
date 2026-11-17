import { PrismaClient } from '@prisma/client';
const g = globalThis as unknown as { p?: PrismaClient };
// Lazy: the client is created on first use, so `next build` never needs a database.
// Loosely typed (any) so the app compiles before `prisma generate`; the generated client is used at runtime.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const prisma: any = new Proxy({}, { get: (_t, k) => (g.p ??= new PrismaClient() as PrismaClient) && (g.p as any)[k] });
