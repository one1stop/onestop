import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectToDatabase } from '@/lib/db';
import SubmissionHistory from '@/models/SubmissionHistory';

export async function GET() {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();

    const submissions = await SubmissionHistory.find({ userId: user._id })
      .sort({ submittedAt: -1 })
      .limit(50);

    return NextResponse.json({ submissions });
  } catch (error: any) {
    console.error('Fetch submissions error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { platform, problemId, problemName, problemUrl, language } = await request.json();

    if (!platform || !problemId || !problemName || !problemUrl) {
      return NextResponse.json(
        { error: 'Platform, problemId, problemName, and problemUrl are required' },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const attempt = await SubmissionHistory.create({
      userId: user._id,
      platform,
      problemId,
      problemName,
      problemUrl,
      verdict: 'Staged',
      language: language || 'Unknown',
      submittedAt: new Date(),
    });

    return NextResponse.json({
      message: 'Submission attempt recorded',
      submission: attempt,
    }, { status: 201 });
  } catch (error: any) {
    console.error('Record submission error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
