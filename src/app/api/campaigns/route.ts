
import { NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import { createHash } from 'crypto';
import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/session';
import { analyze, checkDoc } from '@/lib/analyze';
import { buildJobs } from '@/lib/processor';
import { extractZip, assertNoDuplicateNames } from '@/lib/zipSafe';
import { approveCampaign } from '@/lib/service';
import { normalizeEmail } from '@/lib/validation';

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      throw new Error('Blob storage token is not configured');
    }

    const f = await req.formData();
    if (f.get('approved') !== 'true') throw new Error('Explicit approval is required');

    const subject = String(f.get('subject') ?? '').trim();
    const body = String(f.get('body') ?? '').trim();
    if (!subject || !body) throw new Error('Email subject and message are required');
    if (subject.length > 998 || body.length > 100_000) throw new Error('Email subject or message is too long');

    const sheet = f.get('sheet') as File;
    if (!sheet) throw new Error('Upload a recipient spreadsheet');

    const docs = f.getAll('docs') as File[];
    let bufs: { name: string; buf: Buffer }[] = await Promise.all(
      docs.map(async d => ({ name: d.name, buf: Buffer.from(await d.arrayBuffer()) }))
    );

    const zip = f.get('zip') as File | null;
    if (zip && zip.size) {
      bufs = bufs.concat(
        (await extractZip(Buffer.from(await zip.arrayBuffer()))).files.map(d => ({
          name: d.name,
          buf: d.buf
        }))
      );
    }

    assertNoDuplicateNames(bufs.map(d => d.name));
    for (const d of bufs) {
      const err = checkDoc(d.name, d.buf);
      if (err) throw new Error(err);
    }

    const a = await analyze(
      Buffer.from(await sheet.arrayBuffer()),
      sheet.name,
      bufs.map(d => d.name),
      JSON.parse(String(f.get('mapping')))
    );

    if (a.needsMapping) throw new Error('Map the name, email and document columns first');

    const confirmed = new Set<string>(JSON.parse(String(f.get('confirmedShared') ?? '[]')));
    const acct = await prisma.connectedEmailAccount.findFirst({ where: { userId: user.id } });
    const sender: string = acct?.emailAddress ?? user.email;

    const drafts = buildJobs(a.rows, bufs.map(d => d.name), { subject, body }, sender, confirmed);

    const c = await prisma.campaign.create({
      data: { userId: user.id, name: String(f.get('name') || sheet.name) }
    });

    const docId: Record<string, string> = {};
    const storagePathByName: Record<string, string> = {};

    for (const d of bufs) {
      const blob = await put(`campaigns/${c.id}/${d.name}`, d.buf, {
        access: 'private',
        addRandomSuffix: false
      });

      storagePathByName[d.name] = blob.pathname;

      const document = await prisma.document.create({
        data: {
          campaignId: c.id,
          filename: d.name,
          sizeBytes: d.buf.length,
          sha256: createHash('sha256').update(d.buf).digest('hex'),
          storagePath: blob.pathname
        }
      });

      docId[d.name] = document.id;
    }

    await prisma.recipient.createMany({
      data: a.rows.map((r, i) => ({
        campaignId: c.id,
        name: r.name,
        email: normalizeEmail(r.email),
        documentRef: r.documentRef,
        documentId: docId[drafts[i].filename],
        mappingConfirmed: true
      }))
    });

    const recs: { id: string; email: string }[] = await prisma.recipient.findMany({
      where: { campaignId: c.id }
    });

    const rid = Object.fromEntries(recs.map(r => [r.email, r.id]));

    await approveCampaign(
      prisma,
      c.id,
      drafts.map(d => ({
        ...d,
        recipientId: rid[d.to],
        documentId: docId[d.filename],
        storagePath: storagePathByName[d.filename]
      }))
    );

    return NextResponse.json({ id: c.id });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
