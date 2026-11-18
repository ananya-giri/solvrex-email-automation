export interface Row { name: string; email: string; documentRef: string; subject?: string; message?: string }
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const normalizeEmail = (e: string) => e.trim().toLowerCase();
export const isValidEmail = (e: string) => e.length <= 254 && EMAIL_RE.test(normalizeEmail(e));

export interface RowIssue { row: number; type: 'MISSING_NAME' | 'MISSING_EMAIL' | 'INVALID_EMAIL' | 'DUPLICATE'; email: string }
export function validateRows(rows: Row[]): RowIssue[] {
  const seen = new Set<string>();
  const issues: RowIssue[] = [];
  rows.forEach((r, i) => {
    if (!String(r.name ?? '').trim()) issues.push({ row: i + 2, type: 'MISSING_NAME', email: normalizeEmail(r.email ?? '') });
    const email = normalizeEmail(r.email ?? '');
    if (!email) { issues.push({ row: i + 2, type: 'MISSING_EMAIL', email }); return; }
    if (!isValidEmail(email)) { issues.push({ row: i + 2, type: 'INVALID_EMAIL', email }); return; }
    if (seen.has(email)) issues.push({ row: i + 2, type: 'DUPLICATE', email });
    else seen.add(email);
  });
  return issues;
}

const ALIASES: Record<string, string[]> = {
  name: ['name', 'recipient name', 'full name'],
  email: ['email', 'email address', 'e-mail'],
  documentRef: ['document name', 'document', 'file', 'filename', 'reference', 'document reference'],
  subject: ['subject'], message: ['message', 'body'],
};
export function autoMapColumns(headers: string[]): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [field, names] of Object.entries(ALIASES))
    out[field] = headers.find(h => names.includes(h.trim().toLowerCase()));
  return out;
}
