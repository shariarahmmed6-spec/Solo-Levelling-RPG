import React, { useMemo, useState } from 'react';
import { Achievement, AppState } from '../types';
import {
  ACHIEVEMENT_CATEGORIES,
  MAX_PINNED_ACHIEVEMENTS,
  RARITY_META,
  RARITY_RANK,
  buildAchievementsCodexSummary,
  formatAchievementRemainingLabel,
  getAchievementRarity,
  getClampedAchievementProgress,
  normalizeAchievementsCatalog
} from '../data/achievementsData';
import { playSound } from '../utils/sound';
import {
  Activity,
  Award,
  Bookmark,
  BookOpen,
  Brain,
  CheckCircle,
  CheckCircle2,
  Clock,
  Coins,
  Compass,
  Crown,
  Flag,
  Flame,
  Lock,
  Pin,
  ShieldAlert,
  Sparkles,
  Sword,
  Target,
  TreePine,
  TrendingUp,
  Trophy,
  Users,
  Zap
} from 'lucide-react';

interface AchievementsViewProps {
  achievements: Achievement[];
  soundEnabled: boolean;
  state?: AppState;
  pinnedAchievementIds?: string[];
  onTogglePinAchievement?: (achievementId: string) => void;
  onNavigate?: (tab: string) => void;
}

type StatusFilter = 'All' | 'Unlocked' | 'In Progress' | 'Locked';
type CategoryFilter = 'All' | Achievement['category'];

const STATUS_FILTERS: StatusFilter[] = ['All', 'Unlocked', 'In Progress', 'Locked'];

function renderAchievementIcon(iconName: string, className: string) {
  switch (iconName) {
    case 'Zap':
      return <Zap className={className} />;
    case 'Flame':
      return <Flame className={className} />;
    case 'ShieldAlert':
      return <ShieldAlert className={className} />;
    case 'Sword':
      return <Sword className={className} />;
    case 'BookOpen':
      return <BookOpen className={className} />;
    case 'Coins':
      return <Coins className={className} />;
    case 'Compass':
      return <Compass className={className} />;
    case 'Activity':
      return <Activity className={className} />;
    case 'Clock':
      return <Clock className={className} />;
    case 'Brain':
      return <Brain className={className} />;
    case 'CheckCircle':
      return <CheckCircle className={className} />;
    case 'Target':
      return <Target className={className} />;
    case 'Flag':
      return <Flag className={className} />;
    case 'Users':
      return <Users className={className} />;
    case 'TreePine':
      return <TreePine className={className} />;
    case 'Crown':
      return <Crown className={className} />;
    case 'TrendingUp':
      return <TrendingUp className={className} />;
    case 'Bookmark':
      return <Bookmark className={className} />;
    case 'Award':
      return <Award className={className} />;
    default:
      return <Trophy className={className} />;
  }
}

function buildFallbackState(
  achievements: Achievement[],
  pinnedAchievementIds: string[] | undefined,
  soundEnabled: boolean
): AppState {
  return {
    character: null,
    quests: [],
    bossBattle: null,
    achievements: normalizeAchievementsCatalog(achievements),
    inventory: [],
    fitnessLogs: [],
    learningLogs: [],
    businessLogs: [],
    faithLogs: [],
    streak: {
      currentStreak: 0,
      longestStreak: 0,
      weeklyStreak: 0,
      monthlyStreak: 0
    },
    xpHistory: {},
    settings: {
      pinLock: '',
      soundEnabled,
      vibrationEnabled: true,
      notificationsEnabled: true,
      themeMode: 'dark-cyber'
    },
    pinnedAchievementIds: pinnedAchievementIds || []
  };
}

export default function AchievementsView({
  achievements,
  soundEnabled,
  state,
  pinnedAchievementIds,
  onTogglePinAchievement
}: AchievementsViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('All');
  const [pinFeedback, setPinFeedback] = useState<string | null>(null);

  const effectiveState = useMemo(() => {
    if (state) {
      return {
        ...state,
        achievements: achievements.length > 0 ? achievements : state.achievements,
        pinnedAchievementIds: pinnedAchievementIds ?? state.pinnedAchievementIds
      };
    }
    return buildFallbackState(achievements, pinnedAchievementIds, soundEnabled);
  }, [state, achievements, pinnedAchievementIds, soundEnabled]);

  const summary = useMemo(
    () => buildAchievementsCodexSummary(effectiveState),
    [effectiveState]
  );

  const pinnedIdSet = useMemo(
    () => new Set(summary.pinnedAchievements.map((a) => a.id)),
    [summary.pinnedAchievements]
  );

  const filteredAchievements = useMemo(() => {
    const filtered = summary.achievements.filter((ach) => {
      if (categoryFilter !== 'All' && ach.category !== categoryFilter) {
        return false;
      }
      const prog = getClampedAchievementProgress(ach);
      if (statusFilter === 'Unlocked') return ach.unlocked;
      if (statusFilter === 'In Progress') return !ach.unlocked && prog.displayCurrent > 0;
      if (statusFilter === 'Locked') return !ach.unlocked && prog.displayCurrent === 0;
      return true;
    });

    // Sort: Unlocked pinned first -> Unlocked by rarity -> In Progress by completion % -> Locked by rarity
    return [...filtered].sort((a, b) => {
      const aPinned = pinnedIdSet.has(a.id) ? 1 : 0;
      const bPinned = pinnedIdSet.has(b.id) ? 1 : 0;
      if (bPinned !== aPinned) return bPinned - aPinned;

      if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;

      const aProg = getClampedAchievementProgress(a);
      const bProg = getClampedAchievementProgress(b);
      if (!a.unlocked && !b.unlocked) {
        if (bProg.percent !== aProg.percent) return bProg.percent - aProg.percent;
      }

      const rarityDiff = RARITY_RANK[getAchievementRarity(b)] - RARITY_RANK[getAchievementRarity(a)];
      if (rarityDiff !== 0) return rarityDiff;

      return a.name.localeCompare(b.name);
    });
  }, [summary.achievements, categoryFilter, statusFilter, pinnedIdSet]);

  const handlePinClick = (ach: Achievement) => {
    if (!ach.unlocked || !onTogglePinAchievement) return;
    const isPinned = pinnedIdSet.has(ach.id);
    if (!isPinned && summary.pinnedAchievements.length >= MAX_PINNED_ACHIEVEMENTS) {
      playSound('failure', soundEnabled);
      setPinFeedback(`Showcase full (${MAX_PINNED_ACHIEVEMENTS}/${MAX_PINNED_ACHIEVEMENTS}). Unpin an achievement to pin "${ach.name}".`);
      return;
    }
    setPinFeedback(null);
    playSound('click', soundEnabled);
    onTogglePinAchievement(ach.id);
  };

  return (
    <div id="achievements-codex-view" className="space-y-6 animate-fadeIn">
      {/* =====================================================================
          1. HEADER & FULLER PROOF OF GROWTH SUMMARY STRIP
         ===================================================================== */}
      <section
        aria-label="Achievements Codex Summary"
        className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#DC2626] font-semibold block">
              Proof of Growth
            </span>
            <h2 className="font-display text-2xl sm:text-[28px] text-[#FAFAFA] tracking-tight leading-tight">
              Achievements Codex
            </h2>
            <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed max-w-2xl">
              Permanent records earned through verified workouts, focus blocks, streaks, and long-term commitments. Once earned, proof is never lost.
            </p>
          </div>
        </div>

        {/* Fuller 4-Metric Summary Strip */}
        <div className="pt-4 border-t border-[#24242C] grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
          <div className="space-y-0.5">
            <span className="text-[11px] font-mono text-[#71717A] block">Unlocked</span>
            <div className="font-display text-xl text-[#FAFAFA]">
              {summary.unlockedCount}{' '}
              <span className="text-sm text-[#71717A]">/ {summary.totalCount}</span>
            </div>
          </div>

          <div className="space-y-0.5">
            <span className="text-[11px] font-mono text-[#71717A] block">Achievement Coins</span>
            <div className="font-display text-xl text-[#FAFAFA]">
              +{summary.totalCoinsFromAchievements.toLocaleString()}
            </div>
          </div>

          <div className="space-y-0.5 min-w-0">
            <span className="text-[11px] font-mono text-[#71717A] block">Rarest Unlocked</span>
            {summary.rarestUnlocked ? (
              <div className="min-w-0">
                <span className="font-display text-sm sm:text-base text-[#FAFAFA] block truncate">
                  {summary.rarestUnlocked.achievement.name}
                </span>
                <span className={`text-[11px] font-mono ${RARITY_META[summary.rarestUnlocked.rarity].accentText}`}>
                  {summary.rarestUnlocked.rarity}
                </span>
              </div>
            ) : (
              <div className="font-display text-base text-[#71717A]">None yet</div>
            )}
          </div>

          <div className="space-y-0.5">
            <span className="text-[11px] font-mono text-[#71717A] block">Pinned Showcase</span>
            <div className="font-display text-xl text-[#FAFAFA]">
              {summary.pinnedAchievements.length}{' '}
              <span className="text-sm text-[#71717A]">/ {MAX_PINNED_ACHIEVEMENTS}</span>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. FEATURED "NEXT UP" CLOSEST-TO-COMPLETION CARD
         ===================================================================== */}
      {summary.nextUp ? (
        <section
          id="achievements-next-up"
          aria-label="Next Up Achievement"
          className={`relative overflow-hidden bg-[#121216] border rounded-[2px] p-5 sm:p-6 space-y-4 ${
            summary.nextUp.rarity === 'Legendary'
              ? 'border-[#DC2626]/70'
              : 'border-[#383844]'
          }`}
        >
          <div className={`absolute top-0 inset-x-0 h-[2px] ${RARITY_META[summary.nextUp.rarity].topRuleClass}`} />

          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-[2px] bg-[#0B0B0E] border border-[#383844] flex items-center justify-center shrink-0">
                {renderAchievementIcon(
                  summary.nextUp.achievement.icon,
                  'w-5 h-5 text-[#DC2626]'
                )}
              </div>

              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono">
                  <span className="uppercase tracking-[0.14em] text-[#DC2626] font-semibold">
                    Next Up
                  </span>
                  <span className="text-[#383844]" aria-hidden="true">·</span>
                  <span className={RARITY_META[summary.nextUp.rarity].accentText}>
                    {summary.nextUp.rarity}
                  </span>
                  <span className="text-[#383844]" aria-hidden="true">·</span>
                  <span className="text-[#71717A]">{summary.nextUp.achievement.category}</span>
                </div>

                <h3 className="font-display text-lg sm:text-xl text-[#FAFAFA] tracking-tight">
                  {summary.nextUp.achievement.name}
                </h3>

                <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
                  {summary.nextUp.achievement.description}
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right shrink-0 space-y-0.5 tabular-nums">
              <span className="font-display text-lg text-[#FAFAFA] block">
                {summary.nextUp.progress.percent}%
              </span>
              <span className="text-[11px] font-mono text-[#A1A1AA] block">
                {summary.nextUp.remainingLabel}
              </span>
            </div>
          </div>

          <div className="space-y-1.5 tabular-nums">
            <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1AA]">
              <span>
                {summary.nextUp.progress.displayCurrent.toLocaleString()} / {summary.nextUp.progress.goal.toLocaleString()}
              </span>
              <span className="text-[#71717A]">
                Reward: +{summary.nextUp.achievement.rewardCoins.toLocaleString()} Coins
                {summary.nextUp.achievement.rewardXp ? ` · +${summary.nextUp.achievement.rewardXp} XP` : ''}
                {summary.nextUp.achievement.rewardTitle ? ` · Title: ${summary.nextUp.achievement.rewardTitle}` : ''}
              </span>
            </div>
            <div className="h-2 bg-[#0B0B0E] border border-[#24242C] rounded-[1px] overflow-hidden">
              <div
                className="h-full bg-[#DC2626] transition-all duration-300"
                style={{ width: `${summary.nextUp.progress.percent}%` }}
              />
            </div>
          </div>
        </section>
      ) : (
        <section className="bg-[#121216] border border-[#DC2626] rounded-[2px] p-5 space-y-1">
          <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#DC2626] font-semibold">
            Codex Mastered
          </span>
          <h3 className="font-display text-lg text-[#FAFAFA]">
            Every milestone in the Codex has been earned.
          </h3>
          <p className="text-xs text-[#A1A1AA]">
            Pin up to three achievements below to feature them on your Overview and Operator Profile.
          </p>
        </section>
      )}

      {/* =====================================================================
          3. FILTER TABS (STATUS + CATEGORY)
         ===================================================================== */}
      <section aria-label="Filter Achievements" className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Status Filter Tabs */}
          <div
            role="tablist"
            aria-label="Filter by achievement status"
            className="grid grid-cols-4 sm:inline-grid bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-1 gap-1"
          >
            {STATUS_FILTERS.map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    playSound('click', soundEnabled);
                    setStatusFilter(status);
                  }}
                  className={`min-h-[38px] px-3 py-1.5 text-[11px] font-mono rounded-[2px] transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#DC2626] text-[#FAFAFA] font-semibold'
                      : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#19191F]'
                  }`}
                >
                  {status}
                </button>
              );
            })}
          </div>

          <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
            Showing {filteredAchievements.length} of {summary.totalCount}
          </span>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter by achievement category"
          className="flex flex-wrap items-center gap-1.5"
        >
          {(['All', ...ACHIEVEMENT_CATEGORIES] as CategoryFilter[]).map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  playSound('click', soundEnabled);
                  setCategoryFilter(cat);
                }}
                className={`min-h-[36px] px-3 py-1.5 text-[11px] font-mono rounded-[2px] border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#19191F] border-[#DC2626] text-[#FAFAFA] font-semibold'
                    : 'bg-[#0B0B0E] border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#383844]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {pinFeedback && (
          <div className="px-3.5 py-2.5 bg-[#0B0B0E] border border-[#DC2626]/60 rounded-[2px] text-xs font-mono text-[#FAFAFA] flex items-center justify-between gap-2">
            <span>{pinFeedback}</span>
            <button
              type="button"
              onClick={() => setPinFeedback(null)}
              className="text-[#A1A1AA] hover:text-[#FAFAFA] underline underline-offset-2 cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
      </section>

      {/* =====================================================================
          4. ACHIEVEMENTS CODEX GRID
         ===================================================================== */}
      {filteredAchievements.length === 0 ? (
        <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-8 text-center space-y-3">
          <p className="text-sm text-[#FAFAFA] font-display">
            No achievements match this filter.
          </p>
          <p className="text-xs text-[#71717A]">
            Try switching status or category filters to inspect the rest of the Codex.
          </p>
          <button
            type="button"
            onClick={() => {
              playSound('click', soundEnabled);
              setStatusFilter('All');
              setCategoryFilter('All');
            }}
            className="min-h-[40px] px-4 py-2 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#383844] text-xs font-mono text-[#FAFAFA] rounded-[2px] cursor-pointer transition-colors"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredAchievements.map((ach) => {
            const rarity = getAchievementRarity(ach);
            const rarityStyle = RARITY_META[rarity];
            const progress = getClampedAchievementProgress(ach);
            const isPinned = pinnedIdSet.has(ach.id);
            const isLegendary = rarity === 'Legendary';

            return (
              <article
                key={ach.id}
                id={`achievement-card-${ach.id}`}
                className={`relative overflow-hidden rounded-[2px] border p-5 flex flex-col justify-between gap-4 transition-colors ${
                  ach.unlocked
                    ? `bg-[#121216] ${rarityStyle.cardBorderUnlocked}`
                    : `bg-[#0F0F13] ${rarityStyle.cardBorderLocked}`
                }`}
              >
                {/* Rarity Top Hairline */}
                <div
                  className={`absolute top-0 inset-x-0 ${
                    isLegendary ? 'h-[3px]' : 'h-[2px]'
                  } ${ach.unlocked ? rarityStyle.topRuleClass : 'bg-[#24242C]'}`}
                />

                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-11 h-11 rounded-[2px] bg-[#0B0B0E] border flex items-center justify-center shrink-0 ${
                      ach.unlocked ? rarityStyle.iconBorderUnlocked : 'border-[#24242C]'
                    }`}
                  >
                    {ach.unlocked ? (
                      renderAchievementIcon(
                        ach.icon,
                        `w-5 h-5 ${rarity === 'Legendary' || rarity === 'Epic' ? 'text-[#DC2626]' : 'text-[#FAFAFA]'}`
                      )
                    ) : (
                      <Lock className={`w-4 h-4 ${isLegendary ? 'text-[#71717A]' : 'text-[#52525B]'}`} />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono">
                        <span className={ach.unlocked ? rarityStyle.accentText : 'text-[#71717A]'}>
                          {rarity}
                        </span>
                        <span className="text-[#383844]" aria-hidden="true">·</span>
                        <span className="text-[#71717A]">{ach.category}</span>
                      </div>

                      {ach.unlocked ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#DC2626]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Unlocked
                        </span>
                      ) : (
                        <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
                          {progress.percent}%
                        </span>
                      )}
                    </div>

                    <h3
                      className={`font-display text-base tracking-wide ${
                        ach.unlocked ? 'text-[#FAFAFA]' : 'text-[#D4D4D8]'
                      }`}
                    >
                      {ach.name}
                    </h3>

                    <p className="text-xs text-[#A1A1AA] leading-relaxed">
                      {ach.description}
                    </p>
                  </div>
                </div>

                {/* Progress Bar (Clamped Display) */}
                <div className="space-y-1.5 tabular-nums">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-[#71717A]">
                      {ach.unlocked ? 'Verified Milestone' : formatAchievementRemainingLabel(ach)}
                    </span>
                    <span className={ach.unlocked ? 'text-[#FAFAFA] font-semibold' : 'text-[#A1A1AA]'}>
                      {progress.displayCurrent.toLocaleString()} / {progress.goal.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#0B0B0E] border border-[#24242C] rounded-[1px] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        ach.unlocked ? 'bg-[#DC2626]' : progress.percent > 0 ? 'bg-[#71717A]' : 'bg-transparent'
                      }`}
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                </div>

                {/* Footer: Unboxed Rewards + Pin to Showcase Control */}
                <div className="pt-3 border-t border-[#24242C] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[#A1A1AA]">
                    <span className="inline-flex items-center gap-1 text-[#FAFAFA]">
                      <Coins className="w-3.5 h-3.5 text-[#71717A]" />
                      +{ach.rewardCoins.toLocaleString()}
                    </span>
                    {ach.rewardXp && ach.rewardXp > 0 && (
                      <>
                        <span className="text-[#383844]" aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-[#FAFAFA]">
                          <Sparkles className="w-3 h-3 text-[#DC2626]" />
                          +{ach.rewardXp} XP
                        </span>
                      </>
                    )}
                    {ach.rewardTitle && (
                      <>
                        <span className="text-[#383844]" aria-hidden="true">·</span>
                        <span className="text-[#DC2626]">Title: {ach.rewardTitle}</span>
                      </>
                    )}
                  </div>

                  {ach.unlocked && onTogglePinAchievement && (
                    <button
                      type="button"
                      onClick={() => handlePinClick(ach)}
                      aria-pressed={isPinned}
                      className={`min-h-[34px] px-2.5 py-1 rounded-[2px] border text-[11px] font-mono inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        isPinned
                          ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA]'
                          : 'bg-[#0B0B0E] border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#DC2626]'
                      }`}
                    >
                      <Pin className="w-3 h-3" />
                      <span>{isPinned ? 'Pinned' : 'Pin Showcase'}</span>
                    </button>
                  )}

                  {ach.unlocked && !onTogglePinAchievement && ach.unlockedAt && (
                    <span className="text-[#71717A]">{ach.unlockedAt}</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* =====================================================================
          5. RECENTLY UNLOCKED TIMELINE
         ===================================================================== */}
      <section
        id="achievements-recently-unlocked"
        aria-label="Recently Unlocked Achievements"
        className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#71717A] block">
              Chronicle
            </span>
            <h3 className="font-display text-lg text-[#FAFAFA] mt-0.5">
              Recently Unlocked
            </h3>
          </div>
          <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
            {summary.recentlyUnlocked.length} recorded
          </span>
        </div>

        {summary.recentlyUnlocked.length === 0 ? (
          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-5 text-xs text-[#A1A1AA] leading-relaxed">
            No achievements unlocked yet. Your first verified workout, focus session, or daily quest milestone will appear here with the exact date and action that earned it.
          </div>
        ) : (
          <div className="divide-y divide-[#24242C] border-t border-[#24242C]">
            {summary.recentlyUnlocked.slice(0, 8).map((item) => {
              const rarityStyle = RARITY_META[item.rarity];
              return (
                <div
                  key={`recent_${item.achievement.id}`}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-[2px] bg-[#0B0B0E] border flex items-center justify-center shrink-0 mt-0.5 ${rarityStyle.iconBorderUnlocked}`}
                    >
                      {renderAchievementIcon(
                        item.achievement.icon,
                        `w-4 h-4 ${item.rarity === 'Legendary' || item.rarity === 'Epic' ? 'text-[#DC2626]' : 'text-[#FAFAFA]'}`
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-display text-sm text-[#FAFAFA]">
                          {item.achievement.name}
                        </span>
                        <span className={`text-[11px] font-mono ${rarityStyle.accentText}`}>
                          {item.rarity}
                        </span>
                      </div>
                      <p className="text-xs text-[#A1A1AA] mt-0.5">
                        {item.triggerAction}
                      </p>
                    </div>
                  </div>

                  <div className="text-left sm:text-right font-mono text-[11px] text-[#71717A] shrink-0 tabular-nums pl-11 sm:pl-0">
                    <span className="block text-[#A1A1AA]">{item.dateLabel}</span>
                    <span>+{item.achievement.rewardCoins.toLocaleString()} Coins</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
