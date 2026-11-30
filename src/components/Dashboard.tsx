import React, { useMemo, useState } from 'react';
import {
  AppState,
  Character,
  Quest,
  StreakState,
  Achievement,
  InventoryItem,
  Mission,
  LearningLog,
  BusinessLog,
  FaithLog,
  FitnessLog,
  PersonalJourneyData,
  DayContextMode,
  DashboardProgressCategory,
  DailyReflection
} from '../types';
import { playSound } from '../utils/sound';
import { getTodayDateString } from '../utils/state';
import { calculateMissionDay } from '../utils/missionDay';
import MissionDashboardModal from './MissionDashboardModal';
import { ProfileAvatar } from './ProfileAvatar';
import { PersonalReflectionModal } from './journey/PersonalReflectionModal';
import type { JourneyDimensionTab } from './journey/MyJourneyView';
import {
  DAY_CONTEXT_META,
  DEFAULT_VISIBLE_CATEGORIES,
  computeGrowthComparisons,
  detectReturnAndDayContext,
  getNextMeaningfulStep,
  normalizePersonalJourney
} from '../data/journeyData';
import {
  getActiveUserGoals,
  getPrimaryUserGoal,
  isMissionActiveForGoals
} from '../data/goalManagementData';
import {
  PACE_MODE_DESCRIPTIONS,
  buildJourneyMoments,
  computeCapacityAndMilestones,
  computeJourneyEvidence,
  computeJourneyHeroContent,
  getPrioritizedTodayCommitments
} from '../data/overviewJourneyData';
import { JourneyProgressSection } from './overview/JourneyProgressSection';
import { CapacityGrowthPanel } from './overview/CapacityGrowthPanel';
import { TodaysCommitmentsSection } from './overview/TodaysCommitmentsSection';
import { MomentsThatMatterSection } from './overview/MomentsThatMatterSection';
import {
  RARITY_META,
  getAchievementRarity,
  normalizeAchievementsCatalog,
  sanitizePinnedAchievementIds
} from '../data/achievementsData';
import {
  Coins,
  Flame,
  ChevronRight,
  ArrowRight,
  Camera,
  Shield,
  BookOpen,
  Video,
  Compass,
  Dumbbell,
  Target,
  Bookmark,
  Pause,
  Play,
  PenLine,
  Star,
  Lock,
  Pin,
  Trophy
} from 'lucide-react';

interface DashboardProps {
  character: Character;
  quests: Quest[];
  streak: StreakState;
  achievements: Achievement[];
  inventory: InventoryItem[];
  missions: Mission[];
  onConsumeItem: (id: string) => void;
  onNavigate: (tab: string) => void;
  soundEnabled: boolean;
  onUpdateState: (newState: Partial<any>) => void;
  onLogLearning: (log: Omit<LearningLog, 'id' | 'date'>) => void;
  onLogBusiness: (log: Omit<BusinessLog, 'id' | 'date'>) => void;
  onLogFaith: (log: Omit<FaithLog, 'date'>) => void;
  onLogFitness: (log: Omit<FitnessLog, 'date'>) => void;
  learningLogs?: LearningLog[];
  onEditIdentity?: () => void;
  fullState?: AppState;
  onToggleQuest?: (id: string) => void;
  onUpdateJourney?: (updater: (prev: PersonalJourneyData) => PersonalJourneyData) => void;
  onOpenJourneyTab?: (subTab: JourneyDimensionTab) => void;
  pinnedAchievements?: Achievement[];
}

const PACE_MODES: DayContextMode[] = ['active', 'rest', 'difficult', 'paused_goals'];

function getMissionIcon(mission: Mission) {
  switch (mission.id) {
    case 'hsc':
      return BookOpen;
    case 'creator':
      return Video;
    case 'faith':
      return Compass;
    case 'fitness':
      return Dumbbell;
    default:
      if (mission.goalCategory === 'Education' || mission.goalCategory === 'Skills') return BookOpen;
      if (mission.goalCategory === 'Fitness' || mission.goalCategory === 'Health') return Dumbbell;
      if (mission.goalCategory === 'Faith') return Compass;
      if (mission.goalCategory === 'Business' || mission.goalCategory === 'Career') return Video;
      return Target;
  }
}

export default function Dashboard({
  character,
  quests,
  streak,
  achievements,
  inventory,
  missions = [],
  onConsumeItem,
  onNavigate,
  soundEnabled,
  onUpdateState,
  onLogLearning,
  onLogBusiness,
  onLogFaith,
  onLogFitness,
  learningLogs = [],
  onEditIdentity,
  fullState,
  onToggleQuest,
  onUpdateJourney,
  onOpenJourneyTab,
  pinnedAchievements
}: DashboardProps) {
  const [selectedMission, setSelectedMission] = useState<Mission | null>(null);
  const [isReflectionModalOpen, setIsReflectionModalOpen] = useState(false);
  const [activityPeriodDays, setActivityPeriodDays] = useState<7 | 14>(7);
  const [showAllMissions, setShowAllMissions] = useState(false);

  const todayStr = getTodayDateString();
  const journeyDay = calculateMissionDay(character.createdAt);

  // Build an effective state object even if caller didn't pass fullState
  const effectiveState: AppState = useMemo(() => {
    if (fullState) return fullState;
    return {
      character,
      quests,
      bossBattle: null,
      achievements,
      inventory,
      fitnessLogs: [],
      learningLogs,
      businessLogs: [],
      faithLogs: [],
      streak,
      xpHistory: {},
      settings: {
        pinLock: '',
        soundEnabled,
        vibrationEnabled: true,
        notificationsEnabled: true,
        themeMode: 'dark-cyber'
      },
      missions
    };
  }, [fullState, character, quests, achievements, inventory, learningLogs, streak, soundEnabled, missions]);

  const journey = useMemo(
    () => normalizePersonalJourney(effectiveState.personalJourney, effectiveState),
    [effectiveState]
  );

  const showcaseAchievements = useMemo(() => {
    if (Array.isArray(pinnedAchievements) && pinnedAchievements.length > 0) {
      return pinnedAchievements.filter((a) => a.unlocked).slice(0, 3);
    }
    const normalized = normalizeAchievementsCatalog(effectiveState.achievements);
    const ids = sanitizePinnedAchievementIds(effectiveState.pinnedAchievementIds, normalized);
    return ids
      .map((id) => normalized.find((a) => a.id === id))
      .filter((a): a is Achievement => Boolean(a));
  }, [pinnedAchievements, effectiveState.achievements, effectiveState.pinnedAchievementIds]);

  const pace = useMemo(
    () => detectReturnAndDayContext(effectiveState, todayStr),
    [effectiveState, todayStr]
  );

  const hero = useMemo(
    () => computeJourneyHeroContent(effectiveState, todayStr, journeyDay),
    [effectiveState, todayStr, journeyDay]
  );

  const evidence = useMemo(
    () => computeJourneyEvidence(effectiveState, todayStr, activityPeriodDays),
    [effectiveState, todayStr, activityPeriodDays]
  );

  const capacity = useMemo(
    () => computeCapacityAndMilestones(effectiveState),
    [effectiveState]
  );

  const moments = useMemo(
    () => buildJourneyMoments(effectiveState),
    [effectiveState]
  );

  const nextStep = useMemo(
    () => getNextMeaningfulStep(effectiveState, todayStr),
    [effectiveState, todayStr]
  );

  const growthSummaries = useMemo(
    () => computeGrowthComparisons(effectiveState),
    [effectiveState]
  );

  const visibleCategoryIds =
    journey.dashboardPreferences.visibleCategories.length > 0
      ? journey.dashboardPreferences.visibleCategories
      : DEFAULT_VISIBLE_CATEGORIES;

  const visibleGrowthSummaries = useMemo(
    () => growthSummaries.filter((g) => visibleCategoryIds.includes(g.id)),
    [growthSummaries, visibleCategoryIds]
  );

  const todayCommitments = useMemo(
    () => getPrioritizedTodayCommitments(quests, character, todayStr, 5),
    [quests, character, todayStr]
  );

  const activeUserGoals = useMemo(() => getActiveUserGoals(character.goals), [character.goals]);
  const primaryGoal = useMemo(() => getPrimaryUserGoal(character.goals), [character.goals]);
  const activeAmbitions = journey.identity.longTermAmbitions.filter((a) => a.status === 'active');
  const todayReflection = journey.reflections.find((r) => r.date === todayStr);
  const reflectionDismissedToday = (journey.dashboardPreferences.dismissedReflectionDates || []).includes(todayStr);

  // Filter mission tracks cleanly (show active/relevant tracks first; keep paused tracks toggleable)
  const sortedMissions = useMemo(() => {
    const active = missions.filter((m) =>
      isMissionActiveForGoals(m, character.goals, journey.pausedMissionIds)
    );
    const paused = missions.filter(
      (m) => !isMissionActiveForGoals(m, character.goals, journey.pausedMissionIds)
    );
    return [...active, ...paused];
  }, [missions, character.goals, journey.pausedMissionIds]);

  const displayedMissions = showAllMissions ? sortedMissions : sortedMissions.slice(0, 3);

  const hasConfiguredIdentity = Boolean(
    journey.identity.futureSelfTitle.trim() ||
      journey.identity.futureSelfVision.trim() ||
      journey.identity.whyIStarted.trim() ||
      journey.identity.personalValues.length > 0
  );

  const handlePlayClick = () => {
    playSound('click', soundEnabled);
  };

  const applyJourneyUpdate = (updater: (prev: PersonalJourneyData) => PersonalJourneyData) => {
    if (onUpdateJourney) {
      onUpdateJourney(updater);
    } else {
      onUpdateState({ personalJourney: updater(journey) });
    }
  };

  const handleSelectDayMode = (mode: DayContextMode) => {
    handlePlayClick();
    applyJourneyUpdate((prev) => ({
      ...prev,
      dayContexts: {
        ...prev.dayContexts,
        [todayStr]: {
          date: todayStr,
          mode,
          updatedAt: new Date().toISOString()
        }
      }
    }));
  };

  const handleToggleDashboardCategory = (catId: DashboardProgressCategory) => {
    handlePlayClick();
    applyJourneyUpdate((prev) => {
      const current = prev.dashboardPreferences.visibleCategories;
      const exists = current.includes(catId);
      if (exists && current.length <= 1) return prev;
      const next = exists ? current.filter((c) => c !== catId) : [...current, catId];
      return {
        ...prev,
        dashboardPreferences: {
          ...prev.dashboardPreferences,
          visibleCategories: next
        }
      };
    });
  };

  const handleTogglePauseMission = (missionId: string) => {
    handlePlayClick();
    applyJourneyUpdate((prev) => {
      const isPaused = prev.pausedMissionIds.includes(missionId);
      return {
        ...prev,
        pausedMissionIds: isPaused
          ? prev.pausedMissionIds.filter((id) => id !== missionId)
          : [...prev.pausedMissionIds, missionId]
      };
    });
  };

  const handleSaveReflection = (reflection: DailyReflection) => {
    handlePlayClick();
    applyJourneyUpdate((prev) => {
      const filtered = prev.reflections.filter((r) => r.date !== reflection.date);
      return {
        ...prev,
        reflections: [reflection, ...filtered].sort((a, b) => b.date.localeCompare(a.date)),
        dashboardPreferences: {
          ...prev.dashboardPreferences,
          dismissedReflectionDates: (prev.dashboardPreferences.dismissedReflectionDates || []).filter(
            (d) => d !== reflection.date
          )
        }
      };
    });
    setIsReflectionModalOpen(false);
  };

  const handleSkipReflectionToday = () => {
    handlePlayClick();
    applyJourneyUpdate((prev) => ({
      ...prev,
      dashboardPreferences: {
        ...prev.dashboardPreferences,
        dismissedReflectionDates: Array.from(
          new Set([...(prev.dashboardPreferences.dismissedReflectionDates || []), todayStr])
        )
      }
    }));
    setIsReflectionModalOpen(false);
  };

  const handleOpenJourney = (subTab: JourneyDimensionTab = 'built') => {
    handlePlayClick();
    if (onOpenJourneyTab) {
      onOpenJourneyTab(subTab);
    } else {
      onNavigate('journey');
    }
  };

  const handleExecuteNextStep = () => {
    handlePlayClick();
    if (nextStep.actionType === 'toggle_quest' && nextStep.targetId && onToggleQuest) {
      // Goes through App.tsx two-step completion confirmation dialog — never bypasses safety
      onToggleQuest(nextStep.targetId);
    } else if (nextStep.actionType === 'open_reflection') {
      setIsReflectionModalOpen(true);
    } else if (nextStep.actionType === 'navigate' && nextStep.targetId) {
      if (nextStep.targetId === 'journey') {
        const subTab: JourneyDimensionTab = !hasConfiguredIdentity
          ? 'becoming'
          : pace.todayMode === 'difficult'
            ? 'moments'
            : 'built';
        handleOpenJourney(subTab);
      } else {
        onNavigate(nextStep.targetId);
      }
    }
  };

  const handleUpdateMission = (updated: Mission) => {
    const nextMissions = missions.map((m) => (m.id === updated.id ? updated : m));
    onUpdateState({ missions: nextMissions });
    setSelectedMission(updated);
  };

  const paceMeta = DAY_CONTEXT_META[pace.todayMode];
  const paceDetail = PACE_MODE_DESCRIPTIONS[pace.todayMode];

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-12 gap-5 animate-journey-enter">
      {/* =====================================================================
          ROW 1 (Desktop: Full Width · Mobile: #1) — JOURNEY HERO & DAILY PACE
         ===================================================================== */}
      <div className="order-1 lg:order-1 lg:col-span-12 space-y-5">
        <section
          id="overview-journey-hero"
          aria-label="Your Journey Overview"
          className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 space-y-5"
        >
          {/* Top Identity & Actions Row */}
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
            <div className="flex items-start gap-4 min-w-0">
              <ProfileAvatar
                avatar={character.avatar}
                equippedFrame={character.equippedFrame}
                level={character.level}
                size="md"
                showLevelBadge={true}
                isClickable={!!onEditIdentity}
                onClick={onEditIdentity}
              />

              <div className="space-y-2 min-w-0">
                {/* Quiet Unboxed Identity Metadata Line */}
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-[#71717A] tabular-nums">
                  <span className="text-[#FAFAFA] font-semibold">{character.name}</span>
                  <span className="text-[#383844]" aria-hidden="true">·</span>
                  <span>Day {hero.journeyDay}</span>
                  <span className="text-[#383844]" aria-hidden="true">·</span>
                  <span className="text-[#A1A1AA]">{character.rank}</span>
                  {character.activeTitle && (
                    <>
                      <span className="text-[#383844]" aria-hidden="true">·</span>
                      <span className="text-[#A1A1AA] truncate max-w-[200px]">
                        {character.activeTitle}
                      </span>
                    </>
                  )}
                  {hero.founderLabel && (
                    <>
                      <span className="text-[#383844]" aria-hidden="true">·</span>
                      <span className="text-[#DC2626] font-semibold whitespace-nowrap">
                        {hero.founderLabel}
                      </span>
                    </>
                  )}
                  {onEditIdentity && (
                    <button
                      type="button"
                      onClick={onEditIdentity}
                      title="Edit Profile Avatar & Name"
                      aria-label="Edit profile avatar and name"
                      className="ml-1 inline-flex items-center justify-center p-1 rounded-[2px] text-[#71717A] hover:text-[#FAFAFA] hover:bg-[#19191F] transition-colors cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Contextual Emotional Headline */}
                <h1 className="font-display text-xl sm:text-2xl lg:text-[26px] text-[#FAFAFA] tracking-tight leading-snug max-w-2xl [text-wrap:balance]">
                  {hero.headline}
                </h1>

                <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed max-w-2xl">
                  {hero.subline}
                </p>
              </div>
            </div>

            {/* Right Utility Actions: Coins + My Journey Shortcut */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div className="min-h-[40px] px-3.5 py-2 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] flex items-center gap-2 font-mono text-xs tabular-nums">
                <Coins className="w-4 h-4 text-[#A1A1AA]" />
                <span className="font-bold text-[#FAFAFA]">
                  {(character.coins ?? 0).toLocaleString()}
                </span>
                <span className="text-[#71717A] text-[11px]">Coins</span>
              </div>

              <button
                type="button"
                onClick={() => handleOpenJourney('built')}
                className="min-h-[40px] px-4 py-2 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#383844] hover:border-[#DC2626] text-[#FAFAFA] font-mono text-xs rounded-[2px] flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Bookmark className="w-3.5 h-3.5 text-[#DC2626]" />
                <span>My Journey</span>
              </button>
            </div>
          </div>

          {/* Compact Real-Data Journey Summary Strip (No Fabricated Metrics) */}
          <div className="pt-4 border-t border-[#24242C] flex flex-wrap items-center gap-x-6 gap-y-3 tabular-nums">
            <div className="flex items-baseline gap-2">
              <span className="text-[11px] font-mono text-[#71717A]">Journey Day</span>
              <span className="font-display text-base text-[#FAFAFA]">Day {hero.journeyDay}</span>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-[11px] font-mono text-[#71717A]">Missions Completed</span>
              <span className="font-display text-base text-[#FAFAFA]">
                {hero.totalCompletedMissions.toLocaleString()}
              </span>
            </div>

            {hero.focusHoursLabel && (
              <div className="flex items-baseline gap-2">
                <span className="text-[11px] font-mono text-[#71717A]">Verified Focus</span>
                <span className="font-display text-base text-[#FAFAFA]">
                  {hero.focusHoursLabel}
                </span>
              </div>
            )}

            <div className="flex items-baseline gap-2">
              <span className="text-[11px] font-mono text-[#71717A]">Standing</span>
              <span className="font-display text-base text-[#FAFAFA]">
                Lv. {character.level} · {character.rank}
              </span>
            </div>
          </div>

          {/* Pinned Achievement Showcase (when 1-3 unlocked achievements are pinned) */}
          {showcaseAchievements.length > 0 && (
            <div
              id="overview-achievement-showcase"
              className="pt-4 border-t border-[#24242C] space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#71717A]">
                  <Pin className="w-3.5 h-3.5 text-[#DC2626]" />
                  <span className="uppercase tracking-[0.14em]">Pinned Showcase</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    onNavigate('achievements');
                  }}
                  className="text-[11px] font-mono text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer"
                >
                  Open Codex
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {showcaseAchievements.map((ach) => {
                  const rarity = getAchievementRarity(ach);
                  const style = RARITY_META[rarity];
                  return (
                    <button
                      key={`showcase_${ach.id}`}
                      type="button"
                      onClick={() => {
                        playSound('click', soundEnabled);
                        onNavigate('achievements');
                      }}
                      className={`relative overflow-hidden text-left bg-[#0B0B0E] hover:bg-[#19191F] border rounded-[2px] px-3.5 py-2.5 transition-colors cursor-pointer ${style.cardBorderUnlocked}`}
                    >
                      <div className={`absolute top-0 inset-x-0 h-[2px] ${style.topRuleClass}`} />
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs text-[#FAFAFA] truncate">
                          {ach.name}
                        </span>
                        <Trophy className={`w-3.5 h-3.5 shrink-0 ${rarity === 'Legendary' || rarity === 'Epic' ? 'text-[#DC2626]' : 'text-[#A1A1AA]'}`} />
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] font-mono mt-0.5">
                        <span className={style.accentText}>{rarity}</span>
                        <span className="text-[#383844]" aria-hidden="true">·</span>
                        <span className="text-[#71717A]">{ach.category}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Daily Pace Control Bar — Sustainable, Guilt-Free Contextual Guidance */}
          <div className="pt-4 border-t border-[#24242C] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono">
                <span className="text-[#71717A] uppercase tracking-[0.14em]">Daily Pace</span>
                <span className="text-[#383844]" aria-hidden="true">·</span>
                <span className="text-[#FAFAFA] font-semibold">{paceDetail.label}</span>
              </div>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                {paceDetail.explanation}
              </p>
            </div>

            <div
              role="group"
              aria-label="Select today's pace"
              className="grid grid-cols-2 sm:inline-grid sm:grid-cols-4 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-1 gap-1 shrink-0"
            >
              {PACE_MODES.map((mode) => {
                const active = pace.todayMode === mode;
                const info = PACE_MODE_DESCRIPTIONS[mode];
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectDayMode(mode)}
                    className={`min-h-[36px] px-3 py-1.5 text-[11px] font-mono rounded-[2px] cursor-pointer transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#DC2626] text-[#FAFAFA] font-semibold'
                        : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#19191F]'
                    }`}
                  >
                    {info.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Conditional Gentle Support / Welcome Back Panel */}
        {pace.needsGentleSupport && (
          <section
            id="gentle-support-panel"
            className="bg-[#121216] border border-[#383844] rounded-[2px] p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1.5">
                <span className="text-[11px] font-mono text-[#A1A1AA] block">
                  {pace.todayMode !== 'active'
                    ? paceMeta.label
                    : pace.isReturningAfterAbsence
                      ? `Welcome Back · ${pace.daysSinceLastActive} Days Since Your Last Entry`
                      : paceMeta.label}
                </span>
                <h2 className="font-display text-base text-[#FAFAFA]">
                  Everything you have built is still here.
                </h2>
                <p className="text-xs text-[#A1A1AA] leading-relaxed max-w-2xl">
                  {pace.todayMode === 'difficult'
                    ? 'A hard day is not a setback to who you are becoming. You do not need to finish everything today — protecting your peace or taking one small step is enough.'
                    : pace.todayMode === 'rest'
                      ? 'Rest days sustain long-term discipline. Take today to recover without guilt — your history and achievements stay intact.'
                      : pace.todayMode === 'paused_goals'
                        ? 'Your paused goals are waiting quietly without penalty. Resume them whenever life has room again.'
                        : 'Stepping away does not erase your work. Your past milestones, logs, and memories remain permanently yours. Start with one small step whenever you are ready.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleOpenJourney('built')}
                className="min-h-[40px] px-4 py-2 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#FAFAFA] font-mono text-xs rounded-[2px] flex items-center gap-2 cursor-pointer transition-colors shrink-0 self-start whitespace-nowrap"
              >
                <span>See What You&apos;ve Built</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#DC2626]" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-[#24242C] text-xs font-mono tabular-nums">
              <div>
                <span className="text-[11px] text-[#71717A] block">Active Days</span>
                <span className="text-base text-[#FAFAFA] font-bold">{hero.activeDaysCount}</span>
              </div>
              <div>
                <span className="text-[11px] text-[#71717A] block">Peak Consistency</span>
                <span className="text-base text-[#FAFAFA] font-bold">{pace.builtProof.longestStreak} Days</span>
              </div>
              <div>
                <span className="text-[11px] text-[#71717A] block">Missions Completed</span>
                <span className="text-base text-[#FAFAFA] font-bold">{hero.totalCompletedMissions}</span>
              </div>
              <div>
                <span className="text-[11px] text-[#71717A] block">Achievements &amp; Memories</span>
                <span className="text-base text-[#FAFAFA] font-bold">
                  {pace.builtProof.unlockedAchievements + pace.builtProof.memoriesSaved}
                </span>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* =====================================================================
          ROW 2 LEFT (Desktop: 7 cols · Mobile: #2) — YOUR BECOMING
         ===================================================================== */}
      <section
        id="overview-your-becoming"
        aria-labelledby="your-becoming-heading"
        className="order-2 lg:order-2 lg:col-span-7 bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 flex flex-col justify-between gap-5"
      >
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[11px] font-mono text-[#71717A]">
              <span className="uppercase tracking-[0.14em] text-[#DC2626] font-semibold">
                Your Becoming
              </span>
              <span className="text-[#383844]" aria-hidden="true">·</span>
              <span>Personal Direction</span>
            </div>

            <button
              type="button"
              onClick={() => handleOpenJourney('becoming')}
              className="text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
            >
              <span>Edit Identity</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {hasConfiguredIdentity ? (
            <div className="space-y-3">
              {journey.identity.futureSelfTitle && (
                <h2
                  id="your-becoming-heading"
                  className="font-display text-lg sm:text-xl text-[#FAFAFA] tracking-tight leading-snug"
                >
                  {journey.identity.futureSelfTitle}
                </h2>
              )}

              {(journey.identity.futureSelfVision || journey.identity.whyIStarted) && (
                <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
                  {journey.identity.futureSelfVision || journey.identity.whyIStarted}
                </p>
              )}

              {journey.identity.futureSelfVision && journey.identity.whyIStarted && (
                <p className="text-xs text-[#71717A] leading-relaxed">
                  <span className="font-mono text-[#A1A1AA]">Why I started:</span>{' '}
                  {journey.identity.whyIStarted}
                </p>
              )}

              {journey.identity.personalValues.length > 0 && (
                <div className="pt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-[#A1A1AA]">
                  <span className="text-[#71717A]">Values:</span>
                  {journey.identity.personalValues.map((val, idx) => (
                    <React.Fragment key={val}>
                      {idx > 0 && <span className="text-[#383844]" aria-hidden="true">·</span>}
                      <span className="text-[#FAFAFA]">{val}</span>
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2.5 py-1">
              <h2
                id="your-becoming-heading"
                className="font-display text-lg text-[#FAFAFA] tracking-tight"
              >
                Who are you building?
              </h2>
              <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed max-w-xl">
                Define the person you want to become, the values you want to live by and the reason behind your journey.
              </p>
              <button
                type="button"
                onClick={() => handleOpenJourney('becoming')}
                className="inline-flex items-center gap-1.5 text-xs font-mono text-[#DC2626] hover:text-[#FAFAFA] cursor-pointer transition-colors pt-1"
              >
                <span>Define Your Identity</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Primary Active Goal & Goal Management Footer */}
        <div className="pt-4 border-t border-[#24242C] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          {primaryGoal ? (
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-[#DC2626] font-semibold">
                <Star className="w-3 h-3 fill-[#DC2626] shrink-0" />
                <span>Primary Goal</span>
                <span className="text-[#383844]" aria-hidden="true">·</span>
                <span className="text-[#A1A1AA] font-normal">{primaryGoal.category}</span>
                {activeUserGoals.length > 1 && (
                  <>
                    <span className="text-[#383844]" aria-hidden="true">·</span>
                    <span className="text-[#71717A] font-normal tabular-nums">
                      +{activeUserGoals.length - 1} active
                    </span>
                  </>
                )}
              </div>
              <p className="text-sm font-semibold text-[#FAFAFA] break-words">
                {primaryGoal.text}
              </p>
              {primaryGoal.target && (
                <p className="text-xs text-[#71717A] truncate">
                  Target: {primaryGoal.target}
                </p>
              )}
            </div>
          ) : activeAmbitions.length > 0 ? (
            <div className="min-w-0 space-y-0.5">
              <span className="text-[11px] font-mono text-[#71717A] block">Active Direction</span>
              <p className="text-sm font-medium text-[#FAFAFA] truncate">
                {activeAmbitions[0].title}
              </p>
            </div>
          ) : (
            <div className="min-w-0 space-y-0.5">
              <span className="text-[11px] font-mono text-[#71717A] block">Active Direction</span>
              <p className="text-xs text-[#A1A1AA]">
                Add a personal goal to anchor your daily commitments.
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              handlePlayClick();
              onNavigate('goals');
            }}
            className="min-h-[38px] px-3.5 py-1.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#FAFAFA] font-mono text-xs rounded-[2px] flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 self-start sm:self-end whitespace-nowrap"
          >
            <Target className="w-3.5 h-3.5 text-[#DC2626]" />
            <span>Manage Goals</span>
          </button>
        </div>
      </section>

      {/* =====================================================================
          ROW 2 RIGHT (Desktop: 5 cols · Mobile: #3) — NEXT MEANINGFUL STEP
         ===================================================================== */}
      <section
        id="overview-next-step"
        aria-labelledby="next-step-heading"
        className="order-3 lg:order-3 lg:col-span-5 bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 flex flex-col justify-between gap-5"
      >
        <div className="space-y-3">
          <span className="text-[11px] font-mono text-[#DC2626] uppercase tracking-[0.14em] block font-semibold">
            Next Meaningful Step
          </span>
          <h2
            id="next-step-heading"
            className="font-display text-lg text-[#FAFAFA] leading-snug"
          >
            {nextStep.title}
          </h2>
          <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
            {nextStep.detail}
          </p>
        </div>

        <div className="pt-4 border-t border-[#24242C] space-y-2.5">
          <button
            type="button"
            onClick={handleExecuteNextStep}
            className="w-full min-h-[44px] px-4 py-2.5 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] font-mono text-xs font-semibold uppercase tracking-wider rounded-[2px] flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <span>{nextStep.actionLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              handlePlayClick();
              onNavigate('focus');
            }}
            className="w-full min-h-[38px] px-3 py-1.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-xs rounded-[2px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <span>Open Focus Command Center</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* =====================================================================
          ROW 3 LEFT (Desktop: 7 cols · Mobile: #5) — YOUR JOURNEY SO FAR
         ===================================================================== */}
      <div className="order-5 lg:order-4 lg:col-span-7 flex flex-col">
        <JourneyProgressSection
          evidence={evidence}
          periodDays={activityPeriodDays}
          onChangePeriod={setActivityPeriodDays}
          visibleGrowthSummaries={visibleGrowthSummaries}
          visibleCategoryIds={visibleCategoryIds}
          onToggleDashboardCategory={handleToggleDashboardCategory}
          onNavigateAnalytics={() => onNavigate('analytics')}
          onOpenGrowthJourney={() => handleOpenJourney('grown')}
          onNavigateCategoryTab={(tab) => {
            if (tab === 'journey') handleOpenJourney('becoming');
            else onNavigate(tab);
          }}
          soundEnabled={soundEnabled}
          onPlayClick={handlePlayClick}
        />
      </div>

      {/* =====================================================================
          ROW 3 RIGHT (Desktop: 5 cols · Mobile: #7) — CAPACITY & GROWTH + RECOVERY
         ===================================================================== */}
      <div className="order-7 lg:order-5 lg:col-span-5 flex flex-col">
        <CapacityGrowthPanel
          character={character}
          capacity={capacity}
          inventory={inventory}
          onConsumeItem={onConsumeItem}
          onNavigateStats={() => onNavigate('stats')}
          onPlayClick={handlePlayClick}
        />
      </div>

      {/* =====================================================================
          ROW 4 LEFT (Desktop: 7 cols · Mobile: #4) — TODAY'S COMMITMENTS
         ===================================================================== */}
      <div className="order-4 lg:order-6 lg:col-span-7 flex flex-col">
        <TodaysCommitmentsSection
          featuredQuests={todayCommitments.featured}
          activeCount={todayCommitments.activeCount}
          completedCount={todayCommitments.completedCount}
          totalCount={todayCommitments.totalCount}
          completionPercent={todayCommitments.completionPercent}
          effectiveState={effectiveState}
          onToggleQuest={onToggleQuest}
          onViewAllCommitments={() => onNavigate('quests')}
          onPlayClick={handlePlayClick}
        />
      </div>

      {/* =====================================================================
          ROW 4 RIGHT (Desktop: 5 cols · Mobile: #8) — MISSION TRACKS & REFLECTION
         ===================================================================== */}
      <div className="order-8 lg:order-7 lg:col-span-5 flex flex-col gap-5">
        {/* Compact Mission Tracks */}
        <section
          aria-label="Mission Tracks"
          className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="space-y-0.5">
              <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em] block">
                Mission Tracks
              </span>
              <span className="text-xs text-[#A1A1AA] tabular-nums">
                {missions.filter((m) => isMissionActiveForGoals(m, character.goals, journey.pausedMissionIds)).length} active tracks
              </span>
            </div>
            {sortedMissions.length > 3 && (
              <button
                type="button"
                onClick={() => {
                  handlePlayClick();
                  setShowAllMissions((prev) => !prev);
                }}
                className="text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer transition-colors"
              >
                {showAllMissions ? 'Show Fewer' : `All (${sortedMissions.length})`}
              </button>
            )}
          </div>

          {displayedMissions.length === 0 ? (
            <p className="text-xs text-[#71717A]">
              Add a goal in Manage Goals to build a dedicated progression track.
            </p>
          ) : (
            <div className="divide-y divide-[#24242C] border-t border-[#24242C]">
              {displayedMissions.map((m) => {
                const Icon = getMissionIcon(m);
                const missionXpPct = Math.min(100, Math.round((m.xp / Math.max(1, m.xpNeeded)) * 100));
                const isPaused = journey.pausedMissionIds.includes(m.id);

                return (
                  <div
                    key={m.id}
                    className={`py-3 space-y-2 ${isPaused ? 'opacity-70' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          handlePlayClick();
                          setSelectedMission(m);
                        }}
                        className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group flex-1"
                      >
                        <Icon className="w-4 h-4 text-[#A1A1AA] group-hover:text-[#FAFAFA] shrink-0" />
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-[#FAFAFA] group-hover:text-[#DC2626] transition-colors block truncate">
                            {m.name}
                          </span>
                          <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
                            Lv.{m.level} · {m.xp}/{m.xpNeeded} XP{isPaused ? ' · Paused' : ''}
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleTogglePauseMission(m.id)}
                        title={isPaused ? 'Resume Track' : 'Pause Track Without Losing Progress'}
                        className="min-h-[32px] px-2.5 py-1 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-[10px] rounded-[2px] flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                      >
                        {isPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                        <span>{isPaused ? 'Resume' : 'Pause'}</span>
                      </button>
                    </div>

                    <div className="w-full h-1 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${isPaused ? 'bg-[#71717A]' : 'bg-[#DC2626]'}`}
                        style={{ width: `${missionXpPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Optional Daily Reflection */}
        <section
          aria-label="Optional Daily Reflection"
          className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 flex flex-col justify-between gap-4 flex-1"
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em]">
                Optional Daily Reflection
              </span>
              <span className="text-[11px] font-mono text-[#71717A] flex items-center gap-1">
                <Lock className="w-3 h-3" />
                Private
              </span>
            </div>

            {todayReflection ? (
              <div className="space-y-1.5 pt-1 text-xs">
                {todayReflection.proudOf && (
                  <p className="text-[#FAFAFA] leading-relaxed">
                    <span className="text-[#71717A] font-mono text-[11px] mr-1.5">Proud of:</span>
                    {todayReflection.proudOf}
                  </p>
                )}
                {todayReflection.gratefulFor && (
                  <p className="text-[#A1A1AA] leading-relaxed">
                    <span className="text-[#71717A] font-mono text-[11px] mr-1.5">Grateful for:</span>
                    {todayReflection.gratefulFor}
                  </p>
                )}
                {!todayReflection.proudOf && !todayReflection.gratefulFor && (
                  <p className="text-[#A1A1AA] leading-relaxed">
                    {todayReflection.learned || todayReflection.whatWasDifficult || todayReflection.tomorrowIntention}
                  </p>
                )}
              </div>
            ) : reflectionDismissedToday ? (
              <p className="text-xs text-[#71717A] leading-relaxed">
                Skipped for today with zero penalty. Open a quiet note anytime you want.
              </p>
            ) : (
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                Note something you are proud of, grateful for, or learned today. Completely optional — skip anytime without penalty.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2 pt-3 border-t border-[#24242C]">
            <button
              type="button"
              onClick={() => {
                handlePlayClick();
                setIsReflectionModalOpen(true);
              }}
              className="flex-1 min-h-[40px] px-3.5 py-2 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#383844] hover:border-[#DC2626] text-[#FAFAFA] font-mono text-xs rounded-[2px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <PenLine className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>{todayReflection ? 'Edit Today’s Note' : 'Write Reflection'}</span>
            </button>
            {!todayReflection && !reflectionDismissedToday && (
              <button
                type="button"
                onClick={handleSkipReflectionToday}
                className="min-h-[40px] px-3 py-2 bg-transparent hover:bg-[#19191F] border border-[#24242C] text-[#71717A] hover:text-[#FAFAFA] font-mono text-xs rounded-[2px] cursor-pointer transition-colors whitespace-nowrap"
              >
                Skip Today
              </button>
            )}
          </div>
        </section>
      </div>

      {/* =====================================================================
          ROW 5 LEFT (Desktop: 8 cols · Mobile: #6) — MOMENTS THAT MATTER
         ===================================================================== */}
      <div className="order-6 lg:order-8 lg:col-span-8 flex flex-col">
        <MomentsThatMatterSection
          moments={moments}
          onOpenAchievements={() => onNavigate('achievements')}
          onOpenJourneyArchive={() => handleOpenJourney('built')}
          onOpenMomentsTab={() => handleOpenJourney('moments')}
          onOpenLegacyTree={() => onNavigate('legacy-tree')}
          onPlayClick={handlePlayClick}
        />
      </div>

      {/* =====================================================================
          ROW 5 RIGHT (Desktop: 4 cols · Mobile: #9) — CONSISTENCY & GUILDS
         ===================================================================== */}
      <aside
        aria-label="Consistency and Community"
        className="order-9 lg:order-9 lg:col-span-4 bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 flex flex-col justify-between gap-5"
      >
        {/* Consistency Rhythm */}
        <div className="space-y-3">
          <div className="flex items-start gap-3">
            <Flame className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
            <div className="space-y-1 tabular-nums">
              <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em] block">
                Consistency Rhythm
              </span>
              <p className="font-display text-lg text-[#FAFAFA]">
                {streak?.currentStreak ?? 0} {(streak?.currentStreak ?? 0) === 1 ? 'Day' : 'Days'} Current
              </p>
              <p className="text-xs text-[#A1A1AA]">
                Longest preserved: {streak?.longestStreak ?? 0} {(streak?.longestStreak ?? 0) === 1 ? 'day' : 'days'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              handlePlayClick();
              onNavigate('calendar');
            }}
            className="w-full min-h-[38px] px-3 py-1.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#FAFAFA] font-mono text-xs rounded-[2px] flex items-center justify-between cursor-pointer transition-colors"
          >
            <span>Consistency Ledger</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#A1A1AA]" />
          </button>
        </div>

        {/* Collective Guilds Access */}
        <div className="pt-4 border-t border-[#24242C] space-y-3">
          <div className="flex items-start gap-3">
            <Shield className="w-5 h-5 text-[#A1A1AA] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em] block">
                Guilds &amp; Accountability
              </span>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                Build alongside disciplined peers while keeping personal reflections strictly private.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              handlePlayClick();
              onNavigate('guilds');
            }}
            className="w-full min-h-[38px] px-3 py-1.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#383844] hover:border-[#DC2626] text-[#FAFAFA] font-mono text-xs rounded-[2px] flex items-center justify-between cursor-pointer transition-colors"
          >
            <span>Open Guild Hub</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#DC2626]" />
          </button>
        </div>
      </aside>

      {selectedMission && (
        <MissionDashboardModal
          mission={selectedMission}
          character={character}
          soundEnabled={soundEnabled}
          onClose={() => setSelectedMission(null)}
          onUpdateMission={handleUpdateMission}
          onLogLearning={onLogLearning}
          onLogBusiness={onLogBusiness}
          onLogFaith={onLogFaith}
          onLogFitness={onLogFitness}
          learningLogs={learningLogs}
        />
      )}

      {isReflectionModalOpen && (
        <PersonalReflectionModal
          isOpen={isReflectionModalOpen}
          date={todayStr}
          existingReflection={todayReflection}
          onSave={handleSaveReflection}
          onSkipToday={handleSkipReflectionToday}
          onClose={() => setIsReflectionModalOpen(false)}
          soundEnabled={soundEnabled}
        />
      )}
    </div>
  );
}
