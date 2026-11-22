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
  buildAccomplishmentsTimeline,
  computeGrowthComparisons,
  deriveMissionPurpose,
  detectReturnAndDayContext,
  getNextMeaningfulStep,
  getTimeOfDayGreeting,
  normalizePersonalJourney
} from '../data/journeyData';
import {
  getActiveUserGoals,
  getEligibleDailyQuests,
  getPrimaryUserGoal,
  getVisibleCompletedQuests
} from '../data/goalManagementData';
import {
  Trophy,
  Coins,
  Flame,
  Zap,
  Heart,
  ChevronRight,
  ArrowRight,
  HeartPulse,
  Camera,
  Shield,
  BookOpen,
  Video,
  Compass,
  Dumbbell,
  Target,
  Bookmark,
  Check,
  Pause,
  Play,
  SlidersHorizontal,
  PenLine,
  TreePine,
  Star,
  Lock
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
}

const PACE_OPTIONS: { mode: DayContextMode; label: string }[] = [
  { mode: 'active', label: 'Focused' },
  { mode: 'rest', label: 'Rest Day' },
  { mode: 'difficult', label: 'Difficult Day' },
  { mode: 'paused_goals', label: 'Paused' }
];

const CATEGORY_LABELS: Record<DashboardProgressCategory, string> = {
  study: 'Study & Learning',
  fitness: 'Physical Training',
  faith: 'Faith & Devotion',
  business: 'Career & Craft',
  discipline: 'Daily Consistency',
  custom: 'Personal Ambitions'
};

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
  onOpenJourneyTab
}: DashboardProps) {
  const [selectedMission, setSelectedMission] = useState<Mission | null>(null);
  const [showCustomizeCategories, setShowCustomizeCategories] = useState(false);
  const [isReflectionModalOpen, setIsReflectionModalOpen] = useState(false);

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

  const pace = useMemo(
    () => detectReturnAndDayContext(effectiveState, todayStr),
    [effectiveState, todayStr]
  );

  const nextStep = useMemo(
    () => getNextMeaningfulStep(effectiveState, todayStr),
    [effectiveState, todayStr]
  );

  const growthSummaries = useMemo(
    () => computeGrowthComparisons(effectiveState),
    [effectiveState]
  );

  const timeline = useMemo(
    () => buildAccomplishmentsTimeline(effectiveState),
    [effectiveState]
  );

  const visibleCategoryIds = journey.dashboardPreferences.visibleCategories.length > 0
    ? journey.dashboardPreferences.visibleCategories
    : DEFAULT_VISIBLE_CATEGORIES;

  const visibleGrowthSummaries = useMemo(
    () => growthSummaries.filter((g) => visibleCategoryIds.includes(g.id)),
    [growthSummaries, visibleCategoryIds]
  );

  const hpPercent = Math.min(100, Math.round(((character.hp ?? 0) / Math.max(1, character.maxHp ?? 100)) * 100));
  const energyPercent = Math.min(100, Math.round(((character.energy ?? 0) / Math.max(1, character.maxEnergy ?? 50)) * 100));
  const xpPercent = Math.min(100, Math.round(((character.xp ?? 0) / Math.max(1, character.xpNeeded ?? 100)) * 100));

  const todayActiveQuests = useMemo(
    () => getEligibleDailyQuests(quests, character.goals, todayStr),
    [quests, character.goals, todayStr]
  );
  const todayCompletedQuests = useMemo(
    () => getVisibleCompletedQuests(quests, todayStr),
    [quests, todayStr]
  );
  const completedToday = todayCompletedQuests.length;
  const totalToday = todayActiveQuests.length + todayCompletedQuests.length;
  const questsPct = totalToday > 0 ? Math.round((completedToday / totalToday) * 100) : 0;

  const featuredCommitments = useMemo(
    () => [...todayActiveQuests, ...todayCompletedQuests].slice(0, 4),
    [todayActiveQuests, todayCompletedQuests]
  );

  const activeAmbitions = journey.identity.longTermAmbitions.filter((a) => a.status === 'active');
  const activeUserGoals = useMemo(() => getActiveUserGoals(character.goals), [character.goals]);
  const primaryGoal = useMemo(() => getPrimaryUserGoal(character.goals), [character.goals]);
  const todayReflection = journey.reflections.find((r) => r.date === todayStr);
  const reflectionDismissedToday = (journey.dashboardPreferences.dismissedReflectionDates || []).includes(todayStr);

  const recentHighlights = useMemo(() => timeline.slice(0, 3), [timeline]);
  const recentMemory = journey.memories[0] || null;
  const recentAchievements = useMemo(
    () =>
      achievements
        .filter((a) => a.unlocked)
        .sort((a, b) => {
          const d1 = a.unlockedAt ? new Date(a.unlockedAt).getTime() : 0;
          const d2 = b.unlockedAt ? new Date(b.unlockedAt).getTime() : 0;
          return d2 - d1;
        })
        .slice(0, 2),
    [achievements]
  );

  const hpPotion = inventory.find((i) => i.id === 'potion_hp');
  const energyDrink = inventory.find((i) => i.id === 'energy_drink');

  const applyJourneyUpdate = (updater: (prev: PersonalJourneyData) => PersonalJourneyData) => {
    if (onUpdateJourney) {
      onUpdateJourney(updater);
    } else {
      onUpdateState({ personalJourney: updater(journey) });
    }
  };

  const handleSelectDayMode = (mode: DayContextMode) => {
    playSound('click', soundEnabled);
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
    playSound('click', soundEnabled);
    applyJourneyUpdate((prev) => {
      const current = prev.dashboardPreferences.visibleCategories;
      const exists = current.includes(catId);
      // Keep at least 1 category visible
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
    playSound('click', soundEnabled);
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
    playSound('click', soundEnabled);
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
    playSound('click', soundEnabled);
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
    playSound('click', soundEnabled);
    if (onOpenJourneyTab) {
      onOpenJourneyTab(subTab);
    } else {
      onNavigate('journey');
    }
  };

  const handleExecuteNextStep = () => {
    playSound('click', soundEnabled);
    if (nextStep.actionType === 'toggle_quest' && nextStep.targetId && onToggleQuest) {
      onToggleQuest(nextStep.targetId);
    } else if (nextStep.actionType === 'open_reflection') {
      setIsReflectionModalOpen(true);
    } else if (nextStep.actionType === 'navigate' && nextStep.targetId) {
      if (nextStep.targetId === 'journey') {
        const subTab: JourneyDimensionTab =
          !journey.identity.futureSelfTitle && journey.identity.personalValues.length === 0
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

  return (
    <div className="space-y-6">
      {/* 1. Personal Greeting, Identity & Today's Pace */}
      <section className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <ProfileAvatar
              avatar={character.avatar}
              equippedFrame={character.equippedFrame}
              level={character.level}
              size="md"
              showLevelBadge={true}
              isClickable={!!onEditIdentity}
              onClick={onEditIdentity}
            />
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em] tabular-nums">
                <span>Day {journeyDay} of Your Journey</span>
                <span className="text-[#383844]">/</span>
                <span className="text-[#A1A1AA]">{character.rank}</span>
                <span className="text-[#383844]">·</span>
                <span className="text-[#FAFAFA] truncate">{character.activeTitle}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-xl sm:text-2xl text-[#FAFAFA] tracking-tight">
                  {getTimeOfDayGreeting(character.name)}
                </h1>
                {onEditIdentity && (
                  <button
                    type="button"
                    onClick={onEditIdentity}
                    title="Edit Identity"
                    className="p-1.5 rounded-[2px] bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="text-xs text-[#A1A1AA] leading-relaxed max-w-2xl">
                {paceMeta.guidance}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="bg-[#0B0B0E] border border-[#24242C] px-3.5 py-2 rounded-[2px] flex items-center gap-2 font-mono text-xs tabular-nums">
              <Coins className="w-4 h-4 text-[#A1A1AA]" />
              <span className="font-bold text-[#FAFAFA]">{(character.coins ?? 0).toLocaleString()}</span>
              <span className="text-[#71717A] uppercase text-[10px] tracking-wider">Coins</span>
            </div>
            <button
              type="button"
              onClick={() => handleOpenJourney('built')}
              className="min-h-[40px] px-4 py-2 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#383844] hover:border-[#DC2626] text-[#FAFAFA] font-mono text-xs uppercase tracking-wider rounded-[2px] flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Bookmark className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>My Journey</span>
            </button>
          </div>
        </div>

        {/* Today's Pace Selector */}
        <div className="pt-4 border-t border-[#24242C] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em]">
            Today&apos;s Pace
            <span className="text-[#383844] mx-2">/</span>
            <span className="text-[#A1A1AA] normal-case tracking-normal font-sans">
              {paceMeta.affirmation}
            </span>
          </div>

          <div
            role="group"
            aria-label="Select today's pace"
            className="inline-grid grid-cols-4 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-1 gap-1 shrink-0"
          >
            {PACE_OPTIONS.map((opt) => {
              const active = pace.todayMode === opt.mode;
              return (
                <button
                  key={opt.mode}
                  type="button"
                  onClick={() => handleSelectDayMode(opt.mode)}
                  className={`px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-wider rounded-[2px] cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#DC2626] text-[#FAFAFA] font-semibold'
                      : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#19191F]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Gentle Support / Welcome Back Panel (Difficult Day, Rest Day, Paused, or Returning After Absence) */}
      {pace.needsGentleSupport && (
        <section
          id="gentle-support-panel"
          className="bg-[#121216] border border-[#383844] rounded-[2px] p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#A1A1AA]">
                {pace.isReturningAfterAbsence
                  ? `Welcome Back · ${pace.daysSinceLastActive} Days Since Your Last Entry`
                  : paceMeta.label}
              </div>
              <h2 className="font-display text-base text-[#FAFAFA]">
                Everything you have built is still here.
              </h2>
              <p className="text-xs text-[#A1A1AA] leading-relaxed max-w-2xl">
                {pace.isReturningAfterAbsence
                  ? 'Stepping away does not erase your work. Your past milestones, logs, and memories remain permanently yours. Start with one small step whenever you are ready.'
                  : pace.todayMode === 'difficult'
                    ? 'A hard day is not a setback to who you are becoming. You do not need to finish everything today — protecting your peace or taking one small step is enough.'
                    : pace.todayMode === 'rest'
                      ? 'Rest days sustain long-term discipline. Take today to recover without guilt — your history and achievements stay intact.'
                      : 'Your paused goals are waiting quietly without penalty. Resume them when life has room again.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleOpenJourney('built')}
              className="min-h-[40px] px-4 py-2 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#FAFAFA] font-mono text-xs uppercase tracking-wider rounded-[2px] flex items-center gap-2 cursor-pointer transition-colors shrink-0 self-start"
            >
              <span>See What You&apos;ve Built</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#DC2626]" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#24242C] text-xs font-mono tabular-nums">
            <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
              <span className="text-[10px] text-[#71717A] uppercase block">Days Recorded</span>
              <span className="text-base text-[#FAFAFA] font-bold">{pace.builtProof.activeDays}</span>
            </div>
            <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
              <span className="text-[10px] text-[#71717A] uppercase block">Peak Consistency</span>
              <span className="text-base text-[#FAFAFA] font-bold">{pace.builtProof.longestStreak} Days</span>
            </div>
            <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
              <span className="text-[10px] text-[#71717A] uppercase block">Study Logged</span>
              <span className="text-base text-[#FAFAFA] font-bold">{pace.builtProof.studyHours}h</span>
            </div>
            <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
              <span className="text-[10px] text-[#71717A] uppercase block">Achievements &amp; Memories</span>
              <span className="text-base text-[#FAFAFA] font-bold">
                {pace.builtProof.unlockedAchievements + pace.builtProof.memoriesSaved}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* 3. Personal Direction + Next Meaningful Step */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Personal Direction */}
        <div className="lg:col-span-7 bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em]">
                Personal Direction
              </span>
              <button
                type="button"
                onClick={() => handleOpenJourney('becoming')}
                className="text-[11px] font-mono text-[#A1A1AA] hover:text-[#FAFAFA] uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>Who I&apos;m Becoming</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {journey.identity.futureSelfTitle ? (
              <div className="space-y-2">
                <h2 className="font-display text-lg text-[#FAFAFA] tracking-tight">
                  {journey.identity.futureSelfTitle}
                </h2>
                {(journey.identity.futureSelfVision || journey.identity.whyIStarted) && (
                  <p className="text-xs text-[#A1A1AA] leading-relaxed">
                    {journey.identity.futureSelfVision || journey.identity.whyIStarted}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <h2 className="font-display text-base text-[#FAFAFA]">
                  Name the person you are becoming
                </h2>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  Define your personal vision, why you started, and the values you want to live by so every daily commitment stays anchored to your own direction.
                </p>
              </div>
            )}

            {journey.identity.personalValues.length > 0 && (
              <div className="pt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono text-[#A1A1AA]">
                <span className="text-[#71717A] uppercase">Values:</span>
                {journey.identity.personalValues.map((val, idx) => (
                  <React.Fragment key={val}>
                    {idx > 0 && <span className="text-[#383844]">·</span>}
                    <span className="text-[#FAFAFA]">{val}</span>
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[#24242C] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {primaryGoal ? (
              <div className="min-w-0 space-y-0.5">
                <span className="text-[10px] font-mono text-[#DC2626] uppercase tracking-wider font-semibold flex items-center gap-1">
                  <Star className="w-3 h-3 fill-[#DC2626]" />
                  <span>
                    Primary Goal · {primaryGoal.category}
                    {activeUserGoals.length > 1 ? ` · +${activeUserGoals.length - 1} Active` : ''}
                  </span>
                </span>
                <p className="text-xs font-semibold text-[#FAFAFA] truncate">
                  {primaryGoal.text}
                </p>
                {primaryGoal.target && (
                  <p className="text-[11px] text-[#71717A] truncate">
                    Target: {primaryGoal.target}
                  </p>
                )}
              </div>
            ) : activeAmbitions.length > 0 ? (
              <div className="min-w-0">
                <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                  Active Ambition
                </span>
                <p className="text-xs font-medium text-[#FAFAFA] truncate">
                  {activeAmbitions[0].title}
                </p>
              </div>
            ) : (
              <span className="text-xs text-[#71717A]">
                No active goals configured yet.
              </span>
            )}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onNavigate('goals');
                  playSound('click', soundEnabled);
                }}
                className="text-xs font-mono text-[#FAFAFA] hover:text-[#DC2626] uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors shrink-0"
              >
                <Target className="w-3.5 h-3.5 text-[#DC2626]" />
                <span>Manage Goals</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenJourney('becoming')}
                className="text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors shrink-0"
              >
                <span>{journey.identity.futureSelfTitle ? 'Refine' : 'Set Direction'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Next Meaningful Step */}
        <div className="lg:col-span-5 bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <span className="text-[11px] font-mono text-[#DC2626] uppercase tracking-[0.14em] block font-semibold">
              Next Meaningful Step
            </span>
            <h2 className="font-display text-base text-[#FAFAFA] leading-snug">
              {nextStep.title}
            </h2>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              {nextStep.detail}
            </p>
          </div>

          <div className="pt-4 border-t border-[#24242C] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleExecuteNextStep}
              className="w-full min-h-[44px] px-4 py-2.5 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] font-mono text-xs font-semibold uppercase tracking-wider rounded-[2px] flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <span>{nextStep.actionLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* 4. Today's Commitments (Purpose-Connected) + Vitals & Recovery Supplies */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Today's Commitments */}
        <div className="lg:col-span-8 bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em] block">
                  Today&apos;s Commitments
                </span>
                <p className="text-xs text-[#A1A1AA] mt-0.5 tabular-nums">
                  {completedToday} of {totalToday} completed ({questsPct}%) · Connected to your direction
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onNavigate('quests');
                  playSound('click', soundEnabled);
                }}
                className="min-h-[36px] px-3 py-1.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#FAFAFA] font-mono text-[11px] uppercase tracking-wider rounded-[2px] flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>All Commitments</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {featuredCommitments.length === 0 ? (
              <div className="p-5 bg-[#0B0B0E] border border-dashed border-[#24242C] rounded-[2px] text-xs text-[#71717A]">
                No commitments scheduled for today. Visit Daily Quests to add one aligned with your goals.
              </div>
            ) : (
              <div className="divide-y divide-[#24242C] border border-[#24242C] bg-[#0B0B0E] rounded-[2px]">
                {featuredCommitments.map((quest) => {
                  const purpose = deriveMissionPurpose(quest, effectiveState);
                  return (
                    <button
                      key={quest.id}
                      type="button"
                      disabled={!onToggleQuest || quest.completed}
                      onClick={() => !quest.completed && onToggleQuest && onToggleQuest(quest.id)}
                      className={`w-full text-left p-3.5 transition-colors flex items-start justify-between gap-3 ${
                        quest.completed
                          ? 'cursor-default'
                          : 'hover:bg-[#19191F] cursor-pointer disabled:cursor-default'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`mt-0.5 w-4 h-4 rounded-[2px] border flex items-center justify-center shrink-0 transition-colors ${
                            quest.completed
                              ? 'border-[#DC2626] bg-[#DC2626]/20 text-[#DC2626]'
                              : 'border-[#383844] bg-[#08080A]'
                          }`}
                        >
                          {quest.completed && <Check className="w-3 h-3" />}
                        </div>
                        <div className="space-y-1 min-w-0">
                          <div className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider">
                            Direction · <span className="text-[#A1A1AA]">{purpose.direction}</span>
                          </div>
                          <p
                            className={`text-xs font-medium leading-snug ${
                              quest.completed ? 'line-through text-[#71717A]' : 'text-[#FAFAFA]'
                            }`}
                          >
                            {purpose.commitment}
                          </p>
                          <p className="text-[11px] text-[#71717A] leading-relaxed line-clamp-1">
                            {purpose.whyItMatters}
                          </p>
                        </div>
                      </div>

                      <div className="text-right text-[10px] font-mono shrink-0 tabular-nums text-[#71717A]">
                        <div className={quest.completed ? 'text-[#71717A]' : 'text-[#FAFAFA]'}>
                          +{quest.xpReward} XP
                        </div>
                        <div>+{quest.coinReward} CR</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="w-full h-1.5 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
            <div
              className="h-full bg-[#DC2626] transition-all duration-300"
              style={{ width: `${questsPct}%` }}
            />
          </div>
        </div>

        {/* Energy, Progression & Recovery Supplies */}
        <div className="lg:col-span-4 bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em]">
              <span>Capacity &amp; Growth</span>
              <span className="text-[#FAFAFA] tabular-nums">LVL {character.level}</span>
            </div>

            {/* Resilience (HP) */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-[11px] font-mono tabular-nums">
                <span className="text-[#A1A1AA] flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-[#DC2626]" />
                  <span>Resilience</span>
                </span>
                <span className="text-[#FAFAFA]">{character.hp}/{character.maxHp}</span>
              </div>
              <div className="w-full h-1.5 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
                <div className="h-full bg-[#DC2626] transition-all duration-300" style={{ width: `${hpPercent}%` }} />
              </div>
            </div>

            {/* Attention Energy (EP) */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-[11px] font-mono tabular-nums">
                <span className="text-[#A1A1AA] flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-[#FAFAFA]" />
                  <span>Attention Reserve</span>
                </span>
                <span className="text-[#FAFAFA]">{character.energy}/{character.maxEnergy}</span>
              </div>
              <div className="w-full h-1.5 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
                <div className="h-full bg-[#FAFAFA] transition-all duration-300" style={{ width: `${energyPercent}%` }} />
              </div>
            </div>

            {/* Level XP */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-[11px] font-mono tabular-nums">
                <span className="text-[#A1A1AA]">Level Progress</span>
                <span className="text-[#FAFAFA]">
                  {(character.xp ?? 0).toLocaleString()}/{(character.xpNeeded ?? 100).toLocaleString()} XP
                </span>
              </div>
              <div className="w-full h-1.5 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
                <div className="h-full bg-[#A1A1AA] transition-all duration-300" style={{ width: `${xpPercent}%` }} />
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-4 border-t border-[#24242C]">
            <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em] block">
              Recovery Supplies
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!hpPotion || hpPotion.quantity <= 0 || character.hp >= character.maxHp}
                onClick={() => onConsumeItem('potion_hp')}
                className="min-h-[44px] flex flex-col items-center justify-center p-2.5 bg-[#0B0B0E] hover:bg-[#19191F] disabled:opacity-35 border border-[#24242C] hover:border-[#DC2626]/50 rounded-[2px] cursor-pointer text-[#FAFAFA] transition-colors gap-1"
              >
                <HeartPulse className="w-4 h-4 text-[#DC2626]" />
                <span className="text-xs font-medium">Restore HP</span>
                <span className="text-[10px] font-mono text-[#71717A] tabular-nums">
                  Qty {hpPotion?.quantity || 0}
                </span>
              </button>

              <button
                type="button"
                disabled={!energyDrink || energyDrink.quantity <= 0 || character.energy >= character.maxEnergy}
                onClick={() => onConsumeItem('energy_drink')}
                className="min-h-[44px] flex flex-col items-center justify-center p-2.5 bg-[#0B0B0E] hover:bg-[#19191F] disabled:opacity-35 border border-[#24242C] hover:border-[#383844] rounded-[2px] cursor-pointer text-[#FAFAFA] transition-colors gap-1"
              >
                <Zap className="w-4 h-4 text-[#FAFAFA]" />
                <span className="text-xs font-medium">Recharge EP</span>
                <span className="text-[10px] font-mono text-[#71717A] tabular-nums">
                  Qty {energyDrink?.quantity || 0}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Journey Progress (Customizable Categories + Mission Tracks) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.16em] block">
              Journey Progress
            </span>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Honest growth from your real recorded logs — choose the areas you want to see here.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowCustomizeCategories((prev) => !prev);
                playSound('click', soundEnabled);
              }}
              className="min-h-[36px] px-3 py-1.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-[11px] uppercase tracking-wider rounded-[2px] flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{showCustomizeCategories ? 'Done' : 'Customize View'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenJourney('grown')}
              className="min-h-[36px] px-3 py-1.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#FAFAFA] font-mono text-[11px] uppercase tracking-wider rounded-[2px] flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Full Growth View</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {showCustomizeCategories && (
          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4 space-y-2.5">
            <div className="text-[11px] font-mono text-[#71717A] uppercase tracking-wider">
              Select Dashboard Progress Areas
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(CATEGORY_LABELS) as DashboardProgressCategory[]).map((catId) => {
                const isSelected = visibleCategoryIds.includes(catId);
                return (
                  <button
                    key={catId}
                    type="button"
                    onClick={() => handleToggleDashboardCategory(catId)}
                    className={`px-3 py-1.5 text-xs font-mono rounded-[2px] border cursor-pointer transition-colors ${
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
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleGrowthSummaries.map((metric) => (
            <div
              key={metric.id}
              className="bg-[#121216] border border-[#24242C] rounded-[2px] p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-[#FAFAFA] uppercase tracking-wider font-semibold">
                    {metric.title}
                  </span>
                  <span className="text-[10px] font-mono text-[#A1A1AA] tabular-nums">
                    {metric.deltaLabel}
                  </span>
                </div>

                {metric.hasData ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#71717A] tabular-nums">
                      <span>Started: {metric.startLabel}</span>
                      <span className="text-[#FAFAFA] font-semibold">Now: {metric.currentLabel}</span>
                    </div>
                    <p className="text-xs text-[#A1A1AA] leading-relaxed">
                      {metric.evidenceSummary}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-[#71717A] leading-relaxed">
                    {metric.evidenceSummary}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (metric.actionTab === 'journey') {
                    handleOpenJourney('becoming');
                  } else {
                    onNavigate(metric.actionTab);
                    playSound('click', soundEnabled);
                  }
                }}
                className="text-[11px] font-mono text-[#A1A1AA] hover:text-[#FAFAFA] uppercase tracking-wider flex items-center justify-between pt-2 border-t border-[#24242C] cursor-pointer transition-colors"
              >
                <span>{metric.actionLabel}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Mission Tracks (with Pause/Resume without erasing progress) */}
        <div className="pt-2 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.16em]">
                Active Mission Tracks
              </span>
              <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
                {missions.filter((m) => !journey.pausedMissionIds.includes(m.id)).length} Active ·{' '}
                {missions.filter((m) => journey.pausedMissionIds.includes(m.id)).length} Paused
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                onNavigate('goals');
                playSound('click', soundEnabled);
              }}
              className="min-h-[34px] px-3 py-1 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#FAFAFA] font-mono text-[11px] uppercase tracking-wider rounded-[2px] flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Target className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>Manage Goals</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {missions.map((m) => {
              const Icon = getMissionIcon(m);
              const missionXpPct = Math.min(100, Math.round((m.xp / Math.max(1, m.xpNeeded)) * 100));
              const isPaused = journey.pausedMissionIds.includes(m.id);

              return (
                <div
                  key={m.id}
                  className={`bg-[#121216] border rounded-[2px] p-5 flex flex-col justify-between transition-colors ${
                    isPaused
                      ? 'border-[#24242C] opacity-75'
                      : 'border-[#24242C] hover:border-[#383844]'
                  }`}
                >
                  <div className="space-y-3.5">
                    <div className="flex justify-between items-start gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] text-[#FAFAFA] flex items-center justify-center shrink-0">
                          <Icon className="w-4.5 h-4.5" />
                        </div>
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2 text-[10px] font-mono text-[#71717A] uppercase tracking-wider tabular-nums">
                            <span>Level {m.level}</span>
                            <span className="text-[#383844]">·</span>
                            <span className="text-[#A1A1AA]">{m.rank.split(' ')[0]}</span>
                            {isPaused && (
                              <>
                                <span className="text-[#383844]">·</span>
                                <span className="text-[#FAFAFA]">Paused</span>
                              </>
                            )}
                          </div>
                          <h3 className="text-sm font-semibold text-[#FAFAFA] tracking-tight truncate">
                            {m.name}
                          </h3>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleTogglePauseMission(m.id)}
                        title={isPaused ? 'Resume Track' : 'Pause Track Without Losing Progress'}
                        className="px-2.5 py-1.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-[10px] uppercase tracking-wider rounded-[2px] flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                      >
                        {isPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                        <span>{isPaused ? 'Resume' : 'Pause'}</span>
                      </button>
                    </div>

                    <p className="text-xs text-[#A1A1AA] line-clamp-2 leading-relaxed">
                      {m.originalGoal || m.description}
                    </p>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px] font-mono tabular-nums">
                        <span className="text-[#71717A] uppercase tracking-wider">Track Progress</span>
                        <span className="text-[#FAFAFA]">
                          {m.xp} / {m.xpNeeded} XP ({missionXpPct}%)
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${isPaused ? 'bg-[#71717A]' : 'bg-[#DC2626]'}`}
                          style={{ width: `${missionXpPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMission(m);
                      playSound('click', soundEnabled);
                    }}
                    className="mt-4 w-full min-h-[42px] py-2 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#FAFAFA] font-mono text-xs uppercase tracking-wider rounded-[2px] flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <span>Manage Track</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#A1A1AA]" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Personal Highlights & Optional Daily Reflection */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Personal Highlights */}
        <div className="lg:col-span-7 bg-[#121216] border border-[#24242C] rounded-[2px] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em]">
                Personal Highlights
              </span>
              <button
                type="button"
                onClick={() => handleOpenJourney('built')}
                className="text-[11px] font-mono text-[#A1A1AA] hover:text-[#FAFAFA] uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>Open Archive</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {recentHighlights.length === 0 && !recentMemory && recentAchievements.length === 0 ? (
              <div className="p-4 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] space-y-2">
                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  Your real accomplishments, saved moments, and achievements will gather here as you build your life story.
                </p>
                <button
                  type="button"
                  onClick={() => handleOpenJourney('moments')}
                  className="text-xs font-mono text-[#DC2626] hover:text-[#FAFAFA] uppercase tracking-wider cursor-pointer transition-colors"
                >
                  Save Your First Moment →
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#24242C] border border-[#24242C] bg-[#0B0B0E] rounded-[2px]">
                {recentMemory && (
                  <div className="px-3.5 py-3 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Bookmark className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-mono text-[#71717A] uppercase">
                          Saved Moment · {recentMemory.date}
                        </div>
                        <p className="text-xs font-semibold text-[#FAFAFA] truncate">
                          {recentMemory.title}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenJourney('moments')}
                      className="text-[10px] font-mono text-[#A1A1AA] hover:text-[#FAFAFA] uppercase shrink-0 cursor-pointer"
                    >
                      Read
                    </button>
                  </div>
                )}

                {recentHighlights.map((item) => (
                  <div
                    key={item.id}
                    className="px-3.5 py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.highlighted ? (
                        <Star className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                      ) : (
                        <Trophy className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="font-medium text-[#FAFAFA] truncate">{item.title}</p>
                        <span className="text-[10px] font-mono text-[#71717A] uppercase">
                          {item.sourceLabel}
                          {item.date ? ` · ${item.date}` : ''}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2 pt-3 border-t border-[#24242C]">
            <button
              type="button"
              onClick={() => {
                onNavigate('legacy-tree');
                playSound('click', soundEnabled);
              }}
              className="flex-1 min-h-[40px] px-3 py-2 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] rounded-[2px] text-[11px] font-mono uppercase tracking-wider cursor-pointer transition-colors flex items-center justify-center gap-1.5"
            >
              <TreePine className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>Legacy Tree</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate('achievements');
                playSound('click', soundEnabled);
              }}
              className="flex-1 min-h-[40px] px-3 py-2 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] rounded-[2px] text-[11px] font-mono uppercase tracking-wider cursor-pointer transition-colors flex items-center justify-center gap-1.5"
            >
              <Trophy className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>All Achievements</span>
            </button>
          </div>
        </div>

        {/* Optional Daily Reflection */}
        <div className="lg:col-span-5 bg-[#121216] border border-[#24242C] rounded-[2px] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em]">
                Optional Daily Reflection
              </span>
              <span className="text-[10px] font-mono text-[#71717A] flex items-center gap-1">
                <Lock className="w-3 h-3" />
                Private
              </span>
            </div>

            {todayReflection ? (
              <div className="space-y-2 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3.5">
                <div className="text-[10px] font-mono text-[#A1A1AA] uppercase">
                  Recorded Today · {todayStr}
                </div>
                {todayReflection.proudOf && (
                  <p className="text-xs text-[#FAFAFA] leading-relaxed">
                    <span className="text-[#71717A] font-mono uppercase text-[10px] mr-1.5">Proud of:</span>
                    {todayReflection.proudOf}
                  </p>
                )}
                {todayReflection.gratefulFor && (
                  <p className="text-xs text-[#A1A1AA] leading-relaxed">
                    <span className="text-[#71717A] font-mono uppercase text-[10px] mr-1.5">Grateful for:</span>
                    {todayReflection.gratefulFor}
                  </p>
                )}
                {!todayReflection.proudOf && !todayReflection.gratefulFor && (
                  <p className="text-xs text-[#A1A1AA] leading-relaxed">
                    {todayReflection.learned || todayReflection.whatWasDifficult || todayReflection.tomorrowIntention}
                  </p>
                )}
              </div>
            ) : reflectionDismissedToday ? (
              <p className="text-xs text-[#71717A] leading-relaxed">
                Skipped for today — no penalty. You can still open a quiet reflection anytime you want.
              </p>
            ) : (
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                A brief, private space to note something you are grateful for, proud of, or learned today. Completely optional — skip anytime with zero penalty.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2 pt-3 border-t border-[#24242C]">
            <button
              type="button"
              onClick={() => {
                setIsReflectionModalOpen(true);
                playSound('click', soundEnabled);
              }}
              className="flex-1 min-h-[42px] px-4 py-2 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#383844] hover:border-[#DC2626] text-[#FAFAFA] font-mono text-xs uppercase tracking-wider rounded-[2px] flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <PenLine className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>{todayReflection ? 'Edit Today’s Note' : 'Write Reflection'}</span>
            </button>
            {!todayReflection && !reflectionDismissedToday && (
              <button
                type="button"
                onClick={handleSkipReflectionToday}
                className="min-h-[42px] px-3.5 py-2 bg-transparent hover:bg-[#19191F] border border-[#24242C] text-[#71717A] hover:text-[#FAFAFA] font-mono text-[11px] uppercase tracking-wider rounded-[2px] cursor-pointer transition-colors"
              >
                Skip Today
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 7. Consistency & Guilds Access Strip (Preserved Existing Features) */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-5">
        <div className="md:col-span-4 bg-[#121216] border border-[#24242C] rounded-[2px] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 bg-[#0B0B0E] border border-[#24242C] text-[#DC2626] rounded-[2px] shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div className="tabular-nums">
              <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-[0.14em] block">
                Consistency Rhythm
              </span>
              <span className="font-display text-lg text-[#FAFAFA] block">
                {streak?.currentStreak ?? 0} Days Current
              </span>
              <span className="text-[11px] font-mono text-[#71717A]">
                Peak preserved: {streak?.longestStreak ?? 0} days
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onNavigate('calendar');
              playSound('click', soundEnabled);
            }}
            className="w-full min-h-[40px] py-2 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] rounded-[2px] text-xs font-mono uppercase tracking-wider cursor-pointer transition-colors flex items-center justify-center gap-1.5"
          >
            <span>Consistency Ledger</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="md:col-span-8 bg-[#121216] border border-[#24242C] rounded-[2px] p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 bg-[#0B0B0E] border border-[#24242C] text-[#DC2626] rounded-[2px] shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-[#DC2626] uppercase tracking-[0.14em] font-semibold">
                  Collective Sector
                </span>
                <span className="text-[#383844]">/</span>
                <span className="text-sm font-semibold text-[#FAFAFA] tracking-tight">
                  Guilds &amp; Weekly Operations
                </span>
              </div>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                Build alongside disciplined peers, contribute verified missions, and share collective accountability — while your personal reflections remain strictly private.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onNavigate('guilds');
              playSound('click', soundEnabled);
            }}
            className="min-h-[44px] px-5 py-2.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#383844] hover:border-[#DC2626] text-[#FAFAFA] font-mono text-xs font-semibold uppercase tracking-wider rounded-[2px] cursor-pointer transition-colors flex items-center gap-2 shrink-0 self-stretch sm:self-auto justify-center"
          >
            <span>Open Guild Hub</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#DC2626]" />
          </button>
        </div>
      </section>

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
