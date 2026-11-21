import { encrypt, decrypt } from './crypto';
import { GmailMailer, MailError, type Mailer } from './mailer';
import type { Db } from './db';
import type { GmailSorterClient, InboundCategory, InboundMessage, SorterActionOptions } from './sorter';

const env = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} is not set`);
  return v;
};

export const gmailConfigured = () =>
  !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REDIRECT_URI);

export function authUrl(state: string) {
  const scope = 'openid email https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.modify';

  return (
    'https://accounts.google.com/o/oauth2/v2/auth?' +
    new URLSearchParams({
      client_id: env('GOOGLE_CLIENT_ID'),
      redirect_uri: env('GOOGLE_REDIRECT_URI'),
      response_type: 'code',
      scope,
      access_type: 'offline',
      prompt: 'consent',
      state,
    })
  );
}

type Tok = { access_token: string; refresh_token?: string; expires_in: number; id_token?: string };

async function tokenCall(body: Record<string, string>): Promise<Tok> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env('GOOGLE_CLIENT_ID'),
      client_secret: env('GOOGLE_CLIENT_SECRET'),
      ...body,
    }),
  });
  const j = await res.json();
  if (!res.ok) {
    throw new MailError(
      j.error === 'invalid_grant'
        ? 'Gmail authorization expired or revoked: reconnect in Settings'
        : `Google token error: ${j.error ?? res.status}`,
      res.status >= 500
    );
  }
  return j;
}

export const exchangeCode = (code: string) =>
  tokenCall({ code, grant_type: 'authorization_code', redirect_uri: env('GOOGLE_REDIRECT_URI') });

export const refreshAccess = (rt: string) =>
  tokenCall({ refresh_token: rt, grant_type: 'refresh_token' });

export function emailFromIdToken(t?: string): string {
  if (!t) throw new Error('Google did not return an id_token');
  return JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString()).email;
}

export { encrypt };

const cache = new Map<string, { tok: string; exp: number }>();

export function invalidateUserTokenCache(userId?: string) {
  if (userId) {
    cache.delete(userId);
  } else {
    cache.clear();
  }
}

export async function getAccessTokenForUser(db: Db, userId: string): Promise<string> {
  const hit = cache.get(userId);
  if (hit && Date.now() < hit.exp - 60_000) return hit.tok;
  const a = (await db.connectedEmailAccount.findFirst({ where: { userId } })) as {
    encryptedRefreshToken: string;
  } | null;
  if (!a) throw new MailError('No Gmail account connected', false);
  try {
    const r = await refreshAccess(decrypt(a.encryptedRefreshToken));
    cache.set(userId, { tok: r.access_token, exp: Date.now() + r.expires_in * 1000 });
    return r.access_token;
  } catch (err) {
    cache.delete(userId);
    throw err;
  }
}

export async function gmailMailerFor(db: Db, userId: string): Promise<Mailer> {
  const a = (await db.connectedEmailAccount.findFirst({ where: { userId } })) as {
    emailAddress: string;
    encryptedRefreshToken: string;
  } | null;
  if (!a) throw new MailError('No Gmail account connected', false);
  return new GmailMailer(a.emailAddress, () => getAccessTokenForUser(db, userId));
}

// ---------------- Gmail Inbound & Sorter API Methods ----------------

export async function listInboxMessages(
  accessToken: string,
  query: string = 'is:unread'
): Promise<{ id: string; threadId: string }[]> {
  const url = `https://gmail.googleapis.com/gmail/v1/users/me/messages?` + new URLSearchParams({ q: query, maxResults: '25' });
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) {
    throw new MailError(`Gmail list messages error: ${res.status}`, res.status >= 500);
  }
  const data = (await res.json()) as { messages?: { id: string; threadId: string }[] };
  return data.messages ?? [];
}

function extractBodyFromPayload(payload?: {
  mimeType?: string;
  body?: { data?: string };
  parts?: any[];
}): string {
  if (!payload) return '';
  if (payload.body?.data) {
    try {
      return Buffer.from(payload.body.data, 'base64url').toString('utf-8');
    } catch {
      return '';
    }
  }
  if (payload.parts && Array.isArray(payload.parts)) {
    // Check for plain text parts first
    const plain = payload.parts.find((p: any) => p.mimeType === 'text/plain');
    if (plain?.body?.data) {
      try {
        return Buffer.from(plain.body.data, 'base64url').toString('utf-8');
      } catch {
        // continue
      }
    }
    // Otherwise recurse into child parts
    for (const part of payload.parts) {
      const child = extractBodyFromPayload(part);
      if (child) return child;
    }
  }
  return '';
}

export async function fetchMessageDetails(
  accessToken: string,
  id: string
): Promise<InboundMessage> {
  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new MailError(`Gmail get message ${id} error: ${res.status}`, res.status >= 500);
  }
  const j = (await res.json()) as {
    id: string;
    threadId: string;
    labelIds?: string[];
    snippet?: string;
    payload?: {
      headers?: { name: string; value: string }[];
      body?: { data?: string };
      parts?: any[];
    };
  };

  const headers = j.payload?.headers ?? [];
  const subject = headers.find(h => h.name.toLowerCase() === 'subject')?.value ?? '';
  const from = headers.find(h => h.name.toLowerCase() === 'from')?.value ?? '';
  const to = headers.find(h => h.name.toLowerCase() === 'to')?.value ?? '';

  const body = extractBodyFromPayload(j.payload);

  return {
    id: j.id,
    threadId: j.threadId,
    from,
    to,
    subject,
    snippet: j.snippet ?? '',
    body,
    labelIds: j.labelIds ?? [],
  };
}

export async function listGmailLabels(accessToken: string): Promise<{ id: string; name: string }[]> {
  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/labels', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new MailError(`Gmail list labels error: ${res.status}`, res.status >= 500);
  }
  const j = (await res.json()) as { labels?: { id: string; name: string }[] };
  return j.labels ?? [];
}

export async function createGmailLabel(
  accessToken: string,
  name: string
): Promise<{ id: string; name: string }> {
  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/labels', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      labelListVisibility: 'labelShow',
      messageListVisibility: 'show',
    }),
  });
  if (!res.ok) {
    throw new MailError(`Gmail create label error: ${res.status}`, res.status >= 500);
  }
  return res.json();
}

export async function ensureGmailLabels(
  accessToken: string,
  labels: string[]
): Promise<Record<string, string>> {
  const existing = await listGmailLabels(accessToken);
  const map: Record<string, string> = {};

  for (const label of labels) {
    const found = existing.find(l => l.name.toLowerCase() === label.toLowerCase());
    if (found) {
      map[label] = found.id;
    } else {
      const created = await createGmailLabel(accessToken, label);
      map[label] = created.id;
    }
  }

  return map;
}

export async function modifyGmailMessage(
  accessToken: string,
  messageId: string,
  addLabelIds: string[],
  removeLabelIds: string[] = []
): Promise<void> {
  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/modify`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ addLabelIds, removeLabelIds }),
  });
  if (!res.ok) {
    throw new MailError(`Gmail modify message ${messageId} error: ${res.status}`, res.status >= 500);
  }
}

/**
 * Live Gmail Sorter Client for real inboxes in production.
 */
export class LiveGmailSorterClient implements GmailSorterClient {
  constructor(private getAccessToken: () => Promise<string>) {}

  async listUnreadMessages(): Promise<InboundMessage[]> {
    const token = await this.getAccessToken();
    const messageSummaries = await listInboxMessages(token, 'is:unread');
    const fullMessages: InboundMessage[] = [];
    for (const m of messageSummaries.slice(0, 15)) {
      try {
        const full = await fetchMessageDetails(token, m.id);
        fullMessages.push(full);
      } catch (err) {
        console.error(`Failed to fetch message details for ${m.id}:`, err);
      }
    }
    return fullMessages;
  }

  async ensureLabelsExist(labels: InboundCategory[]): Promise<Record<InboundCategory, string>> {
    const token = await this.getAccessToken();
    const map = await ensureGmailLabels(token, labels);
    return map as Record<InboundCategory, string>;
  }

  async addLabelToMessage(
    messageId: string,
    labelName: InboundCategory,
    labelId?: string,
    options?: SorterActionOptions
  ): Promise<void> {
    const token = await this.getAccessToken();
    let resolvedLabelId = labelId;
    if (!resolvedLabelId) {
      const map = await this.ensureLabelsExist([labelName]);
      resolvedLabelId = map[labelName];
    }
    const removeLabelIds: string[] = [];
    if (options?.markAsRead) {
      removeLabelIds.push('UNREAD');
    }
    if (options?.archive) {
      removeLabelIds.push('INBOX');
    }
    await modifyGmailMessage(token, messageId, [resolvedLabelId], removeLabelIds);
  }
}
