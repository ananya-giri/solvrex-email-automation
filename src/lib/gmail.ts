import { encrypt, decrypt } from './crypto';
import { GmailMailer, MailError, type Mailer } from './mailer';
import type { Db } from './db';
const env = (k: string) => { const v = process.env[k]; if (!v) throw new Error(`${k} is not set`); return v; };
export const gmailConfigured = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REDIRECT_URI);
export function authUrl(state: string) {
  return 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: env('GOOGLE_CLIENT_ID'), redirect_uri: env('GOOGLE_REDIRECT_URI'),
    response_type: 'code', scope: 'openid email https://www.googleapis.com/auth/gmail.send', access_type: 'offline', prompt: 'consent', state });
}
type Tok = { access_token: string; refresh_token?: string; expires_in: number; id_token?: string };
async function tokenCall(body: Record<string, string>): Promise<Tok> {
  const res = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env('GOOGLE_CLIENT_ID'), client_secret: env('GOOGLE_CLIENT_SECRET'), ...body }) });
  const j = await res.json();
  if (!res.ok) throw new MailError(j.error === 'invalid_grant' ? 'Gmail authorization expired or revoked: reconnect in Settings' : `Google token error: ${j.error ?? res.status}`, res.status >= 500);
  return j;
}
export const exchangeCode = (code: string) => tokenCall({ code, grant_type: 'authorization_code', redirect_uri: env('GOOGLE_REDIRECT_URI') });
export const refreshAccess = (rt: string) => tokenCall({ refresh_token: rt, grant_type: 'refresh_token' });
export function emailFromIdToken(t?: string): string {
  if (!t) throw new Error('Google did not return an id_token'); return JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString()).email;
}
export { encrypt };
const cache = new Map<string, { tok: string; exp: number }>();
export async function gmailMailerFor(db: Db, userId: string): Promise<Mailer> {
  const a = (await db.connectedEmailAccount.findFirst({ where: { userId } })) as { emailAddress: string; encryptedRefreshToken: string } | null;
  if (!a) throw new MailError('No Gmail account connected', false);
  return new GmailMailer(a.emailAddress, async () => {
    const hit = cache.get(userId); if (hit && Date.now() < hit.exp - 60_000) return hit.tok;
    const r = await refreshAccess(decrypt(a.encryptedRefreshToken));
    cache.set(userId, { tok: r.access_token, exp: Date.now() + r.expires_in * 1000 }); return r.access_token;
  });
}
