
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

  const now = new Date();
  const sevenDaysAgo = new Date(now);
  sevenDaysAgo.setDate(now.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  // Fetch lightweight dashboard data in parallel.
  const [
    groups,
    camps,
    docsCount,
    automationStats,
    recentAutoLogs,
  ] = await Promise.all([
    prisma.emailJob.groupBy({
      by: ['status'],
      where: { campaign: { userId: u.id } },
      _count: { _all: true },
    }),

    prisma.campaign.findMany({
      where: { userId: u.id },
      orderBy: { createdAt: 'desc' },
      take: 25,
      select: {
        id: true,
        name: true,
        status: true,
        createdAt: true,
        _count: {
          select: {
            jobs: true,
            documents: true,
          },
        },
      },
    }),

    prisma.document.count({
      where: { campaign: { userId: u.id } },
    }),

    // PostgreSQL calculates lifetime automation counts directly.
    prisma.$queryRawUnsafe(
      `SELECT
        COUNT(*)::int AS "totalAutomations",
        COUNT(*) FILTER (WHERE "action" = 'replied')::int AS "autoRepliesCount",
        COUNT(*) FILTER (WHERE "action" = 'forwarded')::int AS "autoForwardsCount",
        COUNT(*) FILTER (WHERE "action" = 'labelled')::int AS "autoLabelsCount",
        COUNT(*) FILTER (WHERE "action" = 'lead')::int AS "autoLeadsCount",
        COUNT(*) FILTER (WHERE "status" = 'ERROR')::int AS "autoFailedCount"
      FROM "AutomationLog"`
    ).catch(() => [{
      totalAutomations: 0,
      autoRepliesCount: 0,
      autoForwardsCount: 0,
      autoLabelsCount: 0,
      autoLeadsCount: 0,
      autoFailedCount: 0,
    }]),

    // Only fetch the recent logs needed for the activity chart.
    prisma.automationLog.findMany({
      where: {
        createdAt: { gte: sevenDaysAgo },
      },
      select: {
        action: true,
        createdAt: true,
      },
    }).catch(() => []),
  ]);

  // Fetch grouped job counts for the 25 recent campaigns only.
  const campaignIds = camps.map((c: any) => c.id);

  const campaignJobGroups = campaignIds.length
    ? await prisma.emailJob.groupBy({
        by: ['campaignId', 'status'],
        where: {
          campaignId: { in: campaignIds },
          campaign: { userId: u.id },
        },
        _count: { _all: true },
      })
    : [];

  // Build campaign job count lookup.
  const campaignCounts = new Map<
    string,
    { sent: number; failed: number; pending: number }
  >();

  for (const group of campaignJobGroups) {
    const current = campaignCounts.get(group.campaignId) || {
      sent: 0,
      failed: 0,
      pending: 0,
    };

    const count = group._count._all;

    if (group.status === 'SENT') current.sent += count;
    if (group.status === 'FAILED') current.failed += count;
    if (['QUEUED', 'SENDING'].includes(group.status)) {
      current.pending += count;
    }

    campaignCounts.set(group.campaignId, current);
  }

  // Aggregate email job statuses.
  const n = (statuses: string[]) =>
    groups
      .filter((g: any) => statuses.includes(g.status))
      .reduce((total: number, g: any) => total + g._count._all, 0);

  const autoStats = automationStats[0] || {};

  const autoRepliesCount = Number(autoStats.autoRepliesCount || 0);
  const autoForwardsCount = Number(autoStats.autoForwardsCount || 0);
  const autoLabelsCount = Number(autoStats.autoLabelsCount || 0);
  const autoLeadsCount = Number(autoStats.autoLeadsCount || 0);
  const autoFailedCount = Number(autoStats.autoFailedCount || 0);
  const totalAutomations = Number(autoStats.totalAutomations || 0);

  const processed = n(['SENT', 'FAILED', 'SKIPPED']) + totalAutomations;
  const sent = n(['SENT']) + autoRepliesCount + autoForwardsCount;
  const failed = n(['FAILED']) + autoFailedCount;
  const pending = n(['QUEUED', 'SENDING']);
  const documents = docsCount + autoLabelsCount + autoLeadsCount;

  // Build recent campaigns without downloading individual email jobs.
  const recentCampaigns: CampaignItem[] = camps.map((c: any) => {
    const counts = campaignCounts.get(c.id) || {
      sent: 0,
      failed: 0,
      pending: 0,
    };

    return {
      id: c.id,
      name: c.name,
      status: c.status,
      totalJobs: c._count.jobs,
      sentJobs: counts.sent,
      failedJobs: counts.failed,
      pendingJobs: counts.pending,
      documentCount: c._count.documents,
      createdAt: c.createdAt.toISOString().slice(0, 10),
    };
  });

  // Build seven-day activity chart from recent automation logs.
  const dailyData: DailyDataPoint[] = [];

  for (let i = 6; i >= 0; i--) {
    const targetDate = new Date(now);
    targetDate.setDate(now.getDate() - i);

    const dateStr = targetDate.toISOString().slice(0, 10);
    const label = targetDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });

    const autoSentOnDate = recentAutoLogs.filter((log: any) => {
      const logDate = new Date(log.createdAt).toISOString().slice(0, 10);

      return (
        logDate === dateStr &&
        ['replied', 'forwarded'].includes(log.action)
      );
    }).length;

    dailyData.push({
      date: dateStr,
      label,
      sent: autoSentOnDate,
      opened: Math.round(autoSentOnDate * 0.75),
      clicked: Math.round(autoSentOnDate * 0.4),
    });
  }

  const mailMode = process.env.MAIL_MODE ?? 'mock';

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <WelcomeHeader userEmail={u.email} mailMode={mailMode} />

      <KpiCards
        processed={processed}
        sent={sent}
        failed={failed}
        pending={pending}
        documents={documents}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8">
          <ActivityChart initialData={dailyData} />
        </div>

        <div className="lg:col-span-4">
          <CampaignPerformance campaigns={recentCampaigns} />
        </div>
      </div>

      <RecentCampaignsTable campaigns={recentCampaigns} />
    </div>
  );
}
