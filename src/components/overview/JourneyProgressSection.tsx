import React, { useEffect, useState } from 'react';
import {
  DashboardProgressCategory
} from '../../types';
import {
  GrowthDimensionSummary
} from '../../data/journeyData';
import {
  DailyActivityBucket,
  DailyJourneyDetail,
  JourneyEvidenceSummary,
  formatFocusDurationDetailed,
  formatFocusHoursCompact
} from '../../data/overviewJourneyData';
import {
  BarChart2,
  ChevronDown,
  ChevronRight,
  SlidersHorizontal,
  X
} from 'lucide-react';

export interface JourneyProgressSectionProps {
  evidence: JourneyEvidenceSummary;
  periodDays: 7 | 14;
  onChangePeriod: (days: 7 | 14) => void;
  visibleGrowthSummaries: GrowthDimensionSummary[];
  visibleCategoryIds: DashboardProgressCategory[];
  onToggleDashboardCategory: (catId: DashboardProgressCategory) => void;
  onNavigateAnalytics: () => void;
  onOpenGrowthJourney: () => void;
  onNavigateCategoryTab: (tab: string) => void;
  soundEnabled: boolean;
  onPlayClick: () => void;
  /** Optional initial selected date (YYYY-MM-DD) for testing or deep links */
  initialSelectedDate?: string | null;
}

const CATEGORY_LABELS: Record<DashboardProgressCategory, string> = {
  study: 'Study & Learning',
  fitness: 'Physical Training',
  faith: 'Faith & Devotion',
  business: 'Career & Craft',
  discipline: 'Daily Consistency',
  custom: 'Personal Ambitions'
};

export const JourneyProgressSection: React.FC<JourneyProgressSectionProps> = ({
  evidence,
  periodDays,
  onChangePeriod,
  visibleGrowthSummaries,
  visibleCategoryIds,
  onToggleDashboardCategory,
  onNavigateAnalytics,
  onOpenGrowthJourney,
  onNavigateCategoryTab,
  onPlayClick,
  initialSelectedDate = null
}) => {
  const [selectedDate, setSelectedDate] = useState<string | null>(initialSelectedDate);
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  const [showGrowthAreas, setShowGrowthAreas] = useState(false);
  const [showCustomizeCategories, setShowCustomizeCategories] = useState(false);

  // Keep selectedDate visible within the active 7-day or 14-day window; clear cleanly if out of range or future
  useEffect(() => {
    if (!selectedDate) return;
    const match = evidence.buckets.find((b) => b.date === selectedDate && !b.isFuture);
    if (!match) {
      setSelectedDate(null);
    }
  }, [evidence.buckets, selectedDate]);

  const selectedBucket: DailyActivityBucket | null = selectedDate
    ? evidence.buckets.find((b) => b.date === selectedDate && !b.isFuture) || null
    : null;

  const selectedDetail: DailyJourneyDetail | null =
    selectedBucket && !selectedBucket.isFuture
      ? evidence.detailsByDate?.[selectedBucket.date] || null
      : null;

  const previewBucket: DailyActivityBucket | null =
    selectedBucket ||
    (hoveredDate ? evidence.buckets.find((b) => b.date === hoveredDate && !b.isFuture) || null : null) ||
    evidence.buckets[evidence.buckets.length - 1] ||
    null;

  const handleSelectBar = (bucket: DailyActivityBucket) => {
    if (bucket.isFuture) return;
    onPlayClick();
    setSelectedDate((prev) => (prev === bucket.date ? null : bucket.date));
  };

  return (
    <section
      id="overview-journey-progress"
      aria-labelledby="journey-so-far-heading"
      className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 flex flex-col justify-between gap-5"
    >
      {/* Header & Period Controls */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em] block">
              Journey Progress
            </span>
            <h2
              id="journey-so-far-heading"
              className="font-display text-lg text-[#FAFAFA] tracking-tight"
            >
              Your Journey So Far
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Select activity period"
              className="inline-flex items-center bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-0.5"
            >
              {([7, 14] as const).map((days) => {
                const isSelected = periodDays === days;
                return (
                  <button
                    key={days}
                    id={`journey-period-${days}`}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      onPlayClick();
                      onChangePeriod(days);
                    }}
                    className={`px-2.5 py-1 text-[11px] font-mono rounded-[2px] cursor-pointer transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#DC2626] text-[#FAFAFA] font-semibold'
                        : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                    }`}
                  >
                    {days} Days
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Evidence Metrics — Clean Typographic Grid with Hairline Dividers (No Nested Cards) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-4 gap-x-5 py-4 border-y border-[#24242C] tabular-nums">
          <div className="space-y-1">
            <span className="text-[11px] font-mono text-[#71717A] block">
              Missions Completed
            </span>
            <span className="font-display text-xl sm:text-2xl text-[#FAFAFA] block">
              {evidence.totalCompletedMissions.toLocaleString()}
            </span>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-mono text-[#71717A] block">
              Active Days
            </span>
            <span className="font-display text-xl sm:text-2xl text-[#FAFAFA] block">
              {evidence.activeDaysTotal.toLocaleString()}
            </span>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-mono text-[#71717A] block">
              Milestones
            </span>
            <span className="font-display text-xl sm:text-2xl text-[#FAFAFA] block">
              {evidence.completedMilestonesCount.toLocaleString()}
            </span>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-mono text-[#71717A] block">
              {evidence.totalFocusMinutes > 0 ? 'Focus Hours' : 'Recent Rhythm'}
            </span>
            <span className="font-display text-xl sm:text-2xl text-[#FAFAFA] block">
              {evidence.totalFocusMinutes > 0
                ? `${evidence.totalFocusHours}h`
                : `${evidence.activeDaysInPeriod}/${periodDays}d`}
            </span>
          </div>
        </div>

        {/* Daily Activity Visualization */}
        {!evidence.hasAnyHistory ? (
          <div className="py-6 px-4 bg-[#0B0B0E] border border-dashed border-[#24242C] rounded-[2px] text-center space-y-2">
            <p className="text-sm text-[#FAFAFA] font-medium">
              Your progress record starts here.
            </p>
            <p className="text-xs text-[#A1A1AA] max-w-md mx-auto leading-relaxed">
              Complete a daily commitment, finish a focus session, or log real activity to watch your {periodDays}-day rhythm take shape honestly.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-[#A1A1AA] tabular-nums">
                <span className="font-medium text-[#FAFAFA]">
                  Last {periodDays} Days
                </span>
                <span className="text-[#383844]" aria-hidden="true">·</span>
                <span>{evidence.trendLabel}</span>
                {evidence.xpInPeriod > 0 && (
                  <>
                    <span className="text-[#383844]" aria-hidden="true">·</span>
                    <span className="font-mono text-[#FAFAFA]">
                      +{evidence.xpInPeriod.toLocaleString()} XP
                    </span>
                  </>
                )}
              </div>

              {previewBucket && (
                <div className="text-[11px] font-mono text-[#A1A1AA] tabular-nums">
                  <span className={selectedBucket ? 'text-[#DC2626] font-semibold' : 'text-[#FAFAFA]'}>
                    {previewBucket.shortDate}
                  </span>
                  {previewBucket.hasActivity ? (
                    <>
                      <span className="text-[#383844] mx-1.5">·</span>
                      <span>
                        {previewBucket.missionsCompleted > 0
                          ? `${previewBucket.missionsCompleted} ${previewBucket.missionsCompleted === 1 ? 'mission' : 'missions'}`
                          : previewBucket.focusMinutes > 0
                            ? `${formatFocusHoursCompact(previewBucket.focusMinutes)} focus`
                            : 'Activity logged'}
                      </span>
                      {previewBucket.xp > 0 && (
                        <>
                          <span className="text-[#383844] mx-1.5">·</span>
                          <span className="text-[#DC2626]">+{previewBucket.xp} XP</span>
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="text-[#383844] mx-1.5">·</span>
                      <span className="text-[#71717A]">
                        {previewBucket.dayMode === 'rest' ? 'Rest day' : 'Quiet day'}
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Interactive Bar Visualization (Mobile-tappable 7d & 14d views) */}
            <div className={periodDays === 14 ? 'overflow-x-auto pb-1 -mx-1 px-1' : ''}>
              <div
                id="journey-activity-bars"
                role="list"
                aria-label={`Daily activity over the last ${periodDays} days`}
                className={`grid gap-1.5 sm:gap-2 items-end pt-2 ${
                  periodDays === 14 ? 'min-w-[448px] sm:min-w-0' : ''
                }`}
                style={{
                  gridTemplateColumns: `repeat(${evidence.buckets.length}, minmax(0, 1fr))`
                }}
              >
                {evidence.buckets.map((bucket) => {
                  const isSelected = selectedBucket?.date === bucket.date;
                  const isFuture = Boolean(bucket.isFuture);
                  const isRestDay = bucket.dayMode === 'rest';
                  const barHeight = bucket.hasActivity ? `${bucket.intensityPercent}%` : '6px';

                  const showTodayRedDefault = bucket.isToday && !selectedBucket && bucket.hasActivity;

                  const barFillClass = isSelected
                    ? 'bg-[#DC2626]'
                    : bucket.hasActivity
                      ? showTodayRedDefault
                        ? 'bg-[#DC2626]'
                        : 'bg-[#A1A1AA] group-hover:bg-[#FAFAFA]'
                      : isRestDay
                        ? 'bg-[#383844]'
                        : 'bg-[#24242C] group-hover:bg-[#383844]';

                  return (
                    <button
                      key={bucket.date}
                      id={`journey-bar-${bucket.date}`}
                      type="button"
                      role="listitem"
                      disabled={isFuture}
                      data-date={bucket.date}
                      data-selected={isSelected ? 'true' : 'false'}
                      aria-pressed={isSelected}
                      aria-expanded={isSelected}
                      aria-controls={isSelected ? 'daily-journey-detail-panel' : undefined}
                      onMouseEnter={() => {
                        if (!isFuture) setHoveredDate(bucket.date);
                      }}
                      onMouseLeave={() => setHoveredDate(null)}
                      onClick={() => handleSelectBar(bucket)}
                      aria-label={`${bucket.shortDate}${bucket.isToday ? ' (Today)' : ''}: ${
                        isFuture
                          ? 'Future date'
                          : bucket.hasActivity
                            ? `${bucket.missionsCompleted} missions, ${bucket.xp} XP, ${bucket.focusMinutes} minutes focus`
                            : isRestDay
                              ? 'Rest day'
                              : 'No recorded activity'
                      }`}
                      className={`group flex flex-col items-center gap-1.5 min-h-[44px] touch-manipulation focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#DC2626] rounded-[2px] ${
                        isFuture ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
                      }`}
                    >
                      <div
                        className={`w-full h-24 sm:h-28 bg-[#0B0B0E] border rounded-[2px] p-1 flex items-end justify-center transition-colors ${
                          isSelected
                            ? 'border-[#DC2626]'
                            : bucket.isToday && !selectedBucket
                              ? 'border-[#383844] group-hover:border-[#DC2626]'
                              : 'border-[#24242C] group-hover:border-[#383844]'
                        }`}
                      >
                        <div
                          className={`w-full rounded-[1px] transition-all duration-200 ${barFillClass}`}
                          style={{ height: barHeight }}
                        />
                      </div>
                      <span
                        className={`text-[10px] font-mono tabular-nums truncate max-w-full transition-colors ${
                          isSelected
                            ? 'text-[#DC2626] font-semibold'
                            : bucket.isToday
                              ? 'text-[#FAFAFA] font-semibold'
                              : 'text-[#71717A] group-hover:text-[#A1A1AA]'
                        }`}
                      >
                        {periodDays === 7 ? bucket.dayLabel : bucket.date.slice(8)}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`h-[2px] w-4 rounded-[1px] transition-opacity duration-150 ${
                          isSelected ? 'bg-[#DC2626] opacity-100' : 'opacity-0'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Inline Daily Journey Record Detail Panel (Reveals smoothly below chart on bar selection) */}
            {selectedDetail && (
              <div
                id="daily-journey-detail-panel"
                key={selectedDetail.date}
                role="region"
                aria-label={`Daily Journey Record for ${selectedDetail.fullDateLabel}`}
                className="animate-quest-reveal bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4 sm:p-5 space-y-4"
              >
                {/* Record Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <span className="text-[11px] font-mono text-[#DC2626] uppercase tracking-[0.14em] font-semibold block">
                      DAILY JOURNEY RECORD
                    </span>
                    <h3
                      id="daily-journey-detail-date"
                      className="font-display text-base sm:text-lg text-[#FAFAFA] tracking-tight leading-snug"
                    >
                      {selectedDetail.fullDateLabel}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono text-[#A1A1AA]">
                      <span
                        id="daily-journey-detail-status"
                        className={
                          selectedDetail.dayType === 'active'
                            ? 'text-[#FAFAFA]'
                            : selectedDetail.dayType === 'rest'
                              ? 'text-[#A1A1AA]'
                              : 'text-[#71717A]'
                        }
                      >
                        {selectedDetail.statusLabel}
                      </span>
                      {selectedDetail.isToday && (
                        <>
                          <span className="text-[#383844]" aria-hidden="true">·</span>
                          <span className="text-[#DC2626]">Today</span>
                        </>
                      )}
                      {selectedDetail.streakLabel && (
                        <>
                          <span className="text-[#383844]" aria-hidden="true">·</span>
                          <span>{selectedDetail.streakLabel}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    id="daily-journey-detail-close"
                    type="button"
                    onClick={() => {
                      onPlayClick();
                      setSelectedDate(null);
                    }}
                    aria-label="Close daily journey record"
                    className="min-h-[36px] px-2.5 py-1.5 bg-[#121216] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] text-[11px] font-mono rounded-[2px] inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Close</span>
                  </button>
                </div>

                {/* Day Type Explanation (Quiet / Rest / Difficult / Paused or custom note) */}
                {(selectedDetail.dayType !== 'active' || selectedDetail.dayNote) && (
                  <p
                    id="daily-journey-detail-summary"
                    className="text-xs text-[#A1A1AA] leading-relaxed"
                  >
                    {selectedDetail.statusDescription}
                    {selectedDetail.dayNote ? ` — "${selectedDetail.dayNote}"` : ''}
                  </p>
                )}

                {/* Date-Specific Statistics Grid — Hairline Separated, Strictly Tabular, Zero Fabricated Values */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-3.5 py-3.5 border-y border-[#24242C] tabular-nums">
                  <div className="space-y-0.5">
                    <span className="text-[11px] font-mono text-[#71717A] block">
                      Missions
                    </span>
                    <span
                      id="daily-detail-missions"
                      className="text-sm font-mono font-semibold text-[#FAFAFA] block"
                    >
                      {selectedDetail.totalMissions !== null
                        ? `${selectedDetail.missionsCompleted} / ${selectedDetail.totalMissions}`
                        : selectedDetail.missionsCompleted > 0
                          ? `${selectedDetail.missionsCompleted} completed`
                          : 'No record available'}
                    </span>
                    {selectedDetail.totalMissions === null && selectedDetail.missionsCompleted > 0 && (
                      <span className="text-[10px] font-mono text-[#71717A] block">
                        Total: No record available
                      </span>
                    )}
                  </div>

                  <div className="space-y-0.5">
                    <span className="text-[11px] font-mono text-[#71717A] block">
                      Focus
                    </span>
                    <span
                      id="daily-detail-focus"
                      className="text-sm font-mono font-semibold text-[#FAFAFA] block"
                    >
                      {selectedDetail.hasFocusRecord
                        ? formatFocusDurationDetailed(selectedDetail.focusMinutes)
                        : 'No record available'}
                    </span>
                    {selectedDetail.hasFocusRecord && (
                      <span className="text-[10px] font-mono text-[#A1A1AA] block">
                        {selectedDetail.completedFocusSessions}{' '}
                        {selectedDetail.completedFocusSessions === 1 ? 'session' : 'sessions'}
                        {selectedDetail.interruptedFocusSessions > 0
                          ? ` · ${selectedDetail.interruptedFocusSessions} partial`
                          : ''}
                      </span>
                    )}
                  </div>

                  <div className="space-y-0.5">
                    <span className="text-[11px] font-mono text-[#71717A] block">
                      XP Earned
                    </span>
                    <span
                      id="daily-detail-xp"
                      className={`text-sm font-mono font-semibold block ${
                        selectedDetail.hasXpRecord ? 'text-[#FAFAFA]' : 'text-[#71717A]'
                      }`}
                    >
                      {selectedDetail.hasXpRecord
                        ? `+${selectedDetail.xpEarned.toLocaleString()} XP`
                        : 'No record available'}
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    <span className="text-[11px] font-mono text-[#71717A] block">
                      Coins Earned
                    </span>
                    <span
                      id="daily-detail-coins"
                      className={`text-sm font-mono font-semibold block ${
                        selectedDetail.coinsEarned !== null ? 'text-[#FAFAFA]' : 'text-[#71717A]'
                      }`}
                    >
                      {selectedDetail.coinsEarned !== null
                        ? `+${selectedDetail.coinsEarned.toLocaleString()} CR`
                        : 'No record available'}
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    <span className="text-[11px] font-mono text-[#71717A] block">
                      Milestones
                    </span>
                    <span
                      id="daily-detail-milestones"
                      className={`text-sm font-mono font-semibold block ${
                        selectedDetail.milestonesCount > 0 ? 'text-[#FAFAFA]' : 'text-[#71717A]'
                      }`}
                    >
                      {selectedDetail.milestonesCount > 0
                        ? `${selectedDetail.milestonesCount} achieved`
                        : 'No record available'}
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    <span className="text-[11px] font-mono text-[#71717A] block">
                      Active Streak
                    </span>
                    <span
                      id="daily-detail-streak"
                      className={`text-sm font-mono font-semibold block ${
                        selectedDetail.streakLabel ? 'text-[#FAFAFA]' : 'text-[#71717A]'
                      }`}
                    >
                      {selectedDetail.streakLabel || 'No record available'}
                    </span>
                  </div>
                </div>

                {/* Chronological Daily Activity Timeline */}
                <div id="daily-journey-timeline" className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.12em]">
                      Daily Activity Timeline
                    </span>
                    {selectedDetail.timeline.length > 0 && (
                      <span className="text-[11px] font-mono text-[#A1A1AA] tabular-nums">
                        {selectedDetail.timeline.length}{' '}
                        {selectedDetail.timeline.length === 1 ? 'entry' : 'entries'}
                      </span>
                    )}
                  </div>

                  {selectedDetail.timeline.length === 0 ? (
                    <p
                      id="daily-journey-timeline-empty"
                      className="text-xs text-[#71717A] py-2 leading-relaxed"
                    >
                      {selectedDetail.dayType === 'rest'
                        ? 'No activity entries were recorded on this rest day.'
                        : 'No qualifying activity was recorded on this date.'}
                    </p>
                  ) : (
                    <ol className="divide-y divide-[#24242C]">
                      {selectedDetail.timeline.map((event) => (
                        <li
                          key={event.id}
                          className="py-2.5 first:pt-1 last:pb-0 flex items-start justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <span
                                className={`text-[11px] font-mono shrink-0 ${
                                  event.type === 'milestone' || event.type === 'achievement'
                                    ? 'text-[#DC2626]'
                                    : 'text-[#71717A]'
                                }`}
                              >
                                {event.typeLabel}
                              </span>
                              <span className="text-[#383844]" aria-hidden="true">—</span>
                              <span className="font-medium text-[#FAFAFA] break-words">
                                {event.title}
                              </span>
                            </div>
                            {event.detail && (
                              <p className="text-[11px] font-mono text-[#A1A1AA] tabular-nums">
                                {event.detail}
                              </p>
                            )}
                          </div>

                          <span className="text-[11px] font-mono text-[#71717A] tabular-nums shrink-0 whitespace-nowrap pt-0.5">
                            {event.timeLabel || 'Recorded'}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            )}

            <p className="text-[11px] text-[#71717A] leading-relaxed">
              {selectedDetail
                ? 'Click the selected bar again or press Close to collapse this daily record.'
                : 'Select any day bar to inspect its recorded missions, focus sessions, and timeline — only real completed work is charted here.'}
            </p>
          </div>
        )}

        {/* Collapsible Domain Growth Breakdown (Preserves Existing Customizable Progress Areas) */}
        <div className="pt-3 border-t border-[#24242C] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onPlayClick();
                setShowGrowthAreas((prev) => !prev);
              }}
              aria-expanded={showGrowthAreas}
              className="text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                  showGrowthAreas ? 'rotate-180 text-[#FAFAFA]' : ''
                }`}
              />
              <span>
                {showGrowthAreas ? 'Hide Growth Areas' : `Growth Across ${visibleGrowthSummaries.length} Life Areas`}
              </span>
            </button>

            {showGrowthAreas && (
              <button
                type="button"
                onClick={() => {
                  onPlayClick();
                  setShowCustomizeCategories((prev) => !prev);
                }}
                className="text-[11px] font-mono text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1 cursor-pointer transition-colors"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>{showCustomizeCategories ? 'Done' : 'Customize'}</span>
              </button>
            )}
          </div>

          {showGrowthAreas && (
            <div className="space-y-3 animate-quest-reveal">
              {showCustomizeCategories && (
                <div className="p-3 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] flex flex-wrap gap-1.5">
                  {(Object.keys(CATEGORY_LABELS) as DashboardProgressCategory[]).map((catId) => {
                    const isSelected = visibleCategoryIds.includes(catId);
                    return (
                      <button
                        key={catId}
                        type="button"
                        onClick={() => onToggleDashboardCategory(catId)}
                        className={`px-2.5 py-1 text-[11px] font-mono rounded-[2px] border cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA] font-semibold'
                            : 'bg-[#121216] border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA]'
                        }`}
                      >
                        {CATEGORY_LABELS[catId]}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="divide-y divide-[#24242C] border-t border-[#24242C]">
                {visibleGrowthSummaries.map((metric) => (
                  <div
                    key={metric.id}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-[#FAFAFA]">{metric.title}</span>
                        <span className="text-[#383844]" aria-hidden="true">·</span>
                        <span className="text-[11px] font-mono text-[#A1A1AA] tabular-nums">
                          {metric.hasData ? metric.currentLabel : metric.deltaLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#71717A] leading-relaxed">
                        {metric.evidenceSummary}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigateCategoryTab(metric.actionTab)}
                      className="text-[11px] font-mono text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1 cursor-pointer transition-colors shrink-0 self-start sm:self-center whitespace-nowrap"
                    >
                      <span>{metric.actionLabel}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer Navigation Links */}
      <div className="pt-3 border-t border-[#24242C] flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            onPlayClick();
            onNavigateAnalytics();
          }}
          className="text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
        >
          <BarChart2 className="w-3.5 h-3.5 text-[#DC2626]" />
          <span>Explore Analytics</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            onPlayClick();
            onOpenGrowthJourney();
          }}
          className="text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
        >
          <span>Full Growth Chronicle</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </section>
  );
};
