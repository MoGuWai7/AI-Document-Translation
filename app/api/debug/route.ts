/**
 * GET /api/debug — runtime log viewer for operational diagnostics.
 * Returns the in-memory ops log buffer as JSON. Useful during development
 * and for debugging production issues on Vercel where stdout is ephemeral.
 */
import { NextResponse } from 'next/server';
import { getRecentLogs } from '@/app/lib/ops-log';

export const dynamic = 'force-dynamic';

export async function GET() {
  const items = getRecentLogs();
  return NextResponse.json({
    ok: true,
    count: items.length,
    bufferMax: 200,
    note: 'Serverless 환경에서는 인스턴스 교체 시 버퍼가 초기화됩니다.',
    items,
  });
}
