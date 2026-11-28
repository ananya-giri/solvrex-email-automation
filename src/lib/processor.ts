
import { MailError, type Mailer } from './mailer';
import { validateRows, normalizeEmail, type Row } from './validation';
import { matchDocuments, canApprove } from './matching';
import { render } from './templates';

export type Status =
  | 'QUEUED'
  | 'SENDING'
  | 'SENT'
  | 'FAILED'
  | 'SKIPPED';

export interface Job {
  id: string;
  to: string;
  subject: string;
  body: string;
  filename: string;
  verified: boolean;
  attempts: number;
}

export interface Store {
  campaignStatus(id: string): Promise<string>;
  claimNext(campaignId: string, now: number): Promise<Job | null>;
  update(
    jobId: string,
    p: {
      status: Status;
      attempts?: number;
      messageId?: string;
      error?: string;
      nextAttemptAt?: number;
    }
  ): Promise<void>;
  loadFile(job: Job): Promise<Buffer>;
  /** Record a dispatch-setup failure on QUEUED jobs so the UI can show it
   * instead of leaving them QUEUED with Attempts 0 and no diagnostics. */
  markQueuedError?(
    campaignId: string,
    error: string,
    nextAttemptAt?: number
  ): Promise<void>;
}

export type JobDraft = Omit<Job, 'id' | 'attempts'>;

/** Approval gate: every row and document mapping must be verified. */
export function buildJobs(
  rows: Row[],
  files: string[],
  tpl: { subject: string; body: string },
  sender: string,
  confirmedShared = new Set<string>()
): JobDraft[] {
  const issues = validateRows(rows);

  if (issues.length) {
    throw new Error(
      `Fix ${issues.length} spreadsheet issue(s) first: ${issues
        .map(i => `row ${i.row} ${i.type}`)
        .join(', ')}`
    );
  }

  const m = matchDocuments(
    rows.map(r => ({
      email: normalizeEmail(r.email),
      documentRef: r.documentRef,
    })),
    files
  );

  if (!canApprove(m, confirmedShared)) {
    throw new Error(
      'Unverified recipient-document mapping: resolve missing, ambiguous or shared documents'
    );
  }

  return rows.map((r, i) => {
    const filename = (m[i] as { filename: string }).filename;
    const vars = { name: r.name, document: filename, sender };

    return {
      to: normalizeEmail(r.email),
      filename,
      verified: true,
      subject: render(tpl.subject, vars),
      body: render(tpl.body, vars),
    };
  });
}

/** Process due jobs with bounded retries and Gmail rate-limit handling.
 * `opts.deadlineMs` caps how long one call may run (used by the control
 * route's immediate dispatch, so "Send All" returns promptly on big
 * campaigns; the worker / tick endpoint picks up the rest). */
export async function processCampaign(
  s: Store,
  mailer: Mailer,
  id: string,
  maxAttempts = 3,
  baseDelayMs = 60_000,
  now: () => number = Date.now,
  opts: { deadlineMs?: number } = {}
) {
  const deadline =
    opts.deadlineMs !== undefined ? Date.now() + opts.deadlineMs : null;

  for (;;) {
    if (deadline !== null && Date.now() > deadline) {
      return { stopped: false, deadlineReached: true };
    }

    if ((await s.campaignStatus(id)) !== 'RUNNING') {
      return { stopped: true };
    }

    const j = await s.claimNext(id, now());

    if (!j) {
      return { stopped: false };
    }

    if (!j.verified) {
      await s.update(j.id, {
        status: 'SKIPPED',
        error: 'Mapping not verified',
      });
      continue;
    }

    const n = j.attempts + 1;

    try {
      const content = await s.loadFile(j);

      const result = await mailer.send({
        to: j.to,
        subject: j.subject,
        body: j.body,
        attachment: {
          filename: j.filename,
          content,
        },
      });

      await s.update(j.id, {
        status: 'SENT',
        attempts: n,
        messageId: result.id,
      });
    } catch (e) {
      const error =
        e instanceof Error ? e : new Error(String(e));

      const mailError =
        e instanceof MailError ? e : null;

      const retryable = mailError?.temporary === true;
      const retry = retryable && n < maxAttempts;

      const exponentialDelay =
        baseDelayMs * 2 ** (n - 1);

      const delay = Math.max(
        exponentialDelay,
        mailError?.retryAfterMs ?? 0
      );

      await s.update(j.id, {
        status: retry ? 'QUEUED' : 'FAILED',
        attempts: n,
        error: error.message,
        ...(retry
          ? { nextAttemptAt: now() + delay }
          : {}),
      });

      if (retry) {
        // Stop immediately when Gmail explicitly indicates rate limiting.
        if (mailError?.retryAfterMs) {
          return {
            stopped: false,
            rateLimited: true,
          };
        }

        // Continue normal temporary retries for existing processor behaviour.
        continue;
      }
    }
  }
}
