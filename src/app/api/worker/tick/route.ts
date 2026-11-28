import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/session';
import { tickOutbound } from '@/lib/worker';

export const dynamic = 'force-dynamic';

/**
 * Outbound dispatch tick, triggerable without the in-process worker.
 *
 * Why this exists: dispatch used to depend only on `runWorker`, a
 * `setInterval` started in `instrumentation.ts`. On Vercel, serverless
 * instances freeze / scale to zero, so that interval does not run
 * reliably — a RUNNING campaign could sit QUEUED for minutes (or
 * forever) after "Send All". The control route now also dispatches
 * immediately, and this endpoint is the backstop: point a Vercel Cron
 * job (or any external monitor, e.g. UptimeRobot) at it every minute
 * and RUNNING campaigns will be picked up even if no instance is warm.
 *
 * Auth: a logged-in user, or `Authorization: Bearer <CRON_SECRET>`.
 * Set CRON_SECRET in Vercel env vars. It runs ONLY outbound sending —
 * inbound sorting / automations are separate — so a slow inbox poll
 * can never block email dispatch.
 */
async function handle(req: NextRequest) {
  let user: { id: string } | null = null;

  try {
    user = await getUser();
  } catch {
    user = null;
  }

  const authHeader = req.headers.get('authorization') || '';
  const cronSecret = process.env.CRON_SECRET;
  const authorized =
    !!user || (!!cronSecret && authHeader === `Bearer ${cronSecret}`);

  if (!authorized) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await tickOutbound(prisma);
    return NextResponse.json({ ok: true, ranAt: new Date().toISOString() });
  } catch (error) {
    console.error('[Worker Tick] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Worker tick failed' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  return handle(req);
}
