
import { encrypt, decrypt } from './crypto';
import { GmailMailer, MailError, type Mailer } from './mailer';
import type { Db } from './db';
import type {
  GmailSorterClient,
  InboundCategory,
  InboundMessage,
  SorterActionOptions,
} from './sorter';

const env = (key: string) => {
  const value = process.env[key];
  if (!value) throw new Error(`${key} is not set`);
  return value;
};

export const gmailConfigured = () =>
  !!(
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.GOOGLE_REDIRECT_URI
  );

export function authUrl(state: string) {
  const scope =
    'openid email https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.modify';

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

type Tok = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  id_token?: string;
};

async function tokenCall(body: Record<string, string>): Promise<Tok> {
  // AbortSignal.timeout is not in this project's TS lib; use a plain
  // AbortController so the build cannot fail on that API.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);

  try {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: env('GOOGLE_CLIENT_ID'),
        client_secret: env('GOOGLE_CLIENT_SECRET'),
        ...body,
      }),
      // Token refresh had no timeout; a hung Google call stalled dispatch.
      signal: controller.signal,
    });

    const json = await res.json();

    if (!res.ok) {
      throw new MailError(
        json.error === 'invalid_grant'
          ? 'Gmail authorization expired or revoked: reconnect in Settings'
          : `Google token error: ${json.error ?? res.status}`,
        res.status >= 500
      );
    }

    return json;
  } finally {
    clearTimeout(timer);
  }
}

export const exchangeCode = (code: string) =>
  tokenCall({
    code,
    grant_type: 'authorization_code',
    redirect_uri: env('GOOGLE_REDIRECT_URI'),
  });

export const refreshAccess = (refreshToken: string) =>
  tokenCall({
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  });

export function emailFromIdToken(token?: string): string {
  if (!token) {
    throw new Error('Google did not return an id_token');
  }

  return JSON.parse(
    Buffer.from(token.split('.')[1], 'base64url').toString()
  ).email;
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

/**
 * Get an access token for one exact connected Gmail account.
 * Each connected account has its own token cache entry.
 */
export async function getAccessTokenForAccount(
  db: Db,
  accountId: string
): Promise<string> {
  const cacheKey = accountId;
  const hit = cache.get(cacheKey);

  if (hit && Date.now() < hit.exp - 60_000) {
    return hit.tok;
  }

  const account = (await db.connectedEmailAccount.findFirst({
    where: { id: accountId },
  })) as {
    id: string;
    userId: string;
    encryptedRefreshToken: string;
  } | null;

  if (!account) {
    throw new MailError('Gmail account not found', false);
  }

  try {
    const token = await refreshAccess(
      decrypt(account.encryptedRefreshToken)
    );

    cache.set(cacheKey, {
      tok: token.access_token,
      exp: Date.now() + token.expires_in * 1000,
    });

    return token.access_token;
  } catch (error) {
    cache.delete(cacheKey);
    throw error;
  }
}

/**
 * Get the first connected Gmail account belonging to one user.
 */
export async function getAccessTokenForUser(
  db: Db,
  userId: string
): Promise<string> {
  const account = (await db.connectedEmailAccount.findFirst({
    where: { userId },
  })) as {
    id: string;
  } | null;

  if (!account) {
    throw new MailError('No Gmail account connected', false);
  }

  return getAccessTokenForAccount(db, account.id);
}

export async function gmailMailerFor(
  db: Db,
  userId: string
): Promise<Mailer> {
  const account = (await db.connectedEmailAccount.findFirst({
    where: { userId },
  })) as {
    emailAddress: string;
    encryptedRefreshToken: string;
  } | null;

  if (!account) {
    throw new MailError('No Gmail account connected', false);
  }

  return new GmailMailer(
    account.emailAddress,
    () => getAccessTokenForUser(db, userId)
  );
}

// ---------------- Gmail Inbound & Sorter API Methods ----------------

export async function listInboxMessages(
  accessToken: string,
  query: string = 'is:unread'
): Promise<{ id: string; threadId: string }[]> {
  const url =
    'https://gmail.googleapis.com/gmail/v1/users/me/messages?' +
    new URLSearchParams({
      q: query,
      maxResults: '25',
    });

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    throw new MailError(
      `Gmail list messages error: ${res.status}`,
      res.status >= 500
    );
  }

  const data = (await res.json()) as {
    messages?: { id: string; threadId: string }[];
  };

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
      return Buffer.from(
        payload.body.data,
        'base64url'
      ).toString('utf-8');
    } catch {
      return '';
    }
  }

  if (payload.parts && Array.isArray(payload.parts)) {
    const plain = payload.parts.find(
      (part: any) => part.mimeType === 'text/plain'
    );

    if (plain?.body?.data) {
      try {
        return Buffer.from(
          plain.body.data,
          'base64url'
        ).toString('utf-8');
      } catch {
        // Continue checking other parts.
      }
    }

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
  const res = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!res.ok) {
    throw new MailError(
      `Gmail get message ${id} error: ${res.status}`,
      res.status >= 500
    );
  }

  const json = (await res.json()) as {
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

  const headers = json.payload?.headers ?? [];

  const subject =
    headers.find(
      header => header.name.toLowerCase() === 'subject'
    )?.value ?? '';

  const from =
    headers.find(
      header => header.name.toLowerCase() === 'from'
    )?.value ?? '';

  const to =
    headers.find(
      header => header.name.toLowerCase() === 'to'
    )?.value ?? '';

  const body = extractBodyFromPayload(json.payload);

  return {
    id: json.id,
    threadId: json.threadId,
    from,
    to,
    subject,
    snippet: json.snippet ?? '',
    body,
    labelIds: json.labelIds ?? [],
  };
}

export async function listGmailLabels(
  accessToken: string
): Promise<{ id: string; name: string }[]> {
  const res = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/labels',
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!res.ok) {
    throw new MailError(
      `Gmail list labels error: ${res.status}`,
      res.status >= 500
    );
  }

  const json = (await res.json()) as {
    labels?: { id: string; name: string }[];
  };

  return json.labels ?? [];
}

export async function createGmailLabel(
  accessToken: string,
  name: string
): Promise<{ id: string; name: string }> {
  const res = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/labels',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name,
        labelListVisibility: 'labelShow',
        messageListVisibility: 'show',
      }),
    }
  );

  if (!res.ok) {
    throw new MailError(
      `Gmail create label error: ${res.status}`,
      res.status >= 500
    );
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
    const found = existing.find(
      item => item.name.toLowerCase() === label.toLowerCase()
    );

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
  const res = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/modify`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        addLabelIds,
        removeLabelIds,
      }),
    }
  );

  if (!res.ok) {
    throw new MailError(
      `Gmail modify message ${messageId} error: ${res.status}`,
      res.status >= 500
    );
  }
}

/**
 * Live Gmail Sorter Client for real inboxes.
 */
export class LiveGmailSorterClient implements GmailSorterClient {
  constructor(
    private getAccessToken: () => Promise<string>
  ) {}

  async listUnreadMessages(): Promise<InboundMessage[]> {
    const token = await this.getAccessToken();

    const messageSummaries = await listInboxMessages(
      token,
      'is:unread'
    );

    // Fetch all message details in PARALLEL (was sequential — 15× speedup)
    const results = await Promise.allSettled(
      messageSummaries.slice(0, 15).map((message) =>
        fetchMessageDetails(token, message.id)
      )
    );

    const fullMessages: InboundMessage[] = results.flatMap((r) => {
      if (r.status === 'fulfilled') return [r.value];
      console.error('Failed to fetch message details:', r.reason);
      return [];
    });

    return fullMessages;
  }

  async ensureLabelsExist(
    labels: InboundCategory[]
  ): Promise<Record<InboundCategory, string>> {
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

    await modifyGmailMessage(
      token,
      messageId,
      [resolvedLabelId],
      removeLabelIds
    );
  }
}
