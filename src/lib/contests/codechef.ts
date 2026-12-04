import { NormalizedContest, RollingWindow, calculateRollingWindow } from './types';

interface CodeChefContestApiItem {
  contest_id?: string;
  contest_code: string;
  contest_name: string;
  contest_start_date?: string;
  contest_end_date?: string;
  contest_start_date_iso?: string;
  contest_end_date_iso?: string;
  contest_duration?: string | number; // duration in minutes
  distinct_users?: number;
}

export async function fetchCodeChefContests(window?: RollingWindow): Promise<NormalizedContest[]> {
  const effectiveWindow = window || calculateRollingWindow();
  const windowStartMs = effectiveWindow.windowStart.getTime();
  const windowEndMs = effectiveWindow.windowEnd.getTime();

  console.log(`[CodeChef Sync] Starting fetch from API. Target window: ${effectiveWindow.windowStart.toISOString()} to ${effectiveWindow.windowEnd.toISOString()}`);
  const url = 'https://www.codechef.com/api/list/contests/all?sort_by=START&sorting_order=asc&offset=0&mode=premium';

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://www.codechef.com/contests',
        'Accept': 'application/json',
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      throw new Error(`CodeChef Contests API HTTP ${res.status}: ${res.statusText}`);
    }

    const data = await res.json();
    if (data.status !== 'success' && !data.future_contests && !data.present_contests && !data.past_contests) {
      throw new Error(`CodeChef Contests API returned invalid structure: ${data.message || 'Malformed payload'}`);
    }

    const rawList: { item: CodeChefContestApiItem; isPresent: boolean }[] = [];

    // 1. Present contests (live now)
    if (Array.isArray(data.present_contests)) {
      data.present_contests.forEach((c: CodeChefContestApiItem) => rawList.push({ item: c, isPresent: true }));
    }

    // 2. Future contests (upcoming)
    if (Array.isArray(data.future_contests)) {
      data.future_contests.forEach((c: CodeChefContestApiItem) => rawList.push({ item: c, isPresent: false }));
    }

    // 3. Past contests (historical in window)
    if (Array.isArray(data.past_contests)) {
      data.past_contests.forEach((c: CodeChefContestApiItem) => rawList.push({ item: c, isPresent: false }));
    }

    console.log(`[CodeChef Sync] Raw contests merged from API: ${rawList.length}`);

    const contests: NormalizedContest[] = [];
    const nowMs = Date.now();
    let outsideWindowCount = 0;

    for (const { item, isPresent } of rawList) {
      if (!item.contest_code || !item.contest_name) continue;

      // Parse start & end dates
      let startDate: Date;
      let endDate: Date;

      if (item.contest_start_date_iso) {
        startDate = new Date(item.contest_start_date_iso);
      } else if (item.contest_start_date) {
        startDate = new Date(item.contest_start_date);
      } else {
        continue;
      }

      if (item.contest_end_date_iso) {
        endDate = new Date(item.contest_end_date_iso);
      } else if (item.contest_end_date) {
        endDate = new Date(item.contest_end_date);
      } else {
        // Calculate from duration if available
        const durationMins = typeof item.contest_duration === 'number'
          ? item.contest_duration
          : parseInt(String(item.contest_duration || '120'), 10) || 120;
        endDate = new Date(startDate.getTime() + durationMins * 60 * 1000);
      }

      const startMs = startDate.getTime();
      const endMs = endDate.getTime();
      const durationSeconds = Math.max(0, Math.round((endMs - startMs) / 1000));

      // Filter for contests within the rolling date window
      if (startMs < windowStartMs || startMs > windowEndMs) {
        outsideWindowCount++;
        continue;
      }

      let status: 'upcoming' | 'running' | 'finished' = 'upcoming';
      if (isPresent || (nowMs >= startMs && nowMs <= endMs)) {
        status = 'running';
      } else if (nowMs > endMs) {
        status = 'finished';
      }

      contests.push({
        platform: 'codechef',
        contestId: item.contest_code,
        name: item.contest_name,
        startTime: startDate,
        endTime: endDate,
        durationSeconds,
        url: `https://www.codechef.com/${item.contest_code}`,
        status,
        lastUpdated: new Date(),
      });
    }

    console.log(`[CodeChef Sync] Processed: ${contests.length} in window (${outsideWindowCount} outside window)`);
    return contests.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
  } catch (err: any) {
    console.error('[CodeChef Sync] Fetch failed:', err.message || err);
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}


