import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { gmailConfigured } from '@/lib/gmail';
export const dynamic = 'force-dynamic';
export default async function Settings({ searchParams }: { searchParams: { error?: string; connected?: string } }) {
  const u = await requireUser();
  const acct = await prisma.connectedEmailAccount.findFirst({ where: { userId: u.id }, select: { emailAddress: true } });
  const mode = process.env.MAIL_MODE ?? 'mock';
  return (<div className="max-w-xl space-y-4"><h1 className="text-2xl font-semibold">Settings</h1>
    {searchParams.error && <p className="rounded bg-red-50 p-2 text-red-700">{searchParams.error}</p>}
    {searchParams.connected && <p className="rounded bg-green-50 p-2 text-green-700">Gmail connected.</p>}
    <div className="space-y-2 rounded bg-white p-4 shadow"><h2 className="font-medium">Mail mode: {mode}</h2>
      <p className="text-sm text-slate-600">{mode === 'mock' ? 'Mock mode simulates sending. No real email leaves this server.' : 'Gmail mode: real emails are sent only for approved, started campaigns.'}</p></div>
    <div className="space-y-2 rounded bg-white p-4 shadow"><h2 className="font-medium">Gmail account</h2>
      {acct ? <><p>Connected as <b>{acct.emailAddress}</b></p><form action="/api/gmail/disconnect" method="post"><button className="rounded border px-3 py-1">Disconnect</button></form></>
        : gmailConfigured() ? <a href="/api/gmail/connect" className="inline-block rounded bg-slate-900 px-3 py-2 text-white">Connect Gmail</a>
        : <p className="text-amber-700">Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI in .env to enable Gmail.</p>}</div></div>);
}
