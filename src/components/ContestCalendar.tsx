'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { 
  Calendar as CalendarIcon, 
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
  isExternalRefreshing?: boolean;
}

export default function ContestCalendar({
  initialContests,
  onContestsUpdated,
  onRefreshTriggered,
  isExternalRefreshing = false,
}: ContestCalendarProps) {
  const calendarRef = useRef<any>(null);
  const [contests, setContests] = useState<CalendarContest[]>(initialContests || []);
  const [loading, setLoading] = useState<boolean>(!initialContests || initialContests.length === 0);
  const [internalRefreshing, setInternalRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPlatform, setSelectedPlatform] = useState<string>('all');
  const [selectedContest, setSelectedContest] = useState<CalendarContest | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  // Sync initialContests prop changes into local state
  useEffect(() => {
    if (initialContests && initialContests.length > 0) {
      setContests(initialContests);
      setLoading(false);
    }
  }, [initialContests]);

  const fetchContests = useCallback(async (isForceRefresh = false) => {
    if (isForceRefresh && onRefreshTriggered) {
      onRefreshTriggered();
      return;
    }

    if (isForceRefresh) {
      setInternalRefreshing(true);
    } else if (contests.length === 0) {
      setLoading(true);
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
      setLoading(false);
      setInternalRefreshing(false);
    }
  }, [contests.length, onContestsUpdated, onRefreshTriggered]);

  useEffect(() => {
    if (!initialContests || initialContests.length === 0) {
      fetchContests(false);
    }
  }, [fetchContests, initialContests]);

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

  return (
    <div className="w-full space-y-6">
      {/* Calendar Header & Controls Toolbar */}
      <div className="bg-zinc-900/80 border border-zinc-800 backdrop-blur-xl rounded-2xl p-5 shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        {/* Left: Platform Filtering Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5 mr-1">
            <Filter className="w-3.5 h-3.5 text-violet-400" />
            Platform:
          </span>

          <button
            onClick={() => setSelectedPlatform('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
              selectedPlatform === 'all'
                ? 'bg-violet-600 text-white shadow-lg shadow-violet-600/30 ring-1 ring-violet-400/50'
                : 'bg-zinc-800/80 text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            All Platforms
            <span className="ml-1 px-1.5 py-0.5 rounded-md bg-zinc-950/40 text-[10px]">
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
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  isSelected
                    ? `${meta.badgeBg} ${meta.badgeText} border ${meta.borderAccent} shadow-lg ring-1 ring-white/10`
                    : 'bg-zinc-800/80 text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: meta.eventBorder }}
                />
                {meta.name}
                <span className="ml-1 px-1.5 py-0.5 rounded-md bg-zinc-950/40 text-[10px]">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-3 w-full md:w-auto justify-end">
          <button
            onClick={() => fetchContests(true)}
            disabled={isCurrentlyRefreshing}
            className="flex items-center gap-2 px-3.5 py-1.5 bg-zinc-800/90 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-medium rounded-xl border border-zinc-700/50 transition-all disabled:opacity-50"
            title="Refresh contest schedule from Codeforces, LeetCode, and CodeChef"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isCurrentlyRefreshing ? 'animate-spin text-violet-400' : ''}`} />
            <span>{isCurrentlyRefreshing ? 'Synchronizing...' : 'Refresh'}</span>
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
      <div className="relative bg-zinc-900/60 border border-zinc-800/80 rounded-3xl p-6 shadow-2xl backdrop-blur-xl">
        {/* Loading Overlay */}
        {(loading || isCurrentlyRefreshing) && (
          <div className="absolute inset-0 bg-zinc-950/70 backdrop-blur-sm z-30 flex flex-col items-center justify-center rounded-3xl">
            <div className="flex items-center gap-3 px-6 py-3 bg-zinc-900/90 border border-zinc-700/60 rounded-2xl shadow-2xl">
              <RefreshCw className="w-5 h-5 animate-spin text-violet-400" />
              <span className="text-sm font-medium text-zinc-200">
                {isCurrentlyRefreshing
                  ? 'Synchronizing latest contests with Codeforces, LeetCode & CodeChef...'
                  : 'Loading contests from database...'}
              </span>
            </div>
          </div>
        )}

        {/* FullCalendar Wrapper with Dark UI Styles */}
        <div className="custom-fullcalendar-container min-h-[680px]">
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
            dayMaxEvents={3}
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
      </div>

      {/* Contest Details Modal */}
      {isModalOpen && selectedContest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div 
            className="bg-zinc-900 border border-zinc-700/80 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-6 relative overflow-hidden"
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
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-zinc-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 transition-all"
              >
                Close
              </button>

              <a
                href={selectedContest.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-violet-600 hover:bg-violet-500 shadow-lg shadow-violet-600/30 transition-all"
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

