import { readFile } from 'fs/promises';
import path from 'path';
import type { Job, Store, Status } from './processor';

/** Structural subset of PrismaClient so the engine is testable without a generated client. */
export interface Db {
  $queryRaw<T = unknown>(s: TemplateStringsArray, ...v: unknown[]): Promise<T>;
  campaign: { findUnique(a: unknown): Promise<unknown>; update(a: unknown): Promise<unknown>; findMany(a: unknown): Promise<unknown[]> };
  emailJob: { update(a: unknown): Promise<unknown>; createMany(a: unknown): Promise<unknown>; updateMany(a: unknown): Promise<unknown>; count(a: unknown): Promise<number> };
  emailLog: { create(a: unknown): Promise<unknown> };
  connectedEmailAccount: { findFirst(a: unknown): Promise<unknown>; findMany?(a: unknown): Promise<unknown[]> };
}
type DbJob = Job & { storagePath: string };

export class PrismaStore implements Store {
  constructor(private db: Db, private uploadDir = process.env.UPLOAD_DIR ?? './uploads') {}
  async campaignStatus(id: string) {
    const c = (await this.db.campaign.findUnique({ where: { id } })) as { status: string } | null;
    return c?.status ?? 'MISSING';
  }
  async claimNext(campaignId: string, now: number): Promise<Job | null> {
    // Row lock + SKIP LOCKED: two workers can never claim the same job.
    const rows = await this.db.$queryRaw<DbJob[]>`
      UPDATE "EmailJob" SET status = 'SENDING', "updatedAt" = now()
      WHERE id = (SELECT id FROM "EmailJob" WHERE "campaignId" = ${campaignId} AND status = 'QUEUED'
                  AND "nextAttemptAt" <= ${new Date(now)} ORDER BY "updatedAt" LIMIT 1 FOR UPDATE SKIP LOCKED)
      RETURNING id, "to", subject, body, filename, verified, attempts, "storagePath"`;
    return rows[0] ?? null;
  }
  async update(jobId: string, p: { status: Status; attempts?: number; messageId?: string; error?: string; nextAttemptAt?: number }) {
    await this.db.emailJob.update({ where: { id: jobId }, data: {
      status: p.status, attempts: p.attempts, gmailMessageId: p.messageId, error: p.error ?? null,
      ...(p.nextAttemptAt ? { nextAttemptAt: new Date(p.nextAttemptAt) } : {}) } });
    await this.db.emailLog.create({ data: { jobId, event: p.status, detail: p.error ?? p.messageId ?? null } });
  }
  async loadFile(job: Job) {
    const root = path.resolve(this.uploadDir);
    const full = path.resolve(root, (job as DbJob).storagePath);
    if (!full.startsWith(root + path.sep)) throw new Error('Attachment path outside upload directory');
    return readFile(full);
  }
  pending(campaignId: string) {
    return this.db.emailJob.count({ where: { campaignId, status: { in: ['QUEUED', 'SENDING'] } } });
  }
}
