import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword, signSession, verifySession } from '../src/lib/auth';
import { transition, control, approveCampaign } from '../src/lib/service';
import type { Db } from '../src/lib/db';

process.env.SESSION_SECRET = 'x'.repeat(40);
describe('auth', () => {
  it('hashes and verifies passwords', () => { const h = hashPassword('pw'); expect(verifyPassword('pw', h)).toBe(true); expect(verifyPassword('no', h)).toBe(false); });
  it('signs, expires and rejects tampered sessions', () => {
    const t = signSession('u1', 1000, 0);
    expect(verifySession(t, 500)).toBe('u1'); expect(verifySession(t, 2000)).toBeNull();
    expect(verifySession(t.replace(/^./, c => (c === 'a' ? 'b' : 'a')), 500)).toBeNull();
  });
});
describe('campaign state', () => {
  it('only allows valid transitions', () => {
    expect(transition('RUNNING', 'pause')).toBe('PAUSED'); expect(transition('PAUSED', 'resume')).toBe('RUNNING');
    expect(() => transition('DRAFT', 'start')).toThrow(); expect(() => transition('COMPLETED', 'cancel')).toThrow();
  });
  const fake = (c: unknown, log: unknown[] = []) => ({ campaign: { findUnique: async () => c, update: async (a: unknown) => log.push(a) },
    emailJob: { updateMany: async (a: unknown) => log.push(a), createMany: async (a: unknown) => log.push(a) } }) as unknown as Db;
  it('refuses to start without recorded approval', async () => {
    await expect(control(fake({ status: 'APPROVED', approvedAt: null }), 'c', 'start')).rejects.toThrow(/approval/);
  });
  it('cancel skips queued jobs', async () => {
    const log: unknown[] = []; await control(fake({ status: 'RUNNING', approvedAt: new Date() }, log), 'c', 'cancel');
    expect(JSON.stringify(log)).toContain('SKIPPED');
  });
  it('refuses unverified drafts', async () => {
    const d = { to: 'a@x.com', filename: 'a.pdf', subject: 's', body: 'b', verified: false, recipientId: 'r', documentId: 'd', storagePath: 'p' };
    await expect(approveCampaign(fake({ status: 'DRAFT' }), 'c', [d])).rejects.toThrow(/verified/);
  });
});
