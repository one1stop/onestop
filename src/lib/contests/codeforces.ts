import { NormalizedContest, RollingWindow, calculateRollingWindow } from './types';

interface CodeforcesContestApiItem {
  id: number;
  name: string;
  type: string;
  phase: 'BEFORE' | 'CODING' | 'PENDING_SYSTEM_TEST' | 'SYSTEM_TEST' | 'FINISHED';
  frozen: boolean;
  durationSeconds: number;
  startTimeSeconds?: number;
  relativeTimeSeconds?: number;
}

export async function fetchCodeforcesContests(window?: RollingWindow): Promise<NormalizedContest[]> {
  const effectiveWindow = window || calculateRollingWindow();
  const windowStartMs = effectiveWindow.windowStart.getTime();
  const windowEndMs = effectiveWindow.windowEnd.getTime();

  console.log(`[Codeforces Sync] Starting fetch from API. Target window: ${effectiveWindow.windowStart.toISOString()} to ${effectiveWindow.windowEnd.toISOString()}`);
  const url = 'https://codeforces.com/api/contest.list?gym=false';

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json',
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      throw new Error(`Codeforces Contest API HTTP ${res.status}: ${res.statusText}`);
    }

    const data = await res.json();
    if (data.status !== 'OK' || !Array.isArray(data.result)) {
      throw new Error(`Codeforces Contest API invalid response: ${data.comment || 'Malformed result payload'}`);
    }

    const rawList: CodeforcesContestApiItem[] = data.result;
    console.log(`[Codeforces Sync] Raw contests returned from API: ${rawList.length}`);

    const contests: NormalizedContest[] = [];
    const nowMs = Date.now();
    let outsideWindowCount = 0;

    for (const item of rawList) {
      if (!item.id || !item.name || !item.startTimeSeconds) {
        continue;
      }

      const startMs = item.startTimeSeconds * 1000;
      const durationSec = item.durationSeconds || 7200;
      const endMs = startMs + durationSec * 1000;

      // Filter for contests within the rolling date window
      if (startMs < windowStartMs || startMs > windowEndMs) {
        outsideWindowCount++;
        continue;
      }

      let status: 'upcoming' | 'running' | 'finished' = 'upcoming';
      if (item.phase === 'CODING' || (nowMs >= startMs && nowMs <= endMs)) {
        status = 'running';
      } else if (nowMs > endMs || item.phase === 'FINISHED') {
        status = 'finished';
      }

      contests.push({
        platform: 'codeforces',
        contestId: String(item.id),
        name: item.name,
        startTime: new Date(startMs),
        endTime: new Date(endMs),
        durationSeconds: durationSec,
        url: `https://codeforces.com/contest/${item.id}`,
        status,
        lastUpdated: new Date(),
      });
    }

    console.log(`[Codeforces Sync] Processed: ${contests.length} in window (${outsideWindowCount} outside window)`);
    return contests.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
  } catch (err: any) {
    console.error('[Codeforces Sync] Fetch failed:', err.message || err);
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}


