import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/session';
import { control, type Action } from '@/lib/service';
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const user = await getUser();
  const c = user && await prisma.campaign.findUnique({ where: { id: params.id } });
  if (!user || !c || c.userId !== user.id) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const { action } = await req.json();
  if (!['start', 'pause', 'resume', 'cancel', 'retry'].includes(action)) return NextResponse.json({ error: 'Bad action' }, { status: 400 });
  try { return NextResponse.json({ status: await control(prisma, params.id, action as Action) }); }
  catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 400 }); }
}
