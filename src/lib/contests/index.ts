import { ContestAdapter, NormalizedContest, RollingWindow, calculateRollingWindow } from './types';
import { fetchCodeforcesContests } from './codeforces';
import { fetchLeetCodeContests } from './leetcode';
import { fetchCodeChefContests } from './codechef';
import { connectToDatabase } from '@/lib/db';
import Contest from '@/models/Contest';

export * from './types';
export * from './codeforces';
export * from './leetcode';
export * from './codechef';

/**
 * Adapter Registry for Contests.
 */
export const contestAdapters: Record<string, ContestAdapter> = {
  codeforces: fetchCodeforcesContests,
  leetcode: fetchLeetCodeContests,
  codechef: fetchCodeChefContests,
};

export interface FetchAllResult {
  platform: string;
  status: 'fulfilled' | 'rejected';
  contests: NormalizedContest[];
  error?: string;
}

/**
 * Fetch contests from all registered platforms independently using Promise.allSettled().
 * If one platform fails (e.g. rate limit, outage), other platforms still succeed.
 */
export async function fetchAllPlatformContests(window?: RollingWindow): Promise<FetchAllResult[]> {
  const effectiveWindow = window || calculateRollingWindow();
  const platformKeys = Object.keys(contestAdapters);

  const results = await Promise.allSettled(
    platformKeys.map(async (key) => {
      const adapter = contestAdapters[key];
      const contests = await adapter(effectiveWindow);
      return { platform: key, contests };
    })
  );

  return results.map((res, index) => {
    const platform = platformKeys[index];
    if (res.status === 'fulfilled') {
      return {
        platform,
        status: 'fulfilled',
        contests: res.value.contests,
      };
    } else {
      console.error(`[Contest Sync] Adapter failed for platform "${platform}":`, res.reason);
      return {
        platform,
        status: 'rejected',
        contests: [],
        error: res.reason?.message || String(res.reason),
      };
    }
  });
}

export interface PlatformSyncStat {
  fetched: number;
  inserted: number;
  updated: number;
  deletedOutsideWindow: number;
  error?: string;
}

export interface SyncStats {
  totalProcessed: number;
  totalUpserted: number;
  totalCleaned: number;
  window: {
    start: string;
    end: string;
  };
  platformBreakdown: Record<string, PlatformSyncStat>;
  startedAt: string;
  completedAt: string;
  durationMs: number;
}

// Global synchronization lock and state
interface GlobalContestSyncState {
  isSyncing: boolean;
  activeSyncPromise: Promise<SyncStats> | null;
  lastSyncTime: Date | null;
  lastSyncStats: SyncStats | null;
  schedulerInterval: NodeJS.Timeout | null;
}

declare global {
  // eslint-disable-next-line no-var
  var __contestSyncState: GlobalContestSyncState | undefined;
}

const syncState: GlobalContestSyncState = global.__contestSyncState || {
  isSyncing: false,
  activeSyncPromise: null,
  lastSyncTime: null,
  lastSyncStats: null,
  schedulerInterval: null,
};

if (!global.__contestSyncState) {
  global.__contestSyncState = syncState;
}

/**
 * Return current sync metadata for diagnostic monitoring.
 */
export function getContestSyncMetadata() {
  return {
    isSyncing: syncState.isSyncing,
    lastSyncTime: syncState.lastSyncTime,
    lastSyncStats: syncState.lastSyncStats,
  };
}

/**
 * Update the status of existing contests in MongoDB based on current time.
 * Marks finished contests and live/running contests.
 */
export async function updateContestStatuses(): Promise<number> {
  try {
    await connectToDatabase();
    const now = new Date();

    // 1. Update upcoming contests that have started to running
    const runningResult = await Contest.updateMany(
      {
        startTime: { $lte: now },
        endTime: { $gte: now },
        status: { $ne: 'running' },
      },
      {
        $set: { status: 'running' },
      }
    );

    // 2. Update contests that have ended to finished
    const finishedResult = await Contest.updateMany(
      {
        endTime: { $lt: now },
        status: { $ne: 'finished' },
      },
      {
        $set: { status: 'finished' },
      }
    );

    const modified = (runningResult.modifiedCount || 0) + (finishedResult.modifiedCount || 0);
    return modified;
  } catch (err) {
    console.error('[Contest Status Updater] Error updating contest statuses:', err);
    return 0;
  }
}

/**
 * Fetch all platform contests and save/upsert them into MongoDB with concurrency locking
 * and rolling 1-month past to 1-month future window retention.
 */
export async function syncContestsToDatabase(force = false): Promise<SyncStats> {
  // Concurrency Lock: If already syncing, return the active sync promise instead of starting a concurrent duplicate
  if (syncState.isSyncing && syncState.activeSyncPromise && !force) {
    console.log('[Contest Sync] Sync already in progress, awaiting existing sync task...');
    return syncState.activeSyncPromise;
  }

  const syncPromise = (async () => {
    syncState.isSyncing = true;
    const startTime = Date.now();
    const window = calculateRollingWindow();
    console.log(`[Contest Sync] Starting synchronized contest update for window: ${window.windowStart.toISOString()} to ${window.windowEnd.toISOString()}`);

    try {
      await connectToDatabase();

      const fetchResults = await fetchAllPlatformContests(window);
      const stats: SyncStats = {
        totalProcessed: 0,
        totalUpserted: 0,
        totalCleaned: 0,
        window: {
          start: window.windowStart.toISOString(),
          end: window.windowEnd.toISOString(),
        },
        platformBreakdown: {},
        startedAt: new Date(startTime).toISOString(),
        completedAt: '',
        durationMs: 0,
      };

      const now = new Date();

      for (const item of fetchResults) {
        if (item.status === 'rejected') {
          console.error(`[Contest Sync] ${item.platform} fetch failed: ${item.error}. Existing data preserved.`);
          stats.platformBreakdown[item.platform] = {
            fetched: 0,
            inserted: 0,
            updated: 0,
            deletedOutsideWindow: 0,
            error: item.error,
          };
          continue;
        }

        // Empty response safety check
        if (item.contests.length === 0) {
          console.warn(`[Contest Sync] WARNING: ${item.platform} returned 0 contests. Existing ${item.platform} data preserved without cleanup.`);
          stats.platformBreakdown[item.platform] = {
            fetched: 0,
            inserted: 0,
            updated: 0,
            deletedOutsideWindow: 0,
          };
          continue;
        }

        let inserted = 0;
        let updated = 0;

        if (item.contests.length > 0) {
          const bulkOps = item.contests.map((contest) => ({
            updateOne: {
              filter: {
                platform: contest.platform,
                contestId: contest.contestId,
              },
              update: {
                $set: {
                  name: contest.name,
                  startTime: contest.startTime,
                  endTime: contest.endTime,
                  durationSeconds: contest.durationSeconds,
                  url: contest.url,
                  status: contest.status,
                  lastUpdated: now,
                },
              },
              upsert: true,
            },
          }));

          try {
            const bulkRes = await Contest.bulkWrite(bulkOps, { ordered: false });
            inserted = bulkRes.upsertedCount || 0;
            updated = (bulkRes.matchedCount || 0);
            stats.totalProcessed += item.contests.length;
            stats.totalUpserted += inserted + updated;
          } catch (dbErr: any) {
            console.error(`[Contest Sync] Bulk upsert error for ${item.platform}:`, dbErr.message || dbErr);
          }
        }

        // Platform-isolated rolling window cleanup:
        // Remove only documents for THIS successfully validated platform that fall outside the rolling window
        let deletedOutsideWindow = 0;
        try {
          const deleteRes = await Contest.deleteMany({
            platform: item.platform,
            $or: [
              { startTime: { $lt: window.windowStart } },
              { startTime: { $gt: window.windowEnd } },
            ],
          });
          deletedOutsideWindow = deleteRes.deletedCount || 0;
          stats.totalCleaned += deletedOutsideWindow;
          if (deletedOutsideWindow > 0) {
            console.log(`[Contest Sync] Cleaned up ${deletedOutsideWindow} ${item.platform} contests outside rolling window.`);
          }
        } catch (delErr: any) {
          console.error(`[Contest Sync] Cleanup error for ${item.platform}:`, delErr);
        }

        stats.platformBreakdown[item.platform] = {
          fetched: item.contests.length,
          inserted,
          updated,
          deletedOutsideWindow,
        };
      }

      // Update statuses of all remaining contests in DB
      await updateContestStatuses();

      const finishTime = Date.now();
      stats.completedAt = new Date(finishTime).toISOString();
      stats.durationMs = finishTime - startTime;

      syncState.lastSyncTime = new Date();
      syncState.lastSyncStats = stats;

      console.log(`[Contest Sync] Completed in ${stats.durationMs}ms. Processed: ${stats.totalProcessed}, Upserted: ${stats.totalUpserted}, Cleaned: ${stats.totalCleaned}`);
      return stats;
    } finally {
      syncState.isSyncing = false;
      syncState.activeSyncPromise = null;
    }
  })();

  syncState.activeSyncPromise = syncPromise;
  return syncPromise;
}

/**
 * Inspect MongoDB directly for contest count, freshness, and latest sync timestamp.
 * Works reliably across stateless serverless cold starts (e.g. Vercel).
 */
export async function getContestWindowFreshness(): Promise<{
  inWindowCount: number;
  isStale: boolean;
  lastUpdated: Date | null;
}> {
  await connectToDatabase();
  const now = new Date();
  const window = calculateRollingWindow(now);

  const [inWindowCount, latestDoc] = await Promise.all([
    Contest.countDocuments({
      startTime: { $gte: window.windowStart, $lte: window.windowEnd },
    }),
    Contest.findOne({
      startTime: { $gte: window.windowStart, $lte: window.windowEnd },
    })
      .sort({ lastUpdated: -1 })
      .select('lastUpdated')
      .lean<{ lastUpdated?: Date }>(),
  ]);

  const intervalMinutes = parseInt(process.env.CONTEST_SYNC_INTERVAL_MINUTES || '30', 10) || 30;
  const intervalMs = intervalMinutes * 60 * 1000;
  const dbLastUpdated = latestDoc?.lastUpdated ? new Date(latestDoc.lastUpdated) : null;
  const effectiveLastSync = dbLastUpdated || syncState.lastSyncTime;
  const isStale = !effectiveLastSync || now.getTime() - effectiveLastSync.getTime() > intervalMs;

  if (dbLastUpdated && (!syncState.lastSyncTime || dbLastUpdated > syncState.lastSyncTime)) {
    syncState.lastSyncTime = dbLastUpdated;
  }

  return { inWindowCount, isStale, lastUpdated: effectiveLastSync };
}

/**
 * Checks if contest data is stale or if no contests exist within the rolling window, and triggers a sync if needed.
 */
export async function ensureFreshContests(): Promise<boolean> {
  try {
    const { inWindowCount, isStale } = await getContestWindowFreshness();

    if (inWindowCount === 0 || isStale) {
      console.log(`[Contest Sync] Auto-sync triggered: inWindowCount=${inWindowCount}, isStale=${isStale}`);
      await syncContestsToDatabase();
      return true;
    }

    return false;
  } catch (err) {
    console.error('[Contest Sync] Error checking contest freshness:', err);
    return false;
  }
}

/**
 * Start recurring background scheduler if not already running.
 */
export function initContestScheduler(): void {
  if (syncState.schedulerInterval) {
    return;
  }

  const intervalMinutes = parseInt(process.env.CONTEST_SYNC_INTERVAL_MINUTES || '30', 10) || 30;
  const intervalMs = Math.max(5, intervalMinutes) * 60 * 1000;

  console.log(`[Contest Scheduler] Initializing background contest sync every ${intervalMinutes} minutes`);

  // Run initial freshness check
  ensureFreshContests().catch((err) => {
    console.error('[Contest Scheduler] Initial freshness check error:', err);
  });

  // Recurring periodic sync
  syncState.schedulerInterval = setInterval(() => {
    console.log('[Contest Scheduler] Periodic background synchronization triggered');
    syncContestsToDatabase().catch((err) => {
      console.error('[Contest Scheduler] Background sync failed:', err);
    });
  }, intervalMs);

  syncState.schedulerInterval.unref?.();
}

// Auto-initialize scheduler only on long-lived Node servers (skip Next.js build and serverless Vercel)
if (
  typeof window === 'undefined' &&
  process.env.NEXT_PHASE !== 'phase-production-build' &&
  !process.env.VERCEL
) {
  initContestScheduler();
}


