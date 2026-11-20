export type InboundCategory = 'Leads' | 'Payments' | 'Support' | 'Newsletters';

export const WORKFLOW_LABELS: InboundCategory[] = ['Leads', 'Payments', 'Support', 'Newsletters'];

/**
 * Switch node routing keyword definitions as per Workflow 2 spec:
 * - Leads rule: checks for enquiry, pricing, quote, interested
 * - Payments rule: checks for invoice, payment, receipt
 * - Support rule: checks for help, issue, not working
 * - Newsletters rule: checks for newsletter, unsubscribe, digest
 * - Fallback: unmatched emails left untouched
 */
export const ROUTING_RULES: Record<InboundCategory, string[]> = {
  Leads: [
    'enquiry',
    'inquiry',
    'pricing',
    'quote',
    'interested',
    'demo',
    'proposal',
    'partnership',
    'sales',
    'consultation',
  ],
  Payments: [
    'invoice',
    'payment',
    'receipt',
    'bill',
    'billing',
    'subscription',
    'charge',
    'transaction',
    'paid',
    'order',
    'refund',
  ],
  Support: [
    'help',
    'issue',
    'not working',
    'bug',
    'error',
    'broken',
    'ticket',
    'problem',
    'trouble',
    'incident',
    'failure',
    'support',
    'assistance',
  ],
  Newsletters: [
    'newsletter',
    'unsubscribe',
    'digest',
    'weekly update',
    'weekly',
    'monthly',
    'alert',
    'job alert',
    'bulletin',
    'edition',
    'notification',
    'notifications',
    'updates',
    'update',
    'security notice',
    'notice',
    'announcement',
    'job',
    'jobs',
    'daily digest',
    'no-reply',
    'noreply',
  ],
};

export interface InboundMessage {
  id: string;
  threadId?: string;
  from?: string;
  to?: string;
  subject?: string;
  snippet?: string;
  body?: string;
  labelIds?: string[];
  receivedAt?: Date | string;
}

export interface ClassificationResult {
  category: InboundCategory | null;
  matchedKeyword: string | null;
  matchedRule: string | null;
  confidence: number;
}

/**
 * Normalizes text and tests whether a keyword or phrase appears as a distinct term.
 * Supports multi-word phrases (e.g., 'not working') as well as single tokens.
 */
export function matchesKeyword(text: string, keyword: string): boolean {
  if (!text || !keyword) return false;
  const cleanText = text.toLowerCase();
  const cleanKw = keyword.toLowerCase().trim();

  // For multi-word phrases (e.g., "not working")
  if (cleanKw.includes(' ')) {
    return cleanText.includes(cleanKw);
  }

  // For single words, match word boundaries so "quote" matches "quote" or "quotes" or "quote?" but not "unquoted"
  const regex = new RegExp(`\\b${cleanKw}(s|d|ed|ing)?\\b`, 'i');
  return regex.test(cleanText);
}

/**
 * Workflow 2 Switch Node:
 * Evaluates subject and body against routing rules in defined priority order:
 * 1. Leads
 * 2. Payments
 * 3. Support
 * 4. Newsletters
 * Fallback: null (leave email untouched)
 */
export function classifyMessage(
  subject: string = '',
  body: string = '',
  from: string = ''
): ClassificationResult {
  const combined = `${from} \n ${subject} \n ${body}`;

  for (const category of WORKFLOW_LABELS) {
    const keywords = ROUTING_RULES[category];
    for (const kw of keywords) {
      if (matchesKeyword(combined, kw)) {
        return {
          category,
          matchedKeyword: kw,
          matchedRule: `${category} rule: checks for ${kw}`,
          confidence: 1.0,
        };
      }
    }
  }

  // Fallback rule: unmatched emails left untouched
  return {
    category: null,
    matchedKeyword: null,
    matchedRule: 'Fallback rule: unmatched email left untouched',
    confidence: 0,
  };
}

export interface SorterActionOptions {
  markAsRead?: boolean;
  archive?: boolean;
}

export interface SortResult {
  messageId: string;
  subject: string;
  from: string;
  category: InboundCategory | null;
  matchedKeyword: string | null;
  actionTaken: 'LABEL_ADDED' | 'UNTOUCHED' | 'SKIPPED_ALREADY_LABELED';
  appliedLabel?: InboundCategory;
  timestamp: string;
}

export interface GmailSorterClient {
  listUnreadMessages(): Promise<InboundMessage[]>;
  ensureLabelsExist(labels: InboundCategory[]): Promise<Record<InboundCategory, string>>;
  addLabelToMessage(
    messageId: string,
    labelName: InboundCategory,
    labelId?: string,
    options?: SorterActionOptions
  ): Promise<void>;
}

/**
 * In-memory mock sorter client for unit tests and local simulation (MAIL_MODE=mock).
 */
export class MockGmailSorterClient implements GmailSorterClient {
  public messages: InboundMessage[] = [];
  public labels: Map<string, string> = new Map([
    ['Leads', 'Label_Leads'],
    ['Payments', 'Label_Payments'],
    ['Support', 'Label_Support'],
    ['Newsletters', 'Label_Newsletters'],
  ]);
  public appliedActions: { messageId: string; label: InboundCategory; options?: SorterActionOptions }[] = [];

  constructor(initialMessages: InboundMessage[] = []) {
    this.messages = [...initialMessages];
  }

  async listUnreadMessages(): Promise<InboundMessage[]> {
    return this.messages.filter(m => (m.labelIds ?? []).includes('UNREAD'));
  }

  async ensureLabelsExist(labels: InboundCategory[]): Promise<Record<InboundCategory, string>> {
    const result: Partial<Record<InboundCategory, string>> = {};
    for (const l of labels) {
      if (!this.labels.has(l)) {
        this.labels.set(l, `Label_${l}`);
      }
      result[l] = this.labels.get(l)!;
    }
    return result as Record<InboundCategory, string>;
  }

  async addLabelToMessage(
    messageId: string,
    labelName: InboundCategory,
    _labelId?: string,
    options?: SorterActionOptions
  ): Promise<void> {
    const msg = this.messages.find(m => m.id === messageId);
    if (msg) {
      msg.labelIds = msg.labelIds ?? [];
      if (!msg.labelIds.includes(labelName)) {
        msg.labelIds.push(labelName);
      }
      if (options?.markAsRead) {
        msg.labelIds = msg.labelIds.filter(id => id !== 'UNREAD');
      }
    }
    this.appliedActions.push({ messageId, label: labelName, options });
  }
}

// In-memory feed of recent sort activity for UI display
export const sortActivityLog: SortResult[] = [];

export function recordSortActivity(res: SortResult) {
  sortActivityLog.unshift(res);
  if (sortActivityLog.length > 100) sortActivityLog.pop();
}

/**
 * Executes Workflow 2:
 * 1. Pre-requisite: Ensures labels exist (Leads, Payments, Support, Newsletters)
 * 2. Trigger: Fetches unread incoming messages
 * 3. Routing (Switch node):
 *    - Leads rule -> 'Leads'
 *    - Payments rule -> 'Payments'
 *    - Support rule -> 'Support'
 *    - Newsletters rule -> 'Newsletters'
 *    - Fallback -> untouched
 * 4. Action: Gmail Add Label per output branch
 */
export async function processInboundMail(
  client: GmailSorterClient,
  options: SorterActionOptions = {}
): Promise<SortResult[]> {
  // Step 1: Ensure labels exist
  const labelMap = await client.ensureLabelsExist(WORKFLOW_LABELS);

  // Step 2: Trigger - get unread incoming messages
  const unreadMessages = await client.listUnreadMessages();
  const results: SortResult[] = [];

  for (const msg of unreadMessages) {
    const existingLabels = msg.labelIds ?? [];

    // Check if message already has any workflow label
    const existingWorkflowCategory = WORKFLOW_LABELS.find(
      l => existingLabels.includes(l) || (labelMap[l] && existingLabels.includes(labelMap[l]))
    );
    if (existingWorkflowCategory) {
      const res: SortResult = {
        messageId: msg.id,
        subject: msg.subject ?? '(no subject)',
        from: msg.from ?? 'unknown',
        category: existingWorkflowCategory,
        appliedLabel: existingWorkflowCategory,
        matchedKeyword: null,
        actionTaken: 'SKIPPED_ALREADY_LABELED',
        timestamp: new Date().toISOString(),
      };
      results.push(res);
      recordSortActivity(res);
      continue;
    }

    // Step 3: Switch Node Classification
    const classification = classifyMessage(
      msg.subject ?? '',
      `${msg.snippet ?? ''} ${msg.body ?? ''}`,
      msg.from ?? ''
    );

    if (classification.category) {
      // Step 4: Action Node - Apply matched label
      const targetLabel = classification.category;
      const targetLabelId = labelMap[targetLabel];

      await client.addLabelToMessage(msg.id, targetLabel, targetLabelId, options);

      const res: SortResult = {
        messageId: msg.id,
        subject: msg.subject ?? '(no subject)',
        from: msg.from ?? 'unknown',
        category: targetLabel,
        matchedKeyword: classification.matchedKeyword,
        actionTaken: 'LABEL_ADDED',
        appliedLabel: targetLabel,
        timestamp: new Date().toISOString(),
      };
      results.push(res);
      recordSortActivity(res);
    } else {
      // Fallback rule: unmatched emails left untouched
      const res: SortResult = {
        messageId: msg.id,
        subject: msg.subject ?? '(no subject)',
        from: msg.from ?? 'unknown',
        category: null,
        matchedKeyword: null,
        actionTaken: 'UNTOUCHED',
        timestamp: new Date().toISOString(),
      };
      results.push(res);
      recordSortActivity(res);
    }
  }

  return results;
}
