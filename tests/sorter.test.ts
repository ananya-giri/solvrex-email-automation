import { describe, it, expect, beforeEach } from 'vitest';
import {
  classifyMessage,
  matchesKeyword,
  processInboundMail,
  MockGmailSorterClient,
  ROUTING_RULES,
  WORKFLOW_LABELS,
  type InboundMessage,
} from '../src/lib/sorter';
import { tickInbound, mockSorter } from '../src/lib/worker';
import type { Db } from '../src/lib/db';

describe('Workflow 2: Keyword Matching & Switch Node Routing', () => {
  it('correctly matches multi-word phrases and word variants', () => {
    expect(matchesKeyword('The checkout button is not working properly', 'not working')).toBe(true);
    expect(matchesKeyword('Can you send pricing details for 20 seats?', 'pricing')).toBe(true);
    expect(matchesKeyword('We are interested in your solution', 'interested')).toBe(true);
    expect(matchesKeyword('Here is your invoice for May', 'invoice')).toBe(true);
    expect(matchesKeyword('Payment receipt #890', 'receipt')).toBe(true);
    expect(matchesKeyword('General unrelated conversation', 'help')).toBe(false);
  });

  it('routes Leads branch: enquiry, pricing, quote, interested', () => {
    expect(classifyMessage('Product enquiry from ACME Corp', 'Looking for enterprise pricing').category).toBe('Leads');
    expect(classifyMessage('Request for quotation', 'Can you provide a formal quote?').category).toBe('Leads');
    expect(classifyMessage('Partnership interest', 'We are interested in discussing options').category).toBe('Leads');
  });

  it('routes Payments branch: invoice, payment, receipt', () => {
    expect(classifyMessage('Invoice #1094 due next Friday', 'Please review the attached invoice').category).toBe('Payments');
    expect(classifyMessage('Payment confirmation', 'Your monthly payment has been processed').category).toBe('Payments');
    expect(classifyMessage('Official receipt for order #44', 'Receipt of goods purchased').category).toBe('Payments');
  });

  it('routes Support branch: help, issue, not working', () => {
    expect(classifyMessage('Need urgent help with login', 'I cannot reset my password').category).toBe('Support');
    expect(classifyMessage('System issue on dashboard', 'Charts are not loading').category).toBe('Support');
    expect(classifyMessage('Feature not working', 'The export button is not working on Chrome').category).toBe('Support');
  });

  it('routes Newsletters branch: newsletter, unsubscribe, digest, alerts and notices', () => {
    expect(classifyMessage('Tech Weekly Digest #45', 'Click here to unsubscribe').category).toBe('Newsletters');
    expect(classifyMessage('Solvrex monthly newsletter', 'Stories from the engineering team').category).toBe('Newsletters');
    expect(
      classifyMessage(
        'software engineer in Delhi, Delhi: Software Developer Engineer at...',
        'New jobs matching your alert',
        'Indeed <donotreply@jobalert.indeed.com>'
      ).category
    ).toBe('Newsletters');
    expect(
      classifyMessage(
        'Important security notice for services running Ruby',
        'Please review this announcement',
        'Render <no-reply@render.com>'
      ).category
    ).toBe('Newsletters');
  });

  it('routes Fallback rule: unmatched emails left untouched (category null)', () => {
    const res = classifyMessage('Coffee tomorrow?', 'Hey, are you free for a catchup lunch tomorrow?');
    expect(res.category).toBeNull();
    expect(res.matchedKeyword).toBeNull();
    expect(res.matchedRule).toContain('Fallback rule');
  });

  it('respects Switch node priority ordering', () => {
    // If an email mentions both 'pricing' (Leads) and 'help' (Support), Leads is evaluated first in switch node
    const res = classifyMessage('Help with pricing', 'Can you help us with your pricing tiers?');
    expect(res.category).toBe('Leads');
  });
});

describe('Workflow 2: Gmail Inbound Mail Processor', () => {
  let mockClient: MockGmailSorterClient;

  beforeEach(() => {
    const sampleMessages: InboundMessage[] = [
      {
        id: 'msg-lead-1',
        from: 'buyer@prospect.com',
        subject: 'Enterprise pricing enquiry',
        snippet: 'We want a quote for 100 users',
        labelIds: ['UNREAD', 'INBOX'],
      },
      {
        id: 'msg-payment-1',
        from: 'accounts@vendor.com',
        subject: 'Payment Receipt #5502',
        snippet: 'Here is your invoice and receipt',
        labelIds: ['UNREAD', 'INBOX'],
      },
      {
        id: 'msg-support-1',
        from: 'user@client.com',
        subject: 'Export feature is not working',
        snippet: 'Need help resolving an issue',
        labelIds: ['UNREAD', 'INBOX'],
      },
      {
        id: 'msg-newsletter-1',
        from: 'news@dailytech.com',
        subject: 'Daily Tech Newsletter',
        snippet: 'To unsubscribe click here',
        labelIds: ['UNREAD', 'INBOX'],
      },
      {
        id: 'msg-untouched-1',
        from: 'friend@example.com',
        subject: 'Quick question about dinner',
        snippet: 'What time are we meeting?',
        labelIds: ['UNREAD', 'INBOX'],
      },
    ];

    mockClient = new MockGmailSorterClient(sampleMessages);
  });

  it('ensures labels exist before processing', async () => {
    const labels = await mockClient.ensureLabelsExist(WORKFLOW_LABELS);
    expect(labels.Leads).toBe('Label_Leads');
    expect(labels.Payments).toBe('Label_Payments');
    expect(labels.Support).toBe('Label_Support');
    expect(labels.Newsletters).toBe('Label_Newsletters');
  });

  it('sorts unread incoming emails and applies the correct Gmail labels', async () => {
    const results = await processInboundMail(mockClient);

    expect(results).toHaveLength(5);

    const leadResult = results.find(r => r.messageId === 'msg-lead-1')!;
    expect(leadResult.category).toBe('Leads');
    expect(leadResult.actionTaken).toBe('LABEL_ADDED');
    expect(leadResult.appliedLabel).toBe('Leads');

    const paymentResult = results.find(r => r.messageId === 'msg-payment-1')!;
    expect(paymentResult.category).toBe('Payments');
    expect(paymentResult.actionTaken).toBe('LABEL_ADDED');
    expect(paymentResult.appliedLabel).toBe('Payments');

    const supportResult = results.find(r => r.messageId === 'msg-support-1')!;
    expect(supportResult.category).toBe('Support');
    expect(supportResult.actionTaken).toBe('LABEL_ADDED');
    expect(supportResult.appliedLabel).toBe('Support');

    const newsResult = results.find(r => r.messageId === 'msg-newsletter-1')!;
    expect(newsResult.category).toBe('Newsletters');
    expect(newsResult.actionTaken).toBe('LABEL_ADDED');

    // Fallback: unmatched emails left untouched
    const untouchedResult = results.find(r => r.messageId === 'msg-untouched-1')!;
    expect(untouchedResult.category).toBeNull();
    expect(untouchedResult.actionTaken).toBe('UNTOUCHED');
    expect(untouchedResult.appliedLabel).toBeUndefined();

    // Verify labels on underlying messages
    const leadMsg = mockClient.messages.find(m => m.id === 'msg-lead-1')!;
    expect(leadMsg.labelIds).toContain('Leads');

    const untouchedMsg = mockClient.messages.find(m => m.id === 'msg-untouched-1')!;
    expect(untouchedMsg.labelIds).not.toContain('Leads');
    expect(untouchedMsg.labelIds).not.toContain('Payments');
    expect(untouchedMsg.labelIds).not.toContain('Support');
  });

  it('skips already labeled messages on repeated runs (idempotency)', async () => {
    // First run processes and applies labels
    await processInboundMail(mockClient);

    // Second run should skip already labeled messages
    const secondPass = await processInboundMail(mockClient);
    const leadSecond = secondPass.find(r => r.messageId === 'msg-lead-1')!;
    expect(leadSecond.actionTaken).toBe('SKIPPED_ALREADY_LABELED');
  });

  it('supports optional markAsRead action flag', async () => {
    await processInboundMail(mockClient, { markAsRead: true });
    const leadMsg = mockClient.messages.find(m => m.id === 'msg-lead-1')!;
    expect(leadMsg.labelIds).not.toContain('UNREAD');
  });
});

describe('Workflow 2: Background Worker Inbound Tick', () => {
  it('runs tickInbound in mock mode without error', async () => {
    const fakeDb = {
      connectedEmailAccount: { findFirst: async () => null, findMany: async () => [] },
    } as unknown as Db;

    const results = await tickInbound(fakeDb);
    expect(Array.isArray(results)).toBe(true);
  });
});
