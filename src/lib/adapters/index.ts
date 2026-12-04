import { fetchGitHubStats, fetchGitHubSubmissions, NormalizedStats } from './github';
import { fetchCodeforcesStats, fetchCodeforcesSubmissions } from './codeforces';
import { fetchLeetCodeStats, fetchLeetCodeSubmissions } from './leetcode';
import { fetchCodeChefStats, fetchCodeChefSubmissions } from './codechef';

export type { NormalizedStats };

export async function fetchPlatformStats(platform: string, handle: string): Promise<NormalizedStats> {
  const cleanHandle = handle.trim();
  if (!cleanHandle) {
    throw new Error('Handle cannot be empty');
  }

  switch (platform.toLowerCase()) {
    case 'github':
      return await fetchGitHubStats(cleanHandle);
    case 'codeforces':
      return await fetchCodeforcesStats(cleanHandle);
    case 'leetcode':
      return await fetchLeetCodeStats(cleanHandle);
    case 'codechef':
      return await fetchCodeChefStats(cleanHandle);
    default:
      throw new Error(`Unsupported platform: ${platform}`);
  }
}

export async function fetchPlatformSubmissions(platform: string, handle: string): Promise<any[]> {
  const cleanHandle = handle.trim();
  if (!cleanHandle) {
    return [];
  }

  switch (platform.toLowerCase()) {
    case 'github':
      return await fetchGitHubSubmissions(cleanHandle);
    case 'codeforces':
      return await fetchCodeforcesSubmissions(cleanHandle);
    case 'leetcode':
      return await fetchLeetCodeSubmissions(cleanHandle);
    case 'codechef':
      return await fetchCodeChefSubmissions(cleanHandle);
    default:
      return [];
  }
}
