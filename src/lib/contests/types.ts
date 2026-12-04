export interface NormalizedContest {
  platform: string;
  contestId: string;
  name: string;
  startTime: Date;
  endTime: Date;
  durationSeconds: number;
  url: string;
  status: 'upcoming' | 'running' | 'finished';
  lastUpdated?: Date;
}

export type ContestAdapter = (window?: RollingWindow) => Promise<NormalizedContest[]>;

export interface RollingWindow {
  windowStart: Date;
  windowEnd: Date;
}

/**
 * Calculates a rolling date window (1 calendar month in the past to 1 calendar month in the future).
 * Dynamically handles month lengths, leap years, and year transitions.
 */
export function calculateRollingWindow(referenceDate: Date = new Date()): RollingWindow {
  const windowStart = new Date(referenceDate);
  windowStart.setMonth(windowStart.getMonth() - 1);

  const windowEnd = new Date(referenceDate);
  windowEnd.setMonth(windowEnd.getMonth() + 1);

  return { windowStart, windowEnd };
}

export interface PlatformMetadata {
  id: string;
  name: string;
  badgeBg: string;
  badgeText: string;
  borderAccent: string;
  eventBg: string;
  eventBorder: string;
  eventText: string;
  iconName?: string;
  websiteUrl: string;
}

export const PLATFORM_METADATA: Record<string, PlatformMetadata> = {
  codeforces: {
    id: 'codeforces',
    name: 'Codeforces',
    badgeBg: 'bg-blue-500/10',
    badgeText: 'text-blue-400',
    borderAccent: 'border-blue-500/30',
    eventBg: '#1e3a8a', // Deep Blue
    eventBorder: '#3b82f6',
    eventText: '#ffffff',
    websiteUrl: 'https://codeforces.com',
  },
  leetcode: {
    id: 'leetcode',
    name: 'LeetCode',
    badgeBg: 'bg-amber-500/10',
    badgeText: 'text-amber-400',
    borderAccent: 'border-amber-500/30',
    eventBg: '#78350f', // Deep Amber
    eventBorder: '#f59e0b',
    eventText: '#ffffff',
    websiteUrl: 'https://leetcode.com',
  },
  codechef: {
    id: 'codechef',
    name: 'CodeChef',
    badgeBg: 'bg-emerald-500/10',
    badgeText: 'text-emerald-400',
    borderAccent: 'border-emerald-500/30',
    eventBg: '#064e3b', // Deep Emerald
    eventBorder: '#10b981',
    eventText: '#ffffff',
    websiteUrl: 'https://www.codechef.com',
  },
};

