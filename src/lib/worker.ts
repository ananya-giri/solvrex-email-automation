import type { Db } from './db';
import { PrismaStore } from './db';
import { gmailMailerFor, getAccessTokenForUser, LiveGmailSorterClient } from './gmail';
import { MockMailer, ThrottledMailer, type Mailer } from './mailer';
import { processCampaign } from './processor';
import {
  MockGmailSorterClient,
  processInboundMail,
  type GmailSorterClient,
  type SortResult,
} from './sorter';
import { runCentralAutomationsEngine } from './automations-engine';

type Camp = { id: string; userId: string; approvedAt: Date | null };
const mockMailer = new MockMailer();

// Global mock sorter instance with some realistic initial demo messages for mock mode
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
 * One pass over RUNNING campaigns (Outbound Workflow 1).
 */
export async function tickOutbound(
  db: Db,
  mailerFor: (c: Camp) => Promise<Mailer> | Mailer = c =>
    process.env.MAIL_MODE === 'gmail' ? gmailMailerFor(db, c.userId) : mockMailer
) {
  const store = new PrismaStore(db);
  const running = (await db.campaign.findMany({ where: { status: 'RUNNING' } })) as Camp[];
  for (const c of running) {
    if (process.env.MAIL_MODE === 'gmail' && !c.approvedAt) continue;
    try {
      const mailer = new ThrottledMailer(await mailerFor(c), Number(process.env.SEND_INTERVAL_MS ?? 250));
      await processCampaign(store, mailer, c.id);
      if ((await store.pending(c.id)) === 0) {
        await db.campaign.update({ where: { id: c.id }, data: { status: 'COMPLETED' } });
      }
    } catch (e) {
      console.error(`campaign ${c.id} skipped this tick:`, (e as Error).message);
    }
  }
}

// Throttle inbound polling to avoid exceeding Google API rate limits or spamming error logs
let lastInboundTick = 0;
const errorCooldowns = new Map<string, number>();

/**
 * One pass over incoming unread mail (Inbound Workflow 2: Sort and Label Incoming Mail).
 * Classifies into Leads, Payments, Support, Newsletters, or leaves fallback untouched.
 */
export async function tickInbound(
  db: Db,
  sorterFor?: (userId: string) => GmailSorterClient,
  force = false
): Promise<SortResult[]> {
  const now = Date.now();
  // Run once every 30 seconds unless forced
  if (!force && now - lastInboundTick < 30_000) {
    return [];
  }
  lastInboundTick = now;

  const isGmail = process.env.MAIL_MODE === 'gmail';
  const allResults: SortResult[] = [];

  if (isGmail) {
    // For each connected account, process incoming unread mail
    const accounts = db.connectedEmailAccount.findMany
      ? ((await db.connectedEmailAccount.findMany({})) as { userId: string; emailAddress: string }[])
      : [];

    for (const acct of accounts) {
      const cooldownUntil = errorCooldowns.get(acct.emailAddress) ?? 0;
      if (!force && now < cooldownUntil) continue;

      try {
        const client = sorterFor
          ? sorterFor(acct.userId)
          : new LiveGmailSorterClient(() => getAccessTokenForUser(db, acct.userId));
        const res = await processInboundMail(client);
        allResults.push(...res);
        errorCooldowns.delete(acct.emailAddress);
      } catch (err) {
        const msg = (err as Error).message ?? '';
        if (msg.includes('403')) {
          console.warn(`[Inbound Sorter] Account ${acct.emailAddress} requires Gmail modify permissions. Please disconnect and reconnect in Settings to grant label & inbox access.`);
          // Back off for 5 minutes
          errorCooldowns.set(acct.emailAddress, now + 300_000);
        } else {
          console.error(`Inbound sorter tick error for account ${acct.emailAddress}:`, msg);
          errorCooldowns.set(acct.emailAddress, now + 60_000);
        }
      }
    }
  } else {
    // Simulation / Mock mode
    try {
      const res = await processInboundMail(mockSorter);
      allResults.push(...res);
    } catch (err) {
      console.error('Inbound mock sorter error:', (err as Error).message);
    }
  }

  return allResults;
}

let lastEngineTick = 0;

/**
 * Periodically executes Workflow 1 (Auto-Reply) & Workflow 3 (Forward)
 * across ALL connected email accounts in the database.
 */
export async function tickAutomations() {
  const now = Date.now();
  if (now - lastEngineTick < 30_000) return;
  lastEngineTick = now;
  try {
    await runCentralAutomationsEngine();
  } catch (err: any) {
    console.error('[Worker Automation Engine] Error:', err.message);
  }
}

/** Unified tick running outbound dispatch, inbound sorting, and multi-tenant automations. */
export async function tick(
  db: Db,
  mailerFor?: (c: Camp) => Promise<Mailer> | Mailer,
  sorterFor?: (userId: string) => GmailSorterClient
) {
  await tickOutbound(db, mailerFor);
  await tickInbound(db, sorterFor);
  await tickAutomations();
}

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
    } catch (e) {
      console.error('worker tick failed', e);
    } finally {
      busy = false;
    }
  }, everyMs);
}
