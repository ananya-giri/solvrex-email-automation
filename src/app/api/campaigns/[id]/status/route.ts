
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: {
    id: string;
  };
};

export async function GET(
  _: Request,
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

    // Fetch only campaign fields needed for ownership and status.
    const campaign = await prisma.campaign.findUnique({
      where: {
        id: params.id,
      },
      select: {
        id: true,
        userId: true,
        status: true,
      },
    });

    if (!campaign || campaign.userId !== user.id) {
      return NextResponse.json(
        { error: 'Not found' },
        { status: 404 }
      );
    }

    // Fetch only fields required by the status response.
    const [jobs, recipients] = await Promise.all([
      prisma.emailJob.findMany({
        where: {
          campaignId: campaign.id,
        },
        orderBy: {
          to: 'asc',
        },
        select: {
          id: true,
          recipientId: true,
          to: true,
          filename: true,
          status: true,
          attempts: true,
          error: true,
        },
      }),

      prisma.recipient.findMany({
        where: {
          campaignId: campaign.id,
        },
        select: {
          id: true,
          name: true,
        },
      }),
    ]);

    const names = new Map<string, string>(
      recipients.map(
        (recipient: { id: string; name: string }) => [
          recipient.id,
          recipient.name,
        ]
      )
    );

    const counts: Record<string, number> = {};

    for (const job of jobs) {
      counts[job.status] = (counts[job.status] ?? 0) + 1;
    }

    const formattedJobs = jobs.map((job: {
      id: string;
      recipientId: string;
      to: string;
      filename: string;
      status: string;
      attempts: number;
      error: string | null;
    }) => ({
      id: job.id,
      name: names.get(job.recipientId) ?? '',
      email: job.to,
      document: job.filename,
      status: job.status,
      attempts: job.attempts,
      error: job.error,
    }));

    return NextResponse.json({
      status: campaign.status,
      counts,
      total: jobs.length,
      mode: process.env.MAIL_MODE ?? 'mock',
      jobs: formattedJobs,
    });
  } catch (error) {
    console.error('[Campaign Status] Error:', error);

    return NextResponse.json(
      { error: 'Failed to fetch campaign status' },
      { status: 500 }
    );
  }
}
