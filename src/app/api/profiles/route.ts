import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectToDatabase } from '@/lib/db';
import User from '@/models/User';
import PlatformStats from '@/models/PlatformStats';
import { fetchPlatformStats } from '@/lib/adapters';
import { syncSubmissionsForUser } from '@/lib/sync';

export async function PUT(request: Request) {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { githubUsername, codeforcesHandle, leetcodeUsername, codechefUsername } = await request.json();

    await connectToDatabase();

    // Map platforms to their incoming values
    const updates = [
      { field: 'githubUsername', key: 'github', val: (githubUsername || '').trim() },
      { field: 'codeforcesHandle', key: 'codeforces', val: (codeforcesHandle || '').trim() },
      { field: 'leetcodeUsername', key: 'leetcode', val: (leetcodeUsername || '').trim() },
      { field: 'codechefUsername', key: 'codechef', val: (codechefUsername || '').trim() },
    ];

    const dbUser = await User.findById(user._id);
    if (!dbUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Process each field update
    for (const update of updates) {
      const currentVal = dbUser[update.field] || '';
      
      // If the value changed
      if (update.val !== currentVal) {
        if (update.val) {
          // Validate handle exists by fetching live stats
          try {
            const stats = await fetchPlatformStats(update.key, update.val);
            
            // If valid, save stats immediately to PlatformStats collection
            await PlatformStats.create({
              userId: dbUser._id,
              platform: update.key,
              handle: stats.handle, // use normalized handle returned from adapter
              rating: stats.rating,
              maxRating: stats.maxRating,
              rank: stats.rank,
              problemsSolved: stats.problemsSolved,
              contestsAttended: stats.contestsAttended,
              status: 'connected',
              fetchedAt: new Date(),
            });

            // Update user document
            dbUser[update.field] = stats.handle;
          } catch (validationErr: any) {
            console.error(`Validation failed for ${update.key} handle ${update.val}:`, validationErr);
            return NextResponse.json(
              { error: `Could not link ${update.key}: ${validationErr.message || 'Verification failed'}` },
              { status: 400 }
            );
          }
        } else {
          // If value is empty, user is unlinking the account
          dbUser[update.field] = '';
          // Remove all cached stats for this platform/user
          await PlatformStats.deleteMany({ userId: dbUser._id, platform: update.key });
        }
      }
    }

    await dbUser.save();

    try {
      await syncSubmissionsForUser(dbUser._id, dbUser);
    } catch (syncErr) {
      console.error('Initial submissions sync error during profile link:', syncErr);
    }

    return NextResponse.json({
      message: 'Profile handles updated successfully',
      user: {
        id: dbUser._id,
        email: dbUser.email,
        githubUsername: dbUser.githubUsername,
        codeforcesHandle: dbUser.codeforcesHandle,
        leetcodeUsername: dbUser.leetcodeUsername,
        codechefUsername: dbUser.codechefUsername,
      },
    });
  } catch (error: any) {
    console.error('Profile update error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
