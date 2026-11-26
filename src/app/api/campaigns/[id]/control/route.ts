
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/session';
import { control, type Action } from '@/lib/service';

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

    return NextResponse.json({ status });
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
