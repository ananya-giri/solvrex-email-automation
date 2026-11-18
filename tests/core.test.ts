import { describe, it, expect } from 'vitest';
import { validateRows, autoMapColumns } from '../src/lib/validation';
import { matchDocuments, canApprove } from '../src/lib/matching';
import { render } from '../src/lib/templates';

describe('validation', () => {
  it('flags missing, invalid, duplicate', () => {
    const t = validateRows([
      { name: 'A', email: 'a@x.com', documentRef: 'a.pdf' },
      { name: 'B', email: ' A@X.com ', documentRef: 'b.pdf' },
      { name: 'C', email: 'nope', documentRef: 'c.pdf' },
      { name: 'D', email: '', documentRef: 'd.pdf' },
      { name: '', email: 'e@x.com', documentRef: 'e.pdf' },
    ]).map(i => i.type);
    expect(t).toEqual(['DUPLICATE', 'INVALID_EMAIL', 'MISSING_EMAIL', 'MISSING_NAME']);
  });
  it('maps flexible headers', () => {
    expect(autoMapColumns(['Recipient Name', 'E-mail', 'Document Name']).documentRef).toBe('Document Name');
  });
});
describe('matching', () => {
  it('matches exactly and approves', () => {
    const r = matchDocuments([{ email: 'a@x.com', documentRef: 'A.pdf' }], ['a.pdf']);
    expect(r[0].status).toBe('MATCHED'); expect(canApprove(r)).toBe(true);
  });
  it('never guesses: near-miss is MISSING', () => {
    const r = matchDocuments([{ email: 'a@x.com', documentRef: 'john_smith.pdf' }], ['john_smyth.pdf']);
    expect(r[0].status).toBe('MISSING'); expect(canApprove(r)).toBe(false);
  });
  it('ambiguous stem blocks approval', () => {
    const r = matchDocuments([{ email: 'a@x.com', documentRef: 'a' }], ['a.pdf', 'a.docx']);
    expect(r[0].status).toBe('AMBIGUOUS'); expect(canApprove(r)).toBe(false);
  });
  it('shared document needs explicit confirmation', () => {
    const r = matchDocuments([{ email: 'a@x.com', documentRef: 'a.pdf' }, { email: 'b@x.com', documentRef: 'a.pdf' }], ['a.pdf']);
    expect(canApprove(r)).toBe(false);
    expect(canApprove(r, new Set(['a@x.com', 'b@x.com']))).toBe(true);
  });
});
describe('templates', () => {
  it('strips newlines from values', () => { expect(render('Hi {{name}}', { name: 'A\r\nBcc: x' })).toBe('Hi A Bcc: x'); });
  it('rejects unknown placeholders', () => { expect(() => render('{{x}}', {})).toThrow(); });
});
