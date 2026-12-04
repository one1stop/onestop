import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import User from '@/models/User';
import PlatformStats from '@/models/PlatformStats';
import { fetchPlatformStats } from '@/lib/adapters';
import { syncSubmissionsForUser } from '@/lib/sync';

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
      console.warn('CRON_SECRET is not set in environment variables');
      return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 });
    }

    const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : null;
    if (token !== expectedSecret) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();

    // 2. Fetch all users
    const users = await User.find({});
    const results = {
      usersProcessed: users.length,
      successCount: 0,
      errorCount: 0,
      details: [] as any[],
    };

    // 3. Loop over users and fetch stats
    for (const user of users) {
      const platforms = [
        { key: 'github', handle: user.githubUsername },
        { key: 'codeforces', handle: user.codeforcesHandle },
        { key: 'leetcode', handle: user.leetcodeUsername },
        { key: 'codechef', handle: user.codechefUsername },
      ];

      for (const platform of platforms) {
        if (!platform.handle) continue; // Skip if not linked

        try {
          // Fetch stats from adapter
          const stats = await fetchPlatformStats(platform.key, platform.handle);

          // Save success snapshot
          await PlatformStats.create({
            userId: user._id,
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

          results.successCount++;
          results.details.push({
            userId: user._id,
            platform: platform.key,
            handle: stats.handle,
            status: 'success',
          });
        } catch (adapterErr: any) {
          console.error(`Cron refresh failed for user ${user._id} on ${platform.key}:`, adapterErr);
          
          // Save error snapshot so dashboard updates and reports the error
          await PlatformStats.create({
            userId: user._id,
            platform: platform.key,
            handle: platform.handle,
            status: 'error',
            fetchedAt: new Date(),
          });

          results.errorCount++;
          results.details.push({
            userId: user._id,
            platform: platform.key,
            handle: platform.handle,
            status: 'error',
            message: adapterErr.message || 'Unknown error',
          });
        }
      }

      // Sync submissions for this user
      try {
        await syncSubmissionsForUser(user._id, user);
      } catch (syncErr) {
        console.error(`Submissions sync failed for user ${user._id} in cron:`, syncErr);
      }
    }

    return NextResponse.json({
      message: 'Cron refresh completed successfully',
      results,
    });
  } catch (error: any) {
    console.error('Cron refresh overall handler failure:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
