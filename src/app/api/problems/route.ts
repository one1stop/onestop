import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectToDatabase } from '@/lib/db';
import SavedProblem from '@/models/SavedProblem';
import SubmissionHistory from '@/models/SubmissionHistory';

export async function GET() {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();

    const problems = await SavedProblem.find({ userId: user._id }).sort({ bookmarkedAt: -1 });
    return NextResponse.json({ problems });
  } catch (error: any) {
    console.error('Fetch bookmarks error:', error);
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

    const { platform, problemId, problemName, problemUrl, difficulty, tags } = await request.json();

    if (!platform || !problemId || !problemName || !problemUrl) {
      return NextResponse.json(
        { error: 'Platform, Problem ID, Name, and URL are required' },
        { status: 400 }
      );
    }

    await connectToDatabase();

    // 1. Check if already bookmarked
    const existing = await SavedProblem.findOne({ userId: user._id, platform, problemId });
    if (existing) {
      return NextResponse.json(
        { error: 'Problem is already bookmarked' },
        { status: 400 }
      );
    }

    // 2. Autodetect if already solved in submission history
    const isSolved = await SubmissionHistory.exists({
      userId: user._id,
      platform,
      problemId,
      verdict: { $in: ['Accepted', 'Committed'] },
    });

    const newBookmark = await SavedProblem.create({
      userId: user._id,
      platform,
      problemId,
      problemName,
      problemUrl,
      difficulty: difficulty || 'medium',
      tags: tags || [],
      status: isSolved ? 'solved' : 'unsolved',
    });

    return NextResponse.json({
      message: 'Problem bookmarked successfully',
      problem: newBookmark,
    }, { status: 201 });
  } catch (error: any) {
    console.error('Create bookmark error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Bookmark ID is required' }, { status: 400 });
    }

    await connectToDatabase();

    const result = await SavedProblem.deleteOne({ _id: id, userId: user._id });
    if (result.deletedCount === 0) {
      return NextResponse.json({ error: 'Bookmark not found or unauthorized' }, { status: 404 });
    }

    return NextResponse.json({ message: 'Problem removed from bookmarks' });
  } catch (error: any) {
    console.error('Delete bookmark error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
