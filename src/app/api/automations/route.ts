/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUser, requireUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const startOfWeek = new Date();
    startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
    startOfWeek.setHours(0, 0, 0, 0);

    let allLogs: any[] = [];
    let recentLogs: any[] = [];
    let failedLogs: any[] = [];
    let workflowStates: any[] = [];

    if ((prisma as any).automationLog) {
      [allLogs, recentLogs, failedLogs, workflowStates] = await Promise.all([
        (prisma as any).automationLog.findMany({
          where: { createdAt: { gte: startOfWeek } },
          select: { action: true, status: true, createdAt: true },
        }),
        (prisma as any).automationLog.findMany({
          orderBy: { createdAt: 'desc' },
          take: 20,
        }),
        (prisma as any).automationLog.findMany({
          where: { status: 'ERROR' },
          orderBy: { createdAt: 'desc' },
          take: 10,
        }),
        (prisma as any).automationWorkflowState.findMany(),
      ]);
    } else {
      // Direct raw query fallback
      [allLogs, recentLogs, failedLogs, workflowStates] = await Promise.all([
        (prisma.$queryRawUnsafe(
          `SELECT "action", "status", "createdAt" FROM "AutomationLog" WHERE "createdAt" >= $1`,
          startOfWeek
        ) as Promise<any[]>).catch(() => []),
        (prisma.$queryRawUnsafe(
          `SELECT * FROM "AutomationLog" ORDER BY "createdAt" DESC LIMIT 20`
        ) as Promise<any[]>).catch(() => []),
        (prisma.$queryRawUnsafe(
          `SELECT * FROM "AutomationLog" WHERE "status" = 'ERROR' ORDER BY "createdAt" DESC LIMIT 10`
        ) as Promise<any[]>).catch(() => []),
        (prisma.$queryRawUnsafe(
          `SELECT * FROM "AutomationWorkflowState"`
        ) as Promise<any[]>).catch(() => []),
      ]);
    }

    // Counts computation
    const counts = {
      repliedToday: allLogs.filter((l: any) => l.action === 'replied' && new Date(l.createdAt) >= startOfToday).length,
      repliedThisWeek: allLogs.filter((l: any) => l.action === 'replied').length,
      labelledToday: allLogs.filter((l: any) => l.action === 'labelled' && new Date(l.createdAt) >= startOfToday).length,
      labelledThisWeek: allLogs.filter((l: any) => l.action === 'labelled').length,
      forwardedToday: allLogs.filter((l: any) => l.action === 'forwarded' && new Date(l.createdAt) >= startOfToday).length,
      forwardedThisWeek: allLogs.filter((l: any) => l.action === 'forwarded').length,
      leadsToday: allLogs.filter((l: any) => l.action === 'lead' && new Date(l.createdAt) >= startOfToday).length,
      leadsThisWeek: allLogs.filter((l: any) => l.action === 'lead').length,
      failedToday: allLogs.filter((l: any) => l.status === 'ERROR' && new Date(l.createdAt) >= startOfToday).length,
    };

    // Standard 4 workflows default
    const standardWorkflows = [
      { key: 'auto-reply', name: '1. Auto-Reply to New Emails', defaultDescription: 'Sends instant acknowledgement to legitimate emails' },
      { key: 'sort-label', name: '2. Sort & Label Incoming Mail', defaultDescription: 'Categorizes incoming mail into Leads, Support, etc.' },
      { key: 'forward-team', name: '3. Forward Specific Emails to Team', defaultDescription: 'Dispatches critical alerts to team inbox' },
      { key: 'lead-followup', name: '4. Lead Follow-Up Automation', defaultDescription: 'Nudges and tracks sales enquiries' },
    ];

    const workflows = standardWorkflows.map((sw: any) => {
      const state = workflowStates.find((s: any) => s.key === sw.key);
      return {
        key: sw.key,
        name: sw.name,
        description: sw.defaultDescription,
        status: state?.status || 'ACTIVE',
        lastRunAt: state?.lastRunAt || null,
        totalRuns: state?.totalRuns || 0,
      };
    });

    return NextResponse.json({
      success: true,
      counts,
      workflows,
      recentLogs,
      failedLogs,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireUser();
    const body = await req.json();
    const { key, action } = body;

    if (!key) {
      return NextResponse.json({ success: false, error: 'Workflow key is required' }, { status: 400 });
    }

    const newStatus = action === 'pause' ? 'PAUSED' : 'ACTIVE';

    if ((prisma as any).automationWorkflowState) {
      const updated = await (prisma as any).automationWorkflowState.upsert({
        where: { key },
        create: {
          key,
          name: key,
          status: newStatus,
        },
        update: {
          status: newStatus,
        },
      });
      return NextResponse.json({ success: true, updated });
    } else {
      await prisma.$executeRawUnsafe(
        `INSERT INTO "AutomationWorkflowState" ("id", "key", "name", "status", "updatedAt")
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT ("key") DO UPDATE SET "status" = $4, "updatedAt" = NOW()`,
        'c' + Date.now(), key, key, newStatus
      );
      return NextResponse.json({ success: true, status: newStatus });
    }
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
