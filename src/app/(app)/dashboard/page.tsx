'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { 
  LayoutDashboard, 
  Terminal, 
  BookMarked, 
  Settings, 
  LogOut, 
  Calendar as CalendarIcon,
  Github, 
  Code, 
  User, 
  Award,
  Zap,
  RefreshCw,
  TrendingUp,
  Flame,
  Clock,
  ExternalLink,
  ShieldAlert,
  Loader2
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';

export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [userData, setUserData] = useState<any>(null);
  const [stats, setStats] = useState<any>({});
  const [historyData, setHistoryData] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [heatmapStats, setHeatmapStats] = useState<any>(null);
  const [heatmapPlatform, setHeatmapPlatform] = useState<string>('all');
  const [currentStreak, setCurrentStreak] = useState(0);
  const [recommendation, setRecommendation] = useState<any>(null);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const generateMonthlyHeatmap = () => {
    const months: { name: string; weeks: (any | null)[][] }[] = [];
    const today = new Date();
    
    const activeHeatmap = heatmapStats?.[heatmapPlatform]?.heatmap || {};

    const start = new Date(today);
    start.setFullYear(today.getFullYear() - 1);
    start.setDate(1); // Align to the 1st of the starting month

    let current = new Date(start);
    while (current.getTime() <= today.getTime()) {
      const year = current.getFullYear();
      const month = current.getMonth();
      const monthName = current.toLocaleDateString('en-US', { month: 'short' });

      const daysInMonth: Date[] = [];
      const tempDate = new Date(year, month, 1);
      while (tempDate.getMonth() === month) {
        daysInMonth.push(new Date(tempDate));
        tempDate.setDate(tempDate.getDate() + 1);
      }

      const weeks: (any | null)[][] = [];
      let currentWeek: (any | null)[] = Array(7).fill(null);

      daysInMonth.forEach((date) => {
        const dayOfWeek = date.getDay();
        
        const dateStr = date.toISOString().split('T')[0];
        const count = activeHeatmap[dateStr] || 0;
        
        let level = 0;
        if (count > 0 && count <= 2) level = 1;
        else if (count > 2 && count <= 4) level = 2;
        else if (count > 4 && count <= 6) level = 3;
        else if (count > 6) level = 4;

        if (dayOfWeek === 0 && currentWeek.some(d => d !== null)) {
          weeks.push(currentWeek);
          currentWeek = Array(7).fill(null);
        }

        currentWeek[dayOfWeek] = {
          date,
          dateStr,
          count,
          level
        };
      });

      if (currentWeek.some(d => d !== null)) {
        weeks.push(currentWeek);
      }

      months.push({
        name: monthName,
        weeks
      });

      current.setMonth(current.getMonth() + 1);
    }

    return months;
  };

  const fetchDashboardData = async () => {
    try {
      const [userRes, statsRes, historyRes, subsRes, heatRes, recommendRes] = await Promise.all([
        fetch('/api/auth/me'),
        fetch('/api/profiles/stats'),
        fetch('/api/profiles/stats/history'),
        fetch('/api/submissions'),
        fetch('/api/submissions/heatmap'),
        fetch('/api/problems/recommend'),
      ]);

      if (!userRes.ok) {
        if (userRes.status === 401) {
          router.push('/login');
          return;
        }
        throw new Error('Failed to load user profile');
      }

      const [userDataJson, statsDataJson, historyDataJson, subsDataJson, heatDataJson, recommendDataJson] =
        await Promise.all([
          userRes.json(),
          statsRes.ok ? statsRes.json() : Promise.resolve(null),
          historyRes.ok ? historyRes.json() : Promise.resolve(null),
          subsRes.ok ? subsRes.json() : Promise.resolve(null),
          heatRes.ok ? heatRes.json() : Promise.resolve(null),
          recommendRes.ok ? recommendRes.json() : Promise.resolve(null),
        ]);

      setUserData(userDataJson.user);

      if (statsDataJson) {
        setStats(statsDataJson.stats || {});
      }

      if (historyDataJson) {
        const grouped: Record<string, any> = {};
        const historyArr = historyDataJson.history || [];

        historyArr.forEach((item: any) => {
          if (item.rating === null || item.rating === undefined) return;
          const dateStr = new Date(item.fetchedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
          if (!grouped[dateStr]) {
            grouped[dateStr] = { date: dateStr };
          }
          grouped[dateStr][item.platform] = item.rating;
        });

        setHistoryData(Object.values(grouped));
      }

      if (subsDataJson) {
        setSubmissions(subsDataJson.submissions || []);
      }

      if (heatDataJson) {
        setHeatmapStats(heatDataJson);
        setCurrentStreak(heatDataJson.all?.currentStreak || 0);
      }

      if (recommendDataJson) {
        setRecommendation(recommendDataJson.problem || null);
      }
    } catch (err: any) {
      setError(err.message || 'Error fetching dashboard data');
    } finally {
      setLoading(false);
    }
  };

  // Fetches only heatmap/streak data (lightweight, called on tab-focus after account change)
  const fetchHeatmapData = async () => {
    try {
      const heatRes = await fetch('/api/submissions/heatmap');
      if (heatRes.ok) {
        const heatDataJson = await heatRes.json();
        setHeatmapStats(heatDataJson);
        setCurrentStreak(heatDataJson.all?.currentStreak || 0);
        setHeatmapPlatform('all'); // reset filter so user sees fresh data
      }
    } catch (err) {
      console.error('Heatmap refresh failed:', err);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [router]);

  // Re-fetch heatmap whenever user returns to this tab (e.g. after Settings account change)
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchHeatmapData();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  const handleLogout = async () => {
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      if (res.ok) {
        router.push('/');
        router.refresh();
      }
    } catch (err) {
      console.error('Logout failed:', err);
    }
  };

  const handleManualRefresh = async () => {
    setRefreshing(true);
    setError('');
    
    try {
      // Endpoint to trigger manual refresh
      const res = await fetch('/api/profiles/stats/refresh', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Refresh rate-limit hit. Try again in 5 minutes.');
      }
      
      // Reload stats
      await fetchDashboardData();
    } catch (err: any) {
      setError(err.message || 'Failed to refresh statistics');
    } finally {
      setRefreshing(false);
    }
  };

  // Aggregate sums
  const totalSolved = Object.values(stats).reduce((acc: number, curr: any) => {
    if (curr && curr.status === 'connected') {
      return acc + (curr.problemsSolved || 0);
    }
    return acc;
  }, 0);

  const activePlatforms = Object.keys(stats).filter(
    (key) => stats[key] && stats[key].status === 'connected'
  ).length;

  // Extract stats for selected heatmap platform
  const selectedStats = heatmapStats?.[heatmapPlatform] || {
    heatmap: {},
    currentStreak: 0,
    maxStreak: 0,
    totalActiveDays: 0,
    totalSubmissionsPastYear: 0,
  };

  // Get generated heatmap month blocks
  const monthBlocks = isMounted ? generateMonthlyHeatmap() : [];

  return (
    <div className="relative flex-1 min-w-0 overflow-x-hidden">
      {/* Decorative glow blobs */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] rounded-full bg-violet-600/5 blur-3xl -z-10 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] rounded-full bg-indigo-600/5 blur-3xl -z-10 pointer-events-none" />

      {/* Main Content Area */}
      <main className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-7xl mx-auto">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Main Dashboard</h1>
            <p className="text-sm text-zinc-400 mt-1">Real-time developer snapshots & analytics</p>
          </div>
          
          <button
            onClick={handleManualRefresh}
            disabled={refreshing || loading}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl text-zinc-300 hover:text-white transition-all text-sm font-medium active:scale-[0.98] disabled:opacity-60 self-start sm:self-auto"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh Stats'}</span>
          </button>
        </div>

        {error && (
          <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 px-4 py-3 rounded-xl flex items-center gap-3 mb-8 text-sm max-w-xl">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Daily Recommendation Banner */}
        {recommendation && (
          <div className="bg-gradient-to-r from-violet-600/10 to-indigo-600/5 border border-violet-500/10 rounded-2xl p-5 mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-lg shadow-violet-950/20">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 bg-violet-600 rounded-xl flex items-center justify-center font-bold text-white shadow-lg shadow-violet-600/20 shrink-0 mt-0.5 sm:mt-0">
                ★
              </div>
              <div>
                <p className="text-[10px] font-semibold text-violet-400 uppercase tracking-wider">Daily Recommended Problem</p>
                <h3 className="text-base font-bold text-white mt-0.5">{recommendation.name}</h3>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-400 mt-1">
                  <span>Platform: <span className="capitalize font-semibold text-zinc-300">{recommendation.platform}</span></span>
                  <span>Rating: <span className="font-semibold text-zinc-300">{recommendation.rating}</span></span>
                  <span>Tags: <span className="text-zinc-500 font-mono">[{recommendation.tags.join(', ')}]</span></span>
                </div>
              </div>
            </div>
            <Link
              href={recommendation.url}
              target="_blank"
              className="flex items-center gap-1.5 px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-semibold transition-all active:scale-95 shrink-0"
            >
              <span>Solve Problem</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {/* Aggregate Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 mb-8">
          <div className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Total Problems Solved</p>
              <h3 className="text-3xl font-extrabold text-white mt-2">
                {loading ? <span className="inline-block w-16 h-8 bg-zinc-800 animate-pulse rounded-lg" /> : totalSolved}
              </h3>
            </div>
            <div className="w-12 h-12 bg-violet-500/10 rounded-xl flex items-center justify-center text-violet-400">
              <Award className="w-6 h-6" />
            </div>
          </div>

          <div className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Connected Accounts</p>
              <h3 className="text-3xl font-extrabold text-white mt-2">
                {loading ? (
                  <span className="inline-block w-14 h-8 bg-zinc-800 animate-pulse rounded-lg" />
                ) : (
                  <>
                    {activePlatforms} <span className="text-lg font-normal text-zinc-500">/ 4</span>
                  </>
                )}
              </h3>
            </div>
            <div className="w-12 h-12 bg-emerald-500/10 rounded-xl flex items-center justify-center text-emerald-400">
              <Zap className="w-6 h-6" />
            </div>
          </div>

          <div className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Active Streak</p>
              <h3 className="text-3xl font-extrabold text-white mt-2">
                {loading ? (
                  <span className="inline-block w-20 h-8 bg-zinc-800 animate-pulse rounded-lg" />
                ) : (
                  <>
                    {currentStreak} <span className="text-sm font-normal text-zinc-500">days</span>
                  </>
                )}
              </h3>
            </div>
            <div className="w-12 h-12 bg-amber-500/10 rounded-xl flex items-center justify-center text-amber-400">
              <Flame className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Streak Heatmap Banner */}
        <div className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-4 sm:p-6 mb-8">
          {/* Heatmap Card Title & Legend Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-amber-500 shrink-0" />
              <h3 className="font-bold text-white">Unified Activity Heatmap</h3>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 text-[11px] text-zinc-400">
              <span>Less</span>
              <span className="w-3 h-3 rounded-[2px]" style={{ backgroundColor: '#262626' }} />
              <span className="w-3 h-3 rounded-[2px]" style={{ backgroundColor: '#1b4b22' }} />
              <span className="w-3 h-3 rounded-[2px]" style={{ backgroundColor: '#2c7d38' }} />
              <span className="w-3 h-3 rounded-[2px]" style={{ backgroundColor: '#42b450' }} />
              <span className="w-3 h-3 rounded-[2px]" style={{ backgroundColor: '#59eb65' }} />
              <span>More</span>
            </div>
          </div>

          {/* LeetCode Submissions Header & Metric Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 border-b border-zinc-900/80 pb-4">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <span className="text-base font-bold text-white">
                {selectedStats.totalSubmissionsPastYear}
              </span>
              <span>submissions in the past one year</span>
              <span className="text-zinc-600 cursor-help" title="Submissions and commits in the last 365 days">ⓘ</span>
            </div>
            
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-zinc-400">
              <div>
                <span>Total active days: </span>
                <span className="font-semibold text-white">{selectedStats.totalActiveDays}</span>
              </div>
              <div className="hidden sm:block w-px h-3 bg-zinc-800" />
              <div>
                <span>Max streak: </span>
                <span className="font-semibold text-white">{selectedStats.maxStreak}</span>
              </div>
              <div className="hidden sm:block w-px h-3 bg-zinc-800" />
              <div>
                <span>Current streak: </span>
                <span className="font-semibold text-white">{selectedStats.currentStreak}</span>
              </div>
              <div className="hidden sm:block w-px h-3 bg-zinc-800" />
              
              <div className="relative">
                <select
                  value={heatmapPlatform}
                  onChange={(e) => setHeatmapPlatform(e.target.value)}
                  className="bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-200 hover:text-white rounded-lg pl-3 pr-8 py-1.5 text-xs font-semibold focus:outline-none transition-all cursor-pointer appearance-none"
                  style={{
                    backgroundImage: `url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3E%3Cpath stroke='%239ca3af' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='m6 8 4 4 4-4'/%3E%3C/svg%3E")`,
                    backgroundPosition: 'right 0.5rem center',
                    backgroundSize: '1.25rem',
                    backgroundRepeat: 'no-repeat',
                  }}
                >
                  <option value="all">All Accounts</option>
                  {userData?.githubUsername && <option value="github">GitHub</option>}
                  {userData?.codeforcesHandle && <option value="codeforces">Codeforces</option>}
                  {userData?.leetcodeUsername && <option value="leetcode">LeetCode</option>}
                  {userData?.codechefUsername && <option value="codechef">CodeChef</option>}
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-col xl:flex-row gap-6 items-center">
            <div className="flex-1 w-full overflow-x-auto scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-transparent pb-3">
              <div className="flex items-start">
                {/* Day Labels */}
                <div className="grid grid-rows-7 text-[9px] font-semibold text-zinc-500 pr-2 select-none justify-end w-[30px] shrink-0 mt-[18px]" style={{ height: '95px', rowGap: '3px' }}>
                  <div className="flex items-center h-[11px]"></div>
                  <div className="flex items-center h-[11px]">Mon</div>
                  <div className="flex items-center h-[11px]"></div>
                  <div className="flex items-center h-[11px]">Wed</div>
                  <div className="flex items-center h-[11px]"></div>
                  <div className="flex items-center h-[11px]">Fri</div>
                  <div className="flex items-center h-[11px]"></div>
                </div>

                {/* Heatmap Month Blocks Container */}
                <div className="flex items-start gap-4">
                  {monthBlocks.map((monthBlock, mIdx) => (
                    <div key={mIdx} className="flex flex-col gap-1">
                      {/* Month Header Label centered above the block */}
                      <div className="text-[9px] font-semibold text-zinc-500 uppercase tracking-wider select-none text-center">
                        {monthBlock.name}
                      </div>

                      {/* Month Column Grid */}
                      <div className="flex items-start gap-[3px] animate-fade-in">
                        {monthBlock.weeks.map((week, wIndex) => (
                          <div key={wIndex} className="flex flex-col gap-[3px]">
                            {week.map((day, dIndex) => (
                              day ? (
                                <div
                                  key={day.dateStr}
                                  className="rounded-[2px] transition-all hover:scale-125 cursor-pointer"
                                  style={{
                                    width: '11px',
                                    height: '11px',
                                    backgroundColor: 
                                      day.level === 0 ? '#262626' :
                                      day.level === 1 ? '#1b4b22' :
                                      day.level === 2 ? '#2c7d38' :
                                      day.level === 3 ? '#42b450' :
                                      '#59eb65',
                                  }}
                                  title={`${day.dateStr}: ${day.count} solves / commits`}
                                />
                              ) : (
                                <div
                                  key={`empty-${wIndex}-${dIndex}`}
                                  style={{ width: '11px', height: '11px' }}
                                  className="opacity-0"
                                />
                              )
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="shrink-0 flex flex-row xl:flex-col justify-between xl:justify-start gap-4 border-t xl:border-t-0 xl:border-l border-zinc-900 xl:pl-6 pt-4 xl:pt-0 w-full xl:w-auto">
              <div>
                <p className="text-[10px] text-zinc-500 font-semibold uppercase tracking-wider">Current Streak</p>
                <p className="text-xl font-bold text-white mt-0.5">{selectedStats.currentStreak} Days</p>
              </div>
              <div>
                <p className="text-[10px] text-zinc-500 font-semibold uppercase tracking-wider">Heatmap Window</p>
                <p className="text-xs text-zinc-400 mt-0.5">Last 1 Year</p>
              </div>
            </div>
          </div>
        </div>

        {/* Platform Integration Grid */}
        <h2 className="text-lg font-bold text-white mb-4">Platform Integrations</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-6 mb-8">
          {/* GitHub Card */}
          <PlatformCard 
            name="GitHub"
            icon={<Github className="w-5 h-5" />}
            colorClass="text-zinc-300"
            profileKey="github"
            username={userData?.githubUsername}
            stats={stats.github}
          />

          {/* Codeforces Card */}
          <PlatformCard 
            name="Codeforces"
            icon={<Code className="w-5 h-5" />}
            colorClass="text-sky-400"
            profileKey="codeforces"
            username={userData?.codeforcesHandle}
            stats={stats.codeforces}
          />

          {/* LeetCode Card */}
          <PlatformCard 
            name="LeetCode"
            icon={<User className="w-5 h-5" />}
            colorClass="text-amber-500"
            profileKey="leetcode"
            username={userData?.leetcodeUsername}
            stats={stats.leetcode}
          />

          {/* CodeChef Card */}
          <PlatformCard 
            name="CodeChef"
            icon={<Code className="w-5 h-5" />}
            colorClass="text-amber-700"
            profileKey="codechef"
            username={userData?.codechefUsername}
            stats={stats.codechef}
          />
        </div>

        {/* Lower grid placeholder for ratings and activity feeds */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          {/* History Chart */}
          <div className="lg:col-span-2 bg-zinc-900/40 border border-zinc-900 rounded-2xl p-4 sm:p-6 flex flex-col">
            <div className="flex items-center gap-2 mb-6">
              <TrendingUp className="w-5 h-5 text-violet-400" />
              <h3 className="font-bold text-white">Rating Over Time</h3>
            </div>
            <div className="h-60 sm:h-64 w-full flex items-center justify-center">
              {isMounted && historyData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={historyData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                    <XAxis dataKey="date" stroke="#9ca3af" fontSize={11} tickLine={false} />
                    <YAxis stroke="#9ca3af" fontSize={11} tickLine={false} domain={['auto', 'auto']} />
                    <Tooltip contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: '8px', color: '#f3f4f6' }} />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                    {stats.codeforces?.status === 'connected' && (
                      <Line type="monotone" dataKey="codeforces" name="Codeforces" stroke="#38bdf8" strokeWidth={2} activeDot={{ r: 6 }} dot={{ r: 3 }} />
                    )}
                    {stats.leetcode?.status === 'connected' && (
                      <Line type="monotone" dataKey="leetcode" name="LeetCode" stroke="#f59e0b" strokeWidth={2} activeDot={{ r: 6 }} dot={{ r: 3 }} />
                    )}
                    {stats.codechef?.status === 'connected' && (
                      <Line type="monotone" dataKey="codechef" name="CodeChef" stroke="#b45309" strokeWidth={2} activeDot={{ r: 6 }} dot={{ r: 3 }} />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full w-full flex items-center justify-center text-zinc-500 bg-zinc-950/40 rounded-xl border border-zinc-900">
                  <span className="text-sm px-4 text-center">Rating progression graphs will appear once statistics populate history snapshots.</span>
                </div>
              )}
            </div>
          </div>

          {/* Recent Activity Feed */}
          <div className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-4 sm:p-6 flex flex-col h-[320px] lg:h-[340px]">
            <div className="flex items-center gap-2 mb-4 shrink-0">
              <Clock className="w-5 h-5 text-violet-400" />
              <h3 className="font-bold text-white">Recent Activity</h3>
            </div>
            <div className="flex-1 overflow-y-auto pr-1 space-y-3 max-h-[250px]">
              {submissions.length > 0 ? (
                submissions.map((sub: any, idx: number) => (
                  <div key={sub._id || idx} className="bg-zinc-950/40 border border-zinc-900/80 rounded-xl p-3 flex items-center justify-between gap-2 text-xs hover:border-zinc-800 transition-all">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        sub.platform === 'github' ? 'bg-zinc-800 text-zinc-300' :
                        sub.platform === 'codeforces' ? 'bg-sky-500/10 text-sky-400' :
                        sub.platform === 'leetcode' ? 'bg-amber-500/10 text-amber-500' :
                        'bg-amber-700/10 text-amber-700'
                      }`}>
                        {sub.platform === 'github' ? <Github className="w-3.5 h-3.5" /> : <Code className="w-3.5 h-3.5" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link href={sub.problemUrl} target="_blank" className="font-medium text-zinc-100 hover:text-violet-400 hover:underline transition-all block truncate">
                          {sub.problemName}
                        </Link>
                        <p className="text-[10px] text-zinc-500 mt-0.5">{sub.language || 'Git'} • {new Date(sub.submittedAt).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider truncate shrink-0 max-w-[90px] text-center ${
                      sub.verdict === 'Accepted' || sub.verdict === 'Committed' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/10' :
                      sub.verdict.toLowerCase().includes('wrong') ? 'bg-rose-500/10 text-rose-400 border border-rose-500/10' :
                      'bg-zinc-800 text-zinc-400 border border-zinc-700'
                    }`}>
                      {sub.verdict}
                    </span>
                  </div>
                ))
              ) : (
                <div className="h-full flex items-center justify-center text-zinc-500 text-sm py-12">
                  No activity found. Click Refresh to sync.
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

// Sub-component for individual Platform rendering
function PlatformCard({ name, icon, colorClass, profileKey, username, stats }: any) {
  const isLinked = !!username;
  const isError = stats && stats.status === 'error';
  const hasData = stats && stats.status === 'connected';

  return (
    <div className="bg-zinc-900/40 border border-zinc-900 hover:border-zinc-800 rounded-2xl p-6 transition-all flex flex-col justify-between min-h-[180px]">
      <div>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 bg-zinc-900 border border-zinc-800 rounded-lg flex items-center justify-center ${colorClass}`}>
              {icon}
            </div>
            <h3 className="font-bold text-white text-base">{name}</h3>
          </div>
          {isLinked && (
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
              hasData ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/10' :
              isError ? 'bg-rose-500/10 text-rose-400 border border-rose-500/10' :
              'bg-amber-500/10 text-amber-400 border border-amber-500/10'
            }`}>
              {hasData ? 'Connected' : isError ? 'Error' : 'Pending'}
            </span>
          )}
        </div>

        {!isLinked ? (
          <div className="my-4">
            <p className="text-sm text-zinc-500">Not linked to any username.</p>
          </div>
        ) : isError ? (
          <div className="my-4 bg-rose-500/5 border border-rose-500/10 rounded-xl p-3 text-xs text-rose-400">
            Error fetching profile details for <strong>{username}</strong>. Verify username or credentials.
          </div>
        ) : hasData ? (
          <div className="grid grid-cols-2 gap-4 my-4">
            {stats.rating !== null && (
              <div>
                <p className="text-xs text-zinc-500">Rating</p>
                <p className="text-lg font-bold text-white">{stats.rating} <span className="text-xs font-normal text-zinc-500">({stats.rank})</span></p>
              </div>
            )}
            <div>
              <p className="text-xs text-zinc-500">Problems Solved</p>
              <p className="text-lg font-bold text-white">{stats.problemsSolved}</p>
            </div>
            {stats.contestsAttended > 0 && (
              <div>
                <p className="text-xs text-zinc-500">Contests Attended</p>
                <p className="text-lg font-bold text-white">{stats.contestsAttended}</p>
              </div>
            )}
            <div>
              <p className="text-xs text-zinc-500">Last Synced</p>
              <p className="text-xs font-medium text-zinc-400 mt-1">{new Date(stats.fetchedAt).toLocaleString()}</p>
            </div>
          </div>
        ) : (
          <div className="my-4">
            <p className="text-sm text-zinc-500">Waiting for first sync sync for <strong>{username}</strong>...</p>
          </div>
        )}
      </div>

      <div className="pt-4 border-t border-zinc-900/50 flex justify-between items-center text-xs">
        {!isLinked ? (
          <Link href="/settings" className="text-violet-400 hover:text-violet-300 font-medium hover:underline flex items-center gap-1 transition-all">
            <span>Link account</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        ) : (
          <>
            <span className="text-zinc-500 font-mono">@{username}</span>
            <Link href={`https://${profileKey === 'github' ? 'github.com' : profileKey === 'codeforces' ? 'codeforces.com/profile' : profileKey === 'leetcode' ? 'leetcode.com' : 'codechef.com/users'}/${username}`} target="_blank" className="text-zinc-400 hover:text-white transition-all flex items-center gap-1">
              <span>View Profile</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
