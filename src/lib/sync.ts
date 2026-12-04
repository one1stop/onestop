import { fetchPlatformSubmissions } from './adapters';
import SubmissionHistory from '@/models/SubmissionHistory';
import SavedProblem from '@/models/SavedProblem';

export async function syncSubmissionsForUser(userId: any, dbUser: any) {
  const platforms = [
    { key: 'github', handle: dbUser.githubUsername },
    { key: 'codeforces', handle: dbUser.codeforcesHandle },
    { key: 'leetcode', handle: dbUser.leetcodeUsername },
    { key: 'codechef', handle: dbUser.codechefUsername },
  ];

  for (const platform of platforms) {
    if (!platform.handle) continue;

    try {
      const subs = await fetchPlatformSubmissions(platform.key, platform.handle);
      
      for (const sub of subs) {
        await SubmissionHistory.updateOne(
          {
            userId,
            platform: platform.key,
            problemId: sub.problemId,
            submittedAt: sub.submittedAt,
          },
          {
            $set: {
              problemName: sub.problemName,
              problemUrl: sub.problemUrl,
              verdict: sub.verdict,
              language: sub.language || '',
            },
          },
          { upsert: true }
        );
      }
    } catch (err) {
      console.error(`Failed to sync submissions for ${platform.key} handle ${platform.handle}:`, err);
    }
  }

  // Auto-checkoff unsolved bookmarks against updated submission history
  try {
    const unsolvedProblems = await SavedProblem.find({ userId, status: 'unsolved' });
    for (const problem of unsolvedProblems) {
      const isSolved = await SubmissionHistory.exists({
        userId,
        platform: problem.platform,
        problemId: problem.problemId,
        verdict: { $in: ['Accepted', 'Committed'] },
      });

      if (isSolved) {
        problem.status = 'solved';
        await problem.save();
        console.log(`Auto-checked off problem ${problem.problemId} (${problem.platform}) as solved!`);
      }
    }
  } catch (error) {
    console.error('Error auto-checking solved problems:', error);
  }
}
