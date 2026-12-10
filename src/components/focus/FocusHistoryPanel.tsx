import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { FocusRunningAggregates, FocusSessionRecord } from '../../types';
import {
  FocusHistoryFilter,
  buildCanonicalFocusAggregates,
  deduplicateFocusSessions,
  filterFocusSessions,
  formatDurationCompact
} from '../../data/focusCommandData';
import { fetchFocusSessionsPageFromCloud } from '../../services/firebase';
import { CheckCircle2, Clock, History, PauseCircle } from 'lucide-react';

interface FocusHistoryPanelProps {
  sessions: FocusSessionRecord[];
  todayKey: string;
  aggregates?: FocusRunningAggregates | null;
  firebaseUser?: User | null;
  onMergeCloudSessions?: (sessions: FocusSessionRecord[]) => void;
}

const FILTER_OPTIONS: { id: FocusHistoryFilter; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
  { id: 'all', label: 'All Time' }
];

const PAGE_SIZE = 15;

function formatTimeRange(startIso: string, endIso: string): string {
  try {
    const start = new Date(startIso);
    const end = new Date(endIso);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return '';
    const fmt = (d: Date) =>
      `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    return `${fmt(start)} – ${fmt(end)}`;
  } catch {
    return '';
  }
}

function formatSessionMode(mode: FocusSessionRecord['sessionType']): string {
  switch (mode) {
    case 'pomodoro':
      return 'Pomodoro';
    case 'deep':
      return 'Deep Focus';
    case 'extended':
      return 'Extended Focus';
    default:
      return 'Custom';
  }
}

export const FocusHistoryPanel: React.FC<FocusHistoryPanelProps> = ({
  sessions,
  todayKey,
  aggregates = null,
  firebaseUser = null,
  onMergeCloudSessions
}) => {
  const [filter, setFilter] = useState<FocusHistoryFilter>('today');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [cloudExtra, setCloudExtra] = useState<FocusSessionRecord[]>([]);
  const [cloudCursor, setCloudCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [cloudHasMore, setCloudHasMore] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);

  const combinedSessions = useMemo(
    () => deduplicateFocusSessions([...(sessions || []), ...cloudExtra]),
    [sessions, cloudExtra]
  );

  const filtered = useMemo(
    () => filterFocusSessions(combinedSessions, filter, todayKey),
    [combinedSessions, filter, todayKey]
  );

  const summary = useMemo(() => {
    if (filter === 'all' && aggregates) {
      const canonical = buildCanonicalFocusAggregates(combinedSessions, aggregates);
      const totalSeconds = canonical.totalCompletedSeconds + canonical.totalInterruptedSeconds;
      return {
        totalMinutes: Math.round(totalSeconds / 60),
        totalSeconds,
        completedCount: canonical.totalCompletedSessions,
        partialCount: canonical.totalInterruptedSessions
      };
    }
    const totalSeconds = filtered.reduce((sum, s) => sum + s.actualFocusedSeconds, 0);
    const completedCount = filtered.filter((s) => s.status === 'completed').length;
    const partialCount = filtered.filter((s) => s.status === 'interrupted').length;
    return {
      totalMinutes: Math.round(totalSeconds / 60),
      totalSeconds,
      completedCount,
      partialCount
    };
  }, [filtered, filter, aggregates, combinedSessions]);

  const visibleSessions = filtered.slice(0, visibleCount);
  const hasMoreLocal = visibleCount < filtered.length;
  const canLoadCloud = Boolean(firebaseUser && cloudHasMore && filter === 'all');

  const handleLoadMore = async () => {
    if (hasMoreLocal) {
      setVisibleCount((prev) => prev + PAGE_SIZE);
      return;
    }
    if (!firebaseUser || loadingMore || !cloudHasMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchFocusSessionsPageFromCloud(firebaseUser, {
        pageSize: PAGE_SIZE,
        cursor: cloudCursor
      });
      if (res.sessions.length > 0) {
        setCloudExtra((prev) => deduplicateFocusSessions([...prev, ...res.sessions]));
        onMergeCloudSessions?.(res.sessions);
      }
      setCloudCursor(res.nextCursor);
      setCloudHasMore(res.hasMore);
      setVisibleCount((prev) => prev + PAGE_SIZE);
    } catch {
      // Keep UI responsive if offline
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <section
      aria-label="Focus Session History"
      className="bg-[#121216] border border-[#24242C] rounded-[2px]"
    >
      {/* Header & Filter Controls */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#24242C] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <History className="w-4 h-4 text-[#DC2626]" />
          <h3 className="text-sm font-semibold text-[#FAFAFA]">Focus History</h3>
          <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
            · {formatDurationCompact(summary.totalSeconds)} ({summary.completedCount} completed
            {summary.partialCount > 0 ? `, ${summary.partialCount} interrupted` : ''})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="History timeframe filter">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setFilter(opt.id);
                setVisibleCount(PAGE_SIZE);
              }}
              className={`min-h-[34px] px-2.5 py-1 text-[11px] font-mono font-semibold rounded-[2px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === opt.id
                  ? 'bg-[#FAFAFA] text-[#08080A]'
                  : 'bg-[#0B0B0E] text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#24242C]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Session Records List */}
      <div className="divide-y divide-[#24242C] max-h-[420px] overflow-y-auto">
        {visibleSessions.length === 0 ? (
          <div className="p-6 text-center space-y-1">
            <p className="text-xs text-[#A1A1AA]">
              No focus sessions recorded for this period yet.
            </p>
            <p className="text-[11px] text-[#71717A]">
              Completed sessions and verified partial focus blocks (&ge;1 min) appear here automatically.
            </p>
          </div>
        ) : (
          <>
            {visibleSessions.map((session) => {
              const isCompleted = session.status === 'completed';
              return (
                <div
                  key={session.id}
                  className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#15151B] transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      {isCompleted ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                      ) : (
                        <PauseCircle className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                      )}
                      <p className="text-xs font-semibold text-[#FAFAFA] truncate">
                        {session.taskTitle}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-[#71717A] tabular-nums">
                      <span>{session.date}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTimeRange(session.startedAt, session.endedAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatSessionMode(session.sessionType)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{session.category}</span>
                      {session.linkedGoalTitle && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#A1A1AA] truncate">
                            Goal: {session.linkedGoalTitle}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-xs font-mono tabular-nums shrink-0">
                    <span className="inline-flex items-center gap-1 text-[#FAFAFA] font-semibold">
                      <Clock className="w-3 h-3 text-[#71717A]" />
                      {session.actualFocusedMinutes}m
                      {!isCompleted && (
                        <span className="text-[#71717A] font-normal">
                          / {session.plannedMinutes}m
                        </span>
                      )}
                    </span>

                    <span className={isCompleted ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'}>
                      {isCompleted ? 'Completed' : 'Interrupted'}
                    </span>
                  </div>
                </div>
              );
            })}

            {(hasMoreLocal || canLoadCloud) && (
              <div className="p-3 bg-[#0B0B0E] flex items-center justify-center">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={handleLoadMore}
                  className="min-h-[34px] px-4 py-1.5 bg-[#121216] hover:bg-[#19191F] border border-[#24242C] text-[11px] font-mono text-[#FAFAFA] rounded-[2px] cursor-pointer disabled:opacity-50"
                >
                  {loadingMore
                    ? 'Loading older sessions...'
                    : hasMoreLocal
                      ? `Show More (${filtered.length - visibleCount} remaining)`
                      : 'Load Older Cloud Sessions'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
};

