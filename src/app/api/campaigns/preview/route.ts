import { NextResponse } from 'next/server';
import { getUser } from '@/lib/session';
import { analyze } from '@/lib/analyze';
import { extractZip, assertNoDuplicateNames } from '@/lib/zipSafe';
export async function POST(req: Request) {
  if (!(await getUser())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const f = await req.formData(); const sheet = f.get('sheet') as File | null;
    if (!sheet) return NextResponse.json({ error: 'Upload a spreadsheet' }, { status: 400 });
    const m = f.get('mapping'); let files: string[] = JSON.parse(String(f.get('files') ?? '[]'));
    const zip = f.get('zip') as File | null;
    let zipRejected: { name: string; reason: string }[] = [];
    if (zip && zip.size) { const z = await extractZip(Buffer.from(await zip.arrayBuffer())); files = files.concat(z.files.map(d => d.name)); zipRejected = z.rejected; }
    assertNoDuplicateNames(files);
    return NextResponse.json({ ...(await analyze(Buffer.from(await sheet.arrayBuffer()), sheet.name, files, m ? JSON.parse(String(m)) : undefined)), zipRejected });
  } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 400 }); }
}
