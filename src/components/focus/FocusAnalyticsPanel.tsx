import React from 'react';
import {
  DailyFocusAnalytics,
  WeeklyFocusAnalytics,
  formatDurationHuman
} from '../../data/focusCommandData';
import { BarChart3, Flame, Target } from 'lucide-react';

interface FocusAnalyticsPanelProps {
  daily: DailyFocusAnalytics;
  weekly: WeeklyFocusAnalytics;
  onOpenSettings: () => void;
}

export const FocusAnalyticsPanel: React.FC<FocusAnalyticsPanelProps> = ({
  daily,
  weekly,
  onOpenSettings
}) => {
  const maxDayMinutes = Math.max(
    30,
    ...weekly.dailyDistribution.map((d) => d.focusedMinutes)
  );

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

      {/* Weekly Progress */}
      <section
        aria-label="Weekly Focus Progress"
        className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#DC2626]" />
            <h3 className="text-sm font-semibold text-[#FAFAFA]">Weekly Progress (7 Days)</h3>
          </div>
          <span className="text-[11px] font-mono text-[#A1A1AA] tabular-nums">
            {weekly.totalFocusedHours}h / {(weekly.weeklyTargetMinutes / 60).toFixed(1)}h target
          </span>
        </div>

        {/* Summary Line */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-[#A1A1AA] tabular-nums">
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

        {/* 7-Day Distribution Bar Chart */}
        <div className="pt-2">
          <div className="grid grid-cols-7 gap-2 items-end h-28">
            {weekly.dailyDistribution.map((bucket) => {
              const heightPct =
                bucket.focusedMinutes > 0
                  ? Math.max(10, Math.round((bucket.focusedMinutes / maxDayMinutes) * 100))
                  : 4;
              const isToday = bucket.date === daily.todayDate;
              return (
                <div
                  key={bucket.date}
                  className="flex flex-col items-center justify-end h-full gap-1.5"
                >
                  <span className="text-[10px] font-mono text-[#71717A] tabular-nums">
                    {bucket.focusedMinutes > 0 ? `${bucket.focusedMinutes}m` : '0'}
                  </span>
                  <div className="w-full flex-1 flex items-end bg-[#0B0B0E] border border-[#24242C]/60">
                    <div
                      className={`w-full transition-all duration-300 ${
                        bucket.focusedMinutes === 0
                          ? 'bg-[#24242C]/50'
                          : isToday
                            ? 'bg-[#DC2626]'
                            : 'bg-[#FAFAFA]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    className={`text-[10px] font-mono ${
                      isToday ? 'text-[#FAFAFA] font-semibold' : 'text-[#71717A]'
                    }`}
                  >
                    {bucket.dayLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Most Productive Categories */}
        <div className="border-t border-[#24242C] pt-3 space-y-2">
          <span className="block text-[11px] font-mono text-[#71717A]">
            Top Focus Categories (Last 7 Days)
          </span>
          {weekly.topCategories.length === 0 ? (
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
          )}
        </div>
      </section>
    </div>
  );
};
