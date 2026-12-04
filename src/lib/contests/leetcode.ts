import { NormalizedContest, RollingWindow, calculateRollingWindow } from './types';

interface LeetCodeContestApiItem {
  title: string;
  titleSlug: string;
  startTime: number;
  duration: number;
  originStartTime?: number;
  isVirtual?: boolean;
}

const LEETCODE_GQL_URL = 'https://leetcode.com/graphql';

const CONTESTS_QUERY = `
  query getAllContests {
    allContests {
      title
      titleSlug
      startTime
      duration
      originStartTime
      isVirtual
    }
  }
`;

export async function fetchLeetCodeContests(window?: RollingWindow): Promise<NormalizedContest[]> {
  const effectiveWindow = window || calculateRollingWindow();
  const windowStartMs = effectiveWindow.windowStart.getTime();
  const windowEndMs = effectiveWindow.windowEnd.getTime();

  console.log(`[LeetCode Sync] Starting fetch from GraphQL API. Target window: ${effectiveWindow.windowStart.toISOString()} to ${effectiveWindow.windowEnd.toISOString()}`);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(LEETCODE_GQL_URL, {
      signal: controller.signal,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://leetcode.com/contest/',
      },
      body: JSON.stringify({
        query: CONTESTS_QUERY,
      }),
      cache: 'no-store',
    });

    if (!res.ok) {
      throw new Error(`LeetCode Contest GraphQL HTTP ${res.status}: ${res.statusText}`);
    }

    const { data, errors } = await res.json();
    if (errors && errors.length > 0) {
      throw new Error(errors[0].message || 'Error querying LeetCode contest GraphQL');
    }

    if (!data || !Array.isArray(data.allContests)) {
      throw new Error('LeetCode contest query returned unexpected structure');
    }

    const rawContests: LeetCodeContestApiItem[] = data.allContests;
    console.log(`[LeetCode Sync] Raw contests returned from API: ${rawContests.length}`);

    const contests: NormalizedContest[] = [];
    const nowMs = Date.now();
    let virtualCount = 0;
    let outsideWindowCount = 0;

    for (const item of rawContests) {
      // Validate item
      if (!item.title || !item.titleSlug || !item.startTime) {
        continue;
      }

      // Skip virtual contests
      if (item.isVirtual) {
        virtualCount++;
        continue;
      }

      const startMs = item.startTime * 1000;
      const durationSec = item.duration || 5400;
      const endMs = startMs + durationSec * 1000;

      // Filter for contests within the rolling date window
      if (startMs < windowStartMs || startMs > windowEndMs) {
        outsideWindowCount++;
        continue;
      }

      let status: 'upcoming' | 'running' | 'finished' = 'upcoming';
      if (nowMs >= startMs && nowMs <= endMs) {
        status = 'running';
      } else if (nowMs > endMs) {
        status = 'finished';
      }

      contests.push({
        platform: 'leetcode',
        contestId: item.titleSlug,
        name: item.title,
        startTime: new Date(startMs),
        endTime: new Date(endMs),
        durationSeconds: durationSec,
        url: `https://leetcode.com/contest/${item.titleSlug}`,
        status,
        lastUpdated: new Date(),
      });
    }

    console.log(`[LeetCode Sync] Processed: ${contests.length} in window (${outsideWindowCount} outside window, ${virtualCount} virtual skipped)`);
    return contests.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
  } catch (err: any) {
    console.error('[LeetCode Sync] Fetch failed:', err.message || err);
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}


