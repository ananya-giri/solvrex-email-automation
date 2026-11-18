// Recipient-centric matching: many documents -> one recipient. Strict identity rules, never forced.
export interface Rec { email: string; name: string; ids: string[] }
export type AStatus = 'MATCHED' | 'AMBIGUOUS' | 'UNMATCHED' | 'REMOVED';
export interface Assignment {
  filename: string; recipientEmail: string | null; confidence: number; reason: string;
  status: AStatus; candidates: string[];
}
const tokens = (s: string) => s.toLowerCase().replace(/\.[a-z0-9]+$/, '').split(/[^a-z0-9@.]+/).flatMap(t => t.split('.').length > 1 && !t.includes('@') ? t.split('.') : [t]).filter(Boolean);
const normName = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const hasSeq = (hay: string[], needle: string[]) => needle.length > 0 && hay.some((_, i) => needle.every((n, j) => hay[i + j] === n));

export function assignDocuments(recs: Rec[], files: string[], textByFile: Record<string, string> = {}): Assignment[] {
  const uniq = [...new Set(files.map(f => f.trim()))]; // identical filenames are never attached twice
  return uniq.map(filename => {
    const ft = tokens(filename); const text = (textByFile[filename] ?? '').toLowerCase();
    const textTok = new Set(text.split(/[^a-z0-9@.]+/).filter(Boolean));
    const pick = (cands: string[], conf: number, reason: string): Assignment | null =>
      cands.length === 0 ? null : cands.length === 1
        ? { filename, recipientEmail: cands[0], confidence: conf, reason, status: 'MATCHED', candidates: cands }
        : { filename, recipientEmail: null, confidence: 0, reason: `${reason} matches ${cands.length} recipients`, status: 'AMBIGUOUS', candidates: cands };
    const byId = recs.filter(r => r.ids.some(id => id.length > 0 && (ft.includes(id.toLowerCase()) || textTok.has(id.toLowerCase())))).map(r => r.email);
    const byEmail = recs.filter(r => ft.includes(r.email.toLowerCase()) || text.includes(r.email.toLowerCase())).map(r => r.email);
    const nm = recs.map(r => ({ e: r.email, n: normName(r.name) })).filter(x => hasSeq(ft, x.n));
    const longest = Math.max(0, ...nm.map(x => x.n.length));
    const byName = nm.filter(x => x.n.length === longest).map(x => x.e);
    return pick([...new Set(byId)], 1.0, 'Exact ID/reference in filename or text')
      ?? pick([...new Set(byEmail)], 0.95, 'Exact email in filename or text')
      ?? pick([...new Set(byName)], longest > 1 ? 0.8 : 0.7, `Exact normalized name${longest > 1 ? '' : ' (single word)'} in filename`)
      ?? { filename, recipientEmail: null, confidence: 0, reason: 'No identity match', status: 'UNMATCHED' as const, candidates: [] };
  });
}
/** Manual review: email => assign, null => remove the document from the campaign. Unknown recipients are rejected. */
export function applyOverrides(as: Assignment[], recs: Rec[], o: Record<string, string | null>): Assignment[] {
  const known = new Set(recs.map(r => r.email));
  return as.map(a => {
    if (!(a.filename in o)) return a; const t = o[a.filename];
    if (t === null) return { ...a, recipientEmail: null, status: 'REMOVED' as const, reason: 'Removed by reviewer', confidence: 0 };
    if (!known.has(t)) throw new Error(`Unknown recipient ${t}`);
    return { ...a, recipientEmail: t, status: 'MATCHED' as const, confidence: 1, reason: 'Manually assigned by reviewer' };
  });
}
export function groupByRecipient(as: Assignment[]): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const a of as) if (a.status === 'MATCHED' && a.recipientEmail) m.set(a.recipientEmail, [...(m.get(a.recipientEmail) ?? []), a.filename]);
  return m;
}
/** Empty array => campaign may be approved. Excluded recipients are skipped; unresolved documents always block. */
export function approvalBlockers(as: Assignment[], recs: Rec[], excluded = new Set<string>(), requireDocs = true): string[] {
  const out: string[] = [];
  for (const a of as) if (a.status === 'AMBIGUOUS' || a.status === 'UNMATCHED') out.push(`${a.filename}: ${a.status} (${a.reason})`);
  const g = groupByRecipient(as);
  if (requireDocs) for (const r of recs) if (!excluded.has(r.email) && !(g.get(r.email)?.length)) out.push(`${r.email}: no documents`);
  return out;
}
