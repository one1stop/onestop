import { NextResponse } from 'next/server';
import { syncContestsToDatabase } from '@/lib/contests';

export async function POST(request: Request) {
  return await handleRefresh(request);
}

export async function GET(request: Request) {
  return await handleRefresh(request);
}

async function handleRefresh(request: Request) {
  try {
    // 1. Verify CRON_SECRET token authorization
    const authHeader = request.headers.get('Authorization');
    const expectedSecret = process.env.CRON_SECRET;

    if (!expectedSecret) {
      console.warn('CRON_SECRET is not configured in environment variables');
      return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 });
    }

    const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : null;
    if (token !== expectedSecret) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 2. Execute sync across all registered platform adapters
    const syncStats = await syncContestsToDatabase();

    return NextResponse.json({
      success: true,
      message: 'Contests refresh completed successfully',
      stats: syncStats,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('Contest cron refresh error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
