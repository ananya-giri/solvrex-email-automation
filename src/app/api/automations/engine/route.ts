import { NextResponse } from 'next/server';
import { runCentralAutomationsEngine } from '@/lib/automations-engine';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const summary = await runCentralAutomationsEngine();
    return NextResponse.json(summary);
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Engine run failed' },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const summary = await runCentralAutomationsEngine();
    return NextResponse.json(summary);
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Engine run failed' },
      { status: 500 }
    );
  }
}
