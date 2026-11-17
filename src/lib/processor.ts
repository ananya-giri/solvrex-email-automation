import { MailError, type Mailer } from './mailer';
import { validateRows, normalizeEmail, type Row } from './validation';
import { matchDocuments, canApprove } from './matching';
import { render } from './templates';

export type Status = 'QUEUED' | 'SENDING' | 'SENT' | 'FAILED' | 'SKIPPED';
export interface Job { id: string; to: string; subject: string; body: string; filename: string; verified: boolean; attempts: number }
export interface Store {
  campaignStatus(id: string): Promise<string>;
  claimNext(campaignId: string, now: number): Promise<Job | null>; // atomically due QUEUED -> SENDING
  update(jobId: string, p: { status: Status; attempts?: number; messageId?: string; error?: string; nextAttemptAt?: number }): Promise<void>;
  loadFile(job: Job): Promise<Buffer>;
}
export type JobDraft = Omit<Job, 'id' | 'attempts'>;

/** Approval gate: throws unless every row is valid and every document match is verified. */
export function buildJobs(rows: Row[], files: string[], tpl: { subject: string; body: string }, sender: string,
  confirmedShared = new Set<string>()): JobDraft[] {
  const issues = validateRows(rows);
  if (issues.length) throw new Error(`Fix ${issues.length} spreadsheet issue(s) first: ${issues.map(i => `row ${i.row} ${i.type}`).join(', ')}`);
  const m = matchDocuments(rows.map(r => ({ email: normalizeEmail(r.email), documentRef: r.documentRef })), files);
  if (!canApprove(m, confirmedShared)) throw new Error('Unverified recipient-document mapping: resolve missing, ambiguous or shared documents');
  return rows.map((r, i) => {
    const filename = (m[i] as { filename: string }).filename;
    const vars = { name: r.name, document: filename, sender };
    return { to: normalizeEmail(r.email), filename, verified: true,
      subject: render(r.subject || tpl.subject, vars), body: render(r.message || tpl.body, vars) };
  });
}
/** Only RUNNING campaigns send. Pause/cancel stop the loop; SENT/SKIPPED/FAILED jobs are never reclaimed. */
export async function processCampaign(s: Store, mailer: Mailer, id: string, maxAttempts = 3, baseDelayMs = 30_000, now: () => number = Date.now) {
  for (;;) {
    if ((await s.campaignStatus(id)) !== 'RUNNING') return { stopped: true };
    const j = await s.claimNext(id, now());
    if (!j) return { stopped: false };
    if (!j.verified) { await s.update(j.id, { status: 'SKIPPED', error: 'Mapping not verified' }); continue; }
    const n = j.attempts + 1;
    try {
      const r = await mailer.send({ to: j.to, subject: j.subject, body: j.body,
        attachment: { filename: j.filename, content: await s.loadFile(j) } });
      await s.update(j.id, { status: 'SENT', attempts: n, messageId: r.id });
    } catch (e) {
      const temp = e instanceof MailError && e.temporary;
      const retry = temp && n < maxAttempts;
      await s.update(j.id, { status: retry ? 'QUEUED' : 'FAILED', attempts: n, error: (e as Error).message,
        ...(retry ? { nextAttemptAt: now() + baseDelayMs * 2 ** (n - 1) } : {}) });
    }
  }
}
