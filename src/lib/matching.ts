// Strict matching only. No fuzzy logic: ambiguity => human confirmation.
export type MatchResult =
  | { status: 'MATCHED'; recipientEmail: string; filename: string }
  | { status: 'MISSING'; recipientEmail: string; ref: string }
  | { status: 'AMBIGUOUS'; recipientEmail: string; ref: string; candidates: string[] }
  | { status: 'SHARED_WARNING'; recipientEmail: string; filename: string; sharedWith: string[] };

const norm = (s: string) => s.trim().toLowerCase();
const stem = (s: string) => norm(s).replace(/\.(pdf|docx)$/, '');
export const ALLOWED_EXT = /\.(pdf|docx)$/i;

export function matchDocuments(
  recipients: { email: string; documentRef: string }[],
  filenames: string[],
): MatchResult[] {
  const results: MatchResult[] = [];
  const usage = new Map<string, string[]>();
  for (const r of recipients) {
    const ref = norm(r.documentRef);
    if (!ref) { results.push({ status: 'MISSING', recipientEmail: r.email, ref: '' }); continue; }
    let c = filenames.filter(f => norm(f) === ref);
    if (c.length === 0 && !ALLOWED_EXT.test(ref)) c = filenames.filter(f => stem(f) === ref);
    if (c.length === 0) results.push({ status: 'MISSING', recipientEmail: r.email, ref: r.documentRef });
    else if (c.length > 1) results.push({ status: 'AMBIGUOUS', recipientEmail: r.email, ref: r.documentRef, candidates: c });
    else {
      usage.set(c[0], [...(usage.get(c[0]) ?? []), r.email]);
      results.push({ status: 'MATCHED', recipientEmail: r.email, filename: c[0] });
    }
  }
  return results.map(m => m.status === 'MATCHED' && (usage.get(m.filename)?.length ?? 0) > 1
    ? { status: 'SHARED_WARNING' as const, recipientEmail: m.recipientEmail, filename: m.filename,
        sharedWith: usage.get(m.filename)!.filter(e => e !== m.recipientEmail) }
    : m);
}
export const canApprove = (rs: MatchResult[], confirmedShared: Set<string> = new Set()) =>
  rs.every(r => r.status === 'MATCHED' || (r.status === 'SHARED_WARNING' && confirmedShared.has(r.recipientEmail)));
