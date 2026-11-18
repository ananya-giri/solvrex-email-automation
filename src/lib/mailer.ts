import { randomUUID } from 'crypto';
export interface OutMail { to: string; subject: string; body: string; attachment: { filename: string; content: Buffer }; extra?: { filename: string; content: Buffer }[] }
export interface Mailer { send(m: OutMail): Promise<{ id: string }> }
export class MailError extends Error {
  constructor(msg: string, public temporary: boolean) { super(msg); }
}
/** Mock: records mail in memory only. Never touches the network. IDs are prefixed "mock-". */
export class MockMailer implements Mailer {
  sent: OutMail[] = [];
  async send(m: OutMail) { this.sent.push(m); return { id: `mock-${randomUUID()}` }; }
}
const clean = (s: string) => { if (/[\r\n]/.test(s)) throw new MailError('Header injection blocked', false); return s; };
export function buildMime(m: OutMail, from: string): string {
  const b = `b_${randomUUID()}`;
  const part = (a: { filename: string; content: Buffer }) => { const n = a.filename.replace(/[^\w.\- ]/g, '_');
    return [`--${b}`, `Content-Type: application/octet-stream; name="${n}"`, `Content-Disposition: attachment; filename="${n}"`,
      'Content-Transfer-Encoding: base64', '', a.content.toString('base64')]; };
  return [
    `From: ${clean(from)}`, `To: ${clean(m.to)}`, `Subject: =?UTF-8?B?${Buffer.from(clean(m.subject)).toString('base64')}?=`,
    'MIME-Version: 1.0', `Content-Type: multipart/mixed; boundary="${b}"`, '',
    `--${b}`, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', Buffer.from(m.body).toString('base64'),
    ...[m.attachment, ...(m.extra ?? [])].flatMap(part), `--${b}--`,
  ].join('\r\n');
}
export class GmailMailer implements Mailer {
  constructor(private from: string, private getAccessToken: () => Promise<string>) {}
  async send(m: OutMail) {
    const raw = Buffer.from(buildMime(m, this.from)).toString('base64url');
    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST', headers: { Authorization: `Bearer ${await this.getAccessToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw }),
    });
    if (!res.ok) throw new MailError(`Gmail ${res.status}: ${(await res.text()).slice(0, 200)}`, res.status === 429 || res.status >= 500);
    return { id: (await res.json()).id as string };
  }
}
/** Enforces a minimum gap between sends (Gmail rate friendliness). */
export class ThrottledMailer implements Mailer {
  private last = 0;
  constructor(private inner: Mailer, private minGapMs: number) {}
  async send(m: OutMail) {
    const wait = this.last + this.minGapMs - Date.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait));
    try { return await this.inner.send(m); } finally { this.last = Date.now(); }
  }
}
