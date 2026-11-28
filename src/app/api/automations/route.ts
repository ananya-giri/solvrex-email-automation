
/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const now = new Date();

    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const startOfWeek = new Date(now);
    startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
    startOfWeek.setHours(0, 0, 0, 0);

    const [aggregateRows, recentLogs, failedLogs, workflowStates] =
      await Promise.all([
        prisma.$queryRawUnsafe(
          `SELECT
            COUNT(*) FILTER (WHERE "action" = 'replied' AND "createdAt" >= $1 AND ("userId" IS NULL OR "userId" = $3))::int AS "repliedToday",
            COUNT(*) FILTER (WHERE "action" = 'replied' AND ("userId" IS NULL OR "userId" = $3))::int AS "repliedThisWeek",
            COUNT(*) FILTER (WHERE "action" = 'labelled' AND "createdAt" >= $1 AND ("userId" IS NULL OR "userId" = $3))::int AS "labelledToday",
            COUNT(*) FILTER (WHERE "action" = 'labelled' AND ("userId" IS NULL OR "userId" = $3))::int AS "labelledThisWeek",
            COUNT(*) FILTER (WHERE "action" = 'forwarded' AND "createdAt" >= $1 AND ("userId" IS NULL OR "userId" = $3))::int AS "forwardedToday",
            COUNT(*) FILTER (WHERE "action" = 'forwarded' AND ("userId" IS NULL OR "userId" = $3))::int AS "forwardedThisWeek",
            COUNT(*) FILTER (WHERE "action" = 'lead' AND "createdAt" >= $1 AND ("userId" IS NULL OR "userId" = $3))::int AS "leadsToday",
            COUNT(*) FILTER (WHERE "action" = 'lead' AND ("userId" IS NULL OR "userId" = $3))::int AS "leadsThisWeek",
            COUNT(*) FILTER (WHERE "status" = 'ERROR' AND "createdAt" >= $1 AND ("userId" IS NULL OR "userId" = $3))::int AS "failedToday"
          FROM "AutomationLog"
          WHERE "createdAt" >= $2 AND ("userId" IS NULL OR "userId" = $3)`,
          startOfToday,
          startOfWeek,
          user.id
        ),

        (prisma as any).automationLog.findMany({
          where: {
            OR: [{ userId: user.id }, { userId: null }],
          },
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            id: true,
            workflowName: true,
            action: true,
            sender: true,
            subject: true,
            detail: true,
            status: true,
            createdAt: true,
          },
        }),

        (prisma as any).automationLog.findMany({
          where: {
            status: 'ERROR',
            OR: [{ userId: user.id }, { userId: null }],
          },
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            id: true,
            workflowName: true,
            action: true,
            sender: true,
            subject: true,
            detail: true,
            status: true,
            createdAt: true,
          },
        }),

        (prisma as any).automationWorkflowState.findMany({
          select: {
            key: true,
            status: true,
            lastRunAt: true,
            totalRuns: true,
          },
        }),
      ]);

    const counts = aggregateRows[0] || {
      repliedToday: 0,
      repliedThisWeek: 0,
      labelledToday: 0,
      labelledThisWeek: 0,
      forwardedToday: 0,
      forwardedThisWeek: 0,
      leadsToday: 0,
      leadsThisWeek: 0,
      failedToday: 0,
    };

    const standardWorkflows = [
      {
        key: 'auto-reply',
        name: '1. Auto-Reply to New Emails',
        defaultDescription: 'Sends instant acknowledgement to legitimate emails',
      },
      {
        key: 'sort-label',
        name: '2. Sort & Label Incoming Mail',
        defaultDescription: 'Categorizes incoming mail into Leads, Support, etc.',
      },
      {
        key: 'forward-team',
        name: '3. Forward Specific Emails to Team',
        defaultDescription: 'Dispatches critical alerts to team inbox',
      },
      {
        key: 'lead-followup',
        name: '4. Lead Follow-Up Automation',
        defaultDescription: 'Nudges and tracks sales enquiries',
      },
    ];

    const stateMap = new Map(
      workflowStates.map((state: any) => [state.key, state])
    );

    const workflows = standardWorkflows.map((workflow) => {
      const state: any = stateMap.get(workflow.key);

      return {
        key: workflow.key,
        name: workflow.name,
        description: workflow.defaultDescription,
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
    console.error('[Automation API] GET error:', err);

    return NextResponse.json(
      { success: false, error: 'Unable to load automation data' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { key, action } = body;

    if (!key) {
      return NextResponse.json(
        { success: false, error: 'Workflow key is required' },
        { status: 400 }
      );
    }

    const allowedKeys = [
      'auto-reply',
      'sort-label',
      'forward-team',
      'lead-followup',
    ];

    if (!allowedKeys.includes(key)) {
      return NextResponse.json(
        { success: false, error: 'Invalid workflow key' },
        { status: 400 }
      );
    }

    if (action !== 'pause' && action !== 'resume') {
      return NextResponse.json(
        { success: false, error: 'Invalid workflow action' },
        { status: 400 }
      );
    }

    const newStatus = action === 'pause' ? 'PAUSED' : 'ACTIVE';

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
  } catch (err: any) {
    console.error('[Automation API] POST error:', err);

    return NextResponse.json(
      { success: false, error: 'Unable to update workflow' },
      { status: 500 }
    );
  }
}
