import { NextResponse } from 'next/server';
import { getUser } from '@/lib/session';
import { analyze } from '@/lib/analyze';
export async function POST(req: Request) {
  if (!(await getUser())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const f = await req.formData(); const sheet = f.get('sheet') as File | null;
    if (!sheet) return NextResponse.json({ error: 'Upload a spreadsheet' }, { status: 400 });
    const m = f.get('mapping'); const files = JSON.parse(String(f.get('files') ?? '[]'));
    return NextResponse.json(await analyze(Buffer.from(await sheet.arrayBuffer()), sheet.name, files, m ? JSON.parse(String(m)) : undefined));
  } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 400 }); }
}
