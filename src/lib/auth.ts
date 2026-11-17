import { scryptSync, randomBytes, timingSafeEqual, createHmac } from 'crypto';
export function hashPassword(pw: string): string {
  const salt = randomBytes(16); return `${salt.toString('hex')}:${scryptSync(pw, salt, 64).toString('hex')}`;
}
export function verifyPassword(pw: string, stored: string): boolean {
  const [s, h] = stored.split(':'); if (!s || !h) return false;
  const a = scryptSync(pw, Buffer.from(s, 'hex'), 64), b = Buffer.from(h, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}
const secret = () => { const s = process.env.SESSION_SECRET; if (!s || s.length < 32) throw new Error('SESSION_SECRET must be >= 32 chars'); return s; };
export function signSession(userId: string, ttlMs = 7 * 864e5, now = Date.now()): string {
  const p = Buffer.from(JSON.stringify({ u: userId, e: now + ttlMs })).toString('base64url');
  return `${p}.${createHmac('sha256', secret()).update(p).digest('base64url')}`;
}
export function verifySession(tok: string, now = Date.now()): string | null {
  const [p, sig] = tok.split('.'); if (!p || !sig) return null;
  const good = createHmac('sha256', secret()).update(p).digest('base64url');
  if (sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  const { u, e } = JSON.parse(Buffer.from(p, 'base64url').toString()); return e > now ? u : null;
}
