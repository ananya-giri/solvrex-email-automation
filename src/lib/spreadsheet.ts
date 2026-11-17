import ExcelJS from 'exceljs';
import { Readable } from 'stream';
import type { Row } from './validation';

export interface Sheet { headers: string[]; rows: Record<string, string>[] }
export async function parseSpreadsheet(buf: Buffer, filename: string): Promise<Sheet> {
  const ext = filename.toLowerCase().split('.').pop();
  const wb = new ExcelJS.Workbook();
  if (ext === 'xlsx') await wb.xlsx.load(buf as unknown as ExcelJS.Buffer);
  else if (ext === 'csv') await wb.csv.read(Readable.from(buf));
  else throw new Error('Unsupported spreadsheet type. Use .xlsx or .csv (legacy .xls: re-save as .xlsx).');
  const ws = wb.worksheets[0];
  if (!ws) throw new Error('Spreadsheet has no sheets');
  const headers = (ws.getRow(1).values as unknown[]).slice(1).map(v => String(v ?? '').trim());
  const rows: Record<string, string>[] = [];
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const o: Record<string, string> = {};
    headers.forEach((h, i) => { o[h] = row.getCell(i + 1).text.trim(); });
    if (Object.values(o).some(Boolean)) rows.push(o);
  });
  return { headers, rows };
}
export function mapRows(rows: Record<string, string>[], m: Record<string, string | undefined>): Row[] {
  const get = (r: Record<string, string>, f: string) => (m[f] ? r[m[f]!] ?? '' : '');
  return rows.map(r => ({ name: get(r, 'name'), email: get(r, 'email'), documentRef: get(r, 'documentRef'),
    subject: get(r, 'subject') || undefined, message: get(r, 'message') || undefined }));
}
