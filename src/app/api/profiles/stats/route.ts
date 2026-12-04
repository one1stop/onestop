import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectToDatabase } from '@/lib/db';
import PlatformStats from '@/models/PlatformStats';

export async function GET() {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();

    const platforms = ['github', 'codeforces', 'leetcode', 'codechef'];
    const latestStats: Record<string, any> = {};

    for (const platform of platforms) {
      const stats = await PlatformStats.findOne({
        userId: user._id,
        platform,
      }).sort({ fetchedAt: -1 });
      
      latestStats[platform] = stats || null;
    }

    return NextResponse.json({ stats: latestStats });
  } catch (error: any) {
    console.error('Fetch stats error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
