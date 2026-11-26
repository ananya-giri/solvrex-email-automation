
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/session';

type RouteContext = {
  params: {
    id: string;
  };
};

export async function DELETE(
  req: Request,
  { params }: RouteContext
) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  try {
    // Fetch only the ownership field required.
    const campaign = await prisma.campaign.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        userId: true,
      },
    });

    if (!campaign || campaign.userId !== user.id) {
      return NextResponse.json(
        { error: 'Campaign not found' },
        { status: 404 }
      );
    }

    // Delete related records atomically.
    await prisma.$transaction(async (tx: any) => {
      await tx.emailLog.deleteMany({
        where: {
          job: {
            campaignId: params.id,
          },
        },
      });

      await tx.emailJob.deleteMany({
        where: {
          campaignId: params.id,
        },
      });

      await tx.recipient.deleteMany({
        where: {
          campaignId: params.id,
        },
      });

      await tx.document.deleteMany({
        where: {
          campaignId: params.id,
        },
      });

      await tx.campaign.delete({
        where: {
          id: params.id,
        },
      });
    });

    return NextResponse.json({
      success: true,
    });
  } catch (e) {
    console.error('[Campaign Delete] Error:', e);

    return NextResponse.json(
      {
        error:
          e instanceof Error
            ? e.message
            : 'Failed to delete campaign',
      },
      { status: 500 }
    );
  }
}

export async function POST(
  req: Request,
  { params }: RouteContext
) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  try {
    // Fetch only campaign and recipient fields needed for duplication.
    const campaign = await prisma.campaign.findUnique({
      where: {
        id: params.id,
      },
      select: {
        id: true,
        userId: true,
        name: true,
        recipients: {
          select: {
            name: true,
            email: true,
            documentRef: true,
            subject: true,
            message: true,
            mappingConfirmed: true,
          },
        },
      },
    });

    if (!campaign || campaign.userId !== user.id) {
      return NextResponse.json(
        { error: 'Campaign not found' },
        { status: 404 }
      );
    }

    const body = await req.json();

    if (body.action !== 'duplicate') {
      return NextResponse.json(
        { error: 'Unsupported action' },
        { status: 400 }
      );
    }

    // Create campaign and recipients in one transaction.
    const duplicated = await prisma.$transaction(
      async (tx: any) => {
        const newCampaign = await tx.campaign.create({
          data: {
            userId: user.id,
            name: `${campaign.name} (Copy)`,
            status: 'DRAFT',
          },
          select: {
            id: true,
          },
        });

        if (campaign.recipients.length > 0) {
          await tx.recipient.createMany({
            data: campaign.recipients.map((r: {
              name: string;
              email: string;
              documentRef: string;
              subject: string | null;
              message: string | null;
              mappingConfirmed: boolean;
            }) => ({
              campaignId: newCampaign.id,
              name: r.name,
              email: r.email,
              documentRef: r.documentRef,
              subject: r.subject,
              message: r.message,
              mappingConfirmed: r.mappingConfirmed,
            })),
          });
        }

        return newCampaign;
      }
    );

    return NextResponse.json({
      success: true,
      id: duplicated.id,
    });
  } catch (e) {
    console.error('[Campaign Duplicate] Error:', e);

    return NextResponse.json(
      {
        error:
          e instanceof Error
            ? e.message
            : 'Duplicate failed',
      },
      { status: 500 }
    );
  }
}
