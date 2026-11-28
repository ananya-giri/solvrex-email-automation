
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/session';
import { control, type Action } from '@/lib/service';
import { tickOutboundForCampaign } from '@/lib/worker';

type RouteContext = {
  params: {
    id: string;
  };
};

const ALLOWED_ACTIONS: Action[] = [
  'start',
  'pause',
  'resume',
  'cancel',
  'retry',
];

export async function POST(
  req: Request,
  { params }: RouteContext
) {
  try {
    const user = await getUser();

    if (!user) {
      return NextResponse.json(
        { error: 'Not found' },
        { status: 404 }
      );
    }

    // Fetch only fields needed for ownership validation.
    const campaign = await prisma.campaign.findUnique({
      where: {
        id: params.id,
      },
      select: {
        id: true,
        userId: true,
      },
    });

    if (!campaign || campaign.userId !== user.id) {
      return NextResponse.json(
        { error: 'Not found' },
        { status: 404 }
      );
    }

    const body = await req.json().catch(() => null);
    const action = body?.action;

    if (
      typeof action !== 'string' ||
      !ALLOWED_ACTIONS.includes(action as Action)
    ) {
      return NextResponse.json(
        { error: 'Bad action' },
        { status: 400 }
      );
    }

    const status = await control(
      prisma,
      campaign.id,
      action as Action
    );

    // Latency fix: "Send All" used to only flip APPROVED -> RUNNING and
    // then wait for the background worker — a `setInterval` that does not
    // run reliably on Vercel serverless, so jobs sat QUEUED for minutes
    // with no error. Dispatch immediately, bounded to ~20s, so a small
    // campaign is actually sent before this response returns; the worker
    // / `/api/worker/tick` picks up whatever is left on big campaigns.
    // A dispatch failure here does NOT fail the control call (the
    // campaign is RUNNING and retryable) — it is returned as
    // `dispatchError` and written onto the jobs, so the UI shows it.
    let dispatchError: string | undefined;

    if (
      (action === 'start' || action === 'retry' || action === 'resume') &&
      status === 'RUNNING'
    ) {
      try {
        const result = await tickOutboundForCampaign(prisma, campaign.id);

        if (result.error) {
          dispatchError = result.error;
        }
      } catch (error) {
        dispatchError =
          error instanceof Error ? error.message : 'Dispatch failed to start';
        console.error('[Campaign Control] Immediate dispatch failed:', dispatchError);
      }
    }

    return NextResponse.json({
      status,
      ...(dispatchError ? { dispatchError } : {}),
    });
  } catch (error) {
    console.error('[Campaign Control] Error:', error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Campaign action failed',
      },
      { status: 400 }
    );
  }
}
