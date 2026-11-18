import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/session';

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const c = await prisma.campaign.findUnique({ where: { id: params.id } });
  if (!c || c.userId !== user.id) {
    return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
  }

  try {
    // Delete in relational order
    await prisma.emailLog.deleteMany({
      where: { job: { campaignId: params.id } },
    });
    await prisma.emailJob.deleteMany({
      where: { campaignId: params.id },
    });
    await prisma.recipient.deleteMany({
      where: { campaignId: params.id },
    });
    await prisma.document.deleteMany({
      where: { campaignId: params.id },
    });
    await prisma.campaign.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Failed to delete campaign' }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const c = await prisma.campaign.findUnique({
    where: { id: params.id },
    include: { recipients: true, documents: true },
  });
  if (!c || c.userId !== user.id) {
    return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
  }

  try {
    const body = await req.json();
    if (body.action === 'duplicate') {
      const duplicated = await prisma.campaign.create({
        data: {
          userId: user.id,
          name: `${c.name} (Copy)`,
          status: 'DRAFT',
        },
      });

      // Duplicate recipients
      if (c.recipients?.length) {
        await prisma.recipient.createMany({
          data: c.recipients.map((r: any) => ({
            campaignId: duplicated.id,
            name: r.name,
            email: r.email,
            documentRef: r.documentRef,
            subject: r.subject,
            message: r.message,
            mappingConfirmed: r.mappingConfirmed,
          })),
        });
      }

      return NextResponse.json({ success: true, id: duplicated.id });
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Duplicate failed' }, { status: 500 });
  }
}
