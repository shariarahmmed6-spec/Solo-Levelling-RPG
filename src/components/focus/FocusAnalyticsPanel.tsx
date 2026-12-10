import React, { useMemo, useState } from 'react';
import {
  FocusCommandData,
  FocusCommandSettings,
  FocusRunningAggregates,
  FocusSessionRecord
} from '../../types';
import {
  DailyFocusAnalytics,
  FocusPeriodBucket,
  FocusProgressRange,
  WeeklyFocusAnalytics,
  computeFocusRangeAnalytics,
  createDefaultFocusCommandData,
  formatDurationCompact,
  formatDurationHuman
} from '../../data/focusCommandData';
import { Award, BarChart3, Flame, Layers, Target } from 'lucide-react';

interface FocusAnalyticsPanelProps {
  daily: DailyFocusAnalytics;
  weekly: WeeklyFocusAnalytics;
  onOpenSettings: () => void;
  focusData?: FocusCommandData;
  sessions?: FocusSessionRecord[];
  settings?: FocusCommandSettings;
  aggregates?: FocusRunningAggregates | null;
}

const RANGE_TABS: { id: FocusProgressRange; label: string }[] = [
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
  { id: 'lifetime', label: 'Lifetime' }
];

const SEGMENT_TONES = ['#DC2626', '#FAFAFA', '#A1A1AA', '#71717A', '#52525B', '#383844'];

export const FocusAnalyticsPanel: React.FC<FocusAnalyticsPanelProps> = ({
  daily,
  weekly,
  onOpenSettings,
  focusData,
  sessions,
  settings,
  aggregates
}) => {
  const [range, setRange] = useState<FocusProgressRange>('week');
  const [selectedBucketId, setSelectedBucketId] = useState<string | null>(null);

  const effectiveSessions = focusData?.sessions ?? sessions ?? [];
  const effectiveSettings = focusData?.settings ?? settings ?? createDefaultFocusCommandData().settings;
  const effectiveAggregates = focusData?.aggregates ?? aggregates ?? null;

  const rangeAnalytics = useMemo(
    () =>
      computeFocusRangeAnalytics(
        effectiveSessions,
        effectiveSettings,
        range,
        daily.todayDate,
        effectiveAggregates
      ),
    [effectiveSessions, effectiveSettings, range, daily.todayDate, effectiveAggregates]
  );

  // Use Week range buckets when focusData/sessions exist; fallback cleanly to weekly prop for standalone tests
  const weekBuckets: FocusPeriodBucket[] = useMemo(() => {
    if (effectiveSessions.length > 0 || effectiveAggregates) {
      return range === 'week'
        ? rangeAnalytics.buckets
        : computeFocusRangeAnalytics(
            effectiveSessions,
            effectiveSettings,
            'week',
            daily.todayDate,
            effectiveAggregates
          ).buckets;
    }
    return weekly.dailyDistribution.map((d) => ({
      id: d.date,
      label: d.dayLabel,
      fullLabel: `${d.dayLabel} · ${d.date}`,
      startDate: d.date,
      endDate: d.date,
      focusedSeconds: d.focusedMinutes * 60,
      focusedMinutes: d.focusedMinutes,
      completedSeconds: d.focusedMinutes * 60,
      interruptedSeconds: 0,
      completedSessions: d.sessionsCount,
      interruptedSessions: 0,
      topActivityTitle: null
    }));
  }, [effectiveSessions, effectiveAggregates, effectiveSettings, range, rangeAnalytics.buckets, daily.todayDate, weekly.dailyDistribution]);

  const activeBuckets = range === 'week' ? weekBuckets : rangeAnalytics.buckets;
  const selectedBucket = useMemo(
    () => activeBuckets.find((b) => b.id === selectedBucketId) || null,
    [activeBuckets, selectedBucketId]
  );

  const maxBucketMinutes = Math.max(
    30,
    ...activeBuckets.map((b) => b.focusedMinutes)
  );

  const topShareActivities = useMemo(() => {
    const list = rangeAnalytics.activityBreakdown;
    if (list.length <= 5) return list;
    const head = list.slice(0, 5);
    const tail = list.slice(5);
    const otherSeconds = tail.reduce((acc, item) => acc + item.totalSeconds, 0);
    const otherMinutes = Math.round(otherSeconds / 60);
    const totalSeconds = Math.max(1, rangeAnalytics.totalSeconds);
    return [
      ...head,
      {
        activityKey: '__other__',
        title: `Other (${tail.length} more)`,
        category: 'Mixed',
        totalSeconds: otherSeconds,
        totalMinutes: otherMinutes,
        sharePercent: Math.max(1, Math.round((otherSeconds / totalSeconds) * 100))
      }
    ];
  }, [rangeAnalytics.activityBreakdown, rangeAnalytics.totalSeconds]);

  const rangeHeading =
    range === 'week'
      ? 'Weekly Progress (7 Days)'
      : range === 'month'
        ? 'Monthly Progress (30 Days)'
        : range === 'year'
          ? 'Yearly Progress (12 Months)'
          : 'Lifetime Progress';

  const handleRangeChange = (next: FocusProgressRange) => {
    setRange(next);
    setSelectedBucketId(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Daily Progress */}
      <section
        aria-label="Daily Focus Progress"
        className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-[#DC2626]" />
            <h3 className="text-sm font-semibold text-[#FAFAFA]">Daily Progress</h3>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="text-[11px] font-mono text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer whitespace-nowrap"
          >
            Target: {formatDurationHuman(daily.dailyTargetMinutes)}
          </button>
        </div>

        {/* Daily KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
            <span className="block text-[10px] font-mono text-[#71717A]">Focused Today</span>
            <span className="block font-display text-xl text-[#FAFAFA] tabular-nums mt-1">
              {daily.totalFocusedMinutes}m
            </span>
          </div>

          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
            <span className="block text-[10px] font-mono text-[#71717A]">Completed</span>
            <span className="block font-display text-xl text-[#FAFAFA] tabular-nums mt-1">
              {daily.completedSessions}
            </span>
          </div>

          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
            <span className="block text-[10px] font-mono text-[#71717A]">Remaining</span>
            <span className="block font-display text-xl text-[#FAFAFA] tabular-nums mt-1">
              {daily.remainingMinutes}m
            </span>
          </div>

          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
            <span className="block text-[10px] font-mono text-[#71717A] flex items-center gap-1">
              <Flame className="w-3 h-3 text-[#DC2626]" />
              Focus Streak
            </span>
            <span className="block font-display text-xl text-[#FAFAFA] tabular-nums mt-1">
              {daily.focusStreakDays}d
            </span>
          </div>
        </div>

        {/* Daily Target Progress Visualization */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono tabular-nums">
            <span className="text-[#A1A1AA]">Daily Target Completion</span>
            <span className="text-[#FAFAFA] font-semibold">
              {daily.totalFocusedMinutes} / {daily.dailyTargetMinutes} min ({daily.progressPercent}%)
            </span>
          </div>
          <div className="w-full h-2 bg-[#0B0B0E] border border-[#24242C] overflow-hidden">
            <div
              className="h-full bg-[#DC2626] transition-all duration-300"
              style={{ width: `${daily.progressPercent}%` }}
            />
          </div>
          {daily.partialFocusedMinutes > 0 && (
            <p className="text-[11px] font-mono text-[#71717A] tabular-nums">
              Includes {daily.partialFocusedMinutes}m from {daily.interruptedSessions}{' '}
              {daily.interruptedSessions === 1 ? 'interrupted session' : 'interrupted sessions'} (not counted in completed sessions).
            </p>
          )}
        </div>
      </section>

      {/* Multi-Range & Lifetime Progress */}
      <section
        aria-label="Focus Progress Over Time"
        className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-4 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <BarChart3 className="w-4 h-4 text-[#DC2626] shrink-0" />
            <h3 className="text-sm font-semibold text-[#FAFAFA] truncate">{rangeHeading}</h3>
          </div>

          <div
            role="tablist"
            aria-label="Progress timeframe"
            className="flex items-center gap-1 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-0.5 shrink-0"
          >
            {RANGE_TABS.map((tab) => {
              const active = range === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleRangeChange(tab.id)}
                  className={`px-2 py-1 text-[10px] font-mono uppercase tracking-wider rounded-[2px] transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#FAFAFA] text-[#08080A] font-semibold'
                      : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Summary Header Line */}
        {range === 'week' ? (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-mono text-[#A1A1AA] tabular-nums">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-[#FAFAFA] font-semibold">{weekly.totalFocusedHours} hrs focused</span>
              <span aria-hidden="true">·</span>
              <span>{weekly.completedSessions} completed sessions</span>
              {weekly.hasPreviousWeekData && weekly.deltaMinutesVsPreviousWeek !== null ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      weekly.deltaMinutesVsPreviousWeek >= 0 ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'
                    }
                  >
                    {weekly.deltaMinutesVsPreviousWeek >= 0 ? '+' : ''}
                    {weekly.deltaMinutesVsPreviousWeek}m vs prior 7 days
                    {weekly.deltaPercentVsPreviousWeek !== null
                      ? ` (${weekly.deltaPercentVsPreviousWeek >= 0 ? '+' : ''}${weekly.deltaPercentVsPreviousWeek}%)`
                      : ''}
                  </span>
                </>
              ) : (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#71717A]">Prior-week comparison unlocks after 7+ days</span>
                </>
              )}
            </div>
            <span className="text-[11px] text-[#A1A1AA]">
              {weekly.totalFocusedHours}h / {(weekly.weeklyTargetMinutes / 60).toFixed(1)}h target
            </span>
          </div>
        ) : range === 'lifetime' ? (
          <div className="space-y-3">
            {/* Big Lifetime Total & Milestone Bar */}
            <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="block text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                    Lifetime Total Focused
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="font-display text-2xl sm:text-3xl text-[#FAFAFA] tabular-nums">
                      {formatDurationCompact(rangeAnalytics.totalSeconds)}
                    </span>
                    <span className="text-xs font-mono text-[#A1A1AA] tabular-nums">
                      ({rangeAnalytics.totalHours} hrs · {rangeAnalytics.activeDays}{' '}
                      {rangeAnalytics.activeDays === 1 ? 'active day' : 'active days'})
                    </span>
                  </div>
                </div>
                <div className="text-right font-mono text-[11px] tabular-nums">
                  <span className="inline-flex items-center gap-1 text-[#FAFAFA] font-semibold">
                    <Award className="w-3.5 h-3.5 text-[#DC2626]" />
                    Next Milestone: {rangeAnalytics.milestone.nextMilestoneHours}h
                  </span>
                  <span className="block text-[10px] text-[#71717A]">
                    {rangeAnalytics.milestone.remainingHours}h remaining
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="w-full h-2 bg-[#121216] border border-[#24242C] overflow-hidden">
                  <div
                    className="h-full bg-[#DC2626] transition-all duration-300"
                    style={{ width: `${rangeAnalytics.milestone.progressPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-[#71717A] tabular-nums">
                  <span>
                    {rangeAnalytics.milestone.currentMilestoneHours > 0
                      ? `Unlocked ${rangeAnalytics.milestone.currentMilestoneHours}h milestone`
                      : '0h start'}
                  </span>
                  <span>
                    {rangeAnalytics.milestone.progressPercent}% to {rangeAnalytics.milestone.nextMilestoneHours}h
                  </span>
                </div>
              </div>
            </div>

            {/* Lifetime Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
              <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-2.5">
                <span className="block text-[10px] text-[#71717A]">Best Day</span>
                <span className="block text-xs font-semibold text-[#FAFAFA] mt-0.5">
                  {rangeAnalytics.bestDay
                    ? `${formatDurationCompact(rangeAnalytics.bestDay.minutes * 60)} (${rangeAnalytics.bestDay.date})`
                    : '—'}
                </span>
              </div>
              <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-2.5">
                <span className="block text-[10px] text-[#71717A]">Best Week</span>
                <span className="block text-xs font-semibold text-[#FAFAFA] mt-0.5">
                  {rangeAnalytics.bestWeek
                    ? `${formatDurationCompact(rangeAnalytics.bestWeek.minutes * 60)} (${rangeAnalytics.bestWeek.startDate})`
                    : '—'}
                </span>
              </div>
              <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-2.5">
                <span className="block text-[10px] text-[#71717A]">Avg / Active Day</span>
                <span className="block text-xs font-semibold text-[#FAFAFA] mt-0.5">
                  {rangeAnalytics.activeDays > 0
                    ? formatDurationCompact(rangeAnalytics.averagePerActiveDayMinutes * 60)
                    : '0m'}
                </span>
              </div>
              <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-2.5">
                <span className="block text-[10px] text-[#71717A]">Longest Streak</span>
                <span className="block text-xs font-semibold text-[#FAFAFA] mt-0.5">
                  {rangeAnalytics.longestStreakDays}d
                </span>
              </div>
              <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-2.5 col-span-2">
                <span className="block text-[10px] text-[#71717A]">Total Sessions</span>
                <span className="block text-xs font-semibold text-[#FAFAFA] mt-0.5">
                  {rangeAnalytics.completedSessions} completed
                  {rangeAnalytics.interruptedSessions > 0 && (
                    <span className="text-[#A1A1AA] font-normal">
                      {' '}· {rangeAnalytics.interruptedSessions} interrupted ({formatDurationCompact(rangeAnalytics.interruptedSeconds)})
                    </span>
                  )}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-[#A1A1AA] tabular-nums">
            <span className="text-[#FAFAFA] font-semibold">
              {formatDurationCompact(rangeAnalytics.totalSeconds)} focused ({rangeAnalytics.totalHours}h)
            </span>
            <span aria-hidden="true">·</span>
            <span>{rangeAnalytics.completedSessions} completed</span>
            {rangeAnalytics.interruptedSessions > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#71717A]">{rangeAnalytics.interruptedSessions} interrupted</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{rangeAnalytics.activeDays} active days</span>
          </div>
        )}

        {/* Clickable Distribution Bar Chart */}
        <div className="pt-1 space-y-2">
          {activeBuckets.length === 0 ? (
            <div className="p-5 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] text-center space-y-1">
              <p className="text-xs text-[#A1A1AA]">No lifetime focus sessions recorded yet.</p>
              <p className="text-[11px] text-[#71717A]">
                Start your first focus block to unlock your timeline, milestones, and activity breakdown.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto pb-1">
              <div
                className={
                  activeBuckets.length <= 12
                    ? 'grid gap-1.5 items-end h-28'
                    : 'flex items-end gap-1 h-28 min-w-max'
                }
                style={
                  activeBuckets.length <= 12
                    ? { gridTemplateColumns: `repeat(${activeBuckets.length}, minmax(0, 1fr))` }
                    : undefined
                }
              >
                {activeBuckets.map((bucket) => {
                  const heightPct =
                    bucket.focusedMinutes > 0
                      ? Math.max(10, Math.round((bucket.focusedMinutes / maxBucketMinutes) * 100))
                      : 4;
                  const isTodayBucket =
                    bucket.startDate === daily.todayDate && bucket.endDate === daily.todayDate;
                  const isCurrentSelected = selectedBucket?.id === bucket.id;
                  const compactLabels = activeBuckets.length > 14;

                  return (
                    <button
                      key={bucket.id}
                      type="button"
                      aria-pressed={isCurrentSelected}
                      aria-label={`${bucket.fullLabel}: ${bucket.focusedMinutes} minutes focused`}
                      onClick={() =>
                        setSelectedBucketId((prev) => (prev === bucket.id ? null : bucket.id))
                      }
                      className={`flex flex-col items-center justify-end h-full gap-1 cursor-pointer group focus:outline-none ${
                        compactLabels ? 'w-5 sm:w-6 shrink-0' : 'w-full min-w-0'
                      }`}
                    >
                      {!compactLabels && (
                        <span className="text-[10px] font-mono text-[#71717A] tabular-nums truncate max-w-full">
                          {bucket.focusedMinutes > 0 ? `${bucket.focusedMinutes}m` : '0'}
                        </span>
                      )}
                      <div
                        className={`w-full flex-1 flex items-end bg-[#0B0B0E] border transition-colors ${
                          isCurrentSelected
                            ? 'border-[#DC2626]'
                            : 'border-[#24242C]/60 group-hover:border-[#383844]'
                        }`}
                      >
                        <div
                          className={`w-full transition-all duration-300 ${
                            bucket.focusedMinutes === 0
                              ? 'bg-[#24242C]/50'
                              : isTodayBucket || isCurrentSelected
                                ? 'bg-[#DC2626]'
                                : 'bg-[#FAFAFA]'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span
                        className={`text-[9px] font-mono truncate max-w-full ${
                          isTodayBucket || isCurrentSelected
                            ? 'text-[#FAFAFA] font-semibold'
                            : 'text-[#71717A]'
                        }`}
                      >
                        {bucket.label || (compactLabels ? '' : '·')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Selected Period Breakdown Details */}
          {selectedBucket && (
            <div
              id="focus-selected-period-detail"
              className="bg-[#0B0B0E] border border-[#383844] rounded-[2px] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums"
            >
              <div className="space-y-0.5 min-w-0">
                <p className="text-[#FAFAFA] font-semibold truncate">{selectedBucket.fullLabel}</p>
                <p className="text-[11px] text-[#A1A1AA]">
                  {formatDurationCompact(selectedBucket.focusedSeconds)} total ·{' '}
                  {selectedBucket.completedSessions} completed
                  {selectedBucket.interruptedSessions > 0
                    ? ` · ${selectedBucket.interruptedSessions} interrupted (${formatDurationCompact(selectedBucket.interruptedSeconds)})`
                    : ''}
                </p>
              </div>
              {selectedBucket.topActivityTitle && (
                <span className="text-[11px] text-[#A1A1AA] truncate max-w-[220px]">
                  Top: <span className="text-[#FAFAFA]">{selectedBucket.topActivityTitle}</span>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Bottom Section: Lifetime by activity bar OR Top Categories (Week/Month/Year) */}
        {range === 'lifetime' ? (
          <div className="border-t border-[#24242C] pt-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#71717A]">
                <Layers className="w-3.5 h-3.5 text-[#DC2626]" />
                Lifetime by activity
              </span>
              {rangeAnalytics.firstSessionDate && (
                <span className="text-[10px] font-mono text-[#71717A] tabular-nums">
                  Since {rangeAnalytics.firstSessionDate}
                </span>
              )}
            </div>

            {topShareActivities.length === 0 ? (
              <p className="text-xs text-[#71717A]">
                Your activity distribution appears here once you log your first session.
              </p>
            ) : (
              <>
                {/* Segmented Share Bar */}
                <div className="w-full h-2.5 bg-[#0B0B0E] border border-[#24242C] flex overflow-hidden">
                  {topShareActivities.map((item, idx) => (
                    <div
                      key={item.activityKey}
                      title={`${item.title}: ${formatDurationCompact(item.totalSeconds)} (${item.sharePercent}%)`}
                      style={{
                        width: `${Math.max(2, item.sharePercent)}%`,
                        backgroundColor: SEGMENT_TONES[idx % SEGMENT_TONES.length]
                      }}
                    />
                  ))}
                </div>

                {/* Activity Share Legend */}
                <div className="space-y-1.5">
                  {topShareActivities.map((item, idx) => (
                    <div
                      key={item.activityKey}
                      className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2 h-2 shrink-0"
                          style={{ backgroundColor: SEGMENT_TONES[idx % SEGMENT_TONES.length] }}
                          aria-hidden="true"
                        />
                        <span className="text-[#FAFAFA] truncate">{item.title}</span>
                      </div>
                      <span className="text-[#A1A1AA] shrink-0">
                        {formatDurationCompact(item.totalSeconds)} · {item.sharePercent}%
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="border-t border-[#24242C] pt-3 space-y-2">
            <span className="block text-[11px] font-mono text-[#71717A]">
              {range === 'week'
                ? 'Top Focus Categories (Last 7 Days)'
                : range === 'month'
                  ? 'Top Activities (Last 30 Days)'
                  : 'Top Activities (Last 12 Months)'}
            </span>
            {range === 'week' ? (
              weekly.topCategories.length === 0 ? (
                <p className="text-xs text-[#71717A]">
                  Complete focus sessions to reveal your real category distribution.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {weekly.topCategories.slice(0, 4).map((cat) => (
                    <div key={cat.category} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                        <span className="text-[#FAFAFA] truncate">{cat.category}</span>
                        <span className="text-[#A1A1AA]">
                          {formatDurationHuman(cat.focusedMinutes)} · {cat.sharePercent}%
                        </span>
                      </div>
                      <div className="w-full h-1 bg-[#0B0B0E]">
                        <div
                          className="h-full bg-[#FAFAFA]"
                          style={{ width: `${Math.max(4, cat.sharePercent)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : topShareActivities.length === 0 ? (
              <p className="text-xs text-[#71717A]">
                No sessions recorded in this period yet.
              </p>
            ) : (
              <div className="space-y-1.5">
                {topShareActivities.slice(0, 4).map((item) => (
                  <div key={item.activityKey} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="text-[#FAFAFA] truncate">{item.title}</span>
                      <span className="text-[#A1A1AA]">
                        {formatDurationCompact(item.totalSeconds)} · {item.sharePercent}%
                      </span>
                    </div>
                    <div className="w-full h-1 bg-[#0B0B0E]">
                      <div
                        className="h-full bg-[#FAFAFA]"
                        style={{ width: `${Math.max(4, item.sharePercent)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
