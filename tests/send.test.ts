import { describe, it, expect, afterEach } from 'vitest';
import { control } from '../src/lib/service';
import type { Db } from '../src/lib/db';
const fake = (c: unknown, log: unknown[] = [], acct: unknown = null) => ({ campaign: { findUnique: async () => c, update: async (a: unknown) => log.push(a) },
  emailJob: { updateMany: async (a: unknown) => log.push(a) }, connectedEmailAccount: { findFirst: async () => acct } }) as unknown as Db;
afterEach(() => { process.env.MAIL_MODE = 'mock'; });
describe('send controls', () => {
  it('retry re-queues only FAILED jobs and restarts a completed campaign', async () => {
    const log: unknown[] = [];
    expect(await control(fake({ status: 'COMPLETED', approvedAt: new Date(), userId: 'u' }, log), 'c', 'retry')).toBe('RUNNING');
    const j = JSON.stringify(log); expect(j).toContain('"status":"FAILED"'); expect(j).toContain('"status":"QUEUED"'); expect(j).not.toContain('"status":"SENT"');
  });
  it('retry needs approval', async () => { await expect(control(fake({ status: 'COMPLETED', approvedAt: null }), 'c', 'retry')).rejects.toThrow(/approval/); });
  it('gmail mode refuses to start without a connected Gmail account', async () => {
    process.env.MAIL_MODE = 'gmail';
    await expect(control(fake({ status: 'APPROVED', approvedAt: new Date(), userId: 'u' }), 'c', 'start')).rejects.toThrow(/Connect a Gmail/);
    expect(await control(fake({ status: 'APPROVED', approvedAt: new Date(), userId: 'u' }, [], { emailAddress: 'a@b.c' }), 'c', 'start')).toBe('RUNNING');
  });
  it('cannot retry a draft or send twice', async () => {
    await expect(control(fake({ status: 'DRAFT', approvedAt: null }), 'c', 'start')).rejects.toThrow();
    await expect(control(fake({ status: 'RUNNING', approvedAt: new Date() }), 'c', 'start')).rejects.toThrow(/Cannot start/);
  });
});
