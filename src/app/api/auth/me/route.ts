import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';

export async function GET() {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthorized.' }, { status: 401 });
    }

    return NextResponse.json(
      {
        success: true,
        user: {
          id: user._id,
          name: user.name,
          displayName: user.displayName,
          username: user.username,
          email: user.email,
          profilePicture: user.profilePicture,
          isVerified: user.isVerified,
          githubUsername: user.githubUsername,
          codeforcesHandle: user.codeforcesHandle,
          leetcodeUsername: user.leetcodeUsername,
          codechefUsername: user.codechefUsername,
          createdAt: user.createdAt,
        },
        // NOTE: passwordHash, verificationCodeHash, resetCodeHash are never returned
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('[me] Error:', error);
    return NextResponse.json(
      { success: false, message: 'Something went wrong.' },
      { status: 500 }
    );
  }
}
