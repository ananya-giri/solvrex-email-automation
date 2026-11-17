import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';
function key(): Buffer {
  const k = process.env.TOKEN_ENCRYPTION_KEY;
  if (!k || !/^[0-9a-f]{64}$/i.test(k)) throw new Error('TOKEN_ENCRYPTION_KEY must be 64 hex chars');
  return Buffer.from(k, 'hex');
}
export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const e = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), e].map(b => b.toString('base64')).join('.');
}
export function decrypt(s: string): string {
  const [iv, tag, e] = s.split('.').map(x => Buffer.from(x, 'base64'));
  const d = createDecipheriv('aes-256-gcm', key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(e), d.final()]).toString('utf8');
}
