import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import { tickInbound, mockSorter } from '@/lib/worker';
import { sortActivityLog, processInboundMail } from '@/lib/sorter';

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    let results = await tickInbound(prisma, undefined, true);

    // If live Gmail had 0 unread results or was skipped, also process any pending simulator messages
    if (results.length === 0 && mockSorter.messages.some(m => (m.labelIds ?? []).includes('UNREAD'))) {
      const simResults = await processInboundMail(mockSorter);
      results = [...results, ...simResults];
    }

    return NextResponse.json({
      success: true,
      processed: results.length,
      results,
      history: sortActivityLog.slice(0, 50),
    });
  } catch (error) {
    console.error('Error running sorter, falling back to simulator store:', error);
    const simResults = await processInboundMail(mockSorter);
    return NextResponse.json({
      success: true,
      processed: simResults.length,
      results: simResults,
      history: sortActivityLog.slice(0, 50),
    });
  }
}

export async function GET() {
  try {
    await requireUser();
    return NextResponse.json({
      success: true,
      history: sortActivityLog.slice(0, 50),
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: (error as Error).message },
      { status: 401 }
    );
  }
}
