import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectToDatabase } from '@/lib/db';
import User from '@/models/User';
import PlatformStats from '@/models/PlatformStats';
import { fetchPlatformStats } from '@/lib/adapters';
import { syncSubmissionsForUser } from '@/lib/sync';

const REFRESH_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes

export async function POST() {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();

    // 1. Check rate limit
    const latestSnapshot = await PlatformStats.findOne({ userId: user._id }).sort({ fetchedAt: -1 });
    if (latestSnapshot) {
      const timeElapsed = Date.now() - new Date(latestSnapshot.fetchedAt).getTime();
      if (timeElapsed < REFRESH_COOLDOWN_MS) {
        const remainingMinutes = Math.ceil((REFRESH_COOLDOWN_MS - timeElapsed) / 60000);
        return NextResponse.json(
          { error: `Rate limit reached. Please wait ${remainingMinutes} minute(s) before requesting again.` },
          { status: 429 }
        );
      }
    }

    const dbUser = await User.findById(user._id);
    if (!dbUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const platforms = [
      { key: 'github', handle: dbUser.githubUsername },
      { key: 'codeforces', handle: dbUser.codeforcesHandle },
      { key: 'leetcode', handle: dbUser.leetcodeUsername },
      { key: 'codechef', handle: dbUser.codechefUsername },
    ];

    const results = [];

    // 2. Loop over and refresh this user's profiles
    for (const platform of platforms) {
      if (!platform.handle) continue;

      try {
        const stats = await fetchPlatformStats(platform.key, platform.handle);

        await PlatformStats.create({
          userId: dbUser._id,
          platform: platform.key,
          handle: stats.handle,
          rating: stats.rating,
          maxRating: stats.maxRating,
          rank: stats.rank,
          problemsSolved: stats.problemsSolved,
          contestsAttended: stats.contestsAttended,
          status: 'connected',
          fetchedAt: new Date(),
        });

        results.push({ platform: platform.key, status: 'success' });
      } catch (err: any) {
        console.error(`Manual refresh failed for ${platform.key}:`, err);
        
        await PlatformStats.create({
          userId: dbUser._id,
          platform: platform.key,
          handle: platform.handle,
          status: 'error',
          fetchedAt: new Date(),
        });

        results.push({ platform: platform.key, status: 'error', error: err.message });
      }
    }

    // Sync submissions for this user
    try {
      await syncSubmissionsForUser(dbUser._id, dbUser);
    } catch (syncErr) {
      console.error('Submissions sync failed during manual refresh:', syncErr);
    }

    return NextResponse.json({
      message: 'Profile statistics manually refreshed successfully',
      results,
    });
  } catch (error: any) {
    console.error('Manual refresh handler error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
