
import { get } from '@vercel/blob';
import type { Job, Store, Status } from './processor';

/** Structural subset of PrismaClient so the engine is testable without a generated client. */
export interface Db {
  $queryRaw<T = unknown>(
    s: TemplateStringsArray,
    ...v: unknown[]
  ): Promise<T>;

  campaign: {
    findUnique(a: unknown): Promise<unknown>;
    update(a: unknown): Promise<unknown>;
    findMany(a: unknown): Promise<unknown[]>;
  };

  emailJob: {
    update(a: unknown): Promise<unknown>;
    createMany(a: unknown): Promise<unknown>;
    updateMany(a: unknown): Promise<unknown>;
    count(a: unknown): Promise<number>;
  };

  emailLog: {
    create(a: unknown): Promise<unknown>;
  };

  connectedEmailAccount: {
    findFirst(a: unknown): Promise<unknown>;
    findMany?(a: unknown): Promise<unknown[]>;
  };
}

type DbJob = Job & { storagePath: string };

export class PrismaStore implements Store {
  constructor(private db: Db) {}

  async campaignStatus(id: string) {
    const c = (await this.db.campaign.findUnique({
      where: { id },
    })) as { status: string } | null;

    return c?.status ?? 'MISSING';
  }

  async claimNext(
    campaignId: string,
    now: number
  ): Promise<Job | null> {
    const rows = await this.db.$queryRaw<DbJob[]>`
      UPDATE "EmailJob"
      SET status = 'SENDING', "updatedAt" = now()
      WHERE id = (
        SELECT id
        FROM "EmailJob"
        WHERE "campaignId" = ${campaignId}
          AND status = 'QUEUED'
          AND "nextAttemptAt" <= ${new Date(now)}
        ORDER BY "updatedAt"
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      )
      RETURNING
        id,
        "to",
        subject,
        body,
        filename,
        verified,
        attempts,
        "storagePath"
    `;

    return rows[0] ?? null;
  }

  async update(
    jobId: string,
    p: {
      status: Status;
      attempts?: number;
      messageId?: string;
      error?: string;
      nextAttemptAt?: number;
    }
  ) {
    await this.db.emailJob.update({
      where: { id: jobId },
      data: {
        status: p.status,

        ...(p.attempts !== undefined && {
          attempts: p.attempts,
        }),

        ...(p.messageId !== undefined && {
          gmailMessageId: p.messageId,
        }),

        error: p.error ?? null,

        // Clear old retry time when the job is no longer waiting.
        nextAttemptAt:
          p.nextAttemptAt !== undefined
            ? new Date(p.nextAttemptAt)
            : null,
      },
    });

    await this.db.emailLog.create({
      data: {
        jobId,
        event: p.status,
        detail: p.error ?? p.messageId ?? null,
      },
    });
  }

  async loadFile(job: Job) {
    const storagePath = (job as DbJob).storagePath;

    if (!storagePath) {
      throw new Error('Attachment storage path is missing');
    }

    const result = await get(storagePath, {
      access: 'private',
    });

    if (
      !result ||
      result.statusCode !== 200 ||
      !result.stream
    ) {
      throw new Error(
        `Attachment not found in Blob Storage: ${job.filename}`
      );
    }

    return Buffer.from(
      await new Response(result.stream).arrayBuffer()
    );
  }

  async markQueuedError(
    campaignId: string,
    error: string,
    nextAttemptAt?: number
  ) {
    await this.db.emailJob.updateMany({
      where: { campaignId, status: 'QUEUED' },
      data: {
        error,
        ...(nextAttemptAt !== undefined
          ? { nextAttemptAt: new Date(nextAttemptAt) }
          : {}),
      },
    });
  }

  pending(campaignId: string) {
    return this.db.emailJob.count({
      where: {
        campaignId,
        status: {
          in: ['QUEUED', 'SENDING'],
        },
      },
    });
  }
}
