import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectToDatabase } from '@/lib/db';
import PlatformStats from '@/models/PlatformStats';
import SubmissionHistory from '@/models/SubmissionHistory';

// Curated static dataset of high-quality problems by rating brackets
const PROBLEM_POOL = [
  // Rating 800
  { platform: 'codeforces', problemId: '4-A', name: 'Watermelon', url: 'https://codeforces.com/problemset/problem/4/A', rating: 800, tags: ['brute force'] },
  { platform: 'codeforces', problemId: '71-A', name: 'Way Too Long Words', url: 'https://codeforces.com/problemset/problem/71/A', rating: 800, tags: ['strings'] },
  { platform: 'codeforces', problemId: '231-A', name: 'Team', url: 'https://codeforces.com/problemset/problem/231/A', rating: 800, tags: ['greedy'] },
  // Rating 1000
  { platform: 'codeforces', problemId: '1-A', name: 'Theatre Square', url: 'https://codeforces.com/problemset/problem/1/A', rating: 1000, tags: ['math'] },
  { platform: 'codeforces', problemId: '69-A', name: 'Young Physicist', url: 'https://codeforces.com/problemset/problem/69/A', rating: 1000, tags: ['implementation'] },
  { platform: 'codeforces', problemId: '58-A', name: 'Chat room', url: 'https://codeforces.com/problemset/problem/58/A', rating: 1000, tags: ['strings'] },
  // Rating 1200
  { platform: 'codeforces', problemId: '466-A', name: 'Cheap Travel', url: 'https://codeforces.com/problemset/problem/466/A', rating: 1200, tags: ['dp'] },
  { platform: 'codeforces', problemId: '492-B', name: 'Vanya and Lanterns', url: 'https://codeforces.com/problemset/problem/492/B', rating: 1200, tags: ['binary search', 'sortings'] },
  { platform: 'codeforces', problemId: '474-B', name: 'Worms', url: 'https://codeforces.com/problemset/problem/474/B', rating: 1200, tags: ['binary search'] },
  // Rating 1500
  { platform: 'codeforces', problemId: '489-C', name: 'Given Length and Sum of Digits...', url: 'https://codeforces.com/problemset/problem/489/C', rating: 1500, tags: ['dp', 'greedy'] },
  { platform: 'codeforces', problemId: '545-C', name: 'Woodcutters', url: 'https://codeforces.com/problemset/problem/545/C', rating: 1500, tags: ['dp', 'greedy'] },
  { platform: 'codeforces', problemId: '797-A', name: 'K-factorization', url: 'https://codeforces.com/problemset/problem/797/A', rating: 1500, tags: ['number theory'] },
  // Rating 1800
  { platform: 'codeforces', problemId: '550-A', name: 'Two Substrings', url: 'https://codeforces.com/problemset/problem/550/A', rating: 1800, tags: ['dp', 'strings'] },
  { platform: 'codeforces', problemId: '793-B', name: 'Igor and his way to work', url: 'https://codeforces.com/problemset/problem/793/B', rating: 1800, tags: ['dfs and similar', 'graphs'] },
  { platform: 'codeforces', problemId: '550-C', name: 'Divisibility by Eight', url: 'https://codeforces.com/problemset/problem/550/C', rating: 1800, tags: ['dp', 'math'] },
  // LeetCode Easy (rating mapping ~ 900)
  { platform: 'leetcode', problemId: 'two-sum', name: 'Two Sum', url: 'https://leetcode.com/problems/two-sum', rating: 900, tags: ['array', 'hash table'] },
  { platform: 'leetcode', problemId: 'palindrome-number', name: 'Palindrome Number', url: 'https://leetcode.com/problems/palindrome-number', rating: 900, tags: ['math'] },
  { platform: 'leetcode', problemId: 'valid-parentheses', name: 'Valid Parentheses', url: 'https://leetcode.com/problems/valid-parentheses', rating: 900, tags: ['stack'] },
  // LeetCode Medium (rating mapping ~ 1300)
  { platform: 'leetcode', problemId: 'add-two-numbers', name: 'Add Two Numbers', url: 'https://leetcode.com/problems/add-two-numbers', rating: 1300, tags: ['linked list', 'math'] },
  { platform: 'leetcode', problemId: '3sum', name: '3Sum', url: 'https://leetcode.com/problems/3sum', rating: 1350, tags: ['array', 'two pointers'] },
  { platform: 'leetcode', problemId: 'container-with-most-water', name: 'Container With Most Water', url: 'https://leetcode.com/problems/container-with-most-water', rating: 1300, tags: ['array', 'two pointers'] },
  // LeetCode Hard (rating mapping ~ 1700)
  { platform: 'leetcode', problemId: 'median-of-two-sorted-arrays', name: 'Median of Two Sorted Arrays', url: 'https://leetcode.com/problems/median-of-two-sorted-arrays', rating: 1700, tags: ['array', 'binary search'] },
  { platform: 'leetcode', problemId: 'regular-expression-matching', name: 'Regular Expression Matching', url: 'https://leetcode.com/problems/regular-expression-matching', rating: 1750, tags: ['string', 'dp'] },
  { platform: 'leetcode', problemId: 'merge-k-sorted-lists', name: 'Merge k Sorted Lists', url: 'https://leetcode.com/problems/merge-k-sorted-lists', rating: 1700, tags: ['linked list', 'divide and conquer'] }
];

export async function GET() {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();

    // 1. Determine user rating (use Codeforces rating first, fallback to LeetCode, default 1200)
    let userRating = 1200;
    
    const cfStats = await PlatformStats.findOne({ userId: user._id, platform: 'codeforces' }).sort({ fetchedAt: -1 });
    if (cfStats && cfStats.rating) {
      userRating = cfStats.rating;
    } else {
      const lcStats = await PlatformStats.findOne({ userId: user._id, platform: 'leetcode' }).sort({ fetchedAt: -1 });
      if (lcStats && lcStats.rating) {
        userRating = lcStats.rating;
      }
    }

    // 2. Find problems around user rating (+/- 300 rating points)
    const matches = PROBLEM_POOL.filter(p => Math.abs(p.rating - userRating) <= 300);
    const finalPool = matches.length > 0 ? matches : PROBLEM_POOL;

    // 3. Exclude problems already solved in SubmissionHistory
    const unsolvedPool = [];
    for (const problem of finalPool) {
      const isSolved = await SubmissionHistory.exists({
        userId: user._id,
        platform: problem.platform,
        problemId: problem.problemId,
        verdict: { $in: ['Accepted', 'Committed'] }
      });
      if (!isSolved) {
        unsolvedPool.push(problem);
      }
    }

    const poolToUse = unsolvedPool.length > 0 ? unsolvedPool : finalPool;

    // 4. Deterministically select a problem per day based on date
    const today = new Date();
    const dayIndex = Math.floor((today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) / 86400000);
    const recommendedProblem = poolToUse[dayIndex % poolToUse.length];

    return NextResponse.json({
      rating: userRating,
      problem: recommendedProblem,
    });
  } catch (error: any) {
    console.error('Fetch recommendation error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
