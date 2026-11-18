/* eslint-disable @typescript-eslint/no-explicit-any */
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import TemplatesClientView from './TemplatesClientView';

export const dynamic = 'force-dynamic';

export default async function TemplatesPage() {
  const user = await requireUser();

  // Load custom user templates from database
  const userTemplates = await prisma.emailTemplate.findMany({
    where: { userId: user.id },
    orderBy: { id: 'desc' },
  });

  return (
    <TemplatesClientView
      userEmail={user.email}
      dbTemplates={userTemplates.map((t: any) => ({
        id: t.id,
        name: t.name,
        subject: t.subject,
        body: t.body,
        category: 'Others',
        isCustom: true,
      }))}
    />
  );
}
