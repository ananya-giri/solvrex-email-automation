/* eslint-disable @typescript-eslint/no-explicit-any */
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import WelcomeHeader from '@/components/WelcomeHeader';
import KpiCards from '@/components/KpiCards';
import ActivityChart, { DailyDataPoint } from '@/components/ActivityChart';
import CampaignPerformance from '@/components/CampaignPerformance';
import RecentCampaignsTable, { CampaignItem } from '@/components/RecentCampaignsTable';

export const dynamic = 'force-dynamic';

export default async function Dashboard() {
  const u = await requireUser();

  // Fetch real database records in parallel
  const [groups, camps, docsCount]: [any[], any[], number] = await Promise.all([
    prisma.emailJob.groupBy({
      by: ['status'],
      where: { campaign: { userId: u.id } },
      _count: true,
    }),
    prisma.campaign.findMany({
      where: { userId: u.id },
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: {
        _count: { select: { jobs: true, documents: true } },
        jobs: { select: { status: true, updatedAt: true } },
      },
    }),
    prisma.document.count({
      where: { campaign: { userId: u.id } },
    }),
  ]);

  // Aggregate status counts
  const n = (s: string[]) =>
    groups.filter((g: any) => s.includes(g.status)).reduce((a: any, g: any) => a + g._count, 0);

  const processed = n(['SENT', 'FAILED', 'SKIPPED']);
  const sent = n(['SENT']);
  const failed = n(['FAILED']);
  const pending = n(['QUEUED', 'SENDING']);
  const documents = docsCount;

  // Breakdown of campaigns by status
  const campaignCounts = {
    total: camps.length,
    running: camps.filter((c: any) => c.status === 'RUNNING').length,
    approved: camps.filter((c: any) => c.status === 'APPROVED').length,
    completed: camps.filter((c: any) => c.status === 'COMPLETED').length,
    paused: camps.filter((c: any) => c.status === 'PAUSED').length,
    draft: camps.filter((c: any) => c.status === 'DRAFT').length,
  };

  // Build Recent Campaigns list
  const recentCampaigns: CampaignItem[] = camps.map((c: any) => {
    const jobs: any[] = c.jobs ?? [];
    const sentCount = jobs.filter((j: any) => j.status === 'SENT').length;
    const failedCount = jobs.filter((j: any) => j.status === 'FAILED').length;
    const pendingCount = jobs.filter((j: any) => ['QUEUED', 'SENDING'].includes(j.status)).length;

    return {
      id: c.id,
      name: c.name,
      status: c.status,
      totalJobs: c._count.jobs,
      sentJobs: sentCount,
      failedJobs: failedCount,
      pendingJobs: pendingCount,
      documentCount: c._count.documents,
      createdAt: c.createdAt.toISOString().slice(0, 10),
    };
  });

  const mailMode = process.env.MAIL_MODE ?? 'mock';

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* 1. Header with greeting, date filter, Create Campaign button & bell */}
      <WelcomeHeader userEmail={u.email} mailMode={mailMode} />

      {/* 2. Five KPI Cards with sparklines */}
      <KpiCards
        processed={processed}
        sent={sent}
        failed={failed}
        pending={pending}
        documents={documents}
      />

      {/* 3. Middle Section: Activity Chart (Left ~65%) & Campaign Performance (Right ~35%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8">
          <ActivityChart />
        </div>
        <div className="lg:col-span-4">
          <CampaignPerformance campaigns={recentCampaigns} />
        </div>
      </div>

      {/* 4. Bottom Section: Recent Campaigns Table */}
      <RecentCampaignsTable campaigns={recentCampaigns} />
    </div>
  );
}
