import { parseSpreadsheet, mapRows } from './spreadsheet';
import { autoMapColumns, validateRows, normalizeEmail } from './validation';
import { matchDocuments, ALLOWED_EXT } from './matching';
export const MAX_DOC = 10 * 1024 * 1024;
export function checkDoc(name: string, buf: Buffer): string | null {
  if (!ALLOWED_EXT.test(name) || /[\\/]/.test(name)) return `${name}: only .pdf and .docx allowed`;
  if (buf.length > MAX_DOC) return `${name}: larger than 10 MB`;
  const magic = /\.pdf$/i.test(name) ? buf.subarray(0, 4).toString() === '%PDF' : buf.subarray(0, 2).toString() === 'PK';
  return magic ? null : `${name}: content does not match its extension`;
}
export async function analyze(buf: Buffer, filename: string, files: string[], given?: Record<string, string | undefined>) {
  const sheet = await parseSpreadsheet(buf, filename);
  const mapping = given ?? autoMapColumns(sheet.headers);
  if (!mapping.name || !mapping.email || !mapping.documentRef) return { sheet, mapping, needsMapping: true as const };
  const rows = mapRows(sheet.rows, mapping);
  const issues = validateRows(rows);
  const matches = matchDocuments(rows.map(r => ({ email: normalizeEmail(r.email), documentRef: r.documentRef })), files);
  return { sheet, mapping, needsMapping: false as const, rows, issues, matches };
}
