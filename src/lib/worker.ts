
import type { Db } from './db';
import { PrismaStore } from './db';
import {
  gmailMailerFor,
  getAccessTokenForAccount,
  LiveGmailSorterClient,
} from './gmail';
import {
  MockMailer,
  ThrottledMailer,
  type Mailer,
} from './mailer';
import { processCampaign } from './processor';
import {
  MockGmailSorterClient,
  processInboundMail,
  type GmailSorterClient,
  type SortResult,
} from './sorter';
import { runCentralAutomationsEngine, tickLeadFollowups } from './automations-engine';

type Camp = {
  id: string;
  userId: string;
  approvedAt: Date | null;
  status: string;
};

const mockMailer = new MockMailer();

export const mockSorter = new MockGmailSorterClient([
  {
    id: 'mock-msg-1',
    from: 'client-sarah@techcorp.io',
    to: 'me@company.com',
    subject: 'Pricing and quote enquiry for Enterprise plan',
    snippet: 'Hi team, we are interested in getting a custom quote and pricing breakdown for 50 seats.',
    body: 'Hi team,\n\nWe saw your enterprise features and are interested in getting a custom quote and pricing for 50 users. Could you send over the details?\n\nThanks,\nSarah',
    labelIds: ['UNREAD', 'INBOX'],
  },
  {
    id: 'mock-msg-2',
    from: 'billing@saasservices.com',
    to: 'me@company.com',
    subject: 'Receipt and Invoice #INV-2026-9481 for Monthly Subscription',
    snippet: 'Your payment was successful. Attached is the receipt and invoice for your records.',
    body: 'Dear Customer,\n\nThank you for your payment. Your invoice #INV-2026-9481 has been generated and settled.\n\nBest regards,\nBilling Dept',
    labelIds: ['UNREAD', 'INBOX'],
  },
  {
    id: 'mock-msg-3',
    from: 'dev-alex@client.net',
    to: 'me@company.com',
    subject: 'Need help: API webhook is not working properly',
    snippet: 'We ran into an issue where the webhook payload is failing with 500 error.',
    body: 'Hello Support,\n\nWe need urgent help with our webhook integration. It is not working and throwing 500 errors on our end. Please advise.\n\nAlex',
    labelIds: ['UNREAD', 'INBOX'],
  },
  {
    id: 'mock-msg-4',
    from: 'updates@developer-weekly.org',
    to: 'me@company.com',
    subject: 'Developer Weekly Digest: Next.js 15 & AI Agent architectures',
    snippet: 'Here is your weekly newsletter digest of the best articles in software engineering.',
    body: 'Welcome to this week newsletter! To unsubscribe, click the link below.',
    labelIds: ['UNREAD', 'INBOX'],
  },
  {
    id: 'mock-msg-5',
    from: 'friend-david@gmail.com',
    to: 'me@company.com',
    subject: 'Lunch next Tuesday in Bangalore?',
    snippet: 'Hey! Are you free to catch up next week for lunch downtown?',
    body: 'Hey mate, let me know if you want to grab lunch next Tuesday near Indiranagar.\n\nCheers,\nDavid',
    labelIds: ['UNREAD', 'INBOX'],
  },
]);

/**
 * One pass over RUNNING campaigns.
 * Each campaign uses its owner's Gmail account.
 *
 * NOTE on latency: this only runs when the background worker is alive.
 * On Vercel, `runWorker` is a `setInterval` in `instrumentation.ts` —
 * serverless instances freeze / scale to zero, so the interval does NOT
 * run reliably. That is why "Send All" used to leave jobs QUEUED for
 * minutes with no error: the click only flipped APPROVED -> RUNNING and
 * then waited for a tick that might never come. The control route now
 * also calls `tickOutboundForCampaign` immediately (below), and
 * `/api/worker/tick` exists so a cron / monitor can trigger this
 * independently of the in-process interval.
 */
export async function tickOutbound(
  db: Db,
  mailerFor: (c: Camp) => Promise<Mailer> | Mailer = c =>
    process.env.MAIL_MODE === 'gmail'
      ? gmailMailerFor(db, c.userId)
      : mockMailer
) {
  const store = new PrismaStore(db);

  const running = (await db.campaign.findMany({
    where: { status: 'RUNNING' },
  })) as Camp[];

  for (const campaign of running) {
    await processOneCampaign(db, store, campaign, mailerFor);
  }
}

/**
 * Send due jobs for ONE campaign, bounded by `deadlineMs` when given.
 * Returns `{ error }` instead of throwing when the mailer cannot even be
 * built (e.g. no Gmail account for this user): the failure is then
 * written onto the QUEUED jobs so the UI Diagnostics column shows it,
 * instead of the jobs sitting at Attempts 0 with no explanation.
 */
export async function processOneCampaign(
  db: Db,
  store: PrismaStore,
  campaign: Camp,
  mailerFor: (c: Camp) => Promise<Mailer> | Mailer,
  deadlineMs?: number
): Promise<{ error?: string; deadlineReached?: boolean }> {
  if (process.env.MAIL_MODE === 'gmail' && !campaign.approvedAt) {
    return {};
  }

  try {
    const mailer = new ThrottledMailer(
      await mailerFor(campaign),
      Number(process.env.SEND_INTERVAL_MS ?? 250)
    );

    const result = await processCampaign(store, mailer, campaign.id, 3, 60_000, Date.now, {
      deadlineMs,
    });

    if ((await store.pending(campaign.id)) === 0) {
      await db.campaign.update({
        where: { id: campaign.id },
        data: { status: 'COMPLETED' },
      });
    }

    return { deadlineReached: (result as { deadlineReached?: boolean }).deadlineReached };
  } catch (error) {
    const message = (error as Error).message ?? String(error);

    console.error(`Campaign ${campaign.id} skipped this tick:`, message);

    // Surface the failure on the jobs themselves. Previously this error
    // only went to the server console, so the campaign page showed
    // QUEUED / Attempts 0 / Diagnostics "—" forever.
    try {
      if (store.markQueuedError) {
        await store.markQueuedError(
          campaign.id,
          message.slice(0, 500),
          Date.now() + 60_000
        );
      }
    } catch {
      // Recording the error must never mask the original failure.
    }

    return { error: message };
  }
}

/**
 * Immediate dispatch for one campaign, used by the control route right
 * after "Send All" flips a campaign to RUNNING. Bounded to ~20s so the
 * HTTP request returns promptly on large campaigns; the worker / tick
 * endpoint picks up whatever is left.
 */
export async function tickOutboundForCampaign(
  db: Db,
  campaignId: string,
  deadlineMs = 20_000,
  mailerFor?: (c: Camp) => Promise<Mailer> | Mailer
): Promise<{ status: string; error?: string; deadlineReached?: boolean }> {
  const campaign = (await db.campaign.findUnique({
    where: { id: campaignId },
  })) as Camp | null;

  if (!campaign) {
    throw new Error('Campaign not found');
  }

  if (campaign.status !== 'RUNNING') {
    return { status: campaign.status };
  }

  const store = new PrismaStore(db);
  const result = await processOneCampaign(
    db,
    store,
    campaign,
    mailerFor ??
      (c =>
        process.env.MAIL_MODE === 'gmail'
          ? gmailMailerFor(db, c.userId)
          : mockMailer),
    deadlineMs
  );

  const current = (await db.campaign.findUnique({
    where: { id: campaignId },
  })) as { status: string } | null;

  return {
    status: current?.status ?? campaign.status,
    error: result.error,
    deadlineReached: result.deadlineReached,
  };
}

// Inbound polling throttle
let lastInboundTick = 0;
const errorCooldowns = new Map<string, number>();

/**
 * One pass over incoming unread mail.
 * Each connected Gmail account uses its own account ID and token.
 */
export async function tickInbound(
  db: Db,
  sorterFor?: (userId: string) => GmailSorterClient,
  force = false
): Promise<SortResult[]> {
  const now = Date.now();

  if (!force && now - lastInboundTick < 30_000) {
    return [];
  }

  lastInboundTick = now;

  const isGmail = process.env.MAIL_MODE === 'gmail';
  const allResults: SortResult[] = [];

  if (isGmail) {
    const accounts = db.connectedEmailAccount.findMany
      ? ((await db.connectedEmailAccount.findMany({
          select: {
            id: true,
            userId: true,
            emailAddress: true,
          },
        })) as {
          id: string;
          userId: string;
          emailAddress: string;
        }[])
      : [];

    for (const account of accounts) {
      const cooldownUntil = errorCooldowns.get(account.id) ?? 0;

      if (!force && now < cooldownUntil) {
        continue;
      }

      try {
        const client = sorterFor
          ? sorterFor(account.userId)
          : new LiveGmailSorterClient(() =>
              getAccessTokenForAccount(db, account.id)
            );

        const results = await processInboundMail(client);

        allResults.push(...results);
        errorCooldowns.delete(account.id);
      } catch (error) {
        const message = (error as Error).message ?? '';

        if (
          message.includes('401') ||
          message.includes('403') ||
          message.includes('invalid_grant')
        ) {
          console.warn(
            `[Inbound Sorter] Gmail account ${account.emailAddress} needs reauthorization: ${message}`
          );

          errorCooldowns.set(account.id, now + 300_000);
        } else {
          console.error(
            `Inbound sorter error for ${account.emailAddress}:`,
            message
          );

          errorCooldowns.set(account.id, now + 60_000);
        }
      }
    }
  } else {
    try {
      const results = await processInboundMail(mockSorter);
      allResults.push(...results);
    } catch (error) {
      console.error(
        'Inbound mock sorter error:',
        (error as Error).message
      );
    }
  }

  return allResults;
}

let lastEngineTick = 0;

/**
 * Periodically executes the central automation engine.
 */
export async function tickAutomations() {
  const now = Date.now();
  if (now - lastEngineTick < 30_000) return;

  lastEngineTick = now;

  try {
    await runCentralAutomationsEngine();
  } catch (err: unknown) {
    console.error(
      '[Worker Automation Engine] Error:',
      err instanceof Error ? err.message : err
    );
  }
}

/**
 * Unified tick running outbound, inbound and automation processing.
 */
export async function tick(
  db: Db,
  mailerFor?: (c: Camp) => Promise<Mailer> | Mailer,
  sorterFor?: (userId: string) => GmailSorterClient
) {
  // Run all three ticks in PARALLEL — they are independent of each other
  await Promise.all([
    tickOutbound(db, mailerFor),
    tickInbound(db, sorterFor),
    tickAutomations(),
    tickLeadFollowups(),
  ]);
}

/**
 * Start background worker.
 */
export function runWorker(
  db: Db,
  mailerFor?: Parameters<typeof tickOutbound>[1],
  everyMs = 5000
) {
  let busy = false;

  return setInterval(async () => {
    if (busy) return;

    busy = true;

    try {
      await tick(db, mailerFor);
    } catch (error) {
      console.error('Worker tick failed:', error);
    } finally {
      busy = false;
    }
  }, everyMs);
}
