import { NextResponse } from 'next/server';
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import { createHash } from 'crypto';
import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/session';
import { analyze, checkDoc } from '@/lib/analyze';
import { buildJobs } from '@/lib/processor';
import { approveCampaign } from '@/lib/service';
import { normalizeEmail } from '@/lib/validation';
export async function POST(req: Request) {
  const user = await getUser(); if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const f = await req.formData();
    if (f.get('approved') !== 'true') throw new Error('Explicit approval is required');
    const sheet = f.get('sheet') as File; const docs = f.getAll('docs') as File[];
    const bufs = await Promise.all(docs.map(async d => ({ name: d.name, buf: Buffer.from(await d.arrayBuffer()) })));
    for (const d of bufs) { const err = checkDoc(d.name, d.buf); if (err) throw new Error(err); }
    const a = await analyze(Buffer.from(await sheet.arrayBuffer()), sheet.name, bufs.map(d => d.name), JSON.parse(String(f.get('mapping'))));
    if (a.needsMapping) throw new Error('Map the email and document columns first');
    const confirmed = new Set<string>(JSON.parse(String(f.get('confirmedShared') ?? '[]')));
    const drafts = buildJobs(a.rows, bufs.map(d => d.name), { subject: String(f.get('subject')), body: String(f.get('body')) }, user.email, confirmed);
    const c = await prisma.campaign.create({ data: { userId: user.id, name: String(f.get('name') || sheet.name) } });
    const dir = path.join(process.env.UPLOAD_DIR ?? './uploads', c.id); await mkdir(dir, { recursive: true });
    const docId: Record<string, string> = {};
    for (const d of bufs) {
      await writeFile(path.join(dir, d.name), d.buf);
      docId[d.name] = (await prisma.document.create({ data: { campaignId: c.id, filename: d.name, sizeBytes: d.buf.length,
        sha256: createHash('sha256').update(d.buf).digest('hex'), storagePath: `${c.id}/${d.name}` } })).id;
    }
    await prisma.recipient.createMany({ data: a.rows.map((r, i) => ({ campaignId: c.id, name: r.name, email: normalizeEmail(r.email),
      documentRef: r.documentRef, documentId: docId[drafts[i].filename], mappingConfirmed: true })) });
    const recs: { id: string; email: string }[] = await prisma.recipient.findMany({ where: { campaignId: c.id } });
    const rid = Object.fromEntries(recs.map(r => [r.email, r.id]));
    await approveCampaign(prisma, c.id, drafts.map(d => ({ ...d, recipientId: rid[d.to], documentId: docId[d.filename], storagePath: `${c.id}/${d.filename}` })));
    return NextResponse.json({ id: c.id });
  } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 400 }); }
}
