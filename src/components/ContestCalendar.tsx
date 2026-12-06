'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { 
  Calendar as CalendarIcon, 
  List,
  ExternalLink, 
  Clock, 
  Filter, 
  RefreshCw, 
  AlertCircle, 
  Sparkles,
  Info
} from 'lucide-react';
import { PLATFORM_METADATA } from '@/lib/contests/types';

export interface CalendarContest {
  id: string;
  platform: string;
  contestId: string;
  name: string;
  startTime: string | Date;
  endTime: string | Date;
  durationSeconds: number;
  url: string;
  status: 'upcoming' | 'running' | 'finished';
  lastUpdated?: string | Date;
}

interface ContestCalendarProps {
  initialContests?: CalendarContest[];
  onContestsUpdated?: (contests: CalendarContest[]) => void;
  onRefreshTriggered?: () => void;
  isExternalLoading?: boolean;
  isExternalRefreshing?: boolean;
}

export default function ContestCalendar({
  initialContests,
  onContestsUpdated,
  onRefreshTriggered,
  isExternalLoading,
  isExternalRefreshing = false,
}: ContestCalendarProps) {
  const isControlled = isExternalLoading !== undefined;
  const calendarRef = useRef<any>(null);
  const [contests, setContests] = useState<CalendarContest[]>(initialContests || []);
  const [internalLoading, setInternalLoading] = useState<boolean>(!isControlled && (!initialContests || initialContests.length === 0));
  const [internalRefreshing, setInternalRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPlatform, setSelectedPlatform] = useState<string>('all');
  const [displayMode, setDisplayMode] = useState<'calendar' | 'agenda'>('calendar');
  const [showPastInAgenda, setShowPastInAgenda] = useState<boolean>(false);
  const [isCompactScreen, setIsCompactScreen] = useState<boolean>(false);
  const [selectedContest, setSelectedContest] = useState<CalendarContest | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  // Adapt FullCalendar event density to viewport size
  useEffect(() => {
    const syncViewport = () => {
      setIsCompactScreen(window.innerWidth < 768);
    };
    syncViewport();
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, []);

  // Close modal with Escape key
  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen]);

  // Sync initialContests prop changes into local state
  useEffect(() => {
    if (isControlled && initialContests) {
      setContests(initialContests);
    } else if (initialContests && initialContests.length > 0) {
      setContests(initialContests);
      setInternalLoading(false);
    }
  }, [initialContests, isControlled]);

  const fetchContests = useCallback(async (isForceRefresh = false) => {
    if (isForceRefresh && onRefreshTriggered) {
      onRefreshTriggered();
      return;
    }

    if (isForceRefresh) {
      setInternalRefreshing(true);
    } else if (contests.length === 0) {
      setInternalLoading(true);
    }
    setError(null);

    try {
      const url = isForceRefresh ? '/api/contests?refresh=true' : '/api/contests';
      const res = await fetch(url);
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || `Failed to load contests (${res.status})`);
      }

      const data = await res.json();
      const list: CalendarContest[] = Array.isArray(data) ? data : (data.contests || []);
      setContests(list);
      onContestsUpdated?.(list);
    } catch (err: any) {
      console.error('Error loading contests:', err);
      setError(err.message || 'Unable to load contest data. Please try again later.');
    } finally {
      setInternalLoading(false);
      setInternalRefreshing(false);
    }
  }, [contests.length, onContestsUpdated, onRefreshTriggered]);

  useEffect(() => {
    if (isControlled) return;
    if (!initialContests || initialContests.length === 0) {
      fetchContests(false);
    }
  }, [fetchContests, initialContests, isControlled]);

  const loading = isControlled ? Boolean(isExternalLoading) : internalLoading;
  const isCurrentlyRefreshing = isExternalRefreshing || internalRefreshing;

  // Filter contests locally by platform
  const filteredContests = selectedPlatform === 'all'
    ? contests
    : contests.filter((c) => c.platform.toLowerCase() === selectedPlatform.toLowerCase());

  // Map contests to FullCalendar events format
  const calendarEvents = filteredContests.map((c) => {
    const meta = PLATFORM_METADATA[c.platform] || {
      name: c.platform,
      eventBg: '#3f3f46',
      eventBorder: '#71717a',
      eventText: '#ffffff',
    };

    const isRunning = c.status === 'running';
    const isFinished = c.status === 'finished';

    let backgroundColor = meta.eventBg;
    let borderColor = meta.eventBorder;
    let textColor = meta.eventText;

    if (isRunning) {
      backgroundColor = '#15803d'; // Emerald green
      borderColor = '#22c55e';
      textColor = '#ffffff';
    } else if (isFinished) {
      backgroundColor = '#27272a'; // Zinc 800
      borderColor = '#3f3f46'; // Zinc 700
      textColor = '#a1a1aa'; // Zinc 400
    }

    return {
      id: c.id,
      title: `${meta.name}: ${c.name}`,
      start: c.startTime,
      end: c.endTime,
      url: c.url,
      backgroundColor,
      borderColor,
      textColor,
      classNames: [
        'contest-event',
        `platform-${c.platform}`,
        isRunning ? 'event-running ring-1 ring-emerald-500/50' : '',
        isFinished ? 'event-finished opacity-75' : '',
      ],
      extendedProps: {
        rawContest: c,
        platform: c.platform,
        contestId: c.contestId,
        url: c.url,
        status: c.status,
        durationSeconds: c.durationSeconds,
      },
    };
  });


  const handleEventClick = (info: any) => {
    info.jsEvent.preventDefault();
    const raw: CalendarContest = info.event.extendedProps?.rawContest;
    if (raw) {
      setSelectedContest(raw);
      setIsModalOpen(true);
    } else if (info.event.url) {
      window.open(info.event.url, '_blank', 'noopener,noreferrer');
    }
  };

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0 && minutes > 0) return `${hours} hr ${minutes} min`;
    if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''}`;
    return `${minutes} minutes`;
  };

  const formatDateTime = (dateStr: string | Date) => {
    const d = new Date(dateStr);
    return d.toLocaleString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
    });
  };

  // Sorted contests for mobile-friendly Agenda view
  const agendaContests = [...filteredContests]
    .filter((c) => showPastInAgenda || c.status !== 'finished')
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  return (
    <div className="w-full space-y-5 sm:space-y-6">
      {/* Calendar Header & Controls Toolbar */}
      <div className="bg-zinc-900/80 border border-zinc-800 backdrop-blur-xl rounded-2xl p-3.5 sm:p-5 shadow-2xl flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3.5 sm:gap-4">
        {/* Left: Platform Filtering Pills */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5 mr-1 w-full sm:w-auto mb-1 sm:mb-0">
            <Filter className="w-3.5 h-3.5 text-violet-400" />
            Platform:
          </span>

          <button
            onClick={() => setSelectedPlatform('all')}
            className={`px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
              selectedPlatform === 'all'
                ? 'bg-violet-600 text-white shadow-lg shadow-violet-600/30 ring-1 ring-violet-400/50'
                : 'bg-zinc-800/80 text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            All
            <span className="px-1.5 py-0.5 rounded-md bg-zinc-950/40 text-[10px]">
              {contests.length}
            </span>
          </button>

          {Object.entries(PLATFORM_METADATA).map(([key, meta]) => {
            const count = contests.filter((c) => c.platform.toLowerCase() === key).length;
            const isSelected = selectedPlatform === key;

            return (
              <button
                key={key}
                onClick={() => setSelectedPlatform(key)}
                className={`px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  isSelected
                    ? `${meta.badgeBg} ${meta.badgeText} border ${meta.borderAccent} shadow-lg ring-1 ring-white/10`
                    : 'bg-zinc-800/80 text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: meta.eventBorder }}
                />
                {meta.name}
                <span className="px-1.5 py-0.5 rounded-md bg-zinc-950/40 text-[10px]">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right: View Mode Switcher & Refresh Action */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 w-full lg:w-auto pt-2 border-t border-zinc-800/70 lg:border-t-0 lg:pt-0">
          <div className="flex items-center bg-zinc-950/70 border border-zinc-800 rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => setDisplayMode('calendar')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                displayMode === 'calendar'
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>Calendar</span>
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode('agenda')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                displayMode === 'agenda'
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Agenda</span>
            </button>
          </div>

          <button
            onClick={() => fetchContests(true)}
            disabled={isCurrentlyRefreshing}
            className="flex items-center gap-2 px-3.5 py-1.5 bg-zinc-800/90 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-medium rounded-xl border border-zinc-700/50 transition-all disabled:opacity-50"
            title="Refresh contest schedule from Codeforces, LeetCode, and CodeChef"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isCurrentlyRefreshing ? 'animate-spin text-violet-400' : ''}`} />
            <span>{isCurrentlyRefreshing ? 'Syncing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="bg-rose-500/10 border border-rose-500/20 text-rose-300 p-4 rounded-2xl flex items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => fetchContests(true)}
            className="px-3 py-1 bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-semibold rounded-lg transition-all"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main FullCalendar Card Container */}
      <div className="relative bg-zinc-900/60 border border-zinc-800/80 rounded-2xl sm:rounded-3xl p-3 sm:p-6 shadow-2xl backdrop-blur-xl">
        {/* Loading Overlay */}
        {(loading || isCurrentlyRefreshing) && (
          <div className="absolute inset-0 bg-zinc-950/70 backdrop-blur-sm z-30 flex flex-col items-center justify-center rounded-2xl sm:rounded-3xl p-4">
            <div className="flex items-center gap-3 px-4 sm:px-6 py-3 bg-zinc-900/90 border border-zinc-700/60 rounded-2xl shadow-2xl max-w-full">
              <RefreshCw className="w-5 h-5 animate-spin text-violet-400 shrink-0" />
              <span className="text-xs sm:text-sm font-medium text-zinc-200">
                {isCurrentlyRefreshing
                  ? 'Synchronizing latest contests with Codeforces, LeetCode & CodeChef...'
                  : 'Loading contests from database...'}
              </span>
            </div>
          </div>
        )}

        {displayMode === 'agenda' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-800/80">
              <p className="text-xs sm:text-sm font-semibold text-zinc-300">
                Showing {agendaContests.length} {showPastInAgenda ? 'total' : 'upcoming & live'} contests
              </p>
              <label className="inline-flex items-center gap-2 text-xs text-zinc-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showPastInAgenda}
                  onChange={(e) => setShowPastInAgenda(e.target.checked)}
                  className="rounded border-zinc-700 bg-zinc-950 text-violet-600 focus:ring-violet-500"
                />
                <span>Include finished</span>
              </label>
            </div>

            {agendaContests.length === 0 ? (
              <div className="py-12 text-center text-sm text-zinc-500">
                No contests match the current filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {agendaContests.map((contest) => {
                  const meta = PLATFORM_METADATA[contest.platform] || {
                    name: contest.platform,
                    badgeBg: 'bg-zinc-800',
                    badgeText: 'text-zinc-300',
                    eventBorder: '#71717a',
                  };
                  const isRunning = contest.status === 'running';
                  const isFinished = contest.status === 'finished';

                  return (
                    <button
                      key={contest.id}
                      type="button"
                      onClick={() => {
                        setSelectedContest(contest);
                        setIsModalOpen(true);
                      }}
                      className={`text-left p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 hover:border-zinc-600 ${
                        isRunning
                          ? 'bg-emerald-950/20 border-emerald-500/40'
                          : isFinished
                          ? 'bg-zinc-950/40 border-zinc-800/60 opacity-75'
                          : 'bg-zinc-950/70 border-zinc-800/90'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${meta.badgeBg} ${meta.badgeText}`}>
                            {meta.name}
                          </span>
                          {isRunning ? (
                            <span className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                              LIVE
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-zinc-400 capitalize">
                              {contest.status}
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-bold text-white leading-snug line-clamp-2">
                          {contest.name}
                        </h4>
                      </div>

                      <div className="pt-2.5 border-t border-zinc-800/70 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                        <span className="truncate">{formatDateTime(contest.startTime)}</span>
                        <span className="shrink-0 font-semibold text-zinc-300">
                          {formatDuration(contest.durationSeconds)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* FullCalendar Wrapper with Dark UI Styles + Native dayMinWidth Horizontal Scroll */
          <div className="custom-fullcalendar-container w-full min-h-[460px] sm:min-h-[540px] lg:min-h-[640px]">
            <FullCalendar
              ref={calendarRef}
              plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
              initialView="dayGridMonth"
              headerToolbar={{
                left: 'prev,next today',
                center: 'title',
                right: 'dayGridMonth,timeGridWeek,timeGridDay',
              }}
              events={calendarEvents}
              eventClick={handleEventClick}
              dayMinWidth={120}
              dayMaxEvents={isCompactScreen ? 2 : 3}
              height="auto"
              nowIndicator={true}
              eventTimeFormat={{
                hour: '2-digit',
                minute: '2-digit',
                meridiem: 'short',
              }}
              buttonText={{
                today: 'Today',
                month: 'Month',
                week: 'Week',
                day: 'Day',
              }}
            />
          </div>
        )}
      </div>

      {/* Contest Details Modal */}
      {isModalOpen && selectedContest && (
        <div
          onClick={() => setIsModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
        >
          <div 
            className="bg-zinc-900 border border-zinc-700/80 rounded-2xl sm:rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-5 sm:space-y-6 relative overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Background platform accent glow */}
            <div 
              className="absolute -top-24 -right-24 w-48 h-48 rounded-full blur-3xl opacity-20 pointer-events-none"
              style={{ backgroundColor: PLATFORM_METADATA[selectedContest.platform]?.eventBorder || '#8b5cf6' }}
            />

            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider ${
                      PLATFORM_METADATA[selectedContest.platform]?.badgeBg || 'bg-zinc-800'
                    } ${
                      PLATFORM_METADATA[selectedContest.platform]?.badgeText || 'text-zinc-300'
                    }`}
                  >
                    {PLATFORM_METADATA[selectedContest.platform]?.name || selectedContest.platform}
                  </span>

                  {selectedContest.status === 'running' && (
                    <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                      LIVE NOW
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-bold text-white leading-snug">
                  {selectedContest.name}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white flex items-center justify-center text-sm font-semibold transition-all"
              >
                ✕
              </button>
            </div>

            {/* Contest Info Grid */}
            <div className="grid grid-cols-1 gap-3.5 bg-zinc-950/60 border border-zinc-800/80 rounded-2xl p-4 text-sm">
              <div className="flex items-start justify-between gap-2">
                <span className="text-zinc-400 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-zinc-500" />
                  Starts:
                </span>
                <span className="font-semibold text-zinc-200 text-right">
                  {formatDateTime(selectedContest.startTime)}
                </span>
              </div>

              <div className="flex items-start justify-between gap-2">
                <span className="text-zinc-400 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-zinc-500" />
                  Ends:
                </span>
                <span className="font-semibold text-zinc-200 text-right">
                  {formatDateTime(selectedContest.endTime)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-400 flex items-center gap-2">
                  <Info className="w-4 h-4 text-zinc-500" />
                  Duration:
                </span>
                <span className="font-semibold text-zinc-200">
                  {formatDuration(selectedContest.durationSeconds)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-400 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-zinc-500" />
                  Status:
                </span>
                <span className={`font-semibold capitalize ${
                  selectedContest.status === 'running' ? 'text-emerald-400' : 'text-zinc-300'
                }`}>
                  {selectedContest.status}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 pt-2">
              <button
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-zinc-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 transition-all text-center"
              >
                Close
              </button>

              <a
                href={selectedContest.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-violet-600 hover:bg-violet-500 shadow-lg shadow-violet-600/30 transition-all"
              >
                <span>Go to Platform Contest Page</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

