'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { 
  LayoutDashboard, 
  Terminal, 
  BookMarked, 
  Settings, 
  LogOut, 
  Calendar as CalendarIcon,
  User as UserIcon,
  Clock,
  Sparkles,
  Trophy,
  Zap,
  Code,
  AlertCircle,
  RefreshCw
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { PLATFORM_METADATA } from '@/lib/contests/types';
import type { CalendarContest } from '@/components/ContestCalendar';

const ContestCalendar = dynamic(() => import('@/components/ContestCalendar'), {
  ssr: false,
  loading: () => (
    <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-3xl p-12 flex flex-col items-center justify-center min-h-[600px]">
      <div className="flex items-center gap-3 text-zinc-400">
        <span className="w-5 h-5 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-sm font-medium">Loading Contest Calendar...</span>
      </div>
    </div>
  ),
});

export default function ContestCalendarPage() {
  const router = useRouter();
  const [userData, setUserData] = useState<any>(null);
  const [contests, setContests] = useState<CalendarContest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadContests = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    }
    setError(null);

    try {
      const url = isManualRefresh ? '/api/contests?refresh=true' : '/api/contests';
      const contestRes = await fetch(url);
      
      if (!contestRes.ok) {
        const errorData = await contestRes.json().catch(() => ({}));
        throw new Error(errorData.message || `Failed to retrieve contests (HTTP ${contestRes.status})`);
      }

      const data = await contestRes.json();
      const list: CalendarContest[] = Array.isArray(data) ? data : (data.contests || []);
      setContests(list);
      setLoading(false);

      // If DB cache was stale (>30m), refresh silently in the background without blocking initial UI
      if (!isManualRefresh && data?.isStale && list.length > 0) {
        fetch('/api/contests?refresh=true')
          .then((res) => (res.ok ? res.json() : null))
          .then((freshData) => {
            if (freshData) {
              const freshList: CalendarContest[] = Array.isArray(freshData)
                ? freshData
                : (freshData.contests || []);
              if (freshList.length > 0) {
                setContests(freshList);
              }
            }
          })
          .catch(() => {
            // Keep cached contests visible if background refresh fails
          });
      }
    } catch (err: any) {
      console.error('Error fetching contests:', err);
      setError(err.message || 'Unable to load contest schedule. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    // 1. Initial contest load
    loadContests(false);

    // 2. Periodic frontend revalidation every 5 minutes (auto-discover new syncs)
    const interval = setInterval(() => {
      loadContests(false);
    }, 5 * 60 * 1000);

    return () => clearInterval(interval);
  }, [loadContests]);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  // Compute dynamic metric cards
  const now = new Date().getTime();
  const upcomingContests = contests.filter((c) => new Date(c.endTime).getTime() > now);
  const nextContest = upcomingContests.find((c) => new Date(c.startTime).getTime() > now) || upcomingContests[0];

  const getTimeRemaining = (startTime: string | Date) => {
    const diff = new Date(startTime).getTime() - now;
    if (diff <= 0) return 'Live now';
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    if (days > 0) return `in ${days} day${days > 1 ? 's' : ''} ${hours % 24}h`;
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    return `in ${hours}h ${minutes}m`;
  };

  const handleContestsUpdated = (updatedContests: CalendarContest[]) => {
    setContests(updatedContests);
  };

  return (
    <div className="flex-1 min-w-0">
      {/* Main Content Area */}
      <main className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-7xl mx-auto">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Contest Calendar</h1>
              <span className="px-3 py-1 bg-violet-500/10 border border-violet-500/30 text-violet-300 text-xs font-semibold rounded-full flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Unified Schedule
              </span>
            </div>
            <p className="text-sm text-zinc-400 mt-1">
              Synchronized upcoming competitions from Codeforces, LeetCode, and CodeChef in your local timezone.
            </p>
          </div>
        </div>

        {/* Global Error Banner */}
        {error && (
          <div className="mb-6 bg-rose-500/10 border border-rose-500/20 text-rose-300 p-4 rounded-2xl flex items-center justify-between gap-3 text-sm">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={() => loadContests(true)}
              className="px-3 py-1 bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-semibold rounded-lg transition-all"
            >
              Retry
            </button>
          </div>
        )}

        {/* Metrics Banner */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 mb-6 sm:mb-8">
          {/* Card 1: Total Upcoming Contests */}
          <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-5 shadow-xl backdrop-blur-xl relative overflow-hidden group hover:border-zinc-700 transition-all">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Scheduled Contests</p>
                <h3 className="text-2xl font-black text-white mt-1">
                  {loading ? (
                    <span className="inline-block w-8 h-6 bg-zinc-800 animate-pulse rounded" />
                  ) : (
                    upcomingContests.length
                  )}
                </h3>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-violet-600/10 border border-violet-500/20 flex items-center justify-center text-violet-400">
                <Trophy className="w-6 h-6" />
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 text-xs text-zinc-400">
              <span className="text-emerald-400 font-semibold flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" /> Active
              </span>
              <span>across 3 major platforms</span>
            </div>
          </div>

          {/* Card 2: Next Upcoming Contest */}
          <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-4 sm:p-5 shadow-xl backdrop-blur-xl relative overflow-hidden group hover:border-zinc-700 transition-all">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Next Matchup</p>
                <h3 className="text-base sm:text-lg font-bold text-white mt-1 truncate" title={nextContest?.name}>
                  {loading ? (
                    <span className="inline-block w-32 h-5 bg-zinc-800 animate-pulse rounded" />
                  ) : nextContest ? (
                    nextContest.name
                  ) : (
                    'None Scheduled'
                  )}
                </h3>
              </div>
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-amber-600/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                <Clock className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between text-xs">
              {loading ? (
                <span className="text-zinc-600">Loading schedule...</span>
              ) : nextContest ? (
                <>
                  <span className="text-amber-400 font-medium">
                    {getTimeRemaining(nextContest.startTime)}
                  </span>
                  <span className={`px-2 py-0.5 rounded-md font-bold uppercase text-[10px] ${
                    PLATFORM_METADATA[nextContest.platform]?.badgeBg || 'bg-zinc-800'
                  } ${
                    PLATFORM_METADATA[nextContest.platform]?.badgeText || 'text-zinc-300'
                  }`}>
                    {PLATFORM_METADATA[nextContest.platform]?.name || nextContest.platform}
                  </span>
                </>
              ) : (
                <span className="text-zinc-500">No upcoming contests</span>
              )}
            </div>
          </div>

          {/* Card 3: Platform Breakdown */}
          <div className="sm:col-span-2 lg:col-span-1 bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-4 sm:p-5 shadow-xl backdrop-blur-xl relative overflow-hidden group hover:border-zinc-700 transition-all">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Platform Hub</p>
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-xs font-bold text-blue-400">
                    CF: {contests.filter((c) => c.platform === 'codeforces').length}
                  </span>
                  <span className="text-xs font-bold text-amber-400">
                    LC: {contests.filter((c) => c.platform === 'leetcode').length}
                  </span>
                  <span className="text-xs font-bold text-emerald-400">
                    CC: {contests.filter((c) => c.platform === 'codechef').length}
                  </span>
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                <Code className="w-6 h-6" />
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between text-xs text-zinc-400">
              <span>Rolling 1M-Past / 1M-Future</span>
              <span className="text-violet-400 font-semibold">{contests.length} Total</span>
            </div>
          </div>
        </div>

        {/* FullCalendar Component */}
        <ContestCalendar
          initialContests={contests}
          onContestsUpdated={handleContestsUpdated}
          onRefreshTriggered={() => loadContests(true)}
          isExternalLoading={loading}
          isExternalRefreshing={refreshing}
        />
      </main>
    </div>
  );
}

