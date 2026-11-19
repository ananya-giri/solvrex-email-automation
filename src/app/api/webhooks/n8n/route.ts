import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

function generateId() {
  return 'c' + crypto.randomBytes(12).toString('hex');
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const workflowName = body.workflow || body.workflowName || 'Auto-Reply';
    const action = body.action || 'replied';
    const sender = body.sender || body.from || 'Unknown Sender';
    const subject = body.subject || '(No Subject)';
    const detail = body.detail || body.message || null;
    const status = (body.status || 'SUCCESS').toUpperCase();

    let workflowKey = 'auto-reply';
    if (workflowName.toLowerCase().includes('sort') || workflowName.toLowerCase().includes('label')) {
      workflowKey = 'sort-label';
    } else if (workflowName.toLowerCase().includes('forward')) {
      workflowKey = 'forward-team';
    } else if (workflowName.toLowerCase().includes('lead') || workflowName.toLowerCase().includes('follow')) {
      workflowKey = 'lead-followup';
    }

    const logId = generateId();
    const wfId = generateId();

    if ((prisma as any).automationLog) {
      await (prisma as any).automationLog.create({
        data: {
          id: logId,
          workflowName,
          action,
          sender,
          subject,
          detail,
          status,
        },
      });

      await (prisma as any).automationWorkflowState.upsert({
        where: { key: workflowKey },
        create: {
          id: wfId,
          key: workflowKey,
          name: workflowName,
          status: 'ACTIVE',
          lastRunAt: new Date(),
          totalRuns: 1,
        },
        update: {
          lastRunAt: new Date(),
          totalRuns: { increment: 1 },
        },
      });
    } else {
      // Direct raw query fallback if Prisma Client in memory hasn't reloaded yet
      await prisma.$executeRawUnsafe(
        `INSERT INTO "AutomationLog" ("id", "workflowName", "action", "sender", "subject", "detail", "status", "createdAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
        logId, workflowName, action, sender, subject, detail, status
      );

      await prisma.$executeRawUnsafe(
        `INSERT INTO "AutomationWorkflowState" ("id", "key", "name", "status", "lastRunAt", "totalRuns", "updatedAt")
         VALUES ($1, $2, $3, 'ACTIVE', NOW(), 1, NOW())
         ON CONFLICT ("key") DO UPDATE SET "lastRunAt" = NOW(), "totalRuns" = "AutomationWorkflowState"."totalRuns" + 1, "updatedAt" = NOW()`,
        wfId, workflowKey, workflowName
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Automation execution recorded successfully',
      id: logId,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('Error logging n8n automation event:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to process webhook' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    status: 'online',
    endpoint: '/api/webhooks/n8n',
    accepts: ['workflow', 'action', 'sender', 'subject', 'detail', 'status'],
  });
}
