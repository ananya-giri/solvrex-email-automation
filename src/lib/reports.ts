import ExcelJS from 'exceljs';
export interface ReportRow { name: string; email: string; document: string; subject: string; status: string; timestamp: string; error: string }
const COLS: (keyof ReportRow)[] = ['name', 'email', 'document', 'subject', 'status', 'timestamp', 'error'];
const safe = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v); // blocks spreadsheet formula injection
export function toCsv(rows: ReportRow[]): string {
  const q = (v: string) => `"${safe(v).replace(/"/g, '""')}"`;
  return [COLS.join(','), ...rows.map(r => COLS.map(c => q(r[c])).join(','))].join('\n');
}
export async function toXlsx(rows: ReportRow[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Report');
  ws.addRow(COLS); rows.forEach(r => ws.addRow(COLS.map(c => safe(r[c]))));
  return Buffer.from(await wb.xlsx.writeBuffer());
}
