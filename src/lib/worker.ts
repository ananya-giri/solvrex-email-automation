import type { Db } from './db';
import { PrismaStore } from './db';
import { MockMailer, type Mailer } from './mailer';
import { processCampaign } from './processor';

type Camp = { id: string; approvedAt: Date | null };
/** One pass over all RUNNING campaigns. Real (non-mock) mode additionally requires recorded approval. */
export async function tick(db: Db, mailerFor: (c: Camp) => Promise<Mailer> | Mailer = () => new MockMailer()) {
  const store = new PrismaStore(db);
  const running = (await db.campaign.findMany({ where: { status: 'RUNNING' } })) as Camp[];
  for (const c of running) {
    if (process.env.MAIL_MODE === 'gmail' && !c.approvedAt) continue;
    await processCampaign(store, await mailerFor(c), c.id);
    if ((await store.pending(c.id)) === 0) await db.campaign.update({ where: { id: c.id }, data: { status: 'COMPLETED' } });
  }
}
export function runWorker(db: Db, mailerFor?: Parameters<typeof tick>[1], everyMs = 5000) {
  let busy = false;
  return setInterval(async () => {
    if (busy) return; busy = true;
    try { await tick(db, mailerFor); } catch (e) { console.error('worker tick failed', e); } finally { busy = false; }
  }, everyMs);
}
