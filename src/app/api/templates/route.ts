import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/session';

export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const templates = await prisma.emailTemplate.findMany({
      where: { userId: user.id },
      orderBy: { id: 'desc' },
    });
    return NextResponse.json({ templates });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Failed to fetch templates' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const { name, subject, body: templateBody } = body;

    if (!name || !subject || !templateBody) {
      return NextResponse.json({ error: 'Name, subject and body are required' }, { status: 400 });
    }

    const template = await prisma.emailTemplate.create({
      data: {
        userId: user.id,
        name: String(name).trim(),
        subject: String(subject).trim(),
        body: String(templateBody).trim(),
      },
    });

    return NextResponse.json({ template }, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Failed to create template' }, { status: 500 });
  }
}
