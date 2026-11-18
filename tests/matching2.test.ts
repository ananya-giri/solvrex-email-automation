import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { assignDocuments, applyOverrides, groupByRecipient, approvalBlockers, type Rec } from '../src/lib/grouping';
import { extractZip } from '../src/lib/zipSafe';

const recs: Rec[] = [
  { email: 'raj@company.com', name: 'Raj', ids: ['101'] }, { email: 'priya@company.com', name: 'Priya', ids: ['102'] }];
const files = ['Raj_Offer_Letter.pdf', 'Raj_ID_Card.pdf', 'Raj_Salary_Slip.pdf', 'Priya_Offer_Letter.pdf', 'Priya_Certificate.pdf'];

describe('multi-document grouping', () => {
  it('groups 3 docs to Raj and 2 to Priya, with reasons', () => {
    const a = assignDocuments(recs, files); const g = groupByRecipient(a);
    expect(g.get('raj@company.com')).toHaveLength(3); expect(g.get('priya@company.com')).toHaveLength(2);
    expect(a.every(x => x.status === 'MATCHED' && x.reason.length > 0)).toBe(true);
    expect(approvalBlockers(a, recs)).toEqual([]);
  });
  it('ID outranks name; email in filename works', () => {
    const a = assignDocuments(recs, ['Priya_102_slip.pdf', 'Raj_101_Priya.pdf', 'x_priya@company.com_y.pdf']);
    expect(a.map(x => x.recipientEmail)).toEqual(['priya@company.com', 'raj@company.com', 'priya@company.com']);
    expect(a[1].confidence).toBe(1);
  });
  it('same-name recipients and ID collisions are AMBIGUOUS, never forced', () => {
    const dup: Rec[] = [{ email: 'a@x.com', name: 'Ravi Kumar', ids: [] }, { email: 'b@x.com', name: 'Ravi Kumar', ids: [] }];
    const a = assignDocuments(dup, ['Ravi_Kumar_Offer.pdf']);
    expect(a[0].status).toBe('AMBIGUOUS'); expect(a[0].recipientEmail).toBeNull();
    expect(approvalBlockers(a, dup, new Set(['a@x.com', 'b@x.com'])).length).toBe(1);
  });
  it('"Raj" never matches "Rajesh"; unmatched docs block approval', () => {
    const a = assignDocuments(recs, ['Rajesh_Letter.pdf']);
    expect(a[0].status).toBe('UNMATCHED'); expect(approvalBlockers(a, recs).length).toBeGreaterThan(0);
  });
  it('longer full-name match beats a contained single name', () => {
    const r: Rec[] = [{ email: 'a@x.com', name: 'Raj', ids: [] }, { email: 'b@x.com', name: 'Raj Kumar', ids: [] }];
    expect(assignDocuments(r, ['Raj_Kumar_ID.pdf'])[0].recipientEmail).toBe('b@x.com');
  });
  it('manual override resolves; removal allowed; excluded recipients skip the missing-doc check', () => {
    let a = assignDocuments(recs, ['Rajesh_Letter.pdf', 'Priya_Offer.pdf']);
    a = applyOverrides(a, recs, { 'Rajesh_Letter.pdf': 'raj@company.com' });
    expect(groupByRecipient(a).get('raj@company.com')).toEqual(['Rajesh_Letter.pdf']);
    expect(() => applyOverrides(a, recs, { 'Rajesh_Letter.pdf': 'evil@x.com' })).toThrow();
    const removed = applyOverrides(assignDocuments(recs, ['junk.pdf']), recs, { 'junk.pdf': null });
    expect(approvalBlockers(removed, recs, new Set(['raj@company.com', 'priya@company.com']))).toEqual([]);
  });
  it('duplicate filenames are attached once; text can identify a document', () => {
    expect(assignDocuments(recs, ['a.pdf', 'a.pdf'])).toHaveLength(1);
    expect(assignDocuments(recs, ['scan1.pdf'], { 'scan1.pdf': 'Employee ID: 102' })[0].recipientEmail).toBe('priya@company.com');
  });
});
describe('safe zip extraction', () => {
  const pdf = Buffer.from('%PDF-1.4 test');
  it('flattens nested folders, drops traversal, junk, bad content and duplicates', async () => {
    const z = new JSZip();
    z.file('docs/raj/Raj_ID.pdf', pdf); z.file('docs/copy/Raj_ID.pdf', pdf); z.file('Priya.pdf', Buffer.from('%PDF-other'));
    z.file('../evil.pdf', pdf); z.file('/abs.pdf', pdf); z.file('run.exe', Buffer.from('MZ')); z.file('fake.pdf', Buffer.from('not a pdf'));
    z.file('__MACOSX/._x.pdf', pdf);
    const r = await extractZip(Buffer.from(await z.generateAsync({ type: 'nodebuffer' })));
    // JSZip normalizes '../evil.pdf' to 'evil.pdf' when the test archive is created, so it arrives as a harmless basename.
    // '/abs.pdf' is kept as-is and must be rejected as unsafe.
    expect(r.files.map(f => f.name).sort()).toEqual(['Priya.pdf', 'Raj_ID.pdf', 'evil.pdf']);
    expect(r.rejected.some(x => x.name === '/abs.pdf')).toBe(true);
    expect(r.files.some(f => f.path.includes('..'))).toBe(false);
    expect(r.rejected.length).toBeGreaterThanOrEqual(3);
  });
  it('enforces size limits', async () => {
    const z = new JSZip(); z.file('a.pdf', Buffer.concat([pdf, Buffer.alloc(2000)]));
    const r = await extractZip(Buffer.from(await z.generateAsync({ type: 'nodebuffer' })), { maxFiles: 5, maxTotal: 1000, maxEach: 1000 });
    expect(r.files).toHaveLength(0); expect(r.rejected).toHaveLength(1);
  });
});
