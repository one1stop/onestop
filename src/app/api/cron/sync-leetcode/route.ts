import { NextResponse } from 'next/server';
import { syncProblems, getLeetcodeSyncStats } from '@/lib/services/leetcodeProblemService';

export async function POST(request: Request) {
  return await handleSync(request);
}

export async function GET(request: Request) {
  return await handleSync(request);
}

async function handleSync(request: Request) {
  try {
    // 1. Verify CRON_SECRET token authorization if configured
    const authHeader = request.headers.get('Authorization');
    const expectedSecret = process.env.CRON_SECRET;

    if (expectedSecret) {
      const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : null;
      if (token !== expectedSecret) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    // 2. Execute LeetCode catalogue synchronization
    const syncStats = await syncProblems();

    return NextResponse.json({
      success: true,
      message: 'LeetCode catalogue synchronization completed successfully',
      stats: syncStats,
      cacheStats: getLeetcodeSyncStats(),
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('[LeetCode Cron Sync] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
