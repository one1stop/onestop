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

    // Fetch all connected stats snapshots to compile history trend
    const history = await PlatformStats.find({
      userId: user._id,
      status: 'connected',
    })
      .select('platform rating fetchedAt')
      .sort({ fetchedAt: 1 });

    return NextResponse.json({ history });
  } catch (error: any) {
    console.error('Fetch stats history error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
