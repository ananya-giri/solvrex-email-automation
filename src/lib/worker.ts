import type { Db } from './db';
import { PrismaStore } from './db';
import { gmailMailerFor } from './gmail';
import { MockMailer, ThrottledMailer, type Mailer } from './mailer';
import { processCampaign } from './processor';

type Camp = { id: string; userId: string; approvedAt: Date | null };
const mock = new MockMailer();
/** One pass over RUNNING campaigns. mock mode never touches the network; gmail mode also requires recorded approval. */
export async function tick(db: Db, mailerFor: (c: Camp) => Promise<Mailer> | Mailer = c =>
  process.env.MAIL_MODE === 'gmail' ? gmailMailerFor(db, c.userId) : mock) {
  const store = new PrismaStore(db);
  const running = (await db.campaign.findMany({ where: { status: 'RUNNING' } })) as Camp[];
  for (const c of running) {
    if (process.env.MAIL_MODE === 'gmail' && !c.approvedAt) continue;
    try {
      const mailer = new ThrottledMailer(await mailerFor(c), Number(process.env.SEND_INTERVAL_MS ?? 250));
      await processCampaign(store, mailer, c.id);
      if ((await store.pending(c.id)) === 0) await db.campaign.update({ where: { id: c.id }, data: { status: 'COMPLETED' } });
    } catch (e) { console.error(`campaign ${c.id} skipped this tick:`, (e as Error).message); }
  }
}
export function runWorker(db: Db, mailerFor?: Parameters<typeof tick>[1], everyMs = 5000) {
  let busy = false;
  return setInterval(async () => {
    if (busy) return; busy = true;
    try { await tick(db, mailerFor); } catch (e) { console.error('worker tick failed', e); } finally { busy = false; }
  }, everyMs);
}
