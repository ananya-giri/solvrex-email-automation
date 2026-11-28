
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
    if (process.env.MAIL_MODE === 'gmail' && !campaign.approvedAt) {
      continue;
    }

    try {
      const mailer = new ThrottledMailer(
        await mailerFor(campaign),
        Number(process.env.SEND_INTERVAL_MS ?? 250)
      );

      await processCampaign(store, mailer, campaign.id);

      if ((await store.pending(campaign.id)) === 0) {
        await db.campaign.update({
          where: { id: campaign.id },
          data: { status: 'COMPLETED' },
        });
      }
    } catch (error) {
      console.error(
        `Campaign ${campaign.id} skipped this tick:`,
        (error as Error).message
      );
    }
  }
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
