import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import Contest from '@/models/Contest';
import {
  syncContestsToDatabase,
  getContestWindowFreshness,
  getContestSyncMetadata,
  calculateRollingWindow,
} from '@/lib/contests';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(request: Request) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const platform = searchParams.get('platform');
    const status = searchParams.get('status');
    const fromParam = searchParams.get('from');
    const toParam = searchParams.get('to');
    const shouldForceRefresh = searchParams.get('refresh') === 'true';

    let isStale = false;
    let dbLastUpdated: Date | null = null;

    // 1. Sync only when explicitly requested or when the DB rolling window is completely empty
    if (shouldForceRefresh) {
      await syncContestsToDatabase(true);
    } else {
      const freshness = await getContestWindowFreshness();
      isStale = freshness.isStale;
      dbLastUpdated = freshness.lastUpdated;

      if (freshness.inWindowCount === 0) {
        await syncContestsToDatabase();
        isStale = false;
      }
    }

    const now = new Date();
    const nowMs = now.getTime();
    const window = calculateRollingWindow(now);

    // 2. Build MongoDB query filter
    const query: any = {};

    if (platform && platform !== 'all') {
      query.platform = platform.toLowerCase();
    }

    if (status && status !== 'all') {
      query.status = status.toLowerCase();
    }

    // Date range filter:
    // If specific `from` / `to` range is requested (e.g. from calendar date switcher), respect it.
    // Otherwise, default to the rolling 1-month past to 1-month future window: [windowStart, windowEnd].
    if (fromParam || toParam) {
      query.startTime = {};
      if (fromParam) {
        query.startTime.$gte = new Date(fromParam);
      }
      if (toParam) {
        query.startTime.$lte = new Date(toParam);
      }
    } else {
      query.startTime = { $gte: window.windowStart, $lte: window.windowEnd };
    }

    const contests = await Contest.find(query)
      .sort({ startTime: 1 })
      .lean();

    const formattedContests = contests.map((c: any) => {
      const startMs = new Date(c.startTime).getTime();
      const endMs = new Date(c.endTime).getTime();

      // Dynamically compute runtime status based on current time
      let dynamicStatus: 'upcoming' | 'running' | 'finished' = c.status || 'upcoming';
      if (nowMs >= startMs && nowMs <= endMs) {
        dynamicStatus = 'running';
      } else if (nowMs > endMs) {
        dynamicStatus = 'finished';
      } else if (nowMs < startMs) {
        dynamicStatus = 'upcoming';
      }

      return {
        id: `${c.platform}-${c.contestId}`,
        platform: c.platform,
        contestId: c.contestId,
        name: c.name,
        startTime: c.startTime,
        endTime: c.endTime,
        durationSeconds: c.durationSeconds,
        url: c.url,
        status: dynamicStatus,
        lastUpdated: c.lastUpdated,
      };
    });

    // Compute dynamic platform counts and next matchup
    const upcomingList = formattedContests.filter((c) => new Date(c.endTime).getTime() > nowMs);
    const nextMatchup = upcomingList.find((c) => new Date(c.startTime).getTime() > nowMs) || upcomingList[0] || null;

    const counts = {
      total: formattedContests.length,
      upcoming: upcomingList.length,
      past: formattedContests.length - upcomingList.length,
      codeforces: formattedContests.filter((c) => c.platform === 'codeforces').length,
      leetcode: formattedContests.filter((c) => c.platform === 'leetcode').length,
      codechef: formattedContests.filter((c) => c.platform === 'codechef').length,
      allStored: formattedContests.length,
    };

    const syncMeta = getContestSyncMetadata();

    return NextResponse.json({
      success: true,
      isStale,
      window: {
        start: window.windowStart.toISOString(),
        end: window.windowEnd.toISOString(),
      },
      contests: formattedContests,
      counts,
      nextMatchup,
      lastSyncedAt: (dbLastUpdated || syncMeta.lastSyncTime)?.toISOString() || new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('[Contest API] Error fetching contests from database:', error);
    return NextResponse.json(
      {
        error: true,
        message: error.message || 'Unable to retrieve contests from database',
        contests: [],
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    console.log('[Contest API] Manual sync triggered via POST /api/contests');
    const stats = await syncContestsToDatabase(true);

    return NextResponse.json({
      success: true,
      message: 'Contests synchronized successfully',
      stats,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('[Contest API] Error executing contest sync via POST:', error);
    return NextResponse.json(
      {
        error: true,
        message: error.message || 'Failed to synchronize contests',
      },
      { status: 500 }
    );
  }
}


