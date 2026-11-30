import React from 'react';
import { LivingJourneyHeroData } from '../../data/livingJourneyData';
import { BookOpen, Plus, Target } from 'lucide-react';

interface JourneyHeroSectionProps {
  hero: LivingJourneyHeroData;
  hasTodayReflection: boolean;
  onPreserveMoment: () => void;
  onWriteReflection: () => void;
  onManageGoals: () => void;
  onOpenIdentity: () => void;
}

export const JourneyHeroSection: React.FC<JourneyHeroSectionProps> = ({
  hero,
  hasTodayReflection,
  onPreserveMoment,
  onWriteReflection,
  onManageGoals,
  onOpenIdentity
}) => {
  return (
    <section
      id="journey-hero"
      aria-labelledby="journey-hero-title"
      className="bg-[#121216] border border-[#24242C] rounded-[2px] p-6 sm:p-8 lg:p-10 space-y-8 animate-journey-enter"
    >
      {/* Top Editorial Chronicle Masthead */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
        <div className="space-y-4 max-w-2xl min-w-0">
          {/* Quiet Chronicle Metadata Line (Zero Pills) */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] text-[#71717A] tabular-nums">
            <span className="text-[#DC2626] font-semibold">Day {hero.journeyDay}</span>
            <span className="text-[#383844]" aria-hidden="true">·</span>
            <span className="text-[#A1A1AA]">{hero.chapterLabel}</span>
            <span className="text-[#383844]" aria-hidden="true">·</span>
            <span>Private to You</span>
          </div>

          {/* Primary Display Title */}
          <div className="space-y-2.5">
            <h1
              id="journey-hero-title"
              className="font-display text-3xl sm:text-4xl text-[#FAFAFA] tracking-tight leading-none"
            >
              My Journey
            </h1>

            <p className="text-base sm:text-lg text-[#FAFAFA] font-normal leading-snug max-w-2xl [text-wrap:balance]">
              {hero.personalStatement}
            </p>

            <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed max-w-xl">
              {hero.supportingContext}
            </p>
          </div>
        </div>

        {/* Focused Primary & Secondary Actions */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onPreserveMoment}
            className="min-h-[44px] px-5 py-2.5 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Preserve a Moment</span>
          </button>

          <button
            type="button"
            onClick={onWriteReflection}
            className="min-h-[44px] px-4 py-2.5 rounded-[2px] border border-[#24242C] hover:border-[#383844] bg-[#0B0B0E] hover:bg-[#19191F] text-xs font-mono text-[#FAFAFA] flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>{hasTodayReflection ? 'Today’s Reflection' : 'Write Reflection'}</span>
          </button>

          <button
            type="button"
            onClick={onManageGoals}
            className="min-h-[44px] px-4 py-2.5 rounded-[2px] border border-[#24242C] hover:border-[#383844] bg-[#0B0B0E] hover:bg-[#19191F] text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Target className="w-3.5 h-3.5 text-[#DC2626]" />
            <span>Manage Goals</span>
          </button>
        </div>
      </div>

      {/* Configured Future-Self Statement (Hairline Editorial Pull-Statement, No Left Bar) */}
      {hero.futureSelfTitle && (
        <div className="py-4 border-y border-[#24242C] flex flex-col sm:flex-row sm:items-baseline justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <span className="font-mono text-[11px] text-[#71717A] block">
              Becoming
            </span>
            <p className="font-display text-lg sm:text-xl text-[#FAFAFA] tracking-tight leading-snug [text-wrap:balance]">
              &ldquo;{hero.futureSelfTitle}&rdquo;
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenIdentity}
            className="text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            Edit Identity →
          </button>
        </div>
      )}

      {/* Journey Progression Rail + Quiet Typographic Evidence Strip */}
      <div className="space-y-5">
        {/* Visual Journey Progression Indicator */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs font-mono tabular-nums">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[#FAFAFA] font-semibold">
                Level {hero.level}
              </span>
              <span className="text-[#383844]" aria-hidden="true">·</span>
              <span className="text-[#A1A1AA]">{hero.rank}</span>
              <span className="text-[#383844]" aria-hidden="true">·</span>
              <span className="text-[#71717A]">
                {hero.xpCurrent.toLocaleString()} / {hero.xpNeeded.toLocaleString()} XP
              </span>
            </div>

            {hero.nextMilestoneTitle && hero.nextMilestoneLevel && (
              <span className="text-[11px] text-[#71717A]">
                Next horizon: Lv. {hero.nextMilestoneLevel} — {hero.nextMilestoneTitle}
              </span>
            )}
          </div>

          <div
            role="progressbar"
            aria-label="Current level progression"
            aria-valuenow={hero.levelProgressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="w-full h-1.5 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden"
          >
            <div
              className="h-full bg-[#DC2626] transition-all duration-300"
              style={{ width: `${hero.levelProgressPercent}%` }}
            />
          </div>
        </div>

        {/* Unboxed Editorial Evidence Strip (Zero Nested Cards) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-4 gap-x-6 pt-5 border-t border-[#24242C] tabular-nums">
          <div className="space-y-1">
            <span className="text-[11px] font-mono text-[#71717A] block">
              Days Recorded
            </span>
            <span className="font-display text-2xl text-[#FAFAFA] block">
              {hero.activeDaysCount.toLocaleString()}
            </span>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-mono text-[#71717A] block">
              Commitments Kept
            </span>
            <span className="font-display text-2xl text-[#FAFAFA] block">
              {hero.completedMissionsCount.toLocaleString()}
            </span>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-mono text-[#71717A] block">
              Milestones Earned
            </span>
            <span className="font-display text-2xl text-[#FAFAFA] block">
              {hero.unlockedAchievementsCount.toLocaleString()}
            </span>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-mono text-[#71717A] block">
              {hero.focusHours > 0 ? 'Deep Focus' : 'Preserved Moments'}
            </span>
            <span className="font-display text-2xl text-[#FAFAFA] block">
              {hero.focusHours > 0
                ? `${hero.focusHours}h`
                : hero.preservedMomentsCount.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
