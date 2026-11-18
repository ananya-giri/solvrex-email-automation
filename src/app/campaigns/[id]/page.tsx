import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import CampaignLive from '@/components/CampaignLive';
export const dynamic = 'force-dynamic';
export default async function CampaignPage({ params }: { params: { id: string } }) {
  const u = await requireUser();
  const c = await prisma.campaign.findUnique({ where: { id: params.id } });
  if (!c || c.userId !== u.id) notFound();
  return <CampaignLive id={c.id} name={c.name} />;
}
