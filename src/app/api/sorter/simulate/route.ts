import { NextResponse } from 'next/server';
import { getUser } from '@/lib/session';
import { classifyMessage, processInboundMail, sortActivityLog } from '@/lib/sorter';
import { mockSorter } from '@/lib/worker';
import { randomUUID } from 'crypto';

export async function POST(req: Request) {
  try {
    const user = await getUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { subject = '', content = '', pushToInbox = false, from = 'sender@example.com' } = body;

    const classification = classifyMessage(subject, content, from);

    let insertedMessageId: string | null = null;
    if (pushToInbox) {
      insertedMessageId = `mock-test-${randomUUID().slice(0, 8)}`;
      mockSorter.messages.unshift({
        id: insertedMessageId,
        from,
        to: 'me@solvrex.io',
        subject,
        snippet: content.slice(0, 100),
        body: content,
        labelIds: ['UNREAD', 'INBOX'],
        receivedAt: new Date(),
      });

      // Immediately process the mock message through the sorter pipeline
      await processInboundMail(mockSorter);
    }

    return NextResponse.json({
      success: true,
      subject,
      content,
      classification,
      pushedToInbox: !!insertedMessageId,
      messageId: insertedMessageId,
      history: sortActivityLog.slice(0, 50),
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: (error as Error).message },
      { status: 500 }
    );
  }
}
