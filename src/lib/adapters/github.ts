export interface NormalizedStats {
  handle: string;
  rating: number | null;
  maxRating: number | null;
  rank: string | null;
  problemsSolved: number;
  contestsAttended: number;
  lastUpdated: Date;
}

export async function fetchGitHubStats(username: string): Promise<NormalizedStats> {
  const url = `https://api.github.com/users/${username}`;

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'OneStop-Dashboard',
    },
  });

  if (!res.ok) {
    if (res.status === 404) {
      throw new Error(`GitHub user ${username} not found`);
    }
    throw new Error(`GitHub API error: ${res.statusText}`);
  }

  const data = await res.json();

  return {
    handle: data.login,
    rating: null,
    maxRating: null,
    rank: null,
    problemsSolved: data.public_repos + (data.public_gists || 0),
    contestsAttended: 0,
    lastUpdated: new Date(),
  };
}

export async function fetchGitHubSubmissions(username: string): Promise<any[]> {
  const url = `https://api.github.com/users/${username}/events/public`;

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'OneStop-Dashboard',
      },
    });

    if (!res.ok) {
      return [];
    }

    const events = await res.json();
    const submissions: any[] = [];

    for (const event of events) {
      if (event.type === 'PushEvent' && event.payload && event.payload.commits) {
        const commits = event.payload.commits || [];
        for (const commit of commits) {
          submissions.push({
            problemId: `${event.repo.name}-${commit.sha.substring(0, 7)}`,
            problemName: `Commit in ${event.repo.name}: ${commit.message.split('\n')[0]}`,
            problemUrl: `https://github.com/${event.repo.name}/commit/${commit.sha}`,
            verdict: 'Committed',
            language: 'Git',
            submittedAt: new Date(event.created_at),
          });
        }
      }
    }

    return submissions.slice(0, 15); // Return top 15 commits
  } catch (error) {
    console.error('Error fetching GitHub events:', error);
    return [];
  }
}
