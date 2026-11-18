import './globals.css';
import Link from 'next/link';
import { getUser } from '@/lib/session';
export const metadata = { title: 'Solvrex' };
export default async function Root({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  return (<html lang="en"><body className="flex min-h-screen bg-slate-100 text-slate-900">
    {user && <aside className="w-56 bg-slate-900 p-4 text-slate-200 space-y-3">
      <div className="text-lg font-semibold">Solvrex</div>
      <Link className="block hover:text-white" href="/">Dashboard</Link>
      <Link className="block hover:text-white" href="/campaigns/new">New Campaign</Link>
      <Link className="block hover:text-white" href="/settings">Settings</Link>
      <div className="pt-6 text-xs text-slate-400">{user.email}<br/>Mail mode: {process.env.MAIL_MODE ?? 'mock'}</div>
      <form action="/api/auth" method="post"><input type="hidden" name="mode" value="logout"/><button className="text-sm underline">Log out</button></form>
    </aside>}
    <main className="flex-1 p-8">{children}</main></body></html>);
}
