
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/session';
import { toCsv, toXlsx, type ReportRow } from '@/lib/reports';

type RouteContext = {
  params: {
    id: string;
  };
};

type JobData = {
  recipientId: string;
  to: string;
  filename: string;
  subject: string;
  status: string;
  updatedAt: Date;
  error: string | null;
};

type RecipientData = {
  id: string;
  name: string;
};

export async function GET(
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

    // Fetch only campaign ownership information.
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

    // Fetch only the fields required for the report.
    const [jobs, recipients]: [JobData[], RecipientData[]] =
      await Promise.all([
        prisma.emailJob.findMany({
          where: {
            campaignId: campaign.id,
          },
          select: {
            recipientId: true,
            to: true,
            filename: true,
            subject: true,
            status: true,
            updatedAt: true,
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

    // Create a lookup map for recipient names.
    const recipientNames = new Map<string, string>(
      recipients.map((recipient) => [
        recipient.id,
        recipient.name,
      ])
    );

    // Format report rows.
    const rows: ReportRow[] = jobs.map((job) => ({
      name: recipientNames.get(job.recipientId) ?? '',
      email: job.to,
      document: job.filename,
      subject: job.subject,
      status: job.status,
      timestamp: job.updatedAt.toISOString(),
      error: job.error ?? '',
    }));

    const format = new URL(req.url).searchParams.get('format');

    if (format === 'xlsx') {
      const buffer = await toXlsx(rows);

      return new NextResponse(
        new Uint8Array(buffer),
        {
          headers: {
            'Content-Type':
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition':
              'attachment; filename="report.xlsx"',
          },
        }
      );
    }

    return new NextResponse(toCsv(rows), {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition':
          'attachment; filename="report.csv"',
      },
    });
  } catch (error) {
    console.error('[Campaign Report] Error:', error);

    return NextResponse.json(
      { error: 'Failed to generate campaign report' },
      { status: 500 }
    );
  }
}
