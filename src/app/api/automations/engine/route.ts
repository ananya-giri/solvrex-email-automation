import { NextRequest, NextResponse } from 'next/server';
import { runCentralAutomationsEngine } from '@/lib/automations-engine';
import { getUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

function isAuthorized(req: NextRequest, user: { id: string } | null): boolean {
  if (user) return true;
  const authHeader = req.headers.get('authorization') || '';
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) return true;
  return false;
}

export async function POST(req: NextRequest) {
  try {
    const user = await getUser();
    if (!isAuthorized(req, user)) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const summary = await runCentralAutomationsEngine();
    return NextResponse.json(summary);
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Engine run failed' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const user = await getUser();
    if (!isAuthorized(req, user)) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const summary = await runCentralAutomationsEngine();
    return NextResponse.json(summary);
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Engine run failed' },
      { status: 500 }
    );
  }
}
