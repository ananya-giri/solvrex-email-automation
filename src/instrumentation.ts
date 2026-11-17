export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.WORKER !== 'off') {
    const { runWorker } = await import('./lib/worker'); const { prisma } = await import('./lib/prisma');
    runWorker(prisma);
  }
}
