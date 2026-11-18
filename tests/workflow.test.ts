import { describe, it, expect, vi, afterEach } from 'vitest';
import JSZip from 'jszip';
import { randomBytes } from 'crypto';
import { extractZip } from '../src/lib/zipSafe';
import { buildJobs, processCampaign, type Job, type Store, type Status } from '../src/lib/processor';
import { MockMailer, MailError, GmailMailer, buildMime } from '../src/lib/mailer';
import { encrypt, gmailMailerFor } from '../src/lib/gmail';
import type { Db } from '../src/lib/db';

process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString('hex');
Object.assign(process.env, { GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'sec', GOOGLE_REDIRECT_URI: 'http://x/cb' });
const pdf = (s: string) => new Uint8Array(Buffer.from('%PDF-1.4 ' + s));
afterEach(() => vi.unstubAllGlobals());

const mk = async (e: Record<string, Buffer>) => { const z = new JSZip(); for (const [k, v] of Object.entries(e)) z.file(k, v); return Buffer.from(await z.generateAsync({ type: 'nodebuffer' })); };
describe('zip (workflow)', () => {
  it('extracts nested folders flat and reports skipped entries', async () => {
    const r = await extractZip(await mk({ 'a/Raj.pdf': Buffer.from(pdf('r')), 'b/c/Priya.pdf': Buffer.from(pdf('p')), 'run.exe': Buffer.from(pdf('x')), 'bad.pdf': Buffer.from('nope') }));
    expect(r.files.map(f => f.name).sort()).toEqual(['Priya.pdf', 'Raj.pdf']); expect(r.rejected.map(x => x.name).sort()).toEqual(['bad.pdf', 'run.exe']);
  });
  it('same filename with different content is rejected, never guessed', async () => {
    const r = await extractZip(await mk({ 'a/Raj.pdf': Buffer.from(pdf('1')), 'b/Raj.pdf': Buffer.from(pdf('2')) }));
    expect(r.files).toHaveLength(1); expect(r.rejected).toHaveLength(1);
  });
});
describe('Raj / Priya / Amit workflow', () => {
  const rows = [['Raj', 'raj@gmail.com'], ['Priya', 'priya@gmail.com'], ['Amit', 'amit@gmail.com']].map(([name, email]) => ({ name, email, documentRef: `${name}.pdf` }));
  it('same subject/body for all, ignores per-row sheet overrides, each gets only their own attachment', async () => {
    const drafts = buildJobs(rows.map((r, i) => ({ ...r, subject: `Sheet subject ${i}`, message: `Sheet body ${i}` })), ['Raj.pdf', 'Priya.pdf', 'Amit.pdf'], { subject: 'Your documents', body: 'Please find your document attached.' }, 'hr@co.com');
    expect(new Set(drafts.map(d => d.subject)).size).toBe(1); expect(new Set(drafts.map(d => d.body)).size).toBe(1);
    const jobs: Job[] = drafts.map((d, i) => ({ ...d, id: `j${i}`, attempts: 0 })); const st: Record<string, Status> = {};
    jobs.forEach(j => (st[j.id] = 'QUEUED'));
    const store: Store = { campaignStatus: async () => 'RUNNING',
      claimNext: async () => { const j = jobs.find(x => st[x.id] === 'QUEUED'); if (j) st[j.id] = 'SENDING'; return j ? { ...j } : null; },
      update: async (id, p) => { st[id] = p.status; }, loadFile: async j => Buffer.from(`content:${j.filename}`) };
    const mail = new MockMailer(); await processCampaign(store, mail, 'c');
    expect(mail.sent.map(m => [m.to, m.attachment.filename, m.attachment.content.toString()])).toEqual([
      ['raj@gmail.com', 'Raj.pdf', 'content:Raj.pdf'], ['priya@gmail.com', 'Priya.pdf', 'content:Priya.pdf'], ['amit@gmail.com', 'Amit.pdf', 'content:Amit.pdf']]);
    expect(mail.sent.every(m => m.subject === 'Your documents' && m.attachment && !m.extra)).toBe(true);
  });
});
describe('gmail', () => {
  it('builds multi-attachment MIME', () => {
    const mime = buildMime({ to: 'a@x.com', subject: 's', body: 'b', attachment: { filename: 'a.pdf', content: Buffer.from('1') }, extra: [{ filename: 'b.pdf', content: Buffer.from('2') }] }, 'me@x.com');
    expect((mime.match(/Content-Disposition: attachment/g) ?? []).length).toBe(2);
  });
  it('classifies API errors: 429/5xx temporary, 401 permanent', async () => {
    const g = new GmailMailer('me@x.com', async () => 't'); const mail = { to: 'a@x.com', subject: 's', body: 'b', attachment: { filename: 'a.pdf', content: Buffer.from('1') } };
    for (const [status, temp] of [[429, true], [503, true], [401, false], [403, false]] as const) {
      vi.stubGlobal('fetch', async () => new Response('err', { status }));
      await expect(g.send(mail)).rejects.toMatchObject({ temporary: temp });
    }
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ id: 'gm1' }), { status: 200 }));
    expect(await g.send(mail)).toEqual({ id: 'gm1' });
  });
  it('refreshes the access token once and caches it', async () => {
    let tokenCalls = 0;
    vi.stubGlobal('fetch', async (u: string) => u.includes('oauth2') ? (tokenCalls++, new Response(JSON.stringify({ access_token: 'at', expires_in: 3600 }))) : new Response(JSON.stringify({ id: 'm' })));
    const db = { connectedEmailAccount: { findFirst: async () => ({ emailAddress: 'me@x.com', encryptedRefreshToken: encrypt('rt') }) } } as unknown as Db;
    const m = await gmailMailerFor(db, 'u-cache'); const mail = { to: 'a@x.com', subject: 's', body: 'b', attachment: { filename: 'a.pdf', content: Buffer.from('1') } };
    await m.send(mail); await m.send(mail); expect(tokenCalls).toBe(1);
  });
  it('revoked grant is a permanent error', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 400 }));
    const db = { connectedEmailAccount: { findFirst: async () => ({ emailAddress: 'me@x.com', encryptedRefreshToken: encrypt('rt') }) } } as unknown as Db;
    const m = await gmailMailerFor(db, 'u-revoked');
    await expect(m.send({ to: 'a@x.com', subject: 's', body: 'b', attachment: { filename: 'a.pdf', content: Buffer.from('1') } })).rejects.toBeInstanceOf(MailError);
  });
});
