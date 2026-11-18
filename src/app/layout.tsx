import './globals.css';
import { getUser } from '@/lib/session';
import Sidebar from '@/components/Sidebar';

export const metadata = {
  title: 'Solvrex | Premium Email Automation',
  description: 'Enterprise email automation agent with personalized document dispatch and real-time deliverability tracking.',
};

export default async function Root({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  const mailMode = process.env.MAIL_MODE ?? 'mock';

  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f4f7fc] text-slate-800 flex flex-col lg:flex-row font-sans selection:bg-indigo-500 selection:text-white">
        {user ? (
          <>
            <Sidebar user={user} mailMode={mailMode} />
            <div className="flex-1 flex flex-col min-w-0">
              <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1550px] w-full mx-auto">
                {children}
              </main>
            </div>
          </>
        ) : (
          <main className="flex-1 flex flex-col justify-center min-h-screen">
            {children}
          </main>
        )}
      </body>
    </html>
  );
}
