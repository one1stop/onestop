import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const platform = searchParams.get('platform');
    const problemId = searchParams.get('problemId')?.trim();

    if (!platform || !problemId) {
      return NextResponse.json({ error: 'Missing platform or problemId' }, { status: 400 });
    }

    if (platform === 'codeforces') {
      // Parse e.g. "158-A" or "158A"
      let contestId = '';
      let index = '';
      
      const dashIndex = problemId.indexOf('-');
      if (dashIndex !== -1) {
        contestId = problemId.substring(0, dashIndex).trim();
        index = problemId.substring(dashIndex + 1).trim().toUpperCase();
      } else {
        const match = problemId.match(/^(\d+)([a-zA-Z].*)$/);
        if (match) {
          contestId = match[1];
          index = match[2].toUpperCase();
        }
      }

      if (!contestId || !index) {
        return NextResponse.json({ error: 'Invalid Codeforces problem ID format (expected e.g. 158-A or 158A)' }, { status: 400 });
      }

      const res = await fetch(`https://codeforces.com/api/contest.standings?contestId=${contestId}`);
      if (!res.ok) {
        throw new Error('Codeforces API returned an error');
      }

      const data = await res.json();
      if (data.status !== 'OK') {
        throw new Error(data.comment || 'Codeforces contest standings query failed');
      }

      const problems = data.result?.problems || [];
      const problem = problems.find((p: any) => p.index.toUpperCase() === index);

      if (!problem) {
        throw new Error(`Problem ${index} not found in Contest ${contestId}`);
      }

      return NextResponse.json({
        platform: 'codeforces',
        problemId: `${contestId}-${index}`,
        name: problem.name,
        url: `https://codeforces.com/problemset/problem/${contestId}/${index}`,
        difficulty: problem.rating ? `${problem.rating}` : 'Unrated',
        tags: problem.tags || [],
        points: problem.points || undefined,
        timeLimit: '1.0s - 2.0s',
        memoryLimit: '256 MB',
      });

    } else if (platform === 'leetcode') {
      // Validate numeric question number (e.g. "1", "15", "100", "4000")
      const trimmedId = problemId.trim();
      const questionNo = parseInt(trimmedId, 10);

      if (isNaN(questionNo) || !/^\d+$/.test(trimmedId) || questionNo <= 0) {
        return NextResponse.json(
          { error: 'Enter a valid LeetCode problem number (e.g. 1, 2, 15, 100).' },
          { status: 400 }
        );
      }

      const { getProblemByNumber } = await import('@/lib/services/leetcodeProblemService');
      const problem = await getProblemByNumber(questionNo);

      if (!problem) {
        return NextResponse.json(
          { error: `LeetCode problem #${questionNo} not found.` },
          { status: 404 }
        );
      }

      // Generate friendly premium advisory message if content is locked
      let statementContent = problem.statement || '';
      if (!statementContent && problem.isPremium) {
        statementContent = `
          <div class="p-3 bg-amber-950/30 border border-amber-900/40 rounded-xl space-y-2">
            <p class="text-amber-400 font-bold flex items-center gap-1.5 text-xs">
              <span>🔒 LeetCode Premium Problem</span>
            </p>
            <p class="text-xs text-zinc-300 leading-relaxed">
              Problem #${problem.questionNo} (<strong>${problem.title}</strong>) requires an active LeetCode Premium subscription on leetcode.com.
            </p>
            <p class="text-[11px] text-zinc-400">
              Click the "Open" button in the header to view and solve this problem on LeetCode.
            </p>
          </div>
        `;
      }

      return NextResponse.json({
        platform: 'leetcode',
        problemId: `${problem.questionNo}`,
        questionNo: problem.questionNo,
        name: problem.title,
        slug: problem.slug,
        url: problem.url || `https://leetcode.com/problems/${problem.slug}`,
        difficulty: problem.difficulty || 'Medium',
        tags: problem.topicTags || [],
        statement: statementContent,
        codeSnippets: problem.codeSnippets || {},
        sampleTestCases: problem.sampleTestCases || [],
        isPremium: Boolean(problem.isPremium),
      });

    } else if (platform === 'codechef') {
      const res = await fetch(`https://www.codechef.com/api/contests/PRACTICE/problems/${problemId.toUpperCase()}`);
      if (!res.ok) {
        throw new Error('CodeChef API returned an error');
      }

      const data = await res.json();
      if (!data || !data.problem_name) {
        throw new Error(`Problem code "${problemId}" not found on CodeChef`);
      }

      return NextResponse.json({
        platform: 'codechef',
        problemId: problemId.toUpperCase(),
        name: data.problem_name,
        url: `https://www.codechef.com/problems/${problemId.toUpperCase()}`,
        difficulty: data.difficulty_rating || 'Practice',
        statement: data.body || '',
        timeLimit: data.max_timelimit ? `${data.max_timelimit}s` : '1.0s',
        memoryLimit: '256 MB',
      });
    }

    return NextResponse.json({ error: 'Unsupported platform' }, { status: 400 });

  } catch (error: any) {
    console.error('Error fetching problem details:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
