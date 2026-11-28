
import { randomUUID } from 'crypto';

export interface OutMail {
  to: string;
  subject: string;
  body: string;
  attachment: { filename: string; content: Buffer };
  extra?: { filename: string; content: Buffer }[];
}

export interface Mailer {
  send(m: OutMail): Promise<{ id: string }>;
}

export class MailError extends Error {
  constructor(
    msg: string,
    public temporary: boolean,
    public retryAfterMs?: number
  ) {
    super(msg);
    this.name = 'MailError';
  }
}

/** Mock: records mail in memory only. */
export class MockMailer implements Mailer {
  sent: OutMail[] = [];

  async send(m: OutMail) {
    this.sent.push(m);
    return { id: `mock-${randomUUID()}` };
  }
}

const clean = (s: string) => {
  if (/[\r\n]/.test(s)) {
    throw new MailError('Header injection blocked', false);
  }
  return s;
};

export function buildMime(m: OutMail, from: string): string {
  const b = `b_${randomUUID()}`;

  const part = (a: { filename: string; content: Buffer }) => {
    const n = a.filename.replace(/[^\w.\- ]/g, '_');

    return [
      `--${b}`,
      `Content-Type: application/octet-stream; name="${n}"`,
      `Content-Disposition: attachment; filename="${n}"`,
      'Content-Transfer-Encoding: base64',
      '',
      a.content.toString('base64'),
    ];
  };

  return [
    `From: ${clean(from)}`,
    `To: ${clean(m.to)}`,
    `Subject: =?UTF-8?B?${Buffer.from(clean(m.subject)).toString('base64')}?=`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${b}"`,
    '',
    `--${b}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(m.body).toString('base64'),
    ...[m.attachment, ...(m.extra ?? [])].flatMap(part),
    `--${b}--`,
  ].join('\r\n');
}

export class GmailMailer implements Mailer {
  constructor(
    private from: string,
    private getAccessToken: () => Promise<string>
  ) {}

  async send(m: OutMail) {
    const raw = Buffer.from(buildMime(m, this.from)).toString('base64url');

    // A hung Gmail call used to stall the whole worker tick forever
    // (no timeout anywhere in the send path). Fail fast instead.
    // AbortSignal.timeout is not in this project's TS lib; use a plain
    // AbortController so the build cannot fail on that API.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);

    let res: Response;

    try {
      res = await fetch(
        'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${await this.getAccessToken()}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ raw }),
          signal: controller.signal,
        }
      );
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) {
      const detail = (await res.text()).slice(0, 500);

      const retryHeader = res.headers.get('Retry-After');
      const retryAfterMs = retryHeader
        ? Math.max(0, Number(retryHeader) * 1000)
        : undefined;

      const isRateLimit =
        res.status === 429 ||
        (res.status === 403 &&
          /rateLimitExceeded|userRateLimitExceeded/i.test(detail));

      const temporary =
        isRateLimit || res.status >= 500;

      throw new MailError(
        `Gmail ${res.status}: ${detail}`,
        temporary,
        isRateLimit ? Math.max(retryAfterMs ?? 300_000, 60_000) : undefined
      );
    }

    const data = await res.json();

    if (!data.id) {
      throw new MailError('Gmail response did not contain a message ID', true);
    }

    return { id: data.id as string };
  }
}

/** Enforces a minimum gap between sends. */
export class ThrottledMailer implements Mailer {
  private last = 0;

  constructor(
    private inner: Mailer,
    private minGapMs: number
  ) {}

  async send(m: OutMail) {
    const wait = this.last + this.minGapMs - Date.now();

    if (wait > 0) {
      await new Promise(resolve => setTimeout(resolve, wait));
    }

    try {
      return await this.inner.send(m);
    } finally {
      this.last = Date.now();
    }
  }
}
