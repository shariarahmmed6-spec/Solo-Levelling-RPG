import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  FocusCommandData,
  FocusCommandSettings,
  FocusSelectionUnavailableState,
  FocusSessionMode,
  FocusSessionRecord,
  FocusTargetSelection,
  FocusTask,
  Mission,
  PersonalAmbition,
  PersonalTask,
  Quest,
  UserGoal
} from '../types';
import {
  applyPresetToSettings,
  buildCanonicalFocusAggregates,
  computeDailyFocusAnalytics,
  computeRemainingSeconds,
  computeWeeklyFocusAnalytics,
  deduplicateFocusSessions,
  deriveFocusSelectionActivityKey,
  extendBreakPhase,
  formatDurationHuman,
  getLocalDateStringFromMs,
  pauseActiveTimer,
  persistActiveTimerSnapshot,
  resolveFocusSelectionStatus,
  resumeActiveTimer,
  skipBreakPhase,
  startNewFocusTimer,
  startScheduledBreak,
  stopFocusSessionEarly
} from '../data/focusCommandData';
import { getTaskAccumulatedFocusMinutes } from '../data/dailyPlanData';
import { playFocusSound, playSound } from '../utils/sound';
import {
  getEligibleDailyQuests,
  isMissionActiveForGoals,
  isQuestEligibleForActiveDisplay
} from '../data/goalManagementData';
import { FocusTimerPanel } from './focus/FocusTimerPanel';
import { FocusTaskWorkspace } from './focus/FocusTaskWorkspace';
import { FocusAnalyticsPanel } from './focus/FocusAnalyticsPanel';
import { FocusActivityHistoryPanel } from './focus/FocusActivityHistoryPanel';
import { FocusHistoryPanel } from './focus/FocusHistoryPanel';
import { FocusSettingsPanel } from './focus/FocusSettingsPanel';
import {
  AlertTriangle,
  BarChart3,
  Bookmark,
  Clock,
  FolderKanban,
  History,
  ListTodo,
  Settings,
  X
} from 'lucide-react';

export interface FocusModeProps {
  focusData: FocusCommandData;
  quests: Quest[];
  goals: UserGoal[];
  ambitions: PersonalAmbition[];
  missions: Mission[];
  personalTasks?: PersonalTask[];
  soundEnabled: boolean;
  userId?: string;
  firebaseUser?: User | null;
  onUpdateFocusData: (updater: (prev: FocusCommandData) => FocusCommandData) => void;
  onRecordFocusSession: (session: FocusSessionRecord) => void;
  onNavigateTab?: (tab: string) => void;
}

type DesktopSubTab = 'analytics' | 'activities' | 'history' | 'settings';
type MobileSubTab = 'tasks' | 'analytics' | 'activities' | 'history' | 'settings';

export default function FocusMode({
  focusData,
  quests,
  goals,
  ambitions,
  missions,
  personalTasks = [],
  soundEnabled,
  userId,
  firebaseUser = null,
  onUpdateFocusData,
  onRecordFocusSession,
  onNavigateTab
}: FocusModeProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [desktopTab, setDesktopTab] = useState<DesktopSubTab>('analytics');
  const [mobileTab, setMobileTab] = useState<MobileSubTab>('tasks');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [pendingTargetSwitch, setPendingTargetSwitch] = useState<FocusTargetSelection | null>(null);

  const activeTimer = focusData.activeTimer;
  const isTimerRunning = activeTimer?.status === 'running';
  const isTimerLocked = activeTimer?.status === 'running' || activeTimer?.status === 'paused';
  const isFocusSessionActive = Boolean(
    activeTimer &&
      activeTimer.phase === 'focus' &&
      (activeTimer.status === 'running' || activeTimer.status === 'paused')
  );

  // Live wall-clock tick purely for countdown display (actual completion is handled globally in App.tsx)
  useEffect(() => {
    if (!isTimerRunning) return;

    const refreshClock = () => setNowMs(Date.now());
    refreshClock();

    const interval = window.setInterval(refreshClock, 1000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') refreshClock();
    };
    window.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', refreshClock);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', refreshClock);
    };
  }, [isTimerRunning]);

  // Auto-clear transient status feedback
  useEffect(() => {
    if (!statusNotice) return;
    const t = window.setTimeout(() => setStatusNotice(null), 4500);
    return () => window.clearTimeout(t);
  }, [statusNotice]);

  const todayKey = useMemo(
    () => getLocalDateStringFromMs(nowMs),
    // Recompute date key only when calendar day could flip
    [Math.floor(nowMs / 60000)]
  );

  // Shared single-source-of-truth eligibility with Daily Quests
  const todayQuests = useMemo(
    () => getEligibleDailyQuests(quests, goals, todayKey),
    [quests, goals, todayKey]
  );

  // Single live source of truth for the selected target & any deleted/paused/archived status
  const selectionResolution = useMemo(
    () =>
      resolveFocusSelectionStatus(focusData.selectedTarget, {
        tasks: focusData.tasks,
        personalTasks,
        quests,
        goals,
        ambitions,
        missions,
        unavailableState: focusData.selectionUnavailableState
      }),
    [
      focusData.selectedTarget,
      focusData.tasks,
      focusData.selectionUnavailableState,
      personalTasks,
      quests,
      goals,
      ambitions,
      missions
    ]
  );

  // Preserve clear deleted/paused/archived explanation if selected quest or goal becomes inactive
  useEffect(() => {
    const sel = focusData.selectedTarget;
    if (!sel) return;

    if (sel.source === 'quest' && sel.questId) {
      const matched = quests.find((q) => q.id === sel.questId);
      const stillEligible = Boolean(
        matched && isQuestEligibleForActiveDisplay(matched, goals)
      );
      if (!stillEligible) {
        const linkedGoal = sel.goalId ? goals.find((g) => g.id === sel.goalId) : undefined;
        const reason: FocusSelectionUnavailableState['reason'] =
          matched?.cancellationReason === 'goal_paused' || linkedGoal?.status === 'paused'
            ? 'paused'
            : matched?.cancellationReason === 'goal_archived' || linkedGoal?.status === 'archived'
              ? 'archived'
              : 'deleted';
        const notice =
          reason === 'paused'
            ? 'Your selected focus mission is unavailable because its goal is paused.'
            : reason === 'archived'
              ? 'Your selected focus mission is unavailable because its goal is archived.'
              : 'Your selected focus mission was cleared because its linked goal is no longer active.';
        onUpdateFocusData((prev) => ({
          ...prev,
          selectedTarget: null,
          selectionUnavailableState: {
            title: sel.title,
            source: 'quest',
            reason,
            questId: sel.questId,
            goalId: sel.goalId,
            updatedAt: new Date().toISOString()
          },
          selectionClearedNotice: notice
        }));
        setStatusNotice(notice);
      }
    } else if (sel.source === 'goal' && sel.goalId) {
      const activeGoalIds = new Set(
        goals.filter((g) => (g.status ?? 'active') === 'active').map((g) => g.id)
      );
      const activeAmbitionIds = new Set(
        ambitions.filter((a) => a.status === 'active').map((a) => a.id)
      );
      let stillActive = false;
      let reason: FocusSelectionUnavailableState['reason'] = 'deleted';
      if (sel.goalId.startsWith('mission_')) {
        const mId = sel.goalId.slice('mission_'.length);
        const m = missions.find((item) => item.id === mId);
        stillActive = Boolean(m && isMissionActiveForGoals(m, goals));
      } else {
        const g = goals.find((item) => item.id === sel.goalId);
        const a = ambitions.find((item) => item.id === sel.goalId);
        stillActive = activeGoalIds.has(sel.goalId) || activeAmbitionIds.has(sel.goalId);
        if (!stillActive) {
          if (g?.status === 'paused' || a?.status === 'paused') reason = 'paused';
          else if (g?.status === 'archived') reason = 'archived';
        }
      }
      if (!stillActive) {
        const notice =
          reason === 'paused'
            ? 'Your selected focus goal is paused.'
            : reason === 'archived'
              ? 'Your selected focus goal was archived.'
              : 'Your selected focus goal was cleared because the goal is no longer active.';
        onUpdateFocusData((prev) => ({
          ...prev,
          selectedTarget: null,
          selectionUnavailableState: {
            title: sel.title,
            source: 'goal',
            reason,
            goalId: sel.goalId,
            updatedAt: new Date().toISOString()
          },
          selectionClearedNotice: notice
        }));
        setStatusNotice(notice);
      }
    }
  }, [focusData.selectedTarget, quests, goals, ambitions, missions]);

  const remainingSeconds = computeRemainingSeconds(activeTimer, focusData.settings, nowMs);

  const dailyAnalytics = useMemo(
    () =>
      computeDailyFocusAnalytics(
        focusData.sessions,
        focusData.settings,
        todayKey,
        focusData.aggregates
      ),
    [focusData.sessions, focusData.settings, todayKey, focusData.aggregates]
  );

  const weeklyAnalytics = useMemo(
    () =>
      computeWeeklyFocusAnalytics(
        focusData.sessions,
        focusData.settings,
        todayKey,
        focusData.aggregates
      ),
    [focusData.sessions, focusData.settings, todayKey, focusData.aggregates]
  );

  const selectedTaskFocusedMinutes = useMemo(() => {
    const activeTaskId =
      selectionResolution.displayTarget?.source === 'task'
        ? selectionResolution.displayTarget.taskId
        : focusData.selectedTarget?.source === 'task'
          ? focusData.selectedTarget.taskId
          : undefined;
    return activeTaskId
      ? getTaskAccumulatedFocusMinutes(activeTaskId, focusData.sessions, focusData.aggregates)
      : 0;
  }, [
    selectionResolution.displayTarget,
    focusData.selectedTarget,
    focusData.sessions,
    focusData.aggregates
  ]);

  const flashNotice = (msg: string) => setStatusNotice(msg);

  // ==========================================
  // TIMER HANDLERS
  // ==========================================

  const handleSelectPreset = (mode: Exclude<FocusSessionMode, 'custom'>) => {
    if (isTimerLocked) return;
    playSound('click', soundEnabled);
    onUpdateFocusData((prev) => {
      const nextSettings = applyPresetToSettings(prev.settings, mode);
      const nextTimer =
        prev.activeTimer && prev.activeTimer.status !== 'running' && prev.activeTimer.status !== 'paused'
          ? null
          : prev.activeTimer;
      persistActiveTimerSnapshot(nextTimer);
      return {
        ...prev,
        settings: nextSettings,
        activeTimer: nextTimer
      };
    });
  };

  const handleStartFocus = () => {
    const now = Date.now();
    setNowMs(now);
    playFocusSound('focusStart', soundEnabled, focusData.settings.sound);
    onUpdateFocusData((prev) => {
      const resolvedPrev: FocusCommandData = selectionResolution.displayTarget
        ? { ...prev, selectedTarget: selectionResolution.displayTarget }
        : prev;
      const next = startNewFocusTimer(resolvedPrev, now, true);
      persistActiveTimerSnapshot(next.activeTimer);
      return next;
    });
  };

  const handlePause = () => {
    const now = Date.now();
    setNowMs(now);
    playSound('click', soundEnabled);
    onUpdateFocusData((prev) => {
      const next = pauseActiveTimer(prev, now);
      persistActiveTimerSnapshot(next.activeTimer);
      return next;
    });
  };

  const handleResume = () => {
    const now = Date.now();
    setNowMs(now);
    playSound('click', soundEnabled);
    onUpdateFocusData((prev) => {
      const next = resumeActiveTimer(prev, now);
      persistActiveTimerSnapshot(next.activeTimer);
      return next;
    });
  };

  const handleEndSession = () => {
    const now = Date.now();
    setNowMs(now);
    const outcome = stopFocusSessionEarly(focusData, now, userId);

    if (focusData.activeTimer?.phase === 'focus') {
      playFocusSound('sessionInterrupted', soundEnabled, focusData.settings.sound);
    } else {
      playSound('click', soundEnabled);
    }

    persistActiveTimerSnapshot(outcome.nextData.activeTimer);
    onUpdateFocusData(() => outcome.nextData);

    if (outcome.interruptedSession) {
      onRecordFocusSession(outcome.interruptedSession);
      flashNotice(
        `Stopped early. ${outcome.interruptedSession.actualFocusedMinutes}m recorded as partial focus (no completion rewards).`
      );
    } else if (focusData.activeTimer?.phase === 'focus') {
      flashNotice('Session stopped under 1 minute — discarded cleanly.');
    }
  };

  const handleStartBreak = () => {
    const now = Date.now();
    setNowMs(now);
    playFocusSound('breakStart', soundEnabled, focusData.settings.sound);
    onUpdateFocusData((prev) => {
      const next = startScheduledBreak(prev, now);
      persistActiveTimerSnapshot(next.activeTimer);
      return next;
    });
  };

  const handleSkipBreak = () => {
    const now = Date.now();
    setNowMs(now);
    playSound('click', soundEnabled);
    onUpdateFocusData((prev) => {
      const next = skipBreakPhase(prev);
      persistActiveTimerSnapshot(next.activeTimer);
      return next;
    });
    flashNotice('Break skipped. Ready to begin your next focus session.');
  };

  const handleExtendBreak = (extraMinutes: number) => {
    const now = Date.now();
    setNowMs(now);
    playSound('click', soundEnabled);
    onUpdateFocusData((prev) => {
      const next = extendBreakPhase(prev, extraMinutes, now);
      persistActiveTimerSnapshot(next.activeTimer);
      return next;
    });
    flashNotice(`Break extended by +${extraMinutes}m.`);
  };

  const handleStartNextFocus = () => {
    const now = Date.now();
    setNowMs(now);
    playFocusSound('focusStart', soundEnabled, focusData.settings.sound);
    onUpdateFocusData((prev) => {
      const resolvedPrev: FocusCommandData = selectionResolution.displayTarget
        ? { ...prev, selectedTarget: selectionResolution.displayTarget }
        : prev;
      const next = startNewFocusTimer(resolvedPrev, now, true);
      persistActiveTimerSnapshot(next.activeTimer);
      return next;
    });
  };

  const handleDismissNotification = () => {
    onUpdateFocusData((prev) => {
      if (!prev.activeTimer?.pendingNotification) return prev;
      const nextTimer = {
        ...prev.activeTimer,
        pendingNotification: null
      };
      persistActiveTimerSnapshot(nextTimer);
      return {
        ...prev,
        activeTimer: nextTimer
      };
    });
  };

  const handleOpenSettings = () => {
    setDesktopTab('settings');
    setMobileTab('settings');
    playSound('click', soundEnabled);
  };

  // ==========================================
  // TASK & TARGET HANDLERS
  // ==========================================

  const commitTargetSelection = (target: FocusTargetSelection) => {
    playSound('click', soundEnabled);
    setStatusNotice(null);
    const enrichedTarget: FocusTargetSelection = {
      ...target,
      activityKey: deriveFocusSelectionActivityKey(target)
    };
    onUpdateFocusData((prev) => ({
      ...prev,
      selectedTarget: enrichedTarget,
      selectionUnavailableState: null,
      selectionClearedNotice: null
    }));
  };

  const handleSelectTarget = (target: FocusTargetSelection) => {
    const nextKey = deriveFocusSelectionActivityKey(target);
    const currentKey = deriveFocusSelectionActivityKey(focusData.selectedTarget);

    if (isFocusSessionActive && focusData.selectedTarget && nextKey !== currentKey) {
      playSound('click', soundEnabled);
      setPendingTargetSwitch({
        ...target,
        activityKey: nextKey
      });
      return;
    }

    commitTargetSelection(target);
  };

  const handleClearUnavailableSelection = () => {
    playSound('click', soundEnabled);
    onUpdateFocusData((prev) => ({
      ...prev,
      selectedTarget: null,
      selectionUnavailableState: null,
      selectionClearedNotice: null
    }));
  };

  const handleCreateTask = (
    draft: Omit<FocusTask, 'id' | 'createdAt' | 'updatedAt' | 'completed' | 'totalFocusedMinutes'>
  ) => {
    const nowIso = new Date().toISOString();
    const created: FocusTask = {
      ...draft,
      id: `ftask_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      completed: false,
      totalFocusedMinutes: 0,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    playSound('click', soundEnabled);
    onUpdateFocusData((prev) => ({
      ...prev,
      tasks: [created, ...prev.tasks],
      selectedTarget:
        prev.selectedTarget || {
          source: 'task',
          taskId: created.id,
          title: created.title,
          category: created.category,
          goalId: created.linkedGoalId,
          missionId: created.linkedMissionId,
          connectedGoalTitle: created.linkedGoalTitle,
          estimatedMinutes: created.estimatedMinutes,
          activityKey: `task:${created.id}`
        },
      selectionUnavailableState: prev.selectedTarget ? prev.selectionUnavailableState : null
    }));
  };

  const handleUpdateTask = (taskId: string, updates: Partial<FocusTask>) => {
    const nowIso = new Date().toISOString();
    playSound('click', soundEnabled);
    onUpdateFocusData((prev) => {
      const updatedTasks = prev.tasks.map((t) =>
        t.id === taskId ? { ...t, ...updates, updatedAt: nowIso } : t
      );
      const updatedSelected =
        prev.selectedTarget?.taskId === taskId
          ? {
              ...prev.selectedTarget,
              title: updates.title ?? prev.selectedTarget.title,
              category: updates.category ?? prev.selectedTarget.category,
              goalId: updates.linkedGoalId ?? prev.selectedTarget.goalId,
              missionId: updates.linkedMissionId ?? prev.selectedTarget.missionId,
              connectedGoalTitle: updates.linkedGoalTitle ?? prev.selectedTarget.connectedGoalTitle,
              estimatedMinutes: updates.estimatedMinutes ?? prev.selectedTarget.estimatedMinutes
            }
          : prev.selectedTarget;
      return {
        ...prev,
        tasks: updatedTasks,
        selectedTarget: updatedSelected
      };
    });
  };

  const handleDeleteTask = (taskId: string) => {
    playSound('click', soundEnabled);
    onUpdateFocusData((prev) => {
      const deletedTask = prev.tasks.find((t) => t.id === taskId);
      const wasSelected = prev.selectedTarget?.taskId === taskId;
      return {
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
        selectedTarget: wasSelected ? null : prev.selectedTarget,
        selectionUnavailableState: wasSelected
          ? {
              title: deletedTask?.title || prev.selectedTarget?.title || 'Deleted task',
              source: 'task',
              reason: 'deleted',
              taskId,
              updatedAt: new Date().toISOString()
            }
          : prev.selectionUnavailableState
      };
    });
  };

  const handleToggleTaskComplete = (taskId: string) => {
    const nowIso = new Date().toISOString();
    playSound('click', soundEnabled);
    onUpdateFocusData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, completed: !t.completed, updatedAt: nowIso } : t
      )
    }));
  };

  const handleUpdateSettings = (updater: (prev: FocusCommandSettings) => FocusCommandSettings) => {
    onUpdateFocusData((prev) => ({
      ...prev,
      settings: updater(prev.settings)
    }));
  };

  const handleMergeCloudSessions = (incoming: FocusSessionRecord[]) => {
    if (!incoming || incoming.length === 0) return;
    onUpdateFocusData((prev) => {
      const mergedSessions = deduplicateFocusSessions([...(prev.sessions || []), ...incoming]).slice(0, 2000);
      const mergedAggregates = buildCanonicalFocusAggregates(mergedSessions, prev.aggregates, userId);
      return {
        ...prev,
        sessions: mergedSessions,
        aggregates: mergedAggregates
      };
    });
  };

  const totalSessionsCount = useMemo(() => {
    if (focusData.aggregates) {
      return (
        focusData.aggregates.totalCompletedSessions + focusData.aggregates.totalInterruptedSessions
      );
    }
    return deduplicateFocusSessions(focusData.sessions).length;
  }, [focusData.aggregates, focusData.sessions]);

  const startedSessionTitle =
    activeTimer?.targetSnapshot?.title || focusData.selectedTarget?.title || 'Current session task';

  return (
    <div className="space-y-5 pb-[calc(var(--mobile-nav-height,3.5rem)+env(safe-area-inset-bottom,0px)+1.5rem)] md:pb-8">
      {/* In-app Confirmation Modal for switching tasks mid-session */}
      {pendingTargetSwitch && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="focus-switch-confirm-title"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-[#121216] border border-[#383844] rounded-[2px] p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#DC2626] font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span id="focus-switch-confirm-title">Session In Progress</span>
              </div>
              <button
                type="button"
                aria-label="Cancel switch"
                onClick={() => setPendingTargetSwitch(null)}
                className="text-[#71717A] hover:text-[#FAFAFA] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-[#A1A1AA] leading-relaxed">
              <p>
                Your running focus timer will still log strictly against the task it started with:{' '}
                <span className="text-[#FAFAFA] font-semibold">{startedSessionTitle}</span>.
              </p>
              <p>
                Switching now sets{' '}
                <span className="text-[#FAFAFA] font-semibold">{pendingTargetSwitch.title}</span> as
                your Current Task for upcoming sessions. Continue?
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingTargetSwitch(null)}
                className="min-h-[38px] px-4 py-1.5 bg-[#0B0B0E] border border-[#24242C] text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] rounded-[2px] cursor-pointer"
              >
                Keep Current
              </button>
              <button
                type="button"
                onClick={() => {
                  const chosen = pendingTargetSwitch;
                  setPendingTargetSwitch(null);
                  commitTargetSelection(chosen);
                }}
                className="min-h-[38px] px-4 py-1.5 bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-mono font-semibold text-[#FAFAFA] rounded-[2px] cursor-pointer"
              >
                Switch Task
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Command Header */}
      <header className="bg-[#121216] border border-[#24242C] rounded-[2px] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#DC2626] font-semibold">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>Deep Execution Workspace</span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl text-[#FAFAFA] tracking-tight">
            FOCUS COMMAND CENTER
          </h1>
          <p className="text-xs text-[#A1A1AA] max-w-2xl leading-relaxed">
            Organize your session target, run uninterrupted focus and recovery cycles, and track real focused hours connected to your ARISE goals.
          </p>
        </div>

        {/* Compact Today KPI Readout & Quick Links */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="grid grid-cols-3 border border-[#24242C] bg-[#0B0B0E] rounded-[2px] divide-x divide-[#24242C] font-mono tabular-nums">
            <div className="px-3 py-2">
              <span className="block text-[9px] uppercase text-[#71717A]">Today</span>
              <span className="block text-xs font-semibold text-[#FAFAFA] mt-0.5">
                {formatDurationHuman(dailyAnalytics.totalFocusedMinutes)}
              </span>
            </div>
            <div className="px-3 py-2">
              <span className="block text-[9px] uppercase text-[#71717A]">Sessions</span>
              <span className="block text-xs font-semibold text-[#FAFAFA] mt-0.5">
                {dailyAnalytics.completedSessions}
              </span>
            </div>
            <div className="px-3 py-2">
              <span className="block text-[9px] uppercase text-[#71717A]">Target</span>
              <span className="block text-xs font-semibold text-[#DC2626] mt-0.5">
                {dailyAnalytics.progressPercent}%
              </span>
            </div>
          </div>

          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('journey')}
              className="min-h-[40px] px-3 py-2 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] hover:border-[#383844] text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Bookmark className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>My Journey</span>
            </button>
          )}
        </div>
      </header>

      {/* Transient Feedback Bar (includes automatic focus selection cleared notices) */}
      {(statusNotice || focusData.selectionClearedNotice) && (
        <div
          id="focus-sync-status-notice"
          role="status"
          className="px-4 py-2.5 bg-[#0B0B0E] border border-[#383844] rounded-[2px] flex items-center justify-between gap-3 text-xs font-mono text-[#FAFAFA]"
        >
          <span>{statusNotice || focusData.selectionClearedNotice}</span>
          <button
            type="button"
            onClick={() => {
              setStatusNotice(null);
              if (focusData.selectionClearedNotice) {
                onUpdateFocusData((prev) => ({
                  ...prev,
                  selectionClearedNotice: null
                }));
              }
            }}
            className="text-[11px] text-[#71717A] hover:text-[#FAFAFA] uppercase cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Primary Desktop Command Grid (Timer + Task Queue side-by-side on lg+) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7">
          <FocusTimerPanel
            settings={focusData.settings}
            activeTimer={activeTimer}
            selectedTarget={focusData.selectedTarget}
            remainingSeconds={remainingSeconds}
            onSelectPreset={handleSelectPreset}
            onStartFocus={handleStartFocus}
            onPause={handlePause}
            onResume={handleResume}
            onEndSession={handleEndSession}
            onStartBreak={handleStartBreak}
            onSkipBreak={handleSkipBreak}
            onExtendBreak={handleExtendBreak}
            onStartNextFocus={handleStartNextFocus}
            onDismissNotification={handleDismissNotification}
            onOpenSettings={handleOpenSettings}
            selectedTaskFocusedMinutes={selectedTaskFocusedMinutes}
            selectionResolution={selectionResolution}
            selectionUnavailableState={focusData.selectionUnavailableState}
            onClearUnavailableSelection={handleClearUnavailableSelection}
          />
        </div>

        {/* Desktop Task Workspace Column */}
        <div className="hidden lg:block lg:col-span-5">
          <FocusTaskWorkspace
            tasks={focusData.tasks}
            personalTasks={personalTasks}
            focusSessions={focusData.sessions}
            focusAggregates={focusData.aggregates}
            todayStr={todayKey}
            selectedTarget={selectionResolution.displayTarget ?? focusData.selectedTarget}
            todayQuests={todayQuests}
            userGoals={goals}
            ambitions={ambitions}
            missions={missions}
            timerLocked={isTimerLocked}
            onSelectTarget={handleSelectTarget}
            onCreateTask={handleCreateTask}
            onUpdateTask={handleUpdateTask}
            onDeleteTask={handleDeleteTask}
            onToggleTaskComplete={handleToggleTaskComplete}
            onOpenManageGoals={onNavigateTab ? () => onNavigateTab('goals') : undefined}
          />
        </div>
      </div>

      {/* Mobile Compact Segmented Workspace (< lg) */}
      <div className="lg:hidden space-y-4">
        <div
          role="tablist"
          aria-label="Focus workspace sections"
          className="grid grid-cols-5 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-1 gap-1"
        >
          {(
            [
              { id: 'tasks', label: 'Tasks', icon: ListTodo },
              { id: 'analytics', label: 'Stats', icon: BarChart3 },
              { id: 'activities', label: 'Activity', icon: FolderKanban },
              { id: 'history', label: 'History', icon: History },
              { id: 'settings', label: 'Config', icon: Settings }
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = mobileTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setMobileTab(tab.id);
                  playSound('click', soundEnabled);
                }}
                className={`min-h-[42px] px-1 py-1.5 rounded-[2px] text-[10px] font-mono uppercase tracking-wider flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#19191F] text-[#FAFAFA] border border-[#383844]'
                    : 'text-[#71717A] border border-transparent hover:text-[#FAFAFA]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#DC2626]' : ''}`} />
                <span className="truncate max-w-full">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {mobileTab === 'tasks' && (
          <FocusTaskWorkspace
            tasks={focusData.tasks}
            personalTasks={personalTasks}
            focusSessions={focusData.sessions}
            focusAggregates={focusData.aggregates}
            todayStr={todayKey}
            selectedTarget={selectionResolution.displayTarget ?? focusData.selectedTarget}
            todayQuests={todayQuests}
            userGoals={goals}
            ambitions={ambitions}
            missions={missions}
            timerLocked={isTimerLocked}
            onSelectTarget={handleSelectTarget}
            onCreateTask={handleCreateTask}
            onUpdateTask={handleUpdateTask}
            onDeleteTask={handleDeleteTask}
            onToggleTaskComplete={handleToggleTaskComplete}
            onOpenManageGoals={onNavigateTab ? () => onNavigateTab('goals') : undefined}
          />
        )}

        {mobileTab === 'analytics' && (
          <FocusAnalyticsPanel
            daily={dailyAnalytics}
            weekly={weeklyAnalytics}
            onOpenSettings={handleOpenSettings}
            focusData={focusData}
          />
        )}

        {mobileTab === 'activities' && (
          <FocusActivityHistoryPanel
            focusData={focusData}
            personalTasks={personalTasks}
            goals={goals}
            ambitions={ambitions}
            missions={missions}
            quests={quests}
            todayKey={todayKey}
            firebaseUser={firebaseUser}
            onMergeCloudSessions={handleMergeCloudSessions}
          />
        )}

        {mobileTab === 'history' && (
          <FocusHistoryPanel
            sessions={focusData.sessions}
            todayKey={todayKey}
            aggregates={focusData.aggregates}
            firebaseUser={firebaseUser}
            onMergeCloudSessions={handleMergeCloudSessions}
          />
        )}

        {mobileTab === 'settings' && (
          <FocusSettingsPanel
            settings={focusData.settings}
            timerLocked={isTimerLocked}
            onUpdateSettings={handleUpdateSettings}
          />
        )}
      </div>

      {/* Desktop Secondary Command Modules (Analytics / Activity History / History / Settings) */}
      <div className="hidden lg:block space-y-4">
        <div
          role="tablist"
          aria-label="Focus intelligence modules"
          className="flex items-center gap-1 border-b border-[#24242C]"
        >
          {(
            [
              { id: 'analytics', label: 'Analytics & Lifetime', icon: BarChart3 },
              { id: 'activities', label: 'Activity History', icon: FolderKanban },
              {
                id: 'history',
                label: `Focus History (${totalSessionsCount})`,
                icon: History
              },
              { id: 'settings', label: 'Timer, Break & Sound Settings', icon: Settings }
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = desktopTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setDesktopTab(tab.id);
                  playSound('click', soundEnabled);
                }}
                className={`px-4 py-2.5 text-xs font-mono uppercase tracking-wider flex items-center gap-2 border-b-2 -mb-[1px] cursor-pointer transition-colors ${
                  active
                    ? 'border-[#DC2626] text-[#FAFAFA]'
                    : 'border-transparent text-[#71717A] hover:text-[#FAFAFA]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#DC2626]' : ''}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {desktopTab === 'analytics' && (
          <FocusAnalyticsPanel
            daily={dailyAnalytics}
            weekly={weeklyAnalytics}
            onOpenSettings={handleOpenSettings}
            focusData={focusData}
          />
        )}

        {desktopTab === 'activities' && (
          <FocusActivityHistoryPanel
            focusData={focusData}
            personalTasks={personalTasks}
            goals={goals}
            ambitions={ambitions}
            missions={missions}
            quests={quests}
            todayKey={todayKey}
            firebaseUser={firebaseUser}
            onMergeCloudSessions={handleMergeCloudSessions}
          />
        )}

        {desktopTab === 'history' && (
          <FocusHistoryPanel
            sessions={focusData.sessions}
            todayKey={todayKey}
            aggregates={focusData.aggregates}
            firebaseUser={firebaseUser}
            onMergeCloudSessions={handleMergeCloudSessions}
          />
        )}

        {desktopTab === 'settings' && (
          <FocusSettingsPanel
            settings={focusData.settings}
            timerLocked={isTimerLocked}
            onUpdateSettings={handleUpdateSettings}
          />
        )}
      </div>
    </div>
  );
}

