import { describe, it, expect } from 'vitest';
import { randomBytes } from 'crypto';
import { encrypt, decrypt } from '../src/lib/crypto';
import { parseSpreadsheet } from '../src/lib/spreadsheet';
import { MockMailer, MailError, buildMime, type Mailer } from '../src/lib/mailer';
import { buildJobs, processCampaign, type Job, type Store, type Status } from '../src/lib/processor';
import { toCsv } from '../src/lib/reports';
import { DEFAULT_TEMPLATE } from '../src/lib/templates';

process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString('hex');
const rows = [{ name: 'Ann', email: 'ann@x.com', documentRef: 'ann.pdf' }, { name: 'Bo', email: 'bo@x.com', documentRef: 'bo.pdf' }];
const drafts = () => buildJobs(rows, ['ann.pdf', 'bo.pdf'], DEFAULT_TEMPLATE, 'Solvrex');

function memStore(jobs: Job[], status = { v: 'RUNNING' }): Store & { jobs: Job[]; st: Record<string, Status> } {
  const st: Record<string, Status> = Object.fromEntries(jobs.map(j => [j.id, 'QUEUED' as Status]));
  const next: Record<string, number> = {};
  return { jobs, st, campaignStatus: async () => status.v,
    claimNext: async (_c, now = 0) => { const j = jobs.find(x => st[x.id] === 'QUEUED' && (next[x.id] ?? 0) <= now); if (j) st[j.id] = 'SENDING'; return j ? { ...j } : null; },
    update: async (id, p) => { st[id] = p.status; if (p.nextAttemptAt !== undefined) next[id] = p.nextAttemptAt; const j = jobs.find(x => x.id === id)!; if (p.attempts !== undefined) j.attempts = p.attempts; },
    loadFile: async () => Buffer.from('x') };
}
const mk = (): Job[] => drafts().map((d, i) => ({ ...d, id: `j${i}`, attempts: 0 }));

describe('crypto', () => {
  it('round-trips and rejects tampering', () => {
    const c = encrypt('refresh-token'); expect(c).not.toContain('refresh'); expect(decrypt(c)).toBe('refresh-token');
    expect(() => decrypt(c.slice(0, -2) + 'AA')).toThrow();
  });
});
describe('spreadsheet', () => {
  it('parses CSV', async () => {
    const s = await parseSpreadsheet(Buffer.from('Name,Email,Document Name\nAnn,ann@x.com,ann.pdf\n'), 'a.csv');
    expect(s.headers).toEqual(['Name', 'Email', 'Document Name']); expect(s.rows[0].Email).toBe('ann@x.com');
  });
  it('rejects .xls', async () => { await expect(parseSpreadsheet(Buffer.from(''), 'a.xls')).rejects.toThrow(); });
});
describe('approval gate', () => {
  it('blocks missing docs and duplicates', () => {
    expect(() => buildJobs(rows, ['ann.pdf'], DEFAULT_TEMPLATE, 'S')).toThrow(/Unverified/);
    expect(() => buildJobs([...rows, rows[0]], ['ann.pdf', 'bo.pdf'], DEFAULT_TEMPLATE, 'S')).toThrow(/DUPLICATE/);
  });
});
describe('processor', () => {
  it('sends each job once with the right attachment, via mock only', async () => {
    const m = new MockMailer(); const s = memStore(mk());
    const spy: Mailer = { send: async x => m.send(x) };
    await processCampaign(s, spy, 'c'); await processCampaign(s, spy, 'c');
    expect(m.sent.map(x => [x.to, x.attachment.filename])).toEqual([['ann@x.com', 'ann.pdf'], ['bo@x.com', 'bo.pdf']]);
  });
  it('retries temporary errors then succeeds; permanent errors fail without retry', async () => {
    let n = 0; const s = memStore(mk());
    const mailer: Mailer = { send: async x => {
      if (x.to === 'bo@x.com') throw new MailError('bad', false);
      if (++n < 3) throw new MailError('429', true); return { id: 'ok' }; } };
    await processCampaign(s, mailer, 'c', 3, 0);
    expect(s.st).toEqual({ j0: 'SENT', j1: 'FAILED' }); expect(s.jobs[0].attempts).toBe(3);
  });
  it('stops on pause and never sends unverified jobs', async () => {
    const status = { v: 'RUNNING' }; const s = memStore(mk(), status);
    const m = new MockMailer();
    await processCampaign(s, { send: async x => { status.v = 'PAUSED'; return m.send(x); } }, 'c');
    expect(m.sent.length).toBe(1);
    const u = memStore([{ ...mk()[0], verified: false }]); await processCampaign(u, m, 'c');
    expect(u.st.j0).toBe('SKIPPED'); expect(m.sent.length).toBe(1);
  });
  it('blocks header injection in MIME', () => {
    expect(() => buildMime({ to: 'a@x.com', subject: 'x\r\nBcc: z', body: '', attachment: { filename: 'a.pdf', content: Buffer.from('') } }, 's@x.com')).toThrow();
  });
});
describe('reports', () => {
  it('neutralises formula injection', () => {
    expect(toCsv([{ name: '=cmd', email: 'a', document: 'd', subject: 's', status: 'SENT', timestamp: 't', error: '' }])).toContain(`"'=cmd"`);
  });
});

describe('backoff', () => {
  it('delays retries exponentially and waits until due', async () => {
    let t = 1000; const s = memStore(mk().slice(0, 1));
    const m: Mailer = { send: async () => { throw new MailError('503', true); } };
    await processCampaign(s, m, 'c', 3, 500, () => t);
    expect(s.st.j0).toBe('QUEUED'); expect(s.jobs[0].attempts).toBe(1);
    await processCampaign(s, m, 'c', 3, 500, () => t); expect(s.jobs[0].attempts).toBe(1);
    t = 1500; await processCampaign(s, m, 'c', 3, 500, () => t); expect(s.jobs[0].attempts).toBe(2);
    t = 2500; await processCampaign(s, m, 'c', 3, 500, () => t); expect(s.st.j0).toBe('FAILED');
  });
});
