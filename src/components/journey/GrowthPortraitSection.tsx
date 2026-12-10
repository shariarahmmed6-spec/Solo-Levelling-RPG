import React from 'react';
import { AppState, DashboardProgressCategory, PersonalJourneyData } from '../../types';
import { GrowthPortraitDimension } from '../../data/livingJourneyData';
import { GrowthDimensionSummary } from '../../data/journeyData';
import { computeJourneyFocusSummary } from '../../data/focusCommandData';
import {
  PROGRESSION_MILESTONES,
  calculateXpNeeded,
  getNextProgressionMilestone
} from '../../data/progressionData';
import { ArrowUpRight, Clock, Eye, EyeOff } from 'lucide-react';

interface GrowthPortraitSectionProps {
  state: AppState;
  journey: PersonalJourneyData;
  portraitDimensions: GrowthPortraitDimension[];
  dashboardComparisons: GrowthDimensionSummary[];
  onToggleDashboardCategory: (catId: DashboardProgressCategory) => void;
  onNavigateTab: (tab: string) => void;
  onSelectJourneyTab: (tab: 'reflections' | 'becoming') => void;
}

const GrowthArcGauge: React.FC<{ ratio: number; hasData: boolean }> = ({ ratio, hasData }) => {
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const clamped = hasData ? Math.max(8, Math.min(100, ratio)) : 0;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <svg
      width="44"
      height="44"
      viewBox="0 0 44 44"
      className="shrink-0"
      aria-hidden="true"
    >
      <circle
        cx="22"
        cy="22"
        r={radius}
        fill="none"
        stroke="currentColor"
        className="text-[#24242C]"
        strokeWidth="2.5"
      />
      {hasData && (
        <circle
          cx="22"
          cy="22"
          r={radius}
          fill="none"
          stroke="currentColor"
          className="text-[#DC2626]"
          strokeWidth="2.5"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="butt"
          transform="rotate(-90 22 22)"
        />
      )}
      <text
        x="22"
        y="25"
        textAnchor="middle"
        className="fill-[#FAFAFA] font-mono text-[10px]"
      >
        {hasData ? `${clamped}%` : '—'}
      </text>
    </svg>
  );
};

export const GrowthPortraitSection: React.FC<GrowthPortraitSectionProps> = ({
  state,
  journey,
  portraitDimensions,
  dashboardComparisons,
  onToggleDashboardCategory,
  onNavigateTab,
  onSelectJourneyTab
}) => {
  const focusSummary = computeJourneyFocusSummary(
    state.focusCommand?.sessions || [],
    state.focusCommand?.aggregates
  );
  const populatedCount = portraitDimensions.filter((d) => d.hasHistoricalData).length;

  return (
    <section
      id="journey-growth-portrait"
      aria-label="How I have grown"
      className="space-y-8 animate-journey-enter"
    >
      {/* Editorial Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#24242C]">
        <div className="space-y-1.5 max-w-2xl">
          <span className="font-mono text-[11px] text-[#71717A] block tabular-nums">
            Growth Portrait · {populatedCount} of {portraitDimensions.length} dimensions active
          </span>
          <h2 className="font-display text-xl sm:text-2xl text-[#FAFAFA] tracking-tight">
            How I&apos;ve Grown
          </h2>
          <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
            An honest portrait of how your habits, attention, and character are developing. Where history does not exist yet, ARISE shows your starting point clearly instead of pretending growth occurred.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('trackers')}
          className="min-h-[40px] px-4 py-2 rounded-[2px] border border-[#24242C] hover:border-[#383844] bg-[#121216] hover:bg-[#19191F] text-xs font-mono text-[#FAFAFA] cursor-pointer transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
        >
          <span>Open Activity Logs</span>
          <ArrowUpRight className="w-3.5 h-3.5 text-[#A1A1AA]" />
        </button>
      </div>

      {/* Editorial Growth Portrait List (Hairline-Divided Rows, Minimalist Arc Gauges & Sparkbars) */}
      <div className="bg-[#121216] border border-[#24242C] rounded-[2px] divide-y divide-[#24242C]">
        {portraitDimensions.map((dim) => {
          const maxPt = Math.max(1, ...dim.trendPoints.map((p) => p.value));
          return (
            <div
              key={dim.id}
              className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center"
            >
              {/* Left: Arc Indicator + Dimension Identity */}
              <div className="lg:col-span-4 flex items-start gap-4 min-w-0">
                <GrowthArcGauge ratio={dim.progressRatio} hasData={dim.hasHistoricalData} />
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base text-[#FAFAFA] tracking-tight">
                      {dim.title}
                    </h3>
                    {dim.statLevel !== undefined && (
                      <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                        Lv. {dim.statLevel}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#71717A]">{dim.subtitle}</p>
                  <p className="text-xs text-[#A1A1AA] leading-relaxed pt-0.5">
                    {dim.evidenceSummary}
                  </p>
                </div>
              </div>

              {/* Center: Starting Point -> Current Standing */}
              <div className="lg:col-span-4 grid grid-cols-2 gap-4 pt-3 lg:pt-0 border-t lg:border-t-0 lg:border-l border-[#24242C] lg:pl-5 font-mono">
                <div className="space-y-1">
                  <span className="text-[10px] text-[#71717A] block">Starting Point</span>
                  <span className="text-xs text-[#A1A1AA] block leading-snug">
                    {dim.startingState}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-[#71717A] block">Current Standing</span>
                  <span
                    className={`text-xs block leading-snug tabular-nums ${
                      dim.hasHistoricalData ? 'text-[#FAFAFA] font-semibold' : 'text-[#71717A]'
                    }`}
                  >
                    {dim.currentState}
                  </span>
                </div>
              </div>

              {/* Right: Real Historical Trajectory or Clear Starting State */}
              <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 lg:border-l border-[#24242C] lg:pl-5">
                {dim.trendPoints.length > 0 ? (
                  <div className="flex-1 min-w-[120px] space-y-1">
                    <div className="flex items-end gap-1 h-10">
                      {dim.trendPoints.map((pt, idx) => {
                        const pct = Math.max(14, Math.round((pt.value / maxPt) * 100));
                        const isLatest = idx === dim.trendPoints.length - 1;
                        return (
                          <div
                            key={`${dim.id}_pt_${idx}`}
                            title={`${pt.label}: ${pt.value}`}
                            className="flex-1 h-full flex items-end"
                          >
                            <div
                              className={`w-full rounded-[1px] ${
                                isLatest ? 'bg-[#DC2626]' : 'bg-[#383844]'
                              }`}
                              style={{ height: `${pct}%` }}
                            />
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex justify-between text-[10px] font-mono text-[#71717A] tabular-nums">
                      <span>{dim.trendPoints[0]?.label}</span>
                      <span>{dim.trendPoints[dim.trendPoints.length - 1]?.label}</span>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 text-[11px] font-mono text-[#71717A]">
                    Starting state — awaiting first record
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (dim.actionTab === 'reflections' || dim.actionTab === 'becoming') {
                      onSelectJourneyTab(dim.actionTab);
                    } else {
                      onNavigateTab(dim.actionTab);
                    }
                  }}
                  className="min-h-[36px] px-3 py-1.5 rounded-[2px] border border-[#24242C] hover:border-[#383844] bg-[#0B0B0E] hover:bg-[#19191F] text-[11px] font-mono text-[#FAFAFA] flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{dim.actionLabel}</span>
                  <ArrowUpRight className="w-3 h-3 text-[#A1A1AA]" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Overview Visibility Controls (Preserves Dashboard customization cleanly) */}
      <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-[#FAFAFA]">
              Overview Life Areas Display
            </h3>
            <p className="text-xs text-[#71717A]">
              Choose which recorded life areas appear inside your Overview Journey Progress breakdown.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {dashboardComparisons.map((cat) => {
            const visible = journey.dashboardPreferences.visibleCategories.includes(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onToggleDashboardCategory(cat.id)}
                aria-pressed={visible}
                className={`min-h-[36px] px-3 py-1.5 rounded-[2px] border font-mono text-[11px] flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  visible
                    ? 'bg-[#121216] border-[#383844] text-[#FAFAFA]'
                    : 'bg-[#08080A] border-[#24242C] text-[#71717A]'
                }`}
              >
                {visible ? <Eye className="w-3 h-3 text-[#DC2626]" /> : <EyeOff className="w-3 h-3" />}
                <span>{cat.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Progression Chronicle: Level History & Long-Term Milestones */}
      <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#24242C]">
          <div className="space-y-1">
            <span className="font-mono text-[11px] text-[#DC2626] font-semibold block">
              Progression Chronicle
            </span>
            <h3 className="font-display text-lg text-[#FAFAFA] tracking-tight">
              Level History &amp; Long-Term Milestones
            </h3>
            <p className="text-xs text-[#A1A1AA] max-w-2xl leading-relaxed">
              Levels are one quiet record of sustained discipline over months — never the only measure of your life. Every earned level advancement is archived below permanently.
            </p>
          </div>

          {state.character && (
            <div className="font-mono tabular-nums shrink-0 sm:text-right">
              <div className="text-[11px] text-[#71717A]">Current Standing</div>
              <div className="text-sm font-bold text-[#FAFAFA]">
                LVL {state.character.level} · {state.character.rank}
              </div>
              <div className="text-[11px] text-[#A1A1AA]">
                {state.character.xp.toLocaleString()} / {calculateXpNeeded(state.character.level).toLocaleString()} XP
              </div>
            </div>
          )}
        </div>

        {/* Prestige Milestone Horizon Track */}
        {state.character && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {PROGRESSION_MILESTONES.map((ms) => {
              const reached = state.character!.level >= ms.level;
              const nextMs = getNextProgressionMilestone(state.character!.level);
              const isNext = nextMs?.level === ms.level;
              return (
                <div
                  key={ms.level}
                  className={`p-3 rounded-[2px] border space-y-1 ${
                    reached
                      ? 'bg-[#0B0B0E] border-[#DC2626]'
                      : isNext
                        ? 'bg-[#0B0B0E] border-[#383844]'
                        : 'bg-[#08080A] border-[#24242C]'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] tabular-nums">
                    <span className={reached ? 'text-[#DC2626] font-semibold' : 'text-[#71717A]'}>
                      LV {ms.level}
                    </span>
                    <span className={reached ? 'text-[#FAFAFA]' : isNext ? 'text-[#A1A1AA]' : 'text-[#71717A]'}>
                      {reached ? 'Earned' : isNext ? 'Next' : 'Future'}
                    </span>
                  </div>
                  <div className={`text-xs font-medium leading-snug ${reached ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'}`}>
                    {ms.title}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Recorded Level-Up Events */}
        {journey.levelHistory && journey.levelHistory.length > 0 ? (
          <div className="divide-y divide-[#24242C] border-t border-[#24242C]">
            {journey.levelHistory.map((entry) => (
              <div
                key={entry.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
                    <span className="text-[#FAFAFA] font-semibold">{entry.date}</span>
                    <span className="text-[#383844]" aria-hidden="true">·</span>
                    <span className={entry.isMajorMilestone ? 'text-[#DC2626] font-semibold' : 'text-[#A1A1AA]'}>
                      LVL {entry.previousLevel} → LVL {entry.levelReached}
                    </span>
                    <span className="text-[#383844]" aria-hidden="true">·</span>
                    <span className="text-[#71717A]">{entry.rank}</span>
                    <span className="text-[#383844]" aria-hidden="true">·</span>
                    <span className="text-[#71717A]">
                      {Number(entry.xpMilestone ?? 0).toLocaleString()} XP Threshold
                    </span>
                  </div>

                  <div className="text-xs font-semibold text-[#FAFAFA]">
                    {entry.milestoneTitle
                      ? `${entry.milestoneTitle} — Level ${entry.levelReached}`
                      : `Advanced to Level ${entry.levelReached}`}
                  </div>

                  {entry.unlockedRewards && entry.unlockedRewards.length > 0 && (
                    <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                      {entry.unlockedRewards.join(' · ')}
                    </p>
                  )}

                  {entry.relevantAchievements && entry.relevantAchievements.length > 0 && (
                    <p className="text-[11px] font-mono text-[#DC2626]">
                      Achievements unlocked: {entry.relevantAchievements.join(', ')}
                    </p>
                  )}
                </div>

                {entry.isMajorMilestone && (
                  <span className="font-mono text-[11px] text-[#DC2626] font-semibold shrink-0">
                    Major Milestone
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="py-5 border-t border-dashed border-[#24242C] text-center space-y-1.5">
            <p className="text-xs font-medium text-[#FAFAFA]">
              Your level progression history will record here automatically.
            </p>
            <p className="text-xs text-[#71717A] max-w-md mx-auto">
              Each time sustained missions and logs carry you across an XP threshold, ARISE archives the level reached, date, and earned unlocks permanently.
            </p>
          </div>
        )}
      </div>

      {/* Verified Deep Work & Focused Effort Archive */}
      <div
        aria-label="Focused Effort Archive"
        className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#24242C]">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#DC2626] font-semibold">
              <Clock className="w-3.5 h-3.5" />
              <span>Focus Command Archive</span>
            </div>
            <h3 className="font-display text-lg text-[#FAFAFA] tracking-tight">
              Verified Deep Work &amp; Focused Effort
            </h3>
            <p className="text-xs text-[#A1A1AA] max-w-2xl leading-relaxed">
              Every completed and partial session from Focus Command builds a permanent record of real attention invested in studying, building, and personal growth.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('focus')}
            className="min-h-[38px] px-3.5 py-1.5 rounded-[2px] border border-[#24242C] hover:border-[#383844] bg-[#0B0B0E] hover:bg-[#19191F] text-xs font-mono text-[#FAFAFA] cursor-pointer shrink-0 flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>Open Focus Command</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#A1A1AA]" />
          </button>
        </div>

        {/* Clean Unboxed Focus Effort Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 pb-5 border-b border-[#24242C] font-mono tabular-nums">
          <div className="space-y-1">
            <span className="block text-[11px] text-[#71717A]">Total Focused</span>
            <span className="block font-display text-2xl text-[#FAFAFA]">
              {focusSummary.totalFocusedHours}h
            </span>
            <span className="block text-[11px] text-[#71717A]">
              {focusSummary.activeFocusDays} active {focusSummary.activeFocusDays === 1 ? 'day' : 'days'}
            </span>
          </div>

          <div className="space-y-1">
            <span className="block text-[11px] text-[#71717A]">Hours Studying</span>
            <span className="block font-display text-2xl text-[#FAFAFA]">
              {focusSummary.studyHours}h
            </span>
            <span className="block text-[11px] text-[#71717A]">
              Academic &amp; study focus
            </span>
          </div>

          <div className="space-y-1">
            <span className="block text-[11px] text-[#71717A]">Hours Building</span>
            <span className="block font-display text-2xl text-[#FAFAFA]">
              {focusSummary.buildingHours}h
            </span>
            <span className="block text-[11px] text-[#71717A]">
              Projects, code &amp; income
            </span>
          </div>

          <div className="space-y-1">
            <span className="block text-[11px] text-[#71717A]">Completed Blocks</span>
            <span className="block font-display text-2xl text-[#FAFAFA]">
              {focusSummary.completedSessions}
            </span>
            <span className="block text-[11px] text-[#71717A]">
              {focusSummary.topCategory ? `Top: ${focusSummary.topCategory}` : 'Awaiting first session'}
            </span>
          </div>
        </div>

        {/* Focus Milestones */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {focusSummary.milestones.map((ms) => (
            <div
              key={ms.id}
              className={`p-3.5 rounded-[2px] border space-y-1.5 ${
                ms.achieved
                  ? 'bg-[#0B0B0E] border-[#DC2626]'
                  : 'bg-[#08080A] border-[#24242C]'
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[10px] tabular-nums">
                <span className={ms.achieved ? 'text-[#DC2626] font-semibold' : 'text-[#71717A]'}>
                  {ms.achieved ? 'Achieved' : 'In Progress'}
                </span>
                <span className="text-[#A1A1AA]">{ms.progressLabel}</span>
              </div>
              <div className={`text-xs font-semibold ${ms.achieved ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'}`}>
                {ms.title}
              </div>
              <p className="text-[11px] text-[#71717A] leading-snug">{ms.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
