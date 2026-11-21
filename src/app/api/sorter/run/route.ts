
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import {
  getAccessTokenForUser,
  LiveGmailSorterClient,
} from '@/lib/gmail';
import { processInboundMail, sortActivityLog } from '@/lib/sorter';

export async function POST() {
  try {
    const user = await requireUser();

    const client = new LiveGmailSorterClient(() =>
      getAccessTokenForUser(prisma, user.id)
    );

    const results = await processInboundMail(client);

    return NextResponse.json({
      success: true,
      processed: results.length,
      results,
      history: sortActivityLog.slice(0, 50),
    });
  } catch (error) {
    console.error('Gmail sorter error:', error);

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error
          ? error.message
          : 'Failed to run Gmail sorter',
      },
      { status: 500 }
    );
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
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unauthorized',
      },
      { status: 401 }
    );
  }
}
