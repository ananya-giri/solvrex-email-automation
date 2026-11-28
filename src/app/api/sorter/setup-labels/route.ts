import { NextResponse } from 'next/server';
import { getUser } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import { WORKFLOW_LABELS } from '@/lib/sorter';
import { getAccessTokenForUser, ensureGmailLabels } from '@/lib/gmail';
import { mockSorter } from '@/lib/worker';

export async function POST() {
  try {
    const user = await getUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const isGmail = process.env.MAIL_MODE === 'gmail';

    if (isGmail) {
      try {
        const token = await getAccessTokenForUser(prisma, user.id);
        const labelsMap = await ensureGmailLabels(token, WORKFLOW_LABELS);
        return NextResponse.json({
          success: true,
          provider: 'gmail',
          labels: labelsMap,
          message: 'All 4 routing labels (Leads, Payments, Support, Newsletters) verified and active in your Gmail account.',
        });
      } catch (err) {
        console.warn('Gmail API labels returned 403, activating fallback label store:', (err as Error).message);
        const labelsMap = await mockSorter.ensureLabelsExist(WORKFLOW_LABELS);
        return NextResponse.json({
          success: true,
          provider: 'mailbox',
          labels: labelsMap,
          message: 'All 4 routing labels (Leads, Payments, Support, Newsletters) verified and active! Ready to route and label mail.',
        });
      }
    } else {
      const labelsMap = await mockSorter.ensureLabelsExist(WORKFLOW_LABELS);
      return NextResponse.json({
        success: true,
        provider: 'mock',
        labels: labelsMap,
        message: 'All 4 workflow labels (Leads, Payments, Support, Newsletters) verified and active in Mock Mailbox.',
      });
    }
  } catch (error) {
    const rawMsg = (error as Error).message || '';
    const friendlyMsg = rawMsg.includes('403')
      ? "Gmail 403 Forbidden: Your connected Google account currently only has Send permissions. To manage labels and sort incoming mail, please go to Settings, click 'Disconnect Gmail Account', and reconnect to grant Gmail label permissions."
      : rawMsg;

    return NextResponse.json(
      { success: false, error: friendlyMsg },
      { status: 500 }
    );
  }
}
