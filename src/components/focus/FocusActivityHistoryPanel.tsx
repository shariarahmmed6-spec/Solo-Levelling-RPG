import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  FocusCommandData,
  FocusSessionRecord,
  FocusTask,
  Mission,
  PersonalAmbition,
  PersonalTask,
  Quest,
  UserGoal
} from '../../types';
import {
  ActivityDateRange,
  ActivityGroupBy,
  ActivityHistorySummary,
  computeActivityHistory,
  deduplicateFocusSessions,
  filterSessionsForActivity,
  formatDurationCompact,
  formatDurationHuman
} from '../../data/focusCommandData';
import { fetchFocusSessionsPageFromCloud } from '../../services/firebase';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  FolderKanban,
  Layers,
  PauseCircle
} from 'lucide-react';

interface FocusActivityHistoryPanelProps {
  focusData: FocusCommandData;
  personalTasks?: PersonalTask[];
  goals: UserGoal[];
  ambitions: PersonalAmbition[];
  missions: Mission[];
  quests: Quest[];
  todayKey: string;
  firebaseUser?: User | null;
  onMergeCloudSessions?: (sessions: FocusSessionRecord[]) => void;
}

const RANGE_OPTIONS: { id: ActivityDateRange; label: string }[] = [
  { id: '7d', label: '7 Days' },
  { id: '30d', label: '30 Days' },
  { id: '12m', label: '12 Months' },
  { id: 'lifetime', label: 'Lifetime' }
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

export const FocusActivityHistoryPanel: React.FC<FocusActivityHistoryPanelProps> = ({
  focusData,
  personalTasks = [],
  goals,
  ambitions,
  missions,
  quests,
  todayKey,
  firebaseUser,
  onMergeCloudSessions
}) => {
  const [groupBy, setGroupBy] = useState<ActivityGroupBy>('task');
  const [range, setRange] = useState<ActivityDateRange>('lifetime');
  const [selectedActivityKey, setSelectedActivityKey] = useState<string | null>(null);
  const [selectedDayBar, setSelectedDayBar] = useState<{ date: string; minutes: number } | null>(null);

  // Pagination state (local slice + optional cloud cursor paging)
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [cloudSessionsExtra, setCloudSessionsExtra] = useState<FocusSessionRecord[]>([]);
  const [cloudCursor, setCloudCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [cloudHasMore, setCloudHasMore] = useState<boolean>(true);
  const [loadingCloudPage, setLoadingCloudPage] = useState<boolean>(false);

  const combinedSessions = useMemo(
    () => deduplicateFocusSessions([...(focusData.sessions || []), ...cloudSessionsExtra]),
    [focusData.sessions, cloudSessionsExtra]
  );

  const entities = useMemo(
    () => ({
      tasks: focusData.tasks as FocusTask[],
      personalTasks,
      goals,
      ambitions,
      missions,
      quests
    }),
    [focusData.tasks, personalTasks, goals, ambitions, missions, quests]
  );

  const activities = useMemo<ActivityHistorySummary[]>(
    () =>
      computeActivityHistory(combinedSessions, entities, {
        groupBy,
        range,
        todayKey,
        aggregates: focusData.aggregates
      }),
    [combinedSessions, entities, groupBy, range, todayKey, focusData.aggregates]
  );

  const selectedActivity = useMemo(
    () => activities.find((a) => a.key === selectedActivityKey) || null,
    [activities, selectedActivityKey]
  );

  const activitySessions = useMemo(() => {
    if (!selectedActivity) return [];
    return filterSessionsForActivity(combinedSessions, selectedActivity.key, groupBy, range, todayKey);
  }, [combinedSessions, selectedActivity, groupBy, range, todayKey]);

  const totalRangeSeconds = useMemo(
    () => activities.reduce((sum, a) => sum + a.totalSeconds, 0),
    [activities]
  );

  const handleOpenActivity = (actKey: string) => {
    setSelectedActivityKey(actKey);
    setSelectedDayBar(null);
    setVisibleCount(PAGE_SIZE);
    setCloudCursor(null);
    setCloudHasMore(Boolean(firebaseUser));
  };

  const handleLoadMoreSessions = async () => {
    if (visibleCount < activitySessions.length) {
      setVisibleCount((prev) => prev + PAGE_SIZE);
      return;
    }
    if (!firebaseUser || !selectedActivity || loadingCloudPage || !cloudHasMore) return;
    setLoadingCloudPage(true);
    try {
      const res = await fetchFocusSessionsPageFromCloud(firebaseUser, {
        pageSize: PAGE_SIZE,
        cursor: cloudCursor,
        activityKey: selectedActivity.key,
        groupBy
      });
      if (res.sessions.length > 0) {
        setCloudSessionsExtra((prev) => deduplicateFocusSessions([...prev, ...res.sessions]));
        onMergeCloudSessions?.(res.sessions);
      }
      setCloudCursor(res.nextCursor);
      setCloudHasMore(res.hasMore);
      setVisibleCount((prev) => prev + PAGE_SIZE);
    } finally {
      setLoadingCloudPage(false);
    }
  };

  // ==========================================
  // ACTIVITY DETAIL VIEW
  // ==========================================
  if (selectedActivity) {
    const pagedSessions = activitySessions.slice(0, visibleCount);
    const maxDaySec = Math.max(60, ...selectedActivity.dailyBuckets.map((b) => b.seconds));
    const displayBuckets = selectedActivity.dailyBuckets.slice(-28);

    return (
      <section
        aria-label={`Activity Detail: ${selectedActivity.title}`}
        className="bg-[#121216] border border-[#24242C] rounded-[2px] divide-y divide-[#24242C]"
      >
        {/* Top Navigation Bar */}
        <div className="px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedActivityKey(null)}
            className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] rounded-[2px] text-xs font-mono text-[#FAFAFA] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#DC2626]" />
            <span>Back to Activities</span>
          </button>

          <div className="flex items-center gap-1" role="group" aria-label="Activity detail date range">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setRange(opt.id);
                  setSelectedDayBar(null);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`min-h-[32px] px-2.5 py-1 text-[11px] font-mono rounded-[2px] cursor-pointer transition-colors ${
                  range === opt.id
                    ? 'bg-[#FAFAFA] text-[#08080A] font-semibold'
                    : 'bg-[#0B0B0E] text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#24242C]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Title & Summary Metrics */}
        <div className="p-4 sm:p-5 space-y-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-[#FAFAFA] break-words">
                {selectedActivity.title}
              </h3>
              {selectedActivity.isRemoved && (
                <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 bg-[#0B0B0E] border border-[#383844] text-[#A1A1AA] rounded-[2px]">
                  (removed)
                </span>
              )}
              {selectedActivity.isCompletedEntity && !selectedActivity.isRemoved && (
                <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 bg-[#0B0B0E] border border-[#24242C] text-[#A1A1AA] rounded-[2px]">
                  Completed
                </span>
              )}
            </div>
            {selectedActivity.subtitle && (
              <p className="text-xs font-mono text-[#71717A]">{selectedActivity.subtitle}</p>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
              <span className="block text-[10px] font-mono text-[#71717A]">Total Time</span>
              <span className="block font-display text-lg text-[#FAFAFA] tabular-nums mt-1">
                {formatDurationCompact(selectedActivity.totalSeconds)}
              </span>
            </div>

            <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
              <span className="block text-[10px] font-mono text-[#71717A]">Sessions</span>
              <span className="block font-display text-lg text-[#FAFAFA] tabular-nums mt-1">
                {selectedActivity.sessionCount}
              </span>
              <span className="block text-[10px] font-mono text-[#71717A] tabular-nums">
                {selectedActivity.completedSessions} done · {selectedActivity.interruptedSessions} part
              </span>
            </div>

            <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
              <span className="block text-[10px] font-mono text-[#71717A]">Avg Session</span>
              <span className="block font-display text-lg text-[#FAFAFA] tabular-nums mt-1">
                {formatDurationHuman(selectedActivity.averageSessionMinutes)}
              </span>
            </div>

            <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
              <span className="block text-[10px] font-mono text-[#71717A]">Longest</span>
              <span className="block font-display text-lg text-[#FAFAFA] tabular-nums mt-1">
                {formatDurationHuman(selectedActivity.longestSessionMinutes)}
              </span>
            </div>

            <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
              <span className="block text-[10px] font-mono text-[#71717A]">First Session</span>
              <span className="block font-mono text-xs font-semibold text-[#FAFAFA] tabular-nums mt-1.5">
                {selectedActivity.firstSessionDate || '—'}
              </span>
            </div>

            <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
              <span className="block text-[10px] font-mono text-[#71717A]">Last Session</span>
              <span className="block font-mono text-xs font-semibold text-[#FAFAFA] tabular-nums mt-1.5">
                {selectedActivity.lastSessionDate || '—'}
              </span>
            </div>
          </div>

          {/* Per-Activity Daily Bar Chart */}
          <div className="pt-2 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono text-[#71717A]">
              <span>Daily Focus Distribution ({displayBuckets.length} active {displayBuckets.length === 1 ? 'day' : 'days'})</span>
              {selectedDayBar && (
                <span className="text-[#FAFAFA] tabular-nums">
                  {selectedDayBar.date}: {formatDurationHuman(selectedDayBar.minutes)}
                </span>
              )}
            </div>
            {displayBuckets.length === 0 ? (
              <p className="text-xs text-[#71717A]">No daily sessions recorded in this range.</p>
            ) : (
              <div className="overflow-x-auto pb-1">
                <div className="flex items-end gap-1.5 h-24 min-w-fit">
                  {displayBuckets.map((b) => {
                    const heightPct = Math.max(10, Math.round((b.seconds / maxDaySec) * 100));
                    const isPicked = selectedDayBar?.date === b.date;
                    return (
                      <button
                        key={b.date}
                        type="button"
                        onClick={() => setSelectedDayBar({ date: b.date, minutes: b.minutes })}
                        title={`${b.date}: ${formatDurationHuman(b.minutes)}`}
                        className="flex flex-col items-center justify-end h-full w-7 shrink-0 gap-1 cursor-pointer group"
                      >
                        <div className="w-full flex-1 flex items-end bg-[#0B0B0E] border border-[#24242C]/60">
                          <div
                            className={`w-full transition-colors ${
                              isPicked ? 'bg-[#DC2626]' : 'bg-[#FAFAFA] group-hover:bg-[#DC2626]'
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="text-[9px] font-mono text-[#71717A] tabular-nums">
                          {b.date.slice(5)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Paginated Session List */}
        <div className="divide-y divide-[#24242C]">
          <div className="px-4 sm:px-5 py-2.5 bg-[#0B0B0E] flex items-center justify-between text-[11px] font-mono text-[#71717A]">
            <span>Session Log ({activitySessions.length})</span>
            {pagedSessions.length < activitySessions.length && (
              <span className="tabular-nums">
                Showing {pagedSessions.length} of {activitySessions.length}
              </span>
            )}
          </div>

          {pagedSessions.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#71717A]">
              No individual session entries loaded for this period yet.
            </div>
          ) : (
            pagedSessions.map((session) => {
              const isCompleted = session.status === 'completed';
              return (
                <div
                  key={session.id}
                  className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#15151B]"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 text-xs font-mono text-[#FAFAFA] tabular-nums">
                      {isCompleted ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                      ) : (
                        <PauseCircle className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                      )}
                      <span className="font-semibold">{session.date}</span>
                      <span className="text-[#71717A]">{formatTimeRange(session.startedAt, session.endedAt)}</span>
                    </div>
                    <p className="text-[11px] font-mono text-[#71717A] truncate pl-5">
                      {session.taskTitle} · {session.category}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 text-xs font-mono tabular-nums shrink-0 pl-5 sm:pl-0">
                    <span className="inline-flex items-center gap-1 text-[#FAFAFA] font-semibold">
                      <Clock className="w-3 h-3 text-[#71717A]" />
                      {session.actualFocusedMinutes}m
                    </span>
                    <span className={isCompleted ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'}>
                      {isCompleted ? 'Completed' : 'Interrupted'}
                    </span>
                  </div>
                </div>
              );
            })
          )}

          {(visibleCount < activitySessions.length || (firebaseUser && cloudHasMore)) && (
            <div className="p-3.5 flex justify-center bg-[#0B0B0E]">
              <button
                type="button"
                disabled={loadingCloudPage}
                onClick={handleLoadMoreSessions}
                className="min-h-[36px] px-4 py-1.5 bg-[#121216] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-xs font-mono text-[#FAFAFA] rounded-[2px] cursor-pointer disabled:opacity-50"
              >
                {loadingCloudPage
                  ? 'Loading older sessions...'
                  : visibleCount < activitySessions.length
                    ? `Show More (${activitySessions.length - visibleCount} remaining)`
                    : 'Load Older Sessions'}
              </button>
            </div>
          )}
        </div>
      </section>
    );
  }

  // ==========================================
  // ACTIVITY SUMMARY LIST VIEW
  // ==========================================
  return (
    <section
      aria-label="Activity History"
      className="bg-[#121216] border border-[#24242C] rounded-[2px]"
    >
      {/* Header & Grouping / Range Controls */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#24242C] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#DC2626]" />
            <h3 className="text-sm font-semibold text-[#FAFAFA]">Activity History</h3>
            <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
              · {formatDurationCompact(totalRangeSeconds)} total across {activities.length}{' '}
              {groupBy === 'task' ? (activities.length === 1 ? 'task' : 'tasks') : (activities.length === 1 ? 'group' : 'groups')}
            </span>
          </div>
          <p className="text-[11px] text-[#71717A]">
            Inspect cumulative time, session consistency, and daily patterns per activity. Deleted tasks stay preserved.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Group By Toggle */}
          <div className="flex items-center gap-1" role="group" aria-label="Group activity history by">
            <button
              type="button"
              onClick={() => {
                setGroupBy('task');
                setSelectedActivityKey(null);
              }}
              className={`min-h-[32px] px-2.5 py-1 text-[11px] font-mono rounded-[2px] inline-flex items-center gap-1 cursor-pointer transition-colors ${
                groupBy === 'task'
                  ? 'bg-[#DC2626] text-[#FAFAFA] font-semibold'
                  : 'bg-[#0B0B0E] text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#24242C]'
              }`}
            >
              <span>Tasks</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setGroupBy('goal_category');
                setSelectedActivityKey(null);
              }}
              className={`min-h-[32px] px-2.5 py-1 text-[11px] font-mono rounded-[2px] inline-flex items-center gap-1 cursor-pointer transition-colors ${
                groupBy === 'goal_category'
                  ? 'bg-[#DC2626] text-[#FAFAFA] font-semibold'
                  : 'bg-[#0B0B0E] text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#24242C]'
              }`}
            >
              <FolderKanban className="w-3 h-3" />
              <span>Goals &amp; Categories</span>
            </button>
          </div>

          {/* Date Range Filter */}
          <div className="flex items-center gap-1" role="group" aria-label="Activity history date range">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`min-h-[32px] px-2.5 py-1 text-[11px] font-mono rounded-[2px] cursor-pointer transition-colors ${
                  range === opt.id
                    ? 'bg-[#FAFAFA] text-[#08080A] font-semibold'
                    : 'bg-[#0B0B0E] text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#24242C]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Activity Rows */}
      <div className="divide-y divide-[#24242C] max-h-[480px] overflow-y-auto">
        {activities.length === 0 ? (
          <div className="p-6 text-center space-y-1">
            <p className="text-xs text-[#A1A1AA]">
              No activity time recorded for this range yet.
            </p>
            <p className="text-[11px] text-[#71717A]">
              Complete or stop (&ge;1m) a focus session to start building per-activity history.
            </p>
          </div>
        ) : (
          activities.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => handleOpenActivity(item.key)}
              className="w-full text-left px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#19191F] transition-colors cursor-pointer group"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#FAFAFA] truncate max-w-full">
                    {item.title}
                  </span>
                  {item.isRemoved && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 bg-[#0B0B0E] border border-[#383844] text-[#A1A1AA] rounded-[2px]">
                      (removed)
                    </span>
                  )}
                  {item.isCompletedEntity && !item.isRemoved && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 bg-[#0B0B0E] border border-[#24242C] text-[#A1A1AA] rounded-[2px]">
                      Completed
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-mono text-[#71717A] tabular-nums">
                  {item.subtitle && <span className="text-[#A1A1AA]">{item.subtitle}</span>}
                  <span>{item.sessionCount} {item.sessionCount === 1 ? 'session' : 'sessions'}</span>
                  {item.interruptedSessions > 0 && (
                    <span>({item.completedSessions} done · {item.interruptedSessions} interrupted)</span>
                  )}
                  <span>Avg {formatDurationHuman(item.averageSessionMinutes)}</span>
                  <span>Max {formatDurationHuman(item.longestSessionMinutes)}</span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {item.firstSessionDate === item.lastSessionDate
                      ? item.firstSessionDate
                      : `${item.firstSessionDate} → ${item.lastSessionDate}`}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums">
                <span className="text-sm font-bold text-[#FAFAFA]">
                  {formatDurationCompact(item.totalSeconds)}
                </span>
                <ChevronRight className="w-4 h-4 text-[#71717A] group-hover:text-[#FAFAFA]" />
              </div>
            </button>
          ))
        )}
      </div>
    </section>
  );
};
