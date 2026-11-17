export default function Login({ searchParams }: { searchParams: { error?: string } }) {
  return (<div className="mx-auto mt-24 w-96 rounded bg-white p-6 shadow">
    <h1 className="mb-4 text-xl font-semibold">Solvrex</h1>
    {searchParams.error && <p className="mb-3 rounded bg-red-50 p-2 text-sm text-red-700">{searchParams.error}</p>}
    <form action="/api/auth" method="post" className="space-y-3">
      <input name="email" type="email" placeholder="Email" required className="w-full rounded border p-2"/>
      <input name="password" type="password" placeholder="Password (8+ chars)" required className="w-full rounded border p-2"/>
      <button name="mode" value="login" className="w-full rounded bg-slate-900 p-2 text-white">Log in</button>
      <button name="mode" value="signup" className="w-full rounded border p-2">Create account</button>
    </form></div>);
}
