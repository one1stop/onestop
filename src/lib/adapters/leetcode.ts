import { NormalizedStats } from './github';

const LEETCODE_GQL_URL = 'https://leetcode.com/graphql';

const USER_STATS_QUERY = `
  query getUserProfile($username: String!) {
    matchedUser(username: $username) {
      username
      submitStats {
        acSubmissionNum {
          difficulty
          count
        }
      }
    }
    userContestRanking(username: $username) {
      attendedContestsCount
      rating
      globalRanking
    }
  }
`;

export async function fetchLeetCodeStats(username: string): Promise<NormalizedStats> {
  const res = await fetch(LEETCODE_GQL_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36',
      'Referer': 'https://leetcode.com',
    },
    body: JSON.stringify({
      query: USER_STATS_QUERY,
      variables: { username },
    }),
  });

  if (!res.ok) {
    throw new Error(`LeetCode API error: ${res.statusText}`);
  }

  const { data, errors } = await res.json();

  if (errors && errors.length > 0) {
    throw new Error(errors[0].message || 'Error querying LeetCode GraphQL');
  }

  if (!data || !data.matchedUser) {
    throw new Error(`LeetCode user "${username}" not found`);
  }

  const matchedUser = data.matchedUser;
  const contestRanking = data.userContestRanking;

  // Find solved count
  const acStats = matchedUser.submitStats?.acSubmissionNum || [];
  const solvedObj = acStats.find((item: any) => item.difficulty === 'All');
  const problemsSolved = solvedObj ? solvedObj.count : 0;

  // Contest details
  const rating = contestRanking ? Math.round(contestRanking.rating) : 0;
  const rank = contestRanking ? `Global Rank: ${contestRanking.globalRanking}` : 'Unrated';
  const contestsAttended = contestRanking ? contestRanking.attendedContestsCount : 0;

  return {
    handle: matchedUser.username,
    rating: rating || null,
    maxRating: rating || null, // Leetcode doesn't expose maxRating easily in profile overview query
    rank,
    problemsSolved,
    contestsAttended,
    lastUpdated: new Date(),
  };
}

export async function fetchLeetCodeSubmissions(username: string): Promise<any[]> {
  const query = `
    query getLeetcodeHistory($username: String!, $limit: Int!) {
      recentSubmissionList(username: $username, limit: $limit) {
        title
        titleSlug
        timestamp
        statusDisplay
        lang
      }
      matchedUser(username: $username) {
        userCalendar {
          submissionCalendar
        }
      }
    }
  `;

  try {
    const res = await fetch(LEETCODE_GQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36',
        'Referer': 'https://leetcode.com',
      },
      body: JSON.stringify({
        query,
        variables: { username, limit: 20 },
      }),
    });

    if (!res.ok) return [];

    const { data } = await res.json();
    if (!data) return [];

    const submissions: any[] = [];

    // 1. Process recent submission list (for activity feed)
    const recent = data.recentSubmissionList || [];
    recent.forEach((sub: any) => {
      submissions.push({
        problemId: sub.titleSlug,
        problemName: sub.title,
        problemUrl: `https://leetcode.com/problems/${sub.titleSlug}`,
        verdict: sub.statusDisplay === 'Accepted' ? 'Accepted' : sub.statusDisplay,
        language: sub.lang,
        submittedAt: new Date(parseInt(sub.timestamp) * 1000),
      });
    });

    // 2. Process user calendar for historic active days (for heatmap and streaks)
    const calendarStr = data.matchedUser?.userCalendar?.submissionCalendar;
    if (calendarStr) {
      try {
        const parsedCalendar = JSON.parse(calendarStr);
        for (const [timestampStr, count] of Object.entries(parsedCalendar)) {
          const timestamp = parseInt(timestampStr);
          const date = new Date(timestamp * 1000);
          submissions.push({
            problemId: `leetcode-active-day-${timestamp}`,
            problemName: 'LeetCode Solve',
            problemUrl: 'https://leetcode.com',
            verdict: 'Accepted',
            language: 'cpp',
            submittedAt: date,
          });
        }
      } catch (parseErr) {
        console.error('Error parsing LeetCode calendar:', parseErr);
      }
    }

    return submissions;
  } catch (error) {
    console.error('Error fetching LeetCode submissions:', error);
    return [];
  }
}
