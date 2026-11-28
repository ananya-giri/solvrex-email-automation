import { prisma } from './prisma';
import { getAccessTokenForUser, fetchMessageDetails } from './gmail';
import crypto from 'crypto';

function generateId() {
  return 'c' + crypto.randomBytes(12).toString('hex');
}

export interface EngineRunResult {
  account: string;
  userId: string;
  unreadCount: number;
  repliesSent: number;
  forwardsSent: number;
  errors: string[];
}

export interface CentralEngineSummary {
  success: boolean;
  timestamp: string;
  totalAccountsProcessed: number;
  totalRepliesSent: number;
  totalForwardsSent: number;
  results: EngineRunResult[];
}

// Memory cache of processed message IDs to avoid double-replies within instance lifetime
const processedMessageIds = new Set<string>();

// Lead keyword detection (Workflow 4 — matches PDF Section 7)
const LEAD_KEYWORDS = [
  'enquiry', 'inquiry', 'pricing', 'price', 'quote', 'interested',
  'services', 'proposal', 'partnership', 'demo', 'consultation', 'sales',
];

function isLeadEmail(subject: string, body: string): boolean {
  const combined = `${subject} ${body}`.toLowerCase();
  return LEAD_KEYWORDS.some(kw => combined.includes(kw));
}

/**
 * Template D — Follow-up reminder sent to self after configured gap (default 2 days).
 * PDF Section 8, Template D.
 */
function buildReminderBody(leadSender: string, leadSubject: string): string {
  return (
    `Reminder: this enquiry has had no follow-up action inside the set gap.\n\n` +
    `Lead email: ${leadSender}\n` +
    `Subject: ${leadSubject}\n\n` +
    `Open the Leads label in Gmail to handle it.`
  );
}

/**
 * Builds a valid RFC 2822 MIME message string encoded in base64url.
 */
function buildSimpleMime(to: string, from: string, subject: string, body: string, inReplyTo?: string, references?: string): string {
  const headers = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: =?UTF-8?B?${Buffer.from(subject).toString('base64')}?=`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
  ];

  if (inReplyTo) {
    headers.push(`In-Reply-To: ${inReplyTo}`);
    headers.push(`References: ${references || inReplyTo}`);
  }

  return headers.join('\r\n') + '\r\n\r\n' + Buffer.from(body).toString('base64');
}

/**
 * Sends a message via the official Gmail REST API using the user's OAuth access token.
 */
async function sendGmailMessage(
  accessToken: string,
  from: string,
  to: string,
  subject: string,
  body: string,
  threadId?: string,
  messageIdHeader?: string
): Promise<{ id: string }> {
  const mime = buildSimpleMime(to, from, subject, body, messageIdHeader, messageIdHeader);
  const raw = Buffer.from(mime).toString('base64url');

  const payload: Record<string, string> = { raw };
  if (threadId) {
    payload.threadId = threadId;
  }

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Gmail API send error (${res.status}): ${errorText.slice(0, 200)}`);
  }

  return (await res.json()) as { id: string };
}

/**
 * Removes the UNREAD label from a message so it won't be picked up again in subsequent polls.
 */
async function markMessageRead(accessToken: string, messageId: string): Promise<void> {
  await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/modify`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      removeLabelIds: ['UNREAD'],
    }),
  }).catch(() => {
    // Non-blocking fail
  });
}

/**
 * Extracts a friendly clean name from a From header (e.g., "Rahul Verma <rahul@xyz.com>" -> "Rahul Verma")
 */
function extractSenderName(from: string): string {
  if (!from) return 'there';
  const clean = from.split('<')[0].replace(/"/g, '').trim();
  return clean || 'there';
}

/**
 * Executes Central Multi-Tenant Automation Engine:
 * Loops through ALL connected accounts in the database (Raj, Aryan, Dipanwita, etc.).
 * For EACH connected account:
 * - Polls their unread emails.
 * - Workflow 1: Sends Auto-Reply from THAT user's connected Gmail!
 * - Workflow 3: Forwards critical / urgent emails from THAT user's connected Gmail!
 * - Logs activities to AutomationLog & increments AutomationWorkflowState.
 */
export async function runCentralAutomationsEngine(): Promise<CentralEngineSummary> {
  const summary: CentralEngineSummary = {
    success: true,
    timestamp: new Date().toISOString(),
    totalAccountsProcessed: 0,
    totalRepliesSent: 0,
    totalForwardsSent: 0,
    results: [],
  };

  const isMock = process.env.MAIL_MODE === 'mock';

  // 1. Fetch all connected email accounts
  let accounts: Array<{ userId: string; emailAddress: string }> = [];
  try {
    accounts = (await prisma.connectedEmailAccount.findMany({
      select: { userId: true, emailAddress: true },
    })) as Array<{ userId: string; emailAddress: string }>;
  } catch (err) {
    console.error('[Central Engine] Failed to query ConnectedEmailAccount:', err);
    return { ...summary, success: false };
  }

  summary.totalAccountsProcessed = accounts.length;

  for (const acct of accounts) {
    const accountResult: EngineRunResult = {
      account: acct.emailAddress,
      userId: acct.userId,
      unreadCount: 0,
      repliesSent: 0,
      forwardsSent: 0,
      errors: [],
    };

    try {
      if (isMock) {
        // Mock Mode Simulation for testing environments
        accountResult.unreadCount = 1;
        summary.results.push(accountResult);
        continue;
      }

      // Live Gmail Mode: obtain OAuth access token
      const accessToken = await getAccessTokenForUser(prisma, acct.userId);

      // List unread messages
      const listRes = await fetch(
        'https://gmail.googleapis.com/gmail/v1/users/me/messages?q=is:unread&maxResults=10',
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );

      if (!listRes.ok) {
        throw new Error(`Failed to list unread messages (${listRes.status})`);
      }

      const listData = (await listRes.json()) as { messages?: Array<{ id: string; threadId: string }> };
      const messages = listData.messages ?? [];
      accountResult.unreadCount = messages.length;

      for (const m of messages) {
        if (processedMessageIds.has(m.id)) continue;

        try {
          // Fetch full message details
          const msg = await fetchMessageDetails(accessToken, m.id);
          const from = msg.from || '';
          const subject = msg.subject || '';
          const snippet = msg.snippet || '';
          const body = msg.body || '';
          const fullContent = `${subject} \n ${snippet} \n ${body}`.toLowerCase();

          // ==========================================
          // SAFETY LOOP PREVENTIONS (PDF Section 4, p.6)
          // ==========================================
          const isSelf = from.toLowerCase().includes(acct.emailAddress.toLowerCase());
          const isNoReply =
            from.toLowerCase().includes('noreply') ||
            from.toLowerCase().includes('no-reply') ||
            from.toLowerCase().includes('mailer-daemon') ||
            from.toLowerCase().includes('notifications');
          const isThreadRe = subject.trim().toLowerCase().startsWith('re:');

          // ==========================================
          // WORKFLOW 1: Auto-Reply to New Emails
          // ==========================================
          if (!isSelf && !isNoReply && !isThreadRe) {
            const senderName = extractSenderName(from);
            const senderEmailMatch = from.match(/<([^>]+)>/);
            const toEmail = senderEmailMatch ? senderEmailMatch[1] : from;

            // Template A as approved by Solvrex team
            const replyBody = `Hi ${senderName},\n\nThanks for your email. We have received it and will reply within one working day.\n\nBest regards,\nSolvrex Support Team`;

            await sendGmailMessage(
              accessToken,
              acct.emailAddress,
              toEmail,
              subject.startsWith('Re:') ? subject : `Re: ${subject}`,
              replyBody,
              msg.threadId
            );

            accountResult.repliesSent++;
            summary.totalRepliesSent++;

            // Log to AutomationLog (with userId for per-user scoping)
            await prisma.automationLog.create({
              data: {
                id: generateId(),
                workflowName: '1. Auto-Reply to New Emails',
                action: 'replied',
                sender: from,
                subject: subject,
                detail: `Autonomous reply sent from ${acct.emailAddress}`,
                status: 'SUCCESS',
                userId: acct.userId,
              } as any,
            }).catch(() => {});

            // Update Workflow State
            await prisma.automationWorkflowState.upsert({
              where: { key: 'auto-reply' },
              create: {
                id: generateId(),
                key: 'auto-reply',
                name: '1. Auto-Reply to New Emails',
                status: 'ACTIVE',
                lastRunAt: new Date(),
                totalRuns: 1,
              },
              update: {
                lastRunAt: new Date(),
                totalRuns: { increment: 1 },
              },
            }).catch(() => {});

            // ==========================================
            // WORKFLOW 4: Lead Follow-Up — record lead
            // ==========================================
            // If this is a lead email, track it for a follow-up reminder (PDF Section 7)
            if (isLeadEmail(subject, body)) {
              await (prisma as any).leadFollowUp.create({
                data: {
                  id: generateId(),
                  userId: acct.userId,
                  emailAddress: acct.emailAddress,
                  sender: from,
                  subject: subject,
                  threadId: msg.threadId || null,
                  followUpGapMs: Number(process.env.LEAD_FOLLOWUP_GAP_MS ?? 172800000),
                  status: 'PENDING',
                },
              }).catch(() => {});

              // Log the lead acknowledgement
              await prisma.automationLog.create({
                data: {
                  id: generateId(),
                  workflowName: '4. Lead Follow-Up Automation',
                  action: 'lead',
                  sender: from,
                  subject: subject,
                  detail: `Lead acknowledged from ${acct.emailAddress}; follow-up reminder queued`,
                  status: 'SUCCESS',
                  userId: acct.userId,
                } as any,
              }).catch(() => {});

              await prisma.automationWorkflowState.upsert({
                where: { key: 'lead-followup' },
                create: {
                  id: generateId(),
                  key: 'lead-followup',
                  name: '4. Lead Follow-Up Automation',
                  status: 'ACTIVE',
                  lastRunAt: new Date(),
                  totalRuns: 1,
                },
                update: {
                  lastRunAt: new Date(),
                  totalRuns: { increment: 1 },
                },
              }).catch(() => {});
            }
          }

          // ==========================================
          // WORKFLOW 3: Forward Specific Emails to Team
          // ==========================================
          const isUrgent =
            fullContent.includes('urgent') ||
            fullContent.includes('asap') ||
            fullContent.includes('emergency') ||
            fullContent.includes('escalation') ||
            fullContent.includes('invoice') ||
            fullContent.includes('payment');

          if (isUrgent && !isSelf) {
            const forwardSubject = `[FORWARDED TO TEAM]: ${subject}`;
            const istDateStr = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

            const forwardBody = `Hi Team,\n\nAn incoming email requires your urgent attention:\n\nFrom: ${from}\nSubject: ${subject}\nReceived At: ${istDateStr}\n\nMessage Preview:\n${snippet || body.slice(0, 300)}\n\n---\nForwarded automatically by Solvrex Central Engine from ${acct.emailAddress}`;

            // Forward to default team address or admin
            const teamEmail = process.env.TEAM_FORWARD_EMAIL || 'dasdipanwita2004@gmail.com';

            await sendGmailMessage(
              accessToken,
              acct.emailAddress,
              teamEmail,
              forwardSubject,
              forwardBody
            );

            accountResult.forwardsSent++;
            summary.totalForwardsSent++;

            // Log to AutomationLog
            await prisma.automationLog.create({
              data: {
                id: generateId(),
                workflowName: '3. Forward Specific Emails to Team',
                action: 'forwarded',
                sender: from,
                subject: subject,
                detail: `Urgent email forwarded by ${acct.emailAddress} to ${teamEmail}`,
                status: 'SUCCESS',
                userId: acct.userId,
              } as any,
            }).catch(() => {});

            // Update Workflow State
            await prisma.automationWorkflowState.upsert({
              where: { key: 'forward-team' },
              create: {
                id: generateId(),
                key: 'forward-team',
                name: '3. Forward Specific Emails to Team',
                status: 'ACTIVE',
                lastRunAt: new Date(),
                totalRuns: 1,
              },
              update: {
                lastRunAt: new Date(),
                totalRuns: { increment: 1 },
              },
            }).catch(() => {});
          }

          // Mark read and mark processed
          await markMessageRead(accessToken, msg.id);
          processedMessageIds.add(msg.id);
        } catch (msgErr: any) {
          const errMsg = `Msg ${m.id} error: ${msgErr.message}`;
          accountResult.errors.push(errMsg);

          await prisma.automationLog.create({
            data: {
              id: generateId(),
              workflowName: 'Central Automations Engine',
              action: 'error',
              sender: acct.emailAddress,
              subject: `[Message Error] ${m.id}`,
              detail: errMsg,
              status: 'ERROR',
              userId: acct.userId,
            } as any,
          }).catch(() => {});
        }
      }
    } catch (acctErr: any) {
      const errMsg = acctErr.message || 'Unknown account error';
      accountResult.errors.push(errMsg);

      await prisma.automationLog.create({
        data: {
          id: generateId(),
          workflowName: 'Central Automations Engine',
          action: 'error',
          sender: acct.emailAddress,
          subject: '[Account Error] Google OAuth issue',
          detail: errMsg,
          status: 'ERROR',
          userId: acct.userId,
        } as any,
      }).catch(() => {});
    }

    summary.results.push(accountResult);
  }

  return summary;
}

/**
 * Workflow 4 — Tick: scan for overdue lead follow-ups and send Template D reminders.
 * PDF Section 7: "a follow-up nudge to you if nobody has replied — so no enquiry sits unanswered."
 *
 * Runs on every worker tick (throttled: only acts when leads are overdue).
 * Configurable gap: LEAD_FOLLOWUP_GAP_MS env var (default: 172800000 = 2 days).
 */
export async function tickLeadFollowups(): Promise<void> {
  const followUpGapMs = Number(process.env.LEAD_FOLLOWUP_GAP_MS ?? 172800000);
  const cutoff = new Date(Date.now() - followUpGapMs);

  let overdue: Array<{
    id: string;
    userId: string;
    emailAddress: string;
    sender: string;
    subject: string;
  }> = [];

  try {
    overdue = await (prisma as any).leadFollowUp.findMany({
      where: {
        status: 'PENDING',
        acknowledgedAt: { lte: cutoff },
        reminderSentAt: null,
      },
      take: 10,
      select: {
        id: true,
        userId: true,
        emailAddress: true,
        sender: true,
        subject: true,
      },
    });
  } catch {
    // LeadFollowUp table may not exist yet (migration pending) — skip silently
    return;
  }

  if (overdue.length === 0) return;

  const isMock = process.env.MAIL_MODE === 'mock';

  for (const lead of overdue) {
    try {
      if (!isMock) {
        const accessToken = await getAccessTokenForUser(prisma, lead.userId);

        // Template D — Follow-up reminder to self (PDF Section 8)
        const reminderSubject = `Follow up: lead enquiry - ${lead.subject}`;
        const reminderBody = buildReminderBody(lead.sender, lead.subject);

        await sendGmailMessage(
          accessToken,
          lead.emailAddress,
          lead.emailAddress, // to self
          reminderSubject,
          reminderBody
        );
      }

      // Mark as REMINDED
      await (prisma as any).leadFollowUp.update({
        where: { id: lead.id },
        data: {
          reminderSentAt: new Date(),
          status: 'REMINDED',
        },
      });

      // Log it
      await prisma.automationLog.create({
        data: {
          id: generateId(),
          workflowName: '4. Lead Follow-Up Automation',
          action: 'lead',
          sender: lead.sender,
          subject: `[Reminder] ${lead.subject}`,
          detail: `Follow-up reminder sent to ${lead.emailAddress}`,
          status: 'SUCCESS',
          userId: lead.userId,
        } as any,
      }).catch(() => {});

      // Update workflow state
      await prisma.automationWorkflowState.upsert({
        where: { key: 'lead-followup' },
        create: {
          id: generateId(),
          key: 'lead-followup',
          name: '4. Lead Follow-Up Automation',
          status: 'ACTIVE',
          lastRunAt: new Date(),
          totalRuns: 1,
        },
        update: {
          lastRunAt: new Date(),
          totalRuns: { increment: 1 },
        },
      }).catch(() => {});

      console.log(`[Lead Follow-Up] Reminder sent for lead "${lead.subject}" (${lead.sender})`);
    } catch (err: any) {
      console.error(`[Lead Follow-Up] Failed for lead ${lead.id}:`, err.message);
      await prisma.automationLog.create({
        data: {
          id: generateId(),
          workflowName: '4. Lead Follow-Up Automation',
          action: 'lead',
          sender: lead.sender,
          subject: `[Failed Reminder] ${lead.subject}`,
          detail: err.message || 'Failed to send follow-up reminder',
          status: 'ERROR',
          userId: lead.userId,
        } as any,
      }).catch(() => {});
    }
  }
}
