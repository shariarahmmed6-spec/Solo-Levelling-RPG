import React, { useEffect, useMemo, useState } from 'react';
import {
  AppState,
  Quest,
  BossBattle,
  Character,
  QuestPlanner,
  PersonalJourneyData,
  DayContextMode,
  DailyPlanData,
  PersonalTask,
  FocusSessionRecord
} from '../types';
import {
  Plus,
  Trophy,
  Flame,
  RefreshCw,
  Hourglass,
  Activity,
  Dumbbell,
  BookOpen,
  Compass,
  CheckCircle2,
  Moon,
  Check,
  ChevronDown,
  Clock,
  SlidersHorizontal,
  Target,
  Play,
  ListTodo,
  ArrowRight
} from 'lucide-react';
import { playSound } from '../utils/sound';
import { getTodayDateString } from '../utils/state';
import {
  DAY_CONTEXT_META,
  deriveMissionPurpose,
  detectReturnAndDayContext,
  normalizePersonalJourney
} from '../data/journeyData';
import {
  ParsedQuestDisplay,
  extractEstimatedDuration,
  getMatchedMission,
  getQuestCategoryGroup,
  groupQuestsByCategory,
  parseQuestDisplay
} from '../utils/questDisplay';
import {
  getEligibleDailyQuests,
  getVisibleCompletedQuests
} from '../data/goalManagementData';
import {
  PersonalTaskDraft,
  carryOverAllPersonalTasksToToday,
  carryOverPersonalTaskToToday,
  computeDailyPlanProgress,
  createDefaultDailyPlanData,
  createPersonalTask,
  deletePersonalTask,
  dismissCarryOverTask,
  duplicatePersonalTask,
  getAvailableTaskCategories,
  movePersonalTaskStep,
  movePersonalTaskToToday,
  movePersonalTaskToTomorrow,
  normalizeDailyPlanData,
  reorderPersonalTasks,
  setPersonalTaskCompleted,
  updatePersonalTask
} from '../data/dailyPlanData';
import { DailyPlanHeader } from './daily-plan/DailyPlanHeader';
import { PersonalTaskList } from './daily-plan/PersonalTaskList';

export type { ParsedQuestDisplay };
export { extractEstimatedDuration, getQuestCategoryGroup, groupQuestsByCategory, parseQuestDisplay };

export type DailyActionSectionTab = 'tasks' | 'quests';

interface QuestsListProps {
  quests: Quest[];
  bossBattle: BossBattle | null;
  character: Character;
  onToggleQuest: (id: string) => void;
  onAddQuest: (
    text: string,
    difficulty: 'easy' | 'medium' | 'hard' | 'extreme',
    category: keyof Character['stats']
  ) => void;
  onRollQuests: () => void;
  soundEnabled: boolean;
  questPlanner?: QuestPlanner;
  onUpdateQuestPlanner?: (updates: Partial<QuestPlanner>) => void;
  fullState?: AppState;
  onUpdateJourney?: (updater: (prev: PersonalJourneyData) => PersonalJourneyData) => void;
  /** Safe dismissal of an incomplete quest whose linked goal was edited/paused/archived/removed */
  onDismissQuest?: (questId: string) => void;
  /** Quick link to the unified Manage Goals view */
  onOpenManageGoals?: () => void;
  /** Personal Daily Plan state & atomic updater (synced to authenticated user's Firestore) */
  dailyPlan?: DailyPlanData;
  onUpdateDailyPlan?: (
    updater: (prev: DailyPlanData) => DailyPlanData,
    options?: { deletedTaskIds?: string[] }
  ) => void;
  /** Focus Command Center launch hooks */
  onStartFocusForTask?: (task: PersonalTask) => void;
  onStartFocusForQuest?: (quest: Quest) => void;
  /** Optional authenticated user ID */
  userId?: string;
  /** Optional initial active tab ('tasks' default, or 'quests' for deep links / tests) */
  initialSectionTab?: DailyActionSectionTab;
  /** Optional initial expanded quest IDs (useful for testing and deep links) */
  initialExpandedIds?: string[];
  /** Optional initial collapsed category names (useful for testing) */
  initialCollapsedCategories?: string[];
}

const QUEST_PACE_OPTIONS: { mode: DayContextMode; label: string; shortLabel: string }[] = [
  { mode: 'active', label: 'Focused', shortLabel: 'Focus' },
  { mode: 'rest', label: 'Rest Day', shortLabel: 'Rest' },
  { mode: 'difficult', label: 'Difficult Day', shortLabel: 'Hard Day' },
  { mode: 'paused_goals', label: 'Paused', shortLabel: 'Paused' }
];

export default function QuestsList({
  quests,
  bossBattle,
  character,
  onToggleQuest,
  onAddQuest,
  onRollQuests,
  soundEnabled,
  questPlanner,
  onUpdateQuestPlanner,
  fullState,
  onUpdateJourney,
  onOpenManageGoals,
  dailyPlan,
  onUpdateDailyPlan,
  onStartFocusForTask,
  onStartFocusForQuest,
  userId,
  initialSectionTab = 'tasks',
  initialExpandedIds = [],
  initialCollapsedCategories = []
}: QuestsListProps) {
  const todayStr = getTodayDateString();
  const effectiveState: AppState = useMemo(() => {
    if (fullState) return fullState;
    return {
      character,
      quests,
      bossBattle,
      achievements: [],
      inventory: [],
      fitnessLogs: [],
      learningLogs: [],
      businessLogs: [],
      faithLogs: [],
      streak: { currentStreak: 0, longestStreak: 0, weeklyStreak: 0, monthlyStreak: 0 },
      xpHistory: {},
      settings: {
        pinLock: '',
        soundEnabled,
        vibrationEnabled: true,
        notificationsEnabled: true,
        themeMode: 'dark-cyber'
      },
      questPlanner,
      dailyPlan
    };
  }, [fullState, character, quests, bossBattle, soundEnabled, questPlanner, dailyPlan]);

  // Fallback local state only if rendered standalone in isolation without onUpdateDailyPlan
  const [fallbackPlan, setFallbackPlan] = useState<DailyPlanData>(() =>
    normalizeDailyPlanData(dailyPlan || fullState?.dailyPlan || createDefaultDailyPlanData(), todayStr, userId)
  );

  const effectiveDailyPlan = useMemo(
    () =>
      normalizeDailyPlanData(
        onUpdateDailyPlan
          ? dailyPlan || fullState?.dailyPlan || createDefaultDailyPlanData()
          : fallbackPlan,
        todayStr,
        userId
      ),
    [onUpdateDailyPlan, dailyPlan, fullState?.dailyPlan, fallbackPlan, todayStr, userId]
  );

  const mutateDailyPlan = (
    updater: (prev: DailyPlanData) => DailyPlanData,
    options?: { deletedTaskIds?: string[] }
  ) => {
    if (onUpdateDailyPlan) {
      onUpdateDailyPlan(updater, options);
    } else {
      setFallbackPlan((prev) => updater(prev));
    }
  };

  const pace = useMemo(
    () => detectReturnAndDayContext(effectiveState, todayStr),
    [effectiveState, todayStr]
  );

  const [activeSectionTab, setActiveSectionTab] = useState<DailyActionSectionTab>(initialSectionTab);
  const [undoBannerTask, setUndoBannerTask] = useState<{ id: string; title: string } | null>(null);

  // Auto-dismiss short personal-task completion undo toast after 8 seconds
  useEffect(() => {
    if (!undoBannerTask) return;
    const timer = window.setTimeout(() => setUndoBannerTask(null), 8000);
    return () => window.clearTimeout(timer);
  }, [undoBannerTask]);

  const [newQuestText, setNewQuestText] = useState('');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard' | 'extreme'>('easy');
  const [category, setCategory] = useState<keyof Character['stats']>('Discipline');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showPlannerConsole, setShowPlannerConsole] = useState(false);
  const [showBossMilestones, setShowBossMilestones] = useState(false);
  const [showDevotionDetails, setShowDevotionDetails] = useState(false);
  const [showScheduleBlocks, setShowScheduleBlocks] = useState(false);
  const [showCompleted, setShowCompleted] = useState(true);
  const [expandedQuestIds, setExpandedQuestIds] = useState<Set<string>>(
    () => new Set(initialExpandedIds)
  );
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(
    () => new Set(initialCollapsedCategories)
  );

  const toggleExpandQuest = (questId: string) => {
    setExpandedQuestIds((prev) => {
      const next = new Set(prev);
      if (next.has(questId)) {
        next.delete(questId);
      } else {
        next.add(questId);
      }
      return next;
    });
    playSound('click', soundEnabled);
  };

  const toggleCategory = (groupName: string) => {
    setCollapsedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(groupName)) {
        next.delete(groupName);
      } else {
        next.add(groupName);
      }
      return next;
    });
    playSound('click', soundEnabled);
  };

  const handleSetDayMode = (mode: DayContextMode) => {
    if (!onUpdateJourney) return;
    playSound('click', soundEnabled);
    onUpdateJourney((prev) => {
      const normalized = normalizePersonalJourney(prev, effectiveState);
      return {
        ...normalized,
        dayContexts: {
          ...normalized.dayContexts,
          [todayStr]: {
            date: todayStr,
            mode,
            updatedAt: new Date().toISOString()
          }
        }
      };
    });
  };

  // ==========================================
  // PERSONAL TASK HANDLERS (STRICTLY SEPARATE FROM XP/COINS/QUESTS)
  // ==========================================

  const handleCreatePersonalTask = (draft: PersonalTaskDraft) => {
    playSound('click', soundEnabled);
    mutateDailyPlan((prev) => createPersonalTask(prev, draft, todayStr, userId).nextPlan);
  };

  const handleUpdatePersonalTask = (taskId: string, updates: PersonalTaskDraft) => {
    playSound('click', soundEnabled);
    mutateDailyPlan((prev) => updatePersonalTask(prev, taskId, updates));
  };

  const handleDeletePersonalTask = (taskId: string) => {
    playSound('click', soundEnabled);
    if (undoBannerTask?.id === taskId) {
      setUndoBannerTask(null);
    }
    mutateDailyPlan((prev) => deletePersonalTask(prev, taskId), { deletedTaskIds: [taskId] });
  };

  const handleTogglePersonalTaskComplete = (taskId: string, nextCompleted: boolean) => {
    playSound('click', soundEnabled);
    const existing = effectiveDailyPlan.tasks.find((t) => t.id === taskId);
    mutateDailyPlan((prev) => setPersonalTaskCompleted(prev, taskId, nextCompleted, todayStr).nextPlan);
    if (nextCompleted && existing) {
      setUndoBannerTask({ id: existing.id, title: existing.title });
    } else if (!nextCompleted && undoBannerTask?.id === taskId) {
      setUndoBannerTask(null);
    }
  };

  const handleUndoPersonalTaskComplete = (taskId: string) => {
    playSound('click', soundEnabled);
    mutateDailyPlan((prev) => setPersonalTaskCompleted(prev, taskId, false, todayStr).nextPlan);
    setUndoBannerTask(null);
  };

  const handleDuplicatePersonalTask = (taskId: string) => {
    playSound('click', soundEnabled);
    mutateDailyPlan((prev) => duplicatePersonalTask(prev, taskId, todayStr, userId).nextPlan);
  };

  const handleMovePersonalTaskToTomorrow = (taskId: string) => {
    playSound('click', soundEnabled);
    mutateDailyPlan((prev) => movePersonalTaskToTomorrow(prev, taskId, todayStr));
  };

  const handleMovePersonalTaskToToday = (taskId: string) => {
    playSound('click', soundEnabled);
    mutateDailyPlan((prev) => movePersonalTaskToToday(prev, taskId, todayStr));
  };

  const handleCarryOverTask = (taskId: string) => {
    playSound('click', soundEnabled);
    mutateDailyPlan((prev) => carryOverPersonalTaskToToday(prev, taskId, todayStr));
  };

  const handleCarryOverAll = () => {
    playSound('click', soundEnabled);
    mutateDailyPlan((prev) => carryOverAllPersonalTasksToToday(prev, todayStr));
  };

  const handleDismissCarryOver = (taskId: string) => {
    playSound('click', soundEnabled);
    mutateDailyPlan((prev) => dismissCarryOverTask(prev, taskId, todayStr));
  };

  const handleReorderPersonalTasks = (sourceId: string, targetId: string) => {
    playSound('click', soundEnabled);
    mutateDailyPlan((prev) => reorderPersonalTasks(prev, sourceId, targetId));
  };

  const handleMovePersonalTaskStep = (
    taskId: string,
    direction: 'up' | 'down',
    visibleIds: string[]
  ) => {
    playSound('click', soundEnabled);
    mutateDailyPlan((prev) => movePersonalTaskStep(prev, taskId, direction, visibleIds));
  };

  const planner: QuestPlanner = questPlanner || {
    hscCountdownDays: 210,
    hscWeakerSubjects: ['Physics', 'Chemistry', 'Math'],
    gymSchedule: 'push',
    contentSchedule: 'scripting',
    availableTimeHours: 8,
    energyLevel: 'medium',
    worshipStreaks: { Salah: 0, Quran: 0, Adhkar: 0 },
    missedObligatoryCount: 0,
    procrastinationModeActive: false,
    completedActsToday: []
  };

  const handleUpdatePlanner = (updates: Partial<QuestPlanner>) => {
    if (onUpdateQuestPlanner) {
      onUpdateQuestPlanner(updates);
      playSound('click', soundEnabled);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestText.trim()) return;
    onAddQuest(newQuestText.trim(), difficulty, category);
    setNewQuestText('');
    setShowAddForm(false);
    playSound('click', soundEnabled);
  };

  const getDifficultyTextClass = (diff: Quest['difficulty']) => {
    switch (diff) {
      case 'easy':
        return 'text-[#A1A1AA]';
      case 'medium':
        return 'text-[#FAFAFA]';
      case 'hard':
        return 'text-[#DC2626]';
      case 'extreme':
        return 'text-[#EF4444] font-bold';
    }
  };

  // Daily Quests derived metrics (strictly separate from Personal Tasks)
  const activeQuests = useMemo(
    () => getEligibleDailyQuests(quests, character.goals),
    [quests, character.goals]
  );
  const completedQuests = useMemo(
    () => getVisibleCompletedQuests(quests),
    [quests]
  );
  const totalCount = activeQuests.length + completedQuests.length;
  const completedCount = completedQuests.length;
  const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const totalAvailableQuestXp = useMemo(
    () => activeQuests.reduce((sum, q) => sum + (q.xpReward || 0), 0),
    [activeQuests]
  );
  const totalAvailableQuestCoins = useMemo(
    () => activeQuests.reduce((sum, q) => sum + (q.coinReward || 0), 0),
    [activeQuests]
  );

  // Personal Tasks derived metrics
  const personalPlanProgress = useMemo(
    () => computeDailyPlanProgress(effectiveDailyPlan.tasks, todayStr),
    [effectiveDailyPlan.tasks, todayStr]
  );
  const availableTaskCategories = useMemo(
    () => getAvailableTaskCategories(effectiveDailyPlan.customCategories),
    [effectiveDailyPlan.customCategories]
  );
  const activeUserGoals = useMemo(
    () => (character.goals || []).filter((g) => (g.status ?? 'active') === 'active'),
    [character.goals]
  );
  const focusSessions: FocusSessionRecord[] = effectiveState.focusCommand?.sessions || [];
  const activeFocusTaskId =
    effectiveState.focusCommand?.selectedTarget?.source === 'task'
      ? effectiveState.focusCommand.selectedTarget.taskId || null
      : null;

  // Deterministic global mission number per active quest so numbering reads 01, 02, 03...
  const activeQuestOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    activeQuests.forEach((q, idx) => map.set(q.id, idx));
    return map;
  }, [activeQuests]);

  const groupedActiveQuests = useMemo(
    () => groupQuestsByCategory(activeQuests),
    [activeQuests]
  );

  const missions = effectiveState.missions || [];

  return (
    <div
      id="quests-system-root"
      className="space-y-4 sm:space-y-5 overflow-x-clip pb-[calc(var(--mobile-nav-height,3.5rem)+env(safe-area-inset-bottom,0px)+1.75rem)] scroll-pb-[calc(var(--mobile-nav-height,3.5rem)+env(safe-area-inset-bottom,0px)+1.75rem)] md:pb-0 md:scroll-pb-6"
    >
      {/* Top Dual-System Navigation Tabs: MY TASKS | DAILY QUESTS */}
      <nav
        id="daily-action-tabs"
        role="tablist"
        aria-label="Daily Action Center Views"
        className="grid grid-cols-2 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-1 gap-1"
      >
        <button
          type="button"
          id="tab-my-tasks"
          role="tab"
          aria-selected={activeSectionTab === 'tasks'}
          onClick={() => {
            setActiveSectionTab('tasks');
            playSound('click', soundEnabled);
          }}
          className={`min-h-[42px] px-3 py-2 rounded-[2px] text-xs font-mono uppercase tracking-[0.12em] font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
            activeSectionTab === 'tasks'
              ? 'bg-[#DC2626] text-[#FAFAFA]'
              : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#19191F]'
          }`}
        >
          <ListTodo className="w-3.5 h-3.5 shrink-0" />
          <span>MY TASKS</span>
          <span
            className={`text-[11px] tabular-nums ${
              activeSectionTab === 'tasks' ? 'text-[#FAFAFA]/85' : 'text-[#71717A]'
            }`}
          >
            {personalPlanProgress.completed}/{personalPlanProgress.total}
          </span>
        </button>

        <button
          type="button"
          id="tab-daily-quests"
          role="tab"
          aria-selected={activeSectionTab === 'quests'}
          onClick={() => {
            setActiveSectionTab('quests');
            playSound('click', soundEnabled);
          }}
          className={`min-h-[42px] px-3 py-2 rounded-[2px] text-xs font-mono uppercase tracking-[0.12em] font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
            activeSectionTab === 'quests'
              ? 'bg-[#DC2626] text-[#FAFAFA]'
              : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#19191F]'
          }`}
        >
          <Compass className="w-3.5 h-3.5 shrink-0" />
          <span>DAILY QUESTS</span>
          <span
            className={`text-[11px] tabular-nums ${
              activeSectionTab === 'quests' ? 'text-[#FAFAFA]/85' : 'text-[#71717A]'
            }`}
          >
            {completedCount}/{totalCount}
          </span>
        </button>
      </nav>

      {/* ============================================================
          PRIMARY TAB (DEFAULT): MY TASKS — PERSONAL DAILY ACTION CENTER
          ============================================================ */}
      {activeSectionTab === 'tasks' && (
        <div id="my-tasks-view" className="space-y-4 sm:space-y-5">
          <DailyPlanHeader
            todayStr={todayStr}
            progress={personalPlanProgress}
            paceMode={pace.todayMode}
            onChangePaceMode={onUpdateJourney ? handleSetDayMode : undefined}
            onOpenManageGoals={onOpenManageGoals}
          />

          <PersonalTaskList
            tasks={effectiveDailyPlan.tasks}
            todayStr={todayStr}
            availableCategories={availableTaskCategories}
            activeGoals={activeUserGoals}
            focusSessions={focusSessions}
            activeFocusTaskId={activeFocusTaskId}
            undoBannerTask={undoBannerTask}
            onCreateTask={handleCreatePersonalTask}
            onUpdateTask={handleUpdatePersonalTask}
            onDeleteTask={handleDeletePersonalTask}
            onToggleTaskComplete={handleTogglePersonalTaskComplete}
            onUndoComplete={handleUndoPersonalTaskComplete}
            onDismissUndo={() => setUndoBannerTask(null)}
            onDuplicateTask={handleDuplicatePersonalTask}
            onMoveTaskToTomorrow={handleMovePersonalTaskToTomorrow}
            onMoveTaskToToday={handleMovePersonalTaskToToday}
            onCarryOverTask={handleCarryOverTask}
            onCarryOverAll={handleCarryOverAll}
            onDismissCarryOver={handleDismissCarryOver}
            onReorderTasks={handleReorderPersonalTasks}
            onMoveTaskStep={handleMovePersonalTaskStep}
            onStartFocusForTask={onStartFocusForTask}
          />

          {/* Compact Secondary Handoff Bar to ARISE Daily Quests */}
          <div
            id="daily-quests-handoff-bar"
            className="bg-[#121216] border border-[#24242C] rounded-[2px] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
          >
            <div className="min-w-0 space-y-0.5">
              <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#FAFAFA] font-semibold">
                ARISE Daily Quests
              </p>
              <p className="text-[11px] font-mono text-[#71717A] tabular-nums">
                {activeQuests.length} available · {completedCount} completed · +{totalAvailableQuestXp} XP · +{totalAvailableQuestCoins} CR
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveSectionTab('quests');
                playSound('click', soundEnabled);
              }}
              className="min-h-[36px] px-3.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#FAFAFA] rounded-[2px] text-[11px] font-mono uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
            >
              <span>Open Daily Quests</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#DC2626]" />
            </button>
          </div>
        </div>
      )}

      {/* ============================================================
          SECONDARY TAB: DAILY QUESTS — GOAL-GENERATED ARISE MISSIONS
          ============================================================ */}
      {activeSectionTab === 'quests' && (
        <div id="daily-quests-view" className="space-y-4 sm:space-y-6">
          {/* Calm Simplified Focus Mode Banner (Compact) */}
          {planner.procrastinationModeActive && (
            <div
              id="simplified-focus-banner"
              className="px-3.5 py-3 rounded-[2px] bg-[#121216] border border-[#383844] flex gap-3 items-start"
            >
              <Compass className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
              <div className="space-y-0.5 min-w-0">
                <h3 className="text-[11px] font-bold font-mono text-[#FAFAFA] tracking-[0.12em] uppercase">
                  Simplified Focus Mode
                </h3>
                <p className="text-xs text-[#A1A1AA] leading-snug">
                  Secondary work is set aside so you can focus calmly on one or two foundational commitments.
                </p>
              </div>
            </div>
          )}

          {/* 1. Goal-Generated Daily Missions */}
          <section
            id="quests-list-container"
            className="bg-[#121216] border border-[#24242C] rounded-[2px] p-3.5 sm:p-5 space-y-3.5 sm:space-y-5"
          >
            {/* Compact Header Row */}
            <div className="flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="flex items-baseline gap-2.5">
                  <h2 className="font-display text-base sm:text-lg text-[#FAFAFA] tracking-tight truncate">
                    Daily Missions
                  </h2>
                  <span className="text-[11px] font-mono text-[#A1A1AA] tabular-nums shrink-0">
                    {completedCount}/{totalCount}
                  </span>
                </div>
                <p className="text-[11px] text-[#71717A] mt-0.5">
                  Goal-driven missions generated from your long-term direction.
                </p>
                <div className="mt-1.5 w-32 sm:w-44 h-1 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
                  <div
                    className="h-full bg-[#DC2626] transition-all duration-300"
                    style={{ width: `${completionPct}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {onOpenManageGoals && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenManageGoals();
                      playSound('click', soundEnabled);
                    }}
                    title="Manage Goals"
                    aria-label="Manage Goals"
                    className="min-h-[40px] min-w-[40px] sm:px-3 border border-[#24242C] hover:border-[#383844] bg-[#0B0B0E] hover:bg-[#19191F] rounded-[2px] text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer transition-colors flex items-center justify-center gap-1.5 text-xs font-mono uppercase tracking-wider"
                  >
                    <Target className="w-3.5 h-3.5 text-[#DC2626]" />
                    <span className="hidden sm:inline">Goals</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowPlannerConsole((prev) => !prev);
                    playSound('click', soundEnabled);
                  }}
                  title="Calibrate Schedule"
                  aria-label="Calibrate Schedule"
                  className={`min-h-[40px] min-w-[40px] sm:px-3 border rounded-[2px] cursor-pointer transition-colors flex items-center justify-center gap-1.5 text-xs font-mono uppercase tracking-wider ${
                    showPlannerConsole
                      ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA]'
                      : 'border-[#24242C] hover:border-[#383844] bg-[#0B0B0E] hover:bg-[#19191F] text-[#A1A1AA] hover:text-[#FAFAFA]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Calibrate</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRollQuests();
                    playSound('click', soundEnabled);
                  }}
                  title="Refresh Daily Tasks"
                  aria-label="Refresh Daily Tasks"
                  className="min-h-[40px] min-w-[40px] border border-[#24242C] hover:border-[#383844] bg-[#0B0B0E] hover:bg-[#19191F] rounded-[2px] text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer transition-colors flex items-center justify-center"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm((prev) => !prev);
                    playSound('click', soundEnabled);
                  }}
                  className="min-h-[40px] flex items-center justify-center gap-1.5 px-3 sm:px-4 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] rounded-[2px] text-[11px] sm:text-xs font-mono font-semibold cursor-pointer transition-colors uppercase tracking-wider whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>

            {/* Compact Today's Pace Selector (Single Slim Row on Mobile) */}
            {onUpdateJourney && (
              <div className="space-y-1.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-[0.12em]">
                    Pace · <span className="text-[#FAFAFA]">{DAY_CONTEXT_META[pace.todayMode].label}</span>
                  </span>
                  <div
                    role="group"
                    aria-label="Today's Pace"
                    className="grid grid-cols-4 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-0.5 gap-0.5 w-full sm:w-auto"
                  >
                    {QUEST_PACE_OPTIONS.map((opt) => {
                      const isSelected = pace.todayMode === opt.mode;
                      return (
                        <button
                          key={opt.mode}
                          type="button"
                          onClick={() => handleSetDayMode(opt.mode)}
                          className={`min-h-[34px] px-2 text-[10px] font-mono uppercase tracking-wider rounded-[2px] cursor-pointer transition-colors whitespace-nowrap truncate ${
                            isSelected
                              ? 'bg-[#DC2626] text-[#FAFAFA] font-semibold'
                              : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                          }`}
                        >
                          <span className="sm:hidden">{opt.shortLabel}</span>
                          <span className="hidden sm:inline">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                {pace.todayMode !== 'active' && (
                  <p className="text-[11px] text-[#A1A1AA] bg-[#0B0B0E] border border-[#24242C] rounded-[2px] px-3 py-2 leading-snug">
                    {DAY_CONTEXT_META[pace.todayMode].guidance}
                  </p>
                )}
              </div>
            )}

            {/* Inline Calibration Drawer (Opens When Triggered) */}
            {showPlannerConsole && (
              <div id="planner-console-card" className="grid grid-cols-1 lg:grid-cols-3 gap-3 pt-3 border-t border-[#24242C]">
                <div className="space-y-3 bg-[#0B0B0E] p-3.5 border border-[#24242C] rounded-[2px]">
                  <h3 className="text-[11px] font-semibold font-mono text-[#FAFAFA] uppercase tracking-wider flex items-center gap-2 border-b border-[#24242C] pb-2">
                    <BookOpen className="w-3.5 h-3.5 text-[#DC2626]" />
                    <span>Exam Matrix</span>
                  </h3>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-mono text-[#A1A1AA] tabular-nums">
                      <span>Days Remaining</span>
                      <span className="text-[#FAFAFA] font-semibold">{planner.hscCountdownDays}d</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min="1"
                        max="210"
                        value={planner.hscCountdownDays}
                        onChange={(e) => handleUpdatePlanner({ hscCountdownDays: parseInt(e.target.value, 10) })}
                        className="w-full h-1.5 bg-[#08080A] accent-[#DC2626] cursor-pointer"
                      />
                      <input
                        type="number"
                        value={planner.hscCountdownDays}
                        onChange={(e) =>
                          handleUpdatePlanner({ hscCountdownDays: Math.max(0, parseInt(e.target.value, 10) || 0) })
                        }
                        className="w-16 bg-[#08080A] border border-[#24242C] rounded-[2px] px-2 py-1 text-xs font-mono text-[#FAFAFA] text-center tabular-nums focus:outline-none focus:border-[#DC2626]"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3 bg-[#0B0B0E] p-3.5 border border-[#24242C] rounded-[2px]">
                  <h3 className="text-[11px] font-semibold font-mono text-[#FAFAFA] uppercase tracking-wider flex items-center gap-2 border-b border-[#24242C] pb-2">
                    <Dumbbell className="w-3.5 h-3.5 text-[#DC2626]" />
                    <span>Physical &amp; Media Split</span>
                  </h3>
                  <div className="grid grid-cols-5 gap-1">
                    {[
                      { id: 'push', label: 'Push' },
                      { id: 'pull', label: 'Pull' },
                      { id: 'legs', label: 'Legs' },
                      { id: 'cardio', label: 'HIIT' },
                      { id: 'rest', label: 'Rest' }
                    ].map((split) => {
                      const active = planner.gymSchedule === split.id;
                      return (
                        <button
                          type="button"
                          key={split.id}
                          onClick={() => handleUpdatePlanner({ gymSchedule: split.id as any })}
                          className={`text-[10px] font-mono py-2 rounded-[2px] border text-center font-semibold transition-colors cursor-pointer uppercase ${
                            active
                              ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA]'
                              : 'bg-[#08080A] border-[#24242C] text-[#71717A] hover:text-[#FAFAFA]'
                          }`}
                        >
                          {split.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {[
                      { id: 'scripting', label: 'Script' },
                      { id: 'recording', label: 'Shoot' },
                      { id: 'editing', label: 'Edit' },
                      { id: 'uploading', label: 'Post' },
                      { id: 'analyzing', label: 'Audit' }
                    ].map((phase) => {
                      const active = planner.contentSchedule === phase.id;
                      return (
                        <button
                          type="button"
                          key={phase.id}
                          disabled={planner.procrastinationModeActive}
                          onClick={() => handleUpdatePlanner({ contentSchedule: phase.id as any })}
                          className={`text-[10px] font-mono py-2 rounded-[2px] border text-center font-semibold transition-colors cursor-pointer uppercase ${
                            planner.procrastinationModeActive ? 'opacity-30 cursor-not-allowed' : ''
                          } ${
                            active
                              ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA]'
                              : 'bg-[#08080A] border-[#24242C] text-[#71717A] hover:text-[#FAFAFA]'
                          }`}
                        >
                          {phase.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3 bg-[#0B0B0E] p-3.5 border border-[#24242C] rounded-[2px]">
                  <h3 className="text-[11px] font-semibold font-mono text-[#FAFAFA] uppercase tracking-wider flex items-center gap-2 border-b border-[#24242C] pb-2">
                    <Hourglass className="w-3.5 h-3.5 text-[#DC2626]" />
                    <span>Capacity &amp; Readiness</span>
                  </h3>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min="1"
                      max="16"
                      value={planner.availableTimeHours}
                      onChange={(e) => handleUpdatePlanner({ availableTimeHours: parseInt(e.target.value, 10) })}
                      className="w-full h-1.5 bg-[#08080A] accent-[#DC2626] cursor-pointer"
                    />
                    <span className="text-xs font-mono text-[#FAFAFA] w-8 text-right tabular-nums">
                      {planner.availableTimeHours}h
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'low', label: 'Low' },
                      { id: 'medium', label: 'Moderate' },
                      { id: 'high', label: 'High' }
                    ].map((lvl) => {
                      const active = planner.energyLevel === lvl.id;
                      return (
                        <button
                          type="button"
                          key={lvl.id}
                          onClick={() => handleUpdatePlanner({ energyLevel: lvl.id as any })}
                          className={`text-[10px] font-mono py-2 rounded-[2px] border text-center uppercase font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA]'
                              : 'bg-[#08080A] border-[#24242C] text-[#71717A] hover:text-[#FAFAFA]'
                          }`}
                        >
                          {lvl.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Custom Mission Form */}
            {showAddForm && (
              <form onSubmit={handleSubmit} className="p-3.5 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2 space-y-1">
                    <label className="block text-[10px] font-mono text-[#71717A] uppercase tracking-wider">
                      Mission Description
                    </label>
                    <input
                      type="text"
                      required
                      value={newQuestText}
                      onChange={(e) => setNewQuestText(e.target.value)}
                      placeholder="Solve 10 advanced integration problems"
                      className="w-full min-h-[42px] bg-[#08080A] border border-[#24242C] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#DC2626]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-mono text-[#71717A] uppercase tracking-wider">
                      Difficulty
                    </label>
                    <select
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value as any)}
                      className="w-full min-h-[42px] bg-[#08080A] border border-[#24242C] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#DC2626]"
                    >
                      <option value="easy">Easy (+15 XP / 8 CR)</option>
                      <option value="medium">Medium (+30 XP / 18 CR)</option>
                      <option value="hard">Hard (+55 XP / 35 CR)</option>
                      <option value="extreme">Extreme (+90 XP / 60 CR)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-mono text-[#71717A] uppercase tracking-wider">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as any)}
                      className="w-full min-h-[42px] bg-[#08080A] border border-[#24242C] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#DC2626]"
                    >
                      <option value="Strength">Strength</option>
                      <option value="Agility">Agility</option>
                      <option value="Endurance">Endurance</option>
                      <option value="Intelligence">Intelligence</option>
                      <option value="Discipline">Discipline</option>
                      <option value="Charisma">Charisma</option>
                      <option value="Knowledge">Knowledge</option>
                      <option value="Faith">Faith</option>
                      <option value="Vitality">Vitality</option>
                      <option value="Business">Business</option>
                    </select>
                  </div>

                  <div className="md:col-span-2 flex items-end justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      className="min-h-[40px] px-3.5 text-xs font-mono uppercase tracking-wider text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="min-h-[40px] px-4 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono rounded-[2px] cursor-pointer font-semibold uppercase tracking-wider"
                    >
                      Create Mission
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Grouped Minimal Mission List (Collapsible Categories · Restrained Hairline Dividers) */}
            <div className="space-y-4">
              {activeQuests.length === 0 && completedQuests.length === 0 ? (
                <div className="text-center py-8 text-[#71717A] text-xs border border-dashed border-[#24242C] rounded-[2px]">
                  No missions scheduled today. Tap Calibrate or Add to create one.
                </div>
              ) : (
                <>
                  {groupedActiveQuests.map(({ category: groupTitle, quests: list }) => {
                    const isCategoryCollapsed = collapsedCategories.has(groupTitle);
                    const groupSlug = groupTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                    const groupListId = `quest-group-list-${groupSlug}`;

                    return (
                      <div
                        key={groupTitle}
                        id={`quest-group-${groupSlug}`}
                        className="space-y-0"
                      >
                        <button
                          type="button"
                          id={`quest-category-toggle-${groupSlug}`}
                          aria-expanded={!isCategoryCollapsed}
                          aria-controls={groupListId}
                          onClick={() => toggleCategory(groupTitle)}
                          className="w-full min-h-[34px] py-1.5 px-1 flex items-center justify-between gap-2 border-b border-[#24242C] text-left cursor-pointer group transition-colors hover:text-[#FAFAFA]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <ChevronDown
                              className={`w-3.5 h-3.5 text-[#71717A] group-hover:text-[#FAFAFA] shrink-0 transition-transform duration-150 ${
                                isCategoryCollapsed ? '-rotate-90' : ''
                              }`}
                            />
                            <h3 className="text-[11px] font-mono font-semibold tracking-[0.12em] uppercase text-[#A1A1AA] group-hover:text-[#FAFAFA] truncate transition-colors">
                              {groupTitle}
                            </h3>
                            <span className="text-[11px] font-mono text-[#71717A] tabular-nums shrink-0">
                              {list.length} open
                            </span>
                          </div>
                          {groupTitle === 'Academic Study' && planner.hscCountdownDays > 0 && (
                            <span className="text-[10px] font-mono text-[#71717A] tabular-nums shrink-0 whitespace-nowrap">
                              {planner.hscCountdownDays}d left
                            </span>
                          )}
                        </button>

                        {!isCategoryCollapsed && (
                          <div
                            id={groupListId}
                            className="divide-y divide-[#24242C] animate-quest-reveal"
                          >
                            {list.map((quest) => {
                              const orderIdx = activeQuestOrderMap.get(quest.id) ?? 0;
                              const parsed = parseQuestDisplay(quest, orderIdx);
                              const purpose = deriveMissionPurpose(quest, effectiveState);
                              const matchedMission = getMatchedMission(quest, missions);
                              const isExpanded = expandedQuestIds.has(quest.id);
                              const detailsId = `quest-details-${quest.id}`;

                              const missionProgressPct = matchedMission
                                ? Math.min(100, Math.round((matchedMission.xp / Math.max(1, matchedMission.xpNeeded)) * 100))
                                : null;

                              const fullDescriptionText =
                                parsed.fullInstructions && parsed.fullInstructions !== parsed.title
                                  ? parsed.fullInstructions
                                  : parsed.shortDescription;

                              return (
                                <div
                                  key={quest.id}
                                  id={`quest-item-${quest.id}`}
                                  className={`transition-colors ${
                                    isExpanded ? 'bg-[#0B0B0E]' : 'hover:bg-[#19191F]'
                                  }`}
                                >
                                  <div className="flex items-stretch">
                                    <button
                                      type="button"
                                      aria-label={`Complete mission ${parsed.title}`}
                                      onClick={() => onToggleQuest(quest.id)}
                                      className="w-11 sm:w-12 shrink-0 flex items-center justify-center cursor-pointer transition-colors group"
                                    >
                                      <span className="w-5 h-5 rounded-[2px] border border-[#383844] group-hover:border-[#DC2626] bg-[#08080A] flex items-center justify-center transition-colors">
                                        <span className="w-2.5 h-2.5 bg-[#DC2626] scale-0 group-hover:scale-100 transition-transform" />
                                      </span>
                                    </button>

                                    <button
                                      type="button"
                                      aria-expanded={isExpanded}
                                      aria-controls={detailsId}
                                      onClick={() => toggleExpandQuest(quest.id)}
                                      className="flex-1 min-w-0 text-left py-2.5 pr-2 sm:py-3 sm:pr-3 cursor-pointer flex items-center justify-between gap-2.5 sm:gap-4"
                                    >
                                      <div className="min-w-0 flex-1 space-y-1">
                                        <div className="flex items-baseline gap-2 min-w-0">
                                          <h4 className="text-[13px] sm:text-sm font-semibold text-[#FAFAFA] leading-snug break-words">
                                            {parsed.title}
                                          </h4>
                                        </div>

                                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-mono tabular-nums text-[#71717A] min-w-0">
                                            <span>{parsed.missionNumber}</span>
                                            <span className="text-[#383844]" aria-hidden="true">·</span>
                                            <span className={`capitalize ${getDifficultyTextClass(quest.difficulty)}`}>
                                              {quest.difficulty}
                                            </span>
                                            <span className="text-[#383844]" aria-hidden="true">·</span>
                                            <span className="text-[#A1A1AA]">{quest.category}</span>
                                            <span className="text-[#383844]" aria-hidden="true">·</span>
                                            <span className="inline-flex items-center gap-1 whitespace-nowrap">
                                              <Clock className="w-3 h-3 opacity-75" />
                                              {parsed.estimatedDuration}
                                            </span>
                                            {quest.isPrimaryGoal && (
                                              <>
                                                <span className="text-[#383844]" aria-hidden="true">·</span>
                                                <span className="text-[#DC2626] font-semibold whitespace-nowrap">
                                                  Primary Goal
                                                </span>
                                              </>
                                            )}
                                            {parsed.priority !== null && (
                                              <>
                                                <span className="text-[#383844]" aria-hidden="true">·</span>
                                                <span className="text-[#DC2626] font-semibold whitespace-nowrap">
                                                  Priority #{parsed.priority}
                                                </span>
                                              </>
                                            )}
                                          </div>

                                          <div className="flex sm:hidden items-center gap-1.5 text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0">
                                            <span className="text-[#DC2626] font-semibold">+{quest.xpReward} XP</span>
                                            <span className="text-[#383844]" aria-hidden="true">/</span>
                                            <span className="text-[#FAFAFA] font-semibold">+{quest.coinReward} CR</span>
                                          </div>
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                                        <div className="hidden sm:grid grid-cols-2 items-center gap-2.5 min-w-[132px] text-right text-[11px] font-mono tabular-nums whitespace-nowrap">
                                          <span className="text-[#DC2626] font-semibold">+{quest.xpReward} XP</span>
                                          <span className="text-[#FAFAFA] font-semibold">+{quest.coinReward} CR</span>
                                        </div>

                                        <span
                                          aria-hidden="true"
                                          className="w-7 h-7 shrink-0 flex items-center justify-center text-[#71717A] hover:text-[#FAFAFA]"
                                        >
                                          <ChevronDown
                                            className={`w-4 h-4 transition-transform duration-150 ${
                                              isExpanded ? 'rotate-180 text-[#FAFAFA]' : ''
                                            }`}
                                          />
                                        </span>
                                      </div>
                                    </button>
                                  </div>

                                  {isExpanded && (
                                    <div
                                      id={detailsId}
                                      className="bg-[#08080A] border-t border-[#24242C] pl-11 sm:pl-12 pr-3.5 sm:pr-4 py-3.5 space-y-3 text-xs animate-quest-reveal"
                                    >
                                      {fullDescriptionText && (
                                        <div className="space-y-0.5">
                                          <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                                            Quest Description
                                          </span>
                                          <p className="text-xs text-[#FAFAFA] leading-relaxed break-words">
                                            {fullDescriptionText}
                                          </p>
                                        </div>
                                      )}

                                      {purpose.commitment && (
                                        <div className="pt-2.5 border-t border-[#24242C] space-y-0.5">
                                          <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                                            Today&apos;s Commitment
                                          </span>
                                          <p className="text-xs text-[#A1A1AA] leading-relaxed break-words">
                                            {purpose.commitment}
                                          </p>
                                        </div>
                                      )}

                                      <div className="pt-2.5 border-t border-[#24242C] grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div className="space-y-0.5 min-w-0">
                                          <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                                            Why It Matters
                                          </span>
                                          <p className="text-xs text-[#A1A1AA] leading-relaxed break-words">
                                            {purpose.whyItMatters}
                                          </p>
                                        </div>

                                        <div className="space-y-0.5 min-w-0">
                                          <div className="flex items-center gap-1.5">
                                            <Target className="w-3 h-3 text-[#DC2626] shrink-0" />
                                            <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider">
                                              Goal Connection
                                            </span>
                                          </div>
                                          <p className="text-xs font-semibold text-[#FAFAFA] leading-snug break-words">
                                            {purpose.direction}
                                          </p>
                                        </div>
                                      </div>

                                      {matchedMission && missionProgressPct !== null && (
                                        <div className="pt-2.5 border-t border-[#24242C] space-y-1.5">
                                          <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
                                            <span className="text-[#71717A] uppercase tracking-wider truncate">
                                              {matchedMission.name} · Level {matchedMission.level}
                                            </span>
                                            <span className="text-[#FAFAFA] shrink-0">
                                              {matchedMission.xp} / {matchedMission.xpNeeded} XP ({missionProgressPct}%)
                                            </span>
                                          </div>
                                          <div className="w-full h-1 bg-[#121216] border border-[#24242C] rounded-[1px] overflow-hidden">
                                            <div
                                              className="h-full bg-[#DC2626]"
                                              style={{ width: `${missionProgressPct}%` }}
                                            />
                                          </div>
                                        </div>
                                      )}

                                      <div className="pt-2.5 border-t border-[#24242C] flex flex-wrap items-center justify-between gap-2">
                                        <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
                                          Est. {parsed.estimatedDuration} · +{quest.xpReward} XP · +{quest.coinReward} Coins
                                        </span>
                                        <div className="flex items-center gap-2">
                                          {onStartFocusForQuest && (
                                            <button
                                              type="button"
                                              onClick={() => onStartFocusForQuest(quest)}
                                              className="min-h-[36px] px-3 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#383844] text-[#FAFAFA] font-mono text-[10px] font-semibold uppercase tracking-wider rounded-[2px] inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                                            >
                                              <Play className="w-3 h-3 fill-current text-[#DC2626]" />
                                              <span>Start Focus</span>
                                            </button>
                                          )}
                                          <button
                                            type="button"
                                            onClick={() => onToggleQuest(quest.id)}
                                            className="min-h-[36px] px-3.5 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] font-mono text-[10px] font-semibold uppercase tracking-wider rounded-[2px] cursor-pointer transition-colors whitespace-nowrap"
                                          >
                                            Mark Complete
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {completedQuests.length > 0 && (
                    <div id="completed-quests-container" className="pt-2 space-y-0">
                      <button
                        type="button"
                        aria-expanded={showCompleted}
                        onClick={() => {
                          setShowCompleted((prev) => !prev);
                          playSound('click', soundEnabled);
                        }}
                        className="w-full min-h-[34px] py-1.5 px-1 flex items-center justify-between gap-2 border-b border-[#24242C] text-left cursor-pointer group"
                      >
                        <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[#71717A] group-hover:text-[#A1A1AA]">
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform duration-150 ${
                              showCompleted ? '' : '-rotate-90'
                            }`}
                          />
                          <span>Completed</span>
                          <span className="tabular-nums">{completedQuests.length}</span>
                        </div>
                        <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider">
                          Recorded
                        </span>
                      </button>

                      {showCompleted && (
                        <div className="divide-y divide-[#24242C] animate-quest-reveal">
                          {completedQuests.map((quest, idx) => {
                            const parsed = parseQuestDisplay(quest, idx);
                            return (
                              <div
                                key={quest.id}
                                id={`quest-item-completed-${quest.id}`}
                                className="w-full min-h-[42px] flex items-center justify-between gap-3 px-2 py-2"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-4 h-4 rounded-[2px] border border-[#DC2626] bg-[#DC2626]/15 text-[#DC2626] flex items-center justify-center shrink-0">
                                    <Check className="w-3 h-3" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs text-[#71717A] line-through truncate">
                                      {parsed.title}
                                    </p>
                                    <span className="text-[10px] font-mono text-[#71717A]">
                                      {quest.category}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 text-[10px] font-mono text-[#71717A] shrink-0 tabular-nums whitespace-nowrap">
                                  <span>+{quest.xpReward} XP</span>
                                  <span aria-hidden="true">/</span>
                                  <span>+{quest.coinReward} CR</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  <div
                    id="quests-list-end"
                    className="pt-2.5 border-t border-[#24242C] flex items-center justify-between gap-2 text-[10px] font-mono text-[#71717A] tabular-nums"
                  >
                    <span className="uppercase tracking-[0.12em]">
                      {activeQuests.length === 0 ? 'All daily missions complete' : 'End of daily missions'}
                    </span>
                    <span>
                      {completedCount}/{totalCount} logged
                    </span>
                  </div>
                </>
              )}
            </div>
          </section>

          {/* 2. Weekly Focus Sprint */}
          {bossBattle && bossBattle.active && (
            <section
              id="boss-raid-panel"
              className="rounded-[2px] bg-[#121216] border border-[#24242C] p-3.5 sm:p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.14em]">
                    <span className="text-[#DC2626] flex items-center gap-1.5 font-semibold">
                      <Activity className="w-3.5 h-3.5" />
                      Weekly Sprint
                    </span>
                    <span className="text-[#A1A1AA] tabular-nums">
                      +{bossBattle.rewardXp} XP · +{bossBattle.rewardCoins} CR
                    </span>
                  </div>
                  <h2 className="font-display text-sm sm:text-base text-[#FAFAFA] tracking-tight truncate">
                    {bossBattle.name}
                  </h2>
                  <div className="flex items-center gap-2.5">
                    <div className="flex-1 h-1.5 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
                      <div
                        className="h-full bg-[#DC2626] transition-all duration-300"
                        style={{ width: `${Math.min(100, (bossBattle.hp / Math.max(1, bossBattle.maxHp)) * 100)}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-mono text-[#FAFAFA] font-semibold tabular-nums shrink-0">
                      {bossBattle.hp}/{bossBattle.maxHp}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  aria-expanded={showBossMilestones}
                  onClick={() => {
                    setShowBossMilestones((prev) => !prev);
                    playSound('click', soundEnabled);
                  }}
                  className="min-h-[40px] px-3 py-1.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] rounded-[2px] text-[11px] font-mono text-[#FAFAFA] uppercase tracking-wider flex items-center justify-between sm:justify-center gap-2 cursor-pointer transition-colors shrink-0"
                >
                  <span>Milestones ({bossBattle.tasks.length})</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#A1A1AA] transition-transform duration-150 ${
                      showBossMilestones ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>

              {showBossMilestones && (
                <div className="space-y-2.5 pt-3 border-t border-[#24242C]">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#A1A1AA]">
                    <Trophy className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                    <span className="truncate">Sprint Reward Title: {bossBattle.rewardTitle}</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {bossBattle.tasks.map((task) => (
                      <div
                        key={task.id}
                        id={`boss-task-${task.id}`}
                        className={`flex items-center justify-between p-3 rounded-[2px] border ${
                          task.completed
                            ? 'bg-[#08080A] border-[#24242C] text-[#71717A]'
                            : 'bg-[#0B0B0E] border-[#24242C] text-[#FAFAFA]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 ${task.completed ? 'text-[#DC2626]' : 'text-[#383844]'}`}
                          />
                          <div className="text-xs min-w-0">
                            <p className={`font-medium truncate ${task.completed ? 'line-through text-[#71717A]' : 'text-[#FAFAFA]'}`}>
                              {task.text}
                            </p>
                            <p className="text-[10px] text-[#71717A] font-mono uppercase">{task.category}</p>
                          </div>
                        </div>
                        <div className="text-right font-mono text-xs font-semibold shrink-0 ml-2 tabular-nums">
                          <span className={task.completed ? 'text-[#DC2626]' : 'text-[#FAFAFA]'}>{task.current}</span>
                          <span className="text-[#71717A]">/{task.target}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* 3. Secondary Trackers: Devotion Continuity & Schedule Blocks */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
            <section id="spiritual-streaks-hub" className="bg-[#121216] border border-[#24242C] rounded-[2px]">
              <button
                type="button"
                aria-expanded={showDevotionDetails}
                onClick={() => {
                  setShowDevotionDetails((prev) => !prev);
                  playSound('click', soundEnabled);
                }}
                className="w-full min-h-[48px] px-3.5 py-3 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[#19191F] transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 text-[#FAFAFA]">
                    <Flame className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                    <span className="text-[11px] font-semibold font-mono uppercase tracking-[0.12em]">
                      Devotion Continuity
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[#A1A1AA] tabular-nums truncate">
                    Salah {planner.worshipStreaks['Salah'] || 0}D · Quran {planner.worshipStreaks['Quran'] || 0}D · Adhkar {planner.worshipStreaks['Adhkar'] || 0}D
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#71717A] shrink-0 transition-transform duration-150 ${
                    showDevotionDetails ? 'rotate-180 text-[#FAFAFA]' : ''
                  }`}
                />
              </button>

              {showDevotionDetails && (
                <div className="px-3.5 pb-3.5 pt-2 border-t border-[#24242C] grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'Salah', label: 'Farz Prayers', desc: 'Fajr through Isha', streak: planner.worshipStreaks['Salah'] || 0 },
                    { id: 'Quran', label: 'Quran Reading', desc: 'Daily verses', streak: planner.worshipStreaks['Quran'] || 0 },
                    { id: 'Adhkar', label: 'Daily Dhikr', desc: 'Morning & evening', streak: planner.worshipStreaks['Adhkar'] || 0 }
                  ].map((habit) => (
                    <div
                      key={habit.id}
                      id={`spiritual-streak-${habit.id}`}
                      className="p-2.5 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] flex items-center justify-between sm:block space-y-0.5"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#FAFAFA] truncate">{habit.label}</p>
                        <p className="text-[10px] text-[#71717A] truncate">{habit.desc}</p>
                      </div>
                      <p className="text-xs font-mono text-[#DC2626] font-bold tabular-nums shrink-0">
                        {habit.streak}D
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section id="smart-reminders-panel" className="bg-[#121216] border border-[#24242C] rounded-[2px]">
              <button
                type="button"
                aria-expanded={showScheduleBlocks}
                onClick={() => {
                  setShowScheduleBlocks((prev) => !prev);
                  playSound('click', soundEnabled);
                }}
                className="w-full min-h-[48px] px-3.5 py-3 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[#19191F] transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 text-[#FAFAFA]">
                    <Activity className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                    <span className="text-[11px] font-semibold font-mono uppercase tracking-[0.12em]">
                      Daily Schedule Blocks
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[#A1A1AA] tabular-nums truncate">
                    {planner.availableTimeHours}h Study · {planner.gymSchedule.toUpperCase()} Training · Sleep 22:00
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#71717A] shrink-0 transition-transform duration-150 ${
                    showScheduleBlocks ? 'rotate-180 text-[#FAFAFA]' : ''
                  }`}
                />
              </button>

              {showScheduleBlocks && (
                <div className="px-3.5 pb-3.5 pt-2 border-t border-[#24242C] grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {[
                    { title: 'Farz Alignment', desc: 'Obligatory Salah windows.', time: '5 Daily', icon: Compass },
                    { title: 'Academic Block', desc: `${planner.availableTimeHours}h deep revision.`, time: 'Study', icon: BookOpen },
                    { title: 'Strength Session', desc: `Focus: ${planner.gymSchedule.toUpperCase()}.`, time: 'Training', icon: Dumbbell },
                    { title: 'Recovery Sleep', desc: 'Screens offline 1h prior.', time: '22:00', icon: Moon }
                  ].map((rem, idx) => {
                    const Icon = rem.icon;
                    return (
                      <div
                        key={idx}
                        id={`reminder-block-${idx}`}
                        className="p-2.5 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] flex gap-2 items-start"
                      >
                        <Icon className="w-3.5 h-3.5 text-[#DC2626] shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <div className="flex justify-between items-center gap-2">
                            <span className="font-mono font-semibold text-[10px] uppercase tracking-wider text-[#FAFAFA] truncate">
                              {rem.title}
                            </span>
                            <span className="text-[10px] text-[#71717A] font-mono shrink-0">{rem.time}</span>
                          </div>
                          <p className="text-[11px] text-[#A1A1AA] leading-snug mt-0.5">{rem.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
