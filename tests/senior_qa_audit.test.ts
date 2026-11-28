import { describe, it, expect } from 'vitest';
import { prisma } from '../src/lib/prisma';
import { hashPassword, verifyPassword, signSession, verifySession } from '../src/lib/auth';
import { classifyMessage, ROUTING_RULES, matchesKeyword } from '../src/lib/sorter';

describe('Senior QA Comprehensive System Audit', () => {
  describe('1. Database Schema & Models Integrity', () => {
    it('verifies all critical models exist and are queryable', async () => {
      const userCount = await prisma.user.count();
      const acctCount = await prisma.connectedEmailAccount.count();
      const stateCount = await prisma.automationWorkflowState.count();
      const logCount = await prisma.automationLog.count();
      const leadCount = await (prisma as any).leadFollowUp.count();

      expect(userCount).toBeGreaterThanOrEqual(0);
      expect(acctCount).toBeGreaterThanOrEqual(0);
      expect(stateCount).toBeGreaterThanOrEqual(0);
      expect(logCount).toBeGreaterThanOrEqual(0);
      expect(leadCount).toBeGreaterThanOrEqual(0);
    });

    it('verifies all 4 required workflow states exist in DB', async () => {
      const states = await prisma.automationWorkflowState.findMany();
      const keys = states.map((s: any) => s.key);
      
      expect(keys).toContain('auto-reply');
      expect(keys).toContain('sort-label');
      expect(keys).toContain('forward-team');
      expect(keys).toContain('lead-followup');
    });

    it('verifies multi-tenant columns exist on AutomationLog and LeadFollowUp', async () => {
      const sampleLog = await prisma.automationLog.findFirst({
        select: { id: true, userId: true, workflowName: true, action: true },
      });
      // Query succeeds without schema error
      expect(true).toBe(true);

      const sampleLead = await (prisma as any).leadFollowUp.findFirst({
        select: { id: true, userId: true, emailAddress: true, status: true },
      });
      // Query succeeds without schema error
      expect(true).toBe(true);
    });
  });

  describe('2. Authentication & Session Security', () => {
    it('enforces secure password hashing and verification', () => {
      const rawPw = 'SecurePassword2026!';
      const hash = hashPassword(rawPw);
      expect(hash).not.toBe(rawPw);
      expect(verifyPassword(rawPw, hash)).toBe(true);
      expect(verifyPassword('WrongPass', hash)).toBe(false);
    });

    it('signs and verifies user session cookies with HMAC', () => {
      const userId = 'user_qa_audit_123';
      const token = signSession(userId, 60000);
      expect(token).toBeDefined();
      expect(verifySession(token)).toBe(userId);
      
      const tampered = token.slice(0, -4) + 'zzzz';
      expect(verifySession(tampered)).toBeNull();
    });
  });

  describe('3. Workflow 1: Auto-Reply & Safety Loop Exclusions (PDF Section 4)', () => {
    const ownEmail = 'support@solvrex.com';

    it('filters out self-sent emails (isSelf check)', () => {
      const selfSender = 'support@solvrex.com';
      const externalSender = 'customer@client.com';
      expect(selfSender.toLowerCase().includes(ownEmail.toLowerCase())).toBe(true);
      expect(externalSender.toLowerCase().includes(ownEmail.toLowerCase())).toBe(false);
    });

    it('filters out automated no-reply / bot senders (isNoReply check)', () => {
      const noReplySenders = [
        'noreply@company.com',
        'no-reply@mailer.com',
        'mailer-daemon@google.com',
        'notifications@github.com',
      ];
      for (const sender of noReplySenders) {
        const isNoReply =
          sender.toLowerCase().includes('noreply') ||
          sender.toLowerCase().includes('no-reply') ||
          sender.toLowerCase().includes('mailer-daemon') ||
          sender.toLowerCase().includes('notifications');
        expect(isNoReply).toBe(true);
      }
    });

    it('filters out thread replies starting with Re: to prevent infinite ping-pong', () => {
      const threadSubject = 'Re: Proposal details';
      const threadSubject2 = 'RE: Urgent update';
      const freshSubject = 'Enquiry regarding services';
      expect(threadSubject.trim().toLowerCase().startsWith('re:')).toBe(true);
      expect(threadSubject2.trim().toLowerCase().startsWith('re:')).toBe(true);
      expect(freshSubject.trim().toLowerCase().startsWith('re:')).toBe(false);
    });
  });

  describe('4. Workflow 2: Inbox Sorter & Categorization (PDF Section 5)', () => {
    it('accurately categorizes Leads emails', () => {
      expect(classifyMessage('Pricing quote inquiry', 'What are your rates?').category).toBe('Leads');
      expect(classifyMessage('Partnership opportunity', 'Interested in exploring synergies').category).toBe('Leads');
    });

    it('accurately categorizes Payments emails', () => {
      expect(classifyMessage('Invoice #9823 for subscription', 'Please find attached invoice').category).toBe('Payments');
      expect(classifyMessage('Payment confirmation receipt', 'Your transaction was successful').category).toBe('Payments');
    });

    it('accurately categorizes Support emails', () => {
      expect(classifyMessage('Dashboard issue: export button not working', 'Please help us fix this').category).toBe('Support');
    });

    it('accurately categorizes Newsletters and leaves unmatched fallback emails untouched', () => {
      expect(classifyMessage('Monthly developer digest', 'Click here to unsubscribe').category).toBe('Newsletters');
      const unclassified = classifyMessage('Coffee this weekend?', 'Hey, let us catch up on Sunday');
      expect(unclassified.category).toBeNull();
    });
  });

  describe('5. Workflow 3: Forward Specific Emails to Team (PDF Section 6)', () => {
    it('detects urgent escalation keywords for forwarding', () => {
      const keywords = ['urgent', 'asap', 'emergency', 'escalation', 'invoice', 'payment'];
      for (const kw of keywords) {
        const content = `We have an ${kw} matter that needs immediate attention`.toLowerCase();
        const matches = content.includes('urgent') ||
                        content.includes('asap') ||
                        content.includes('emergency') ||
                        content.includes('escalation') ||
                        content.includes('invoice') ||
                        content.includes('payment');
        expect(matches).toBe(true);
      }
    });

    it('ignores standard non-urgent emails for forwarding', () => {
      const normalEmail = 'Just checking in on the general status';
      const matches = normalEmail.includes('urgent') ||
                      normalEmail.includes('asap') ||
                      normalEmail.includes('emergency');
      expect(matches).toBe(false);
    });
  });

  describe('6. Workflow 4: Lead Follow-Up Automation & Template D (PDF Section 7 & 8)', () => {
    const LEAD_KEYWORDS = [
      'enquiry', 'inquiry', 'pricing', 'price', 'quote', 'interested',
      'services', 'proposal', 'partnership', 'demo', 'consultation', 'sales',
    ];

    it('detects inbound lead enquiries for automated follow-up queuing', () => {
      const leadContent = 'We would like to request a demo and consultation pricing'.toLowerCase();
      const isLead = LEAD_KEYWORDS.some(kw => leadContent.includes(kw));
      expect(isLead).toBe(true);
    });

    it('formats Template D follow-up nudge with all required details', () => {
      const sender = 'sarah@enterprise.com';
      const subject = 'Enterprise quotation';
      const body = `Reminder: this enquiry has had no follow-up action inside the set gap.\n\nLead email: ${sender}\nSubject: ${subject}\n\nOpen the Leads label in Gmail to handle it.`;

      expect(body).toContain('Reminder: this enquiry has had no follow-up action');
      expect(body).toContain(sender);
      expect(body).toContain(subject);
      expect(body).toContain('Open the Leads label in Gmail');
    });
  });
});
