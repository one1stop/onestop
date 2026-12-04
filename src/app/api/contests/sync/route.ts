import { NextResponse } from 'next/server';
import { syncContestsToDatabase, getContestSyncMetadata } from '@/lib/contests';

export async function POST() {
  try {
    console.log('[Contest Sync Route] Manual sync initiated via POST /api/contests/sync');
    const stats = await syncContestsToDatabase(true);

    return NextResponse.json({
      success: true,
      message: 'All contest platforms synchronized successfully',
      stats,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('[Contest Sync Route] Sync error:', error);
    return NextResponse.json(
      {
        error: true,
        message: error.message || 'Contest synchronization failed',
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  const metadata = getContestSyncMetadata();
  return NextResponse.json({
    status: 'ok',
    metadata,
    timestamp: new Date().toISOString(),
  });
}
