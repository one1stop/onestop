import { NormalizedStats } from './github';

export async function fetchCodeforcesStats(handle: string): Promise<NormalizedStats> {
  // 1. Fetch user info
  const infoUrl = `https://codeforces.com/api/user.info?handles=${handle}`;
  const infoRes = await fetch(infoUrl);

  if (!infoRes.ok) {
    if (infoRes.status === 400 || infoRes.status === 404) {
      throw new Error(`Codeforces handle "${handle}" not found`);
    }
    throw new Error(`Codeforces API error: ${infoRes.statusText}`);
  }

  const infoData = await infoRes.json();
  if (infoData.status !== 'OK') {
    throw new Error(`Codeforces API error: ${infoData.comment || 'Unknown error'}`);
  }

  const user = infoData.result[0];

  // 2. Fetch submissions to count unique solves
  let problemsSolved = 0;
  try {
    const statusUrl = `https://codeforces.com/api/user.status?handle=${handle}`;
    const statusRes = await fetch(statusUrl);

    if (statusRes.ok) {
      const statusData = await statusRes.json();
      if (statusData.status === 'OK') {
        const solvedProblems = new Set<string>();
        const submissions = statusData.result || [];
        
        for (const sub of submissions) {
          if (sub.verdict === 'OK' && sub.problem) {
            const problemId = `${sub.problem.contestId || ''}-${sub.problem.index || ''}-${sub.problem.name || ''}`;
            solvedProblems.add(problemId);
          }
        }
        problemsSolved = solvedProblems.size;
      }
    }
  } catch (error) {
    console.error(`Failed to fetch Codeforces solved count for ${handle}:`, error);
    // Don't fail the whole adapter if only the status fetch fails
  }

  return {
    handle: user.handle,
    rating: user.rating || 0,
    maxRating: user.maxRating || 0,
    rank: user.rank || 'Unrated',
    problemsSolved,
    contestsAttended: 0, // Will be computed or set if history sync is running
    lastUpdated: new Date(),
  };
}

export async function fetchCodeforcesSubmissions(handle: string): Promise<any[]> {
  const url = `https://codeforces.com/api/user.status?handle=${handle}&from=1&count=2000`;
  try {
    const res = await fetch(url);
    if (!res.ok) return [];

    const data = await res.json();
    if (data.status !== 'OK') return [];

    const submissions = data.result || [];
    return submissions.map((sub: any) => {
      let verdict = sub.verdict || 'Testing';
      if (verdict === 'OK') verdict = 'Accepted';
      else if (verdict === 'WRONG_ANSWER') verdict = 'Wrong Answer';
      else if (verdict === 'TIME_LIMIT_EXCEEDED') verdict = 'Time Limit Exceeded';
      else if (verdict === 'MEMORY_LIMIT_EXCEEDED') verdict = 'Memory Limit Exceeded';
      else if (verdict === 'COMPILATION_ERROR') verdict = 'Compilation Error';
      else if (verdict === 'RUNTIME_ERROR') verdict = 'Runtime Error';

      return {
        problemId: `${sub.problem.contestId || ''}-${sub.problem.index || ''}`,
        problemName: `${sub.problem.index || ''}. ${sub.problem.name || 'Problem'}`,
        problemUrl: `https://codeforces.com/contest/${sub.problem.contestId}/problem/${sub.problem.index}`,
        verdict,
        language: sub.programmingLanguage || 'Unknown',
        submittedAt: new Date(sub.creationTimeSeconds * 1000),
      };
    });
  } catch (error) {
    console.error('Error fetching Codeforces submissions:', error);
    return [];
  }
}
