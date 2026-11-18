import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    app: 'Solvrex Email Automation API',
    endpoints: {
      dashboard: '/',
      campaigns: '/api/campaigns',
      templates: '/api/templates',
      gmail: '/api/gmail',
      auth: '/api/auth',
    },
  });
}
