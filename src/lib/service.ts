import type { Db } from './db';
import type { JobDraft } from './processor';

const T: Record<string, Record<string, string>> = {
  start: { APPROVED: 'RUNNING' }, retry: { RUNNING: 'RUNNING', PAUSED: 'RUNNING', COMPLETED: 'RUNNING' }, pause: { RUNNING: 'PAUSED' }, resume: { PAUSED: 'RUNNING' },
  cancel: { APPROVED: 'CANCELLED', RUNNING: 'CANCELLED', PAUSED: 'CANCELLED' },
};
export type Action = 'start' | 'pause' | 'resume' | 'cancel' | 'retry';
export function transition(current: string, action: Action): string {
  const n = T[action][current];
  if (!n) throw new Error(`Cannot ${action} a ${current} campaign`);
  return n;
}
export type PersistDraft = JobDraft & { recipientId: string; documentId: string; storagePath: string };

/** Persists verified jobs and records explicit approval. Idempotency key makes re-approval a no-op. */
export async function approveCampaign(db: Db, campaignId: string, drafts: PersistDraft[]) {
  const c = (await db.campaign.findUnique({ where: { id: campaignId } })) as { status: string } | null;
  if (!c || !['DRAFT', 'READY'].includes(c.status)) throw new Error('Campaign cannot be approved in its current state');
  if (!drafts.length || drafts.some(d => !d.verified)) throw new Error('Every job must have a verified document mapping');
  await db.emailJob.createMany({ skipDuplicates: true, data: drafts.map(d => ({
    campaignId, recipientId: d.recipientId, documentId: d.documentId, to: d.to, filename: d.filename,
    storagePath: d.storagePath, subject: d.subject, body: d.body, verified: true, idempotencyKey: `${campaignId}:${d.to}` })) });
  await db.campaign.update({ where: { id: campaignId }, data: { status: 'APPROVED', approvedAt: new Date() } });
}
export async function control(db: Db, campaignId: string, action: Action) {
  const c = (await db.campaign.findUnique({ where: { id: campaignId } })) as { status: string; approvedAt: Date | null; userId?: string } | null;
  if (!c) throw new Error('Campaign not found');
  const next = transition(c.status, action);
  if ((action === 'start' || action === 'retry') && !c.approvedAt) throw new Error('Explicit approval required before sending');
  if (action === 'start' && process.env.MAIL_MODE === 'gmail' && !(await db.connectedEmailAccount.findFirst({ where: { userId: c.userId } })))
    throw new Error('Connect a Gmail account in Settings before sending');
  if (action === 'retry') await db.emailJob.updateMany({ where: { campaignId, status: 'FAILED' }, data: { status: 'QUEUED', attempts: 0, error: null, nextAttemptAt: new Date() } });
  if (action === 'cancel') await db.emailJob.updateMany({ where: { campaignId, status: 'QUEUED' }, data: { status: 'SKIPPED', error: 'Cancelled' } });
  await db.campaign.update({ where: { id: campaignId }, data: { status: next } });
  return next;
}
