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

    // Fetch all submissions to map dates
    const submissions = await SubmissionHistory.find({ userId: user._id })
      .select('submittedAt platform')
      .sort({ submittedAt: 1 });

    const calculateStats = (subs: any[]) => {
      const counts: Record<string, number> = {};
      let totalSubmissionsPastYear = 0;
      const oneYearAgo = new Date();
      oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

      subs.forEach((sub) => {
        if (!sub.submittedAt) return;
        const dateStr = new Date(sub.submittedAt).toISOString().split('T')[0];
        counts[dateStr] = (counts[dateStr] || 0) + 1;
        
        if (new Date(sub.submittedAt).getTime() >= oneYearAgo.getTime()) {
          totalSubmissionsPastYear++;
        }
      });

      const totalActiveDays = Object.keys(counts).length;

      let currentStreak = 0;
      let maxStreak = 0;
      const dates = Object.keys(counts).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

      if (dates.length > 0) {
        const todayStr = new Date().toISOString().split('T')[0];
        const yesterdayStr = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        
        let checkDate = new Date(dates[0]);
        const hasActivityRecent = dates[0] === todayStr || dates[0] === yesterdayStr;
        
        if (hasActivityRecent) {
          currentStreak = 1;
          for (let i = 1; i < dates.length; i++) {
            const prevDate = new Date(dates[i]);
            const diffTime = Math.abs(checkDate.getTime() - prevDate.getTime());
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            
            if (diffDays === 1) {
              currentStreak++;
              checkDate = prevDate;
            } else if (diffDays > 1) {
              break; // Streak broken
            }
          }
        }

        let tempStreak = 0;
        let checkMaxDate: Date | null = null;
        const ascDates = [...dates].reverse();
        for (const dateStr of ascDates) {
          const currentDate = new Date(dateStr);
          if (!checkMaxDate) {
            tempStreak = 1;
          } else {
            const diffTime = Math.abs(currentDate.getTime() - checkMaxDate.getTime());
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            if (diffDays === 1) {
              tempStreak++;
            } else if (diffDays > 1) {
              maxStreak = Math.max(maxStreak, tempStreak);
              tempStreak = 1;
            }
          }
          checkMaxDate = currentDate;
        }
        maxStreak = Math.max(maxStreak, tempStreak);
      }

      return {
        heatmap: counts,
        currentStreak,
        maxStreak,
        totalActiveDays,
        totalSubmissionsPastYear,
      };
    };

    return NextResponse.json({
      all: calculateStats(submissions),
      github: calculateStats(submissions.filter(s => s.platform === 'github')),
      codeforces: calculateStats(submissions.filter(s => s.platform === 'codeforces')),
      leetcode: calculateStats(submissions.filter(s => s.platform === 'leetcode')),
      codechef: calculateStats(submissions.filter(s => s.platform === 'codechef')),
    });
  } catch (error: any) {
    console.error('Heatmap fetch error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
