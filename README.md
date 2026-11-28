# Solvrex Email Automation Agent

Solvrex lets an HR user compose one common email subject/body, upload a recipient spreadsheet plus individual PDF/DOCX files (or a ZIP), review every recipient-to-document match and preview, approve the campaign, and send one separate email per recipient through the connected Gmail account.

## Local setup

1. Install Node.js 20+ and PostgreSQL (or use your Neon PostgreSQL database).
2. In this folder run:

   ```powershell
   npm install
   Copy-Item .env.example .env
   ```

3. Fill `.env` with your database and Google OAuth credentials:

   ```env
   DATABASE_URL=your_neon_postgresql_connection_string
   GOOGLE_CLIENT_ID=your_google_oauth_client_id
   GOOGLE_CLIENT_SECRET=your_google_oauth_client_secret
   GOOGLE_REDIRECT_URI=http://localhost:3000/api/gmail/callback
   TOKEN_ENCRYPTION_KEY=64_hex_characters_generated_from_32_random_bytes
   SESSION_SECRET=at_least_32_random_characters
   MAIL_MODE=mock
   WORKER=on
   SEND_INTERVAL_MS=1000
   UPLOAD_DIR=./uploads
   ```

4. In Google Cloud, enable Gmail API. Configure the OAuth consent screen and add the account being used as a test user while the app is in Testing. Add this scope: `https://www.googleapis.com/auth/gmail.send`.
5. The OAuth client must have this exact authorized JavaScript origin: `http://localhost:3000`, and this exact authorized redirect URI: `http://localhost:3000/api/gmail/callback`.
6. Generate the encryption key in PowerShell:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   Keep this key safe and unchanged after connecting Gmail; changing it makes previously stored refresh tokens unreadable. Never commit `.env` or share the Google client secret.
7. Generate Prisma client and migrate:

   ```powershell
   npx prisma validate
   npx prisma generate
   npx prisma migrate dev --name init
   ```

8. Start the app:

   ```powershell
   npm run dev
   ```

   Sign in, open Settings, and connect Gmail.

## Sending safely

- `MAIL_MODE=mock` is the default and simulates delivery. No real email is sent.
- To send real mail, change `MAIL_MODE=gmail` in `.env`, restart the app, and verify Settings shows the intended connected Gmail account.
- Create a campaign, compose the shared subject/body, upload the sheet and documents, map Name/Email/Document columns, inspect every match and preview, then explicitly approve.
- On the campaign page, **Send All Emails** starts delivery. It sends one message per recipient with that recipient's matched document only. Start with a test sheet containing only your own address.
- Keep recipient consent and opt-outs in mind. Do not send unsolicited bulk email. Gmail quotas and Google OAuth verification/testing restrictions still apply.

## Sending latency — why "Send All" used to do nothing for minutes

Root cause (fixed 2026-11-28): clicking **Send All Emails** only flipped a
campaign from `APPROVED` to `RUNNING`. The actual sending was done by a
background worker — a `setInterval` started in `src/instrumentation.ts`.
On Vercel, serverless instances freeze / scale to zero, so that interval
does not run reliably. A `RUNNING` campaign could therefore sit `QUEUED`
with Attempts 0 and Diagnostics "—" for minutes, and when the mailer
could not even be built (e.g. no Gmail account for that user) the error
only went to the server console, never to a job row.

What changed:

- `POST /api/campaigns/[id]/control` with `start` / `retry` now dispatches
  immediately after flipping to `RUNNING`, bounded to ~20s
  (`tickOutboundForCampaign` in `src/lib/worker.ts`). A small campaign is
  sent before the response returns; the worker picks up the rest on big
  campaigns. A dispatch failure is returned as `dispatchError` and shown
  in the campaign page, instead of failing silently.
- New `GET/POST /api/worker/tick` — runs outbound sending only (no inbound
  / automations, so a slow inbox poll can never block dispatch). Auth: a
  logged-in user, or `Authorization: Bearer <CRON_SECRET>`. Set
  `CRON_SECRET` in Vercel and point a Vercel Cron job or an external
  monitor at this endpoint every minute as a backstop.
- Mailer-setup failures are now written onto the QUEUED jobs
  (`markQueuedError`), so the Diagnostics column shows the real reason
  instead of "—".
- Gmail send and Google token refresh now time out after 20s / 15s; a hung
  Google call used to stall the whole worker tick.
- `retry` on a `PAUSED` campaign now correctly resumes it (`RUNNING`)
  instead of staying `PAUSED`.
- The campaign page no longer claims a "connected Google Workspace
  account" when no Gmail account is connected for that campaign's owner;
  the status API now reports `gmailConnected` and the banner warns instead.

Important: Gmail is connected **per Solvrex user** (the user who was
logged in during OAuth), not per Gmail address. Connecting
`ananyagiri257@gmail.com` while logged in as another Solvrex user does
not connect it for that user's campaigns — Settings must show "Active"
for the user who owns the campaign, or `start` will refuse with
"Connect a Gmail account in Settings before sending".

```powershell
npm test
npm run typecheck
npm run build
```

## Important behavior

- Missing, ambiguous, invalid, duplicate, or unconfirmed shared document mappings block approval.
- Subject and body are campaign-wide and identical apart from supported placeholders: `{{name}}`, `{{document}}`, `{{sender}}`.
- Spreadsheet subject/message columns are not used to override the HR-composed email.
- The campaign page shows per-recipient status, attempts, failures, progress, retry controls, and CSV/Excel reports.
- Gmail tokens are stored encrypted server-side; OAuth secrets are not sent to the browser.
