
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

const UPLOAD_CONCURRENCY = 3;

// Run async tasks with a controlled concurrency limit.
async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  task: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function worker() {
    while (true) {
      const index = nextIndex++;

      if (index >= items.length) {
        return;
      }

      results[index] = await task(items[index], index);
    }
  }

  const workerCount = Math.min(limit, items.length);

  await Promise.all(
    Array.from({ length: workerCount }, () => worker())
  );

  return results;
}

export async function POST(req: Request) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  try {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      throw new Error('Blob storage token is not configured');
    }

    const f = await req.formData();

    if (f.get('approved') !== 'true') {
      throw new Error('Explicit approval is required');
    }

    const subject = String(f.get('subject') ?? '').trim();
    const body = String(f.get('body') ?? '').trim();

    if (!subject || !body) {
      throw new Error('Email subject and message are required');
    }

    if (subject.length > 998 || body.length > 100_000) {
      throw new Error('Email subject or message is too long');
    }

    const sheet = f.get('sheet');

    if (!(sheet instanceof File)) {
      throw new Error('Upload a recipient spreadsheet');
    }

    const docs = f.getAll('docs').filter(
      (item): item is File => item instanceof File
    );

    let bufs: { name: string; buf: Buffer }[] = await Promise.all(
      docs.map(async (d) => ({
        name: d.name,
        buf: Buffer.from(await d.arrayBuffer()),
      }))
    );

    const zip = f.get('zip');

    if (zip instanceof File && zip.size > 0) {
      const extracted = await extractZip(
        Buffer.from(await zip.arrayBuffer())
      );

      bufs = bufs.concat(
        extracted.files.map((d) => ({
          name: d.name,
          buf: d.buf,
        }))
      );
    }

    assertNoDuplicateNames(bufs.map((d) => d.name));

    for (const d of bufs) {
      const err = checkDoc(d.name, d.buf);

      if (err) {
        throw new Error(err);
      }
    }

    const mappingValue = f.get('mapping');

    if (!mappingValue) {
      throw new Error('Column mapping is required');
    }

    const mapping = JSON.parse(String(mappingValue));

    const spreadsheetBuffer = Buffer.from(
      await sheet.arrayBuffer()
    );

    const a = await analyze(
      spreadsheetBuffer,
      sheet.name,
      bufs.map((d) => d.name),
      mapping
    );

    if (a.needsMapping) {
      throw new Error('Map the name, email and document columns first');
    }

    const confirmedValue = f.get('confirmedShared');

    const confirmed = new Set<string>(
      JSON.parse(String(confirmedValue ?? '[]'))
    );

    const acct = await prisma.connectedEmailAccount.findFirst({
      where: { userId: user.id },
      select: { emailAddress: true },
    });

    const sender: string = acct?.emailAddress ?? user.email;

    const drafts = buildJobs(
      a.rows,
      bufs.map((d) => d.name),
      { subject, body },
      sender,
      confirmed
    );

    const campaign = await prisma.campaign.create({
      data: {
        userId: user.id,
        name: String(f.get('name') || sheet.name),
      },
    });

    // Upload files concurrently, maximum 3 at a time.
    const uploadedFiles = await runWithConcurrency(
      bufs,
      UPLOAD_CONCURRENCY,
      async (d) => {
        const sha256 = createHash('sha256')
          .update(d.buf)
          .digest('hex');

        const blob = await put(
          `campaigns/${campaign.id}/${d.name}`,
          d.buf,
          {
            access: 'private',
            addRandomSuffix: false,
          }
        );

        return {
          name: d.name,
          sizeBytes: d.buf.length,
          sha256,
          storagePath: blob.pathname,
        };
      }
    );

    // Create document records concurrently.
    const documents = await runWithConcurrency(
      uploadedFiles,
      UPLOAD_CONCURRENCY,
      async (d) => {
        return prisma.document.create({
          data: {
            campaignId: campaign.id,
            filename: d.name,
            sizeBytes: d.sizeBytes,
            sha256: d.sha256,
            storagePath: d.storagePath,
          },
          select: {
            id: true,
            filename: true,
            storagePath: true,
          },
        });
      }
    );

    const docId: Record<string, string> = {};
    const storagePathByName: Record<string, string> = {};

    for (const document of documents) {
      docId[document.filename] = document.id;
      storagePathByName[document.filename] = document.storagePath;
    }

    // Verify document mappings before creating recipients.
    for (const draft of drafts) {
      if (!docId[draft.filename] || !storagePathByName[draft.filename]) {
        throw new Error(
          `Document mapping not found for ${draft.filename}`
        );
      }
    }

    // Create recipients.
    await prisma.recipient.createMany({
      data: a.rows.map((r, i) => {
        const filename = drafts[i]?.filename;
        const documentId = filename ? docId[filename] : undefined;

        if (!documentId) {
          throw new Error(
            `Document mapping missing for recipient ${r.email}`
          );
        }

        return {
          campaignId: campaign.id,
          name: r.name,
          email: normalizeEmail(r.email),
          documentRef: r.documentRef,
          documentId,
          mappingConfirmed: true,
        };
      }),
    });

    // Fetch only the fields required for recipient mapping.
    const recipients: Array<{ id: string; email: string }> =
      await prisma.recipient.findMany({
        where: { campaignId: campaign.id },
        select: {
          id: true,
          email: true,
        },
      });

    const recipientIds = new Map<string, string>(
      recipients.map(
        (r: { id: string; email: string }) => [r.email, r.id]
      )
    );

    // Prepare email jobs.
    const jobs = drafts.map((d) => {
      const email = normalizeEmail(d.to);
      const recipientId = recipientIds.get(email);
      const documentId = docId[d.filename];
      const storagePath = storagePathByName[d.filename];

      if (!recipientId) {
        throw new Error(
          `Recipient mapping not found for ${email}`
        );
      }

      if (!documentId || !storagePath) {
        throw new Error(
          `Document mapping not found for ${d.filename}`
        );
      }

      return {
        ...d,
        recipientId,
        documentId,
        storagePath,
      };
    });

    // Approve campaign and create email jobs.
    await approveCampaign(prisma, campaign.id, jobs);

    return NextResponse.json({
      id: campaign.id,
    });
  } catch (e) {
    console.error('[Campaign Upload] Error:', e);

    return NextResponse.json(
      {
        error:
          e instanceof Error
            ? e.message
            : 'Campaign upload failed',
      },
      { status: 400 }
    );
  }
}
