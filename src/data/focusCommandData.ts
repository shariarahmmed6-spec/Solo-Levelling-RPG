import {
  FocusActiveTimerState,
  FocusCommandData,
  FocusCommandSettings,
  FocusPhase,
  FocusRunningAggregates,
  FocusSelectionUnavailableState,
  FocusSessionMode,
  FocusSessionRecord,
  FocusSoundPreferences,
  FocusTargetSelection,
  FocusTask,
  FocusTaskCategory,
  FocusTaskPriority
} from '../types';
import {
  applySessionToRunningAggregates,
  buildCanonicalFocusAggregates,
  createEmptyFocusRunningAggregates,
  deduplicateFocusSessions,
  deriveFocusSelectionActivityKey,
  deriveSessionActivityKey,
  getLocalDateStringFromMs,
  parseLocalDateKey,
  shiftDateKey
} from './focusAnalyticsData';

export * from './focusAnalyticsData';

export const FOCUS_ACTIVE_TIMER_STORAGE_KEY = 'arise_focus_active_timer_v1';

export const FOCUS_TASK_CATEGORIES: FocusTaskCategory[] = [
  'Academic',
  'Income',
  'Programming',
  'Personal Development',
  'Fitness',
  'Faith',
  'Custom'
];

export const FOCUS_BREAK_SUGGESTIONS: string[] = [
  'Drink water',
  'Stretch your shoulders and back',
  'Walk briefly away from the screen',
  'Rest your eyes on a distant point',
  'Take a few slow, deep breaths'
];

export interface FocusModePreset {
  id: Exclude<FocusSessionMode, 'custom'>;
  label: string;
  shortLabel: string;
  description: string;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsBeforeLongBreak: number;
}

export const FOCUS_MODE_PRESETS: Record<Exclude<FocusSessionMode, 'custom'>, FocusModePreset> = {
  pomodoro: {
    id: 'pomodoro',
    label: 'Pomodoro',
    shortLabel: '25 / 5',
    description: '25m focus · 5m short break · Long break after configured cycles',
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    sessionsBeforeLongBreak: 4
  },
  deep: {
    id: 'deep',
    label: 'Deep Focus',
    shortLabel: '50 / 10',
    description: '50m uninterrupted work · 10m deliberate recovery',
    focusMinutes: 50,
    shortBreakMinutes: 10,
    longBreakMinutes: 20,
    sessionsBeforeLongBreak: 3
  },
  extended: {
    id: 'extended',
    label: 'Extended Focus',
    shortLabel: '90 / 15',
    description: '90m ultradian deep block · 15m full cognitive reset',
    focusMinutes: 90,
    shortBreakMinutes: 15,
    longBreakMinutes: 30,
    sessionsBeforeLongBreak: 2
  }
};

export const DEFAULT_FOCUS_SOUND_PREFERENCES: FocusSoundPreferences = {
  enabled: true,
  focusStart: true,
  focusComplete: true,
  breakStart: true,
  breakComplete: true,
  sessionInterrupted: true
};

export const DEFAULT_FOCUS_SETTINGS: FocusCommandSettings = {
  mode: 'pomodoro',
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsBeforeLongBreak: 4,
  autoStartBreak: true,
  autoStartNextFocus: false,
  dailyTargetMinutes: 120,
  weeklyTargetMinutes: 600,
  notificationsEnabled: false,
  sound: { ...DEFAULT_FOCUS_SOUND_PREFERENCES }
};

export function createDefaultFocusCommandData(): FocusCommandData {
  return {
    settings: {
      ...DEFAULT_FOCUS_SETTINGS,
      sound: { ...DEFAULT_FOCUS_SOUND_PREFERENCES }
    },
    tasks: [],
    selectedTarget: null,
    activeTimer: null,
    sessions: [],
    aggregates: createEmptyFocusRunningAggregates(),
    selectionClearedNotice: null,
    selectionUnavailableState: null
  };
}

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function sanitizeFocusSettings(raw?: Partial<FocusCommandSettings> | null): FocusCommandSettings {
  const mode: FocusSessionMode =
    raw?.mode === 'pomodoro' || raw?.mode === 'deep' || raw?.mode === 'extended' || raw?.mode === 'custom'
      ? raw.mode
      : DEFAULT_FOCUS_SETTINGS.mode;

  return {
    mode,
    focusMinutes: clampNumber(raw?.focusMinutes, 5, 180, DEFAULT_FOCUS_SETTINGS.focusMinutes),
    shortBreakMinutes: clampNumber(raw?.shortBreakMinutes, 1, 45, DEFAULT_FOCUS_SETTINGS.shortBreakMinutes),
    longBreakMinutes: clampNumber(raw?.longBreakMinutes, 5, 60, DEFAULT_FOCUS_SETTINGS.longBreakMinutes),
    sessionsBeforeLongBreak: clampNumber(raw?.sessionsBeforeLongBreak, 2, 8, DEFAULT_FOCUS_SETTINGS.sessionsBeforeLongBreak),
    autoStartBreak: typeof raw?.autoStartBreak === 'boolean' ? raw.autoStartBreak : DEFAULT_FOCUS_SETTINGS.autoStartBreak,
    autoStartNextFocus: typeof raw?.autoStartNextFocus === 'boolean' ? raw.autoStartNextFocus : DEFAULT_FOCUS_SETTINGS.autoStartNextFocus,
    dailyTargetMinutes: clampNumber(raw?.dailyTargetMinutes, 15, 720, DEFAULT_FOCUS_SETTINGS.dailyTargetMinutes),
    weeklyTargetMinutes: clampNumber(raw?.weeklyTargetMinutes, 60, 4200, DEFAULT_FOCUS_SETTINGS.weeklyTargetMinutes),
    notificationsEnabled: typeof raw?.notificationsEnabled === 'boolean' ? raw.notificationsEnabled : DEFAULT_FOCUS_SETTINGS.notificationsEnabled,
    sound: {
      enabled: raw?.sound?.enabled ?? DEFAULT_FOCUS_SOUND_PREFERENCES.enabled,
      focusStart: raw?.sound?.focusStart ?? DEFAULT_FOCUS_SOUND_PREFERENCES.focusStart,
      focusComplete: raw?.sound?.focusComplete ?? DEFAULT_FOCUS_SOUND_PREFERENCES.focusComplete,
      breakStart: raw?.sound?.breakStart ?? DEFAULT_FOCUS_SOUND_PREFERENCES.breakStart,
      breakComplete: raw?.sound?.breakComplete ?? DEFAULT_FOCUS_SOUND_PREFERENCES.breakComplete,
      sessionInterrupted: raw?.sound?.sessionInterrupted ?? DEFAULT_FOCUS_SOUND_PREFERENCES.sessionInterrupted
    }
  };
}

export function normalizeFocusCommandData(raw?: Partial<FocusCommandData> | null): FocusCommandData {
  if (!raw || typeof raw !== 'object') {
    return createDefaultFocusCommandData();
  }

  const settings = sanitizeFocusSettings(raw.settings);
  const tasks: FocusTask[] = Array.isArray(raw.tasks)
    ? raw.tasks
        .filter((t): t is FocusTask => Boolean(t && typeof t.id === 'string' && typeof t.title === 'string'))
        .slice(0, 200)
        .map((t) => ({
          ...t,
          title: t.title.trim().slice(0, 140),
          category: FOCUS_TASK_CATEGORIES.includes(t.category) ? t.category : 'Custom',
          priority: t.priority === 'high' || t.priority === 'medium' || t.priority === 'low' ? t.priority : 'medium',
          estimatedMinutes: clampNumber(t.estimatedMinutes, 5, 240, 25),
          completed: Boolean(t.completed),
          totalFocusedMinutes: Math.max(0, Math.round(Number(t.totalFocusedMinutes) || 0))
        }))
    : [];

  // Deduplicate sessions by id, normalize activityKey, and preserve up to 2000 local records (while aggregates retain full lifetime totals)
  const seenSessionIds = new Set<string>();
  const sessions: FocusSessionRecord[] = [];
  if (Array.isArray(raw.sessions)) {
    for (const s of raw.sessions) {
      if (!s || typeof s.id !== 'string' || seenSessionIds.has(s.id)) continue;
      seenSessionIds.add(s.id);
      const plannedMinutes = clampNumber(s.plannedMinutes, 1, 240, 25);
      const maxAllowedSeconds = plannedMinutes * 60 + 5;
      const actualFocusedSeconds = clampNumber(s.actualFocusedSeconds, 0, maxAllowedSeconds, 0);
      const normalizedRecord: FocusSessionRecord = {
        ...s,
        phase: 'focus',
        plannedMinutes,
        actualFocusedSeconds,
        actualFocusedMinutes: Math.round((actualFocusedSeconds / 60) * 10) / 10,
        status: s.status === 'completed' ? 'completed' : 'interrupted',
        activityKey: deriveSessionActivityKey(s),
        xpAwarded: Math.max(0, Math.round(Number(s.xpAwarded) || 0)),
        coinsAwarded: Math.max(0, Math.round(Number(s.coinsAwarded) || 0))
      };
      sessions.push(normalizedRecord);
      if (sessions.length >= 2000) break;
    }
  }

  let activeTimer: FocusActiveTimerState | null = null;
  if (raw.activeTimer && typeof raw.activeTimer === 'object' && typeof raw.activeTimer.sessionId === 'string') {
    activeTimer = {
      ...raw.activeTimer,
      plannedDurationSeconds: clampNumber(raw.activeTimer.plannedDurationSeconds, 60, 14400, settings.focusMinutes * 60),
      totalPausedMs: Math.max(0, Number(raw.activeTimer.totalPausedMs) || 0),
      completedFocusCyclesInStreak: Math.max(0, Math.round(Number(raw.activeTimer.completedFocusCyclesInStreak) || 0))
    };
  }

  const normalizedSelectedTarget: FocusTargetSelection | null =
    raw.selectedTarget && typeof raw.selectedTarget.title === 'string'
      ? {
          ...raw.selectedTarget,
          activityKey: deriveFocusSelectionActivityKey(raw.selectedTarget)
        }
      : null;

  const unavailable: FocusSelectionUnavailableState | null =
    raw.selectionUnavailableState && typeof raw.selectionUnavailableState.title === 'string'
      ? raw.selectionUnavailableState
      : null;

  const aggregates = buildCanonicalFocusAggregates(sessions, raw.aggregates);

  return {
    settings,
    tasks,
    selectedTarget: normalizedSelectedTarget,
    activeTimer,
    sessions,
    aggregates,
    selectionClearedNotice: typeof raw.selectionClearedNotice === 'string' ? raw.selectionClearedNotice : null,
    selectionUnavailableState: unavailable
  };
}

/**
 * Rebalanced Prestige Focus Reward calculation:
 * Strictly awarded ONLY for completed Focus sessions (NEVER for breaks, NEVER for interrupted sessions).
 */
export function computeFocusSessionRewards(completedMinutes: number): { xp: number; coins: number } {
  const safeMins = Math.max(5, Math.min(180, Math.round(completedMinutes)));
  const xp = Math.max(10, Math.min(150, Math.round(safeMins * 0.75) + (safeMins >= 45 ? 10 : safeMins >= 25 ? 5 : 0)));
  const coins = Math.max(5, Math.min(45, Math.round(safeMins * 0.45)));
  return { xp, coins };
}

export function generateFocusSessionId(nowMs: number = Date.now()): string {
  return `fcs_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Pure timestamp-based remaining time calculation.
 * Immune to setInterval drift, tab throttling, browser backgrounding, and device sleep.
 */
export function computeRemainingSeconds(
  timer: FocusActiveTimerState | null,
  settings: FocusCommandSettings,
  nowMs: number = Date.now()
): number {
  if (!timer) {
    return settings.focusMinutes * 60;
  }
  if (timer.status === 'running') {
    return Math.max(0, Math.ceil((timer.targetEndAtMs - nowMs) / 1000));
  }
  if (timer.status === 'paused') {
    return Math.max(0, Math.round(timer.remainingSecondsAtPause ?? 0));
  }
  if (timer.status === 'awaiting_break') {
    return timer.plannedDurationSeconds;
  }
  if (timer.status === 'awaiting_focus') {
    return settings.focusMinutes * 60;
  }
  return timer.plannedDurationSeconds;
}

/**
 * Computes verifiable actual elapsed focus seconds strictly from wall-clock timestamps minus paused intervals.
 * Never allows client inflation beyond plannedDurationSeconds.
 */
export function computeElapsedFocusSeconds(
  timer: FocusActiveTimerState,
  nowMs: number = Date.now()
): number {
  if (timer.phase !== 'focus') return 0;
  const effectiveNow = timer.status === 'paused' && timer.pausedAtMs !== null ? timer.pausedAtMs : nowMs;
  const rawElapsedMs = Math.max(0, effectiveNow - timer.startedAtMs - timer.totalPausedMs);
  const clampedSeconds = Math.min(timer.plannedDurationSeconds, Math.floor(rawElapsedMs / 1000));
  return Math.max(0, clampedSeconds);
}

export function getNextBreakPhase(
  completedCyclesAfterThisFocus: number,
  settings: FocusCommandSettings
): { phase: 'short_break' | 'long_break'; durationSeconds: number } {
  const isLong = completedCyclesAfterThisFocus >= settings.sessionsBeforeLongBreak;
  return isLong
    ? { phase: 'long_break', durationSeconds: settings.longBreakMinutes * 60 }
    : { phase: 'short_break', durationSeconds: settings.shortBreakMinutes * 60 };
}

export function getPhaseLabel(phase: FocusPhase): string {
  switch (phase) {
    case 'focus':
      return 'Focus Session';
    case 'short_break':
      return 'Short Break';
    case 'long_break':
      return 'Long Break';
  }
}

export function applyPresetToSettings(
  current: FocusCommandSettings,
  presetId: Exclude<FocusSessionMode, 'custom'>
): FocusCommandSettings {
  const preset = FOCUS_MODE_PRESETS[presetId];
  return {
    ...current,
    mode: presetId,
    focusMinutes: preset.focusMinutes,
    shortBreakMinutes: preset.shortBreakMinutes,
    longBreakMinutes: preset.longBreakMinutes,
    sessionsBeforeLongBreak: preset.sessionsBeforeLongBreak
  };
}

export function startNewFocusTimer(
  data: FocusCommandData,
  nowMs: number = Date.now(),
  preserveCycleCount: boolean = true
): FocusCommandData {
  const durationSeconds = data.settings.focusMinutes * 60;
  const completedCycles = preserveCycleCount
    ? data.activeTimer?.completedFocusCyclesInStreak ?? 0
    : 0;

  const baseTarget: FocusTargetSelection = data.selectedTarget || {
    source: 'free',
    title: 'Focused Deep Work',
    category: 'Personal Development'
  };
  const targetSnapshot: FocusTargetSelection = {
    ...baseTarget,
    activityKey: deriveFocusSelectionActivityKey(baseTarget)
  };

  const activeTimer: FocusActiveTimerState = {
    sessionId: generateFocusSessionId(nowMs),
    phase: 'focus',
    status: 'running',
    mode: data.settings.mode,
    plannedDurationSeconds: durationSeconds,
    startedAtMs: nowMs,
    targetEndAtMs: nowMs + durationSeconds * 1000,
    pausedAtMs: null,
    totalPausedMs: 0,
    remainingSecondsAtPause: null,
    completedFocusCyclesInStreak: completedCycles,
    targetSnapshot,
    pendingNotification: null
  };

  return {
    ...data,
    activeTimer
  };
}

export function pauseActiveTimer(data: FocusCommandData, nowMs: number = Date.now()): FocusCommandData {
  const timer = data.activeTimer;
  if (!timer || timer.status !== 'running') return data;

  const remaining = computeRemainingSeconds(timer, data.settings, nowMs);
  return {
    ...data,
    activeTimer: {
      ...timer,
      status: 'paused',
      pausedAtMs: nowMs,
      remainingSecondsAtPause: remaining
    }
  };
}

export function resumeActiveTimer(data: FocusCommandData, nowMs: number = Date.now()): FocusCommandData {
  const timer = data.activeTimer;
  if (!timer || timer.status !== 'paused') return data;

  const pauseDurationMs = timer.pausedAtMs !== null ? Math.max(0, nowMs - timer.pausedAtMs) : 0;
  const remaining = Math.max(1, timer.remainingSecondsAtPause ?? 1);

  return {
    ...data,
    activeTimer: {
      ...timer,
      status: 'running',
      pausedAtMs: null,
      totalPausedMs: timer.totalPausedMs + pauseDurationMs,
      targetEndAtMs: nowMs + remaining * 1000,
      remainingSecondsAtPause: null
    }
  };
}

export function extendBreakPhase(
  data: FocusCommandData,
  extraMinutes: number = 5,
  nowMs: number = Date.now()
): FocusCommandData {
  const timer = data.activeTimer;
  if (!timer || timer.phase === 'focus') return data;
  const extraSeconds = clampNumber(extraMinutes, 1, 30, 5) * 60;

  if (timer.status === 'running') {
    return {
      ...data,
      activeTimer: {
        ...timer,
        plannedDurationSeconds: timer.plannedDurationSeconds + extraSeconds,
        targetEndAtMs: Math.max(nowMs, timer.targetEndAtMs) + extraSeconds * 1000
      }
    };
  }

  if (timer.status === 'paused') {
    return {
      ...data,
      activeTimer: {
        ...timer,
        plannedDurationSeconds: timer.plannedDurationSeconds + extraSeconds,
        remainingSecondsAtPause: (timer.remainingSecondsAtPause ?? 0) + extraSeconds
      }
    };
  }

  if (timer.status === 'awaiting_break') {
    return {
      ...data,
      activeTimer: {
        ...timer,
        plannedDurationSeconds: timer.plannedDurationSeconds + extraSeconds
      }
    };
  }

  return data;
}

export function startScheduledBreak(data: FocusCommandData, nowMs: number = Date.now()): FocusCommandData {
  const timer = data.activeTimer;
  if (!timer || timer.phase === 'focus' || timer.status !== 'awaiting_break') return data;

  return {
    ...data,
    activeTimer: {
      ...timer,
      status: 'running',
      startedAtMs: nowMs,
      targetEndAtMs: nowMs + timer.plannedDurationSeconds * 1000,
      pausedAtMs: null,
      totalPausedMs: 0,
      remainingSecondsAtPause: null,
      pendingNotification: null
    }
  };
}

export function skipBreakPhase(data: FocusCommandData): FocusCommandData {
  const timer = data.activeTimer;
  if (!timer || timer.phase === 'focus') return data;

  const resetCycle = timer.phase === 'long_break' ? 0 : timer.completedFocusCyclesInStreak;

  return {
    ...data,
    activeTimer: {
      ...timer,
      sessionId: generateFocusSessionId(),
      phase: 'focus',
      status: 'awaiting_focus',
      plannedDurationSeconds: data.settings.focusMinutes * 60,
      pausedAtMs: null,
      totalPausedMs: 0,
      remainingSecondsAtPause: null,
      completedFocusCyclesInStreak: resetCycle,
      pendingNotification: null
    }
  };
}

export interface FocusTickOutcome {
  nextData: FocusCommandData;
  completedFocusSession: FocusSessionRecord | null;
  event: 'none' | 'focus_completed' | 'break_completed';
  autoStartedBreak: boolean;
  autoStartedFocus: boolean;
}

/**
 * Evaluates timestamp expiry deterministically.
 * - Handles browser backgrounding, tab sleep, and page reload accurately.
 * - Strictly idempotent: never records or rewards the same sessionId twice.
 * - Never counts break duration as focused time.
 */
export function advanceFocusTimerTick(
  data: FocusCommandData,
  nowMs: number = Date.now(),
  userId?: string
): FocusTickOutcome {
  const timer = data.activeTimer;
  if (!timer || timer.status !== 'running') {
    return {
      nextData: data,
      completedFocusSession: null,
      event: 'none',
      autoStartedBreak: false,
      autoStartedFocus: false
    };
  }

  if (nowMs < timer.targetEndAtMs) {
    return {
      nextData: data,
      completedFocusSession: null,
      event: 'none',
      autoStartedBreak: false,
      autoStartedFocus: false
    };
  }

  // Case 1: Focus phase just finished
  if (timer.phase === 'focus') {
    const alreadyRecorded = data.sessions.some((s) => s.id === timer.sessionId);
    const plannedMinutes = Math.max(1, Math.round(timer.plannedDurationSeconds / 60));
    // Accurate actual end timestamp capped to targetEndAtMs (never inflates duration if device woke up 3 hours later)
    const exactEndMs = Math.min(nowMs, timer.targetEndAtMs);
    const actualSeconds = timer.plannedDurationSeconds;
    const rewards = computeFocusSessionRewards(plannedMinutes);
    const target = timer.targetSnapshot || data.selectedTarget || {
      source: 'free' as const,
      title: 'Focused Deep Work',
      category: 'Personal Development'
    };

    const newSessionRecord: FocusSessionRecord | null = alreadyRecorded
      ? null
      : {
          id: timer.sessionId,
          userId,
          date: getLocalDateStringFromMs(exactEndMs),
          taskTitle: target.title,
          category: target.category || 'Personal Development',
          sessionType: timer.mode,
          phase: 'focus',
          plannedMinutes,
          actualFocusedSeconds: actualSeconds,
          actualFocusedMinutes: plannedMinutes,
          startedAt: new Date(timer.startedAtMs).toISOString(),
          endedAt: new Date(exactEndMs).toISOString(),
          status: 'completed',
          activityKey: deriveFocusSelectionActivityKey(target),
          linkedGoalId: target.goalId,
          linkedGoalTitle: target.connectedGoalTitle,
          linkedMissionId: target.missionId,
          linkedQuestId: target.questId,
          linkedTaskId: target.taskId,
          xpAwarded: rewards.xp,
          coinsAwarded: rewards.coins
        };

    const nextCycles = timer.completedFocusCyclesInStreak + 1;
    const nextBreak = getNextBreakPhase(nextCycles, data.settings);
    const breakLabel = nextBreak.phase === 'long_break' ? 'Long Break' : 'Short Break';
    const breakMins = Math.round(nextBreak.durationSeconds / 60);

    // Update task accumulated focus minutes if linked to a FocusTask
    const updatedTasks = newSessionRecord?.linkedTaskId
      ? data.tasks.map((t) =>
          t.id === newSessionRecord.linkedTaskId
            ? {
                ...t,
                totalFocusedMinutes: (t.totalFocusedMinutes || 0) + plannedMinutes,
                updatedAt: new Date(exactEndMs).toISOString()
              }
            : t
        )
      : data.tasks;

    const updatedSessions = newSessionRecord
      ? [newSessionRecord, ...data.sessions].slice(0, 2000)
      : data.sessions;

    const updatedAggregates = newSessionRecord
      ? applySessionToRunningAggregates(
          buildCanonicalFocusAggregates(data.sessions, data.aggregates, userId),
          newSessionRecord,
          userId
        )
      : buildCanonicalFocusAggregates(data.sessions, data.aggregates, userId);

    const autoStartBreak = data.settings.autoStartBreak;
    const nextTimer: FocusActiveTimerState = {
      sessionId: generateFocusSessionId(nowMs),
      phase: nextBreak.phase,
      status: autoStartBreak ? 'running' : 'awaiting_break',
      mode: data.settings.mode,
      plannedDurationSeconds: nextBreak.durationSeconds,
      startedAtMs: nowMs,
      targetEndAtMs: nowMs + nextBreak.durationSeconds * 1000,
      pausedAtMs: null,
      totalPausedMs: 0,
      remainingSecondsAtPause: null,
      completedFocusCyclesInStreak: nextCycles,
      targetSnapshot: timer.targetSnapshot,
      pendingNotification: {
        id: `notif_${nowMs}`,
        type: 'focus_complete',
        title: 'Focus Session Completed',
        message: `${plannedMinutes}m focused on "${target.title}". ${
          autoStartBreak ? `${breakLabel} (${breakMins}m) started automatically.` : `${breakLabel} (${breakMins}m) is ready.`
        }`,
        minutesCompleted: plannedMinutes,
        nextPhase: nextBreak.phase,
        xpAwarded: newSessionRecord?.xpAwarded ?? 0,
        coinsAwarded: newSessionRecord?.coinsAwarded ?? 0,
        createdAtMs: nowMs
      }
    };

    return {
      nextData: {
        ...data,
        tasks: updatedTasks,
        sessions: updatedSessions,
        aggregates: updatedAggregates,
        activeTimer: nextTimer
      },
      completedFocusSession: newSessionRecord,
      event: 'focus_completed',
      autoStartedBreak: autoStartBreak,
      autoStartedFocus: false
    };
  }

  // Case 2: Break phase finished — NEVER records focused time or XP
  const finishedBreakLabel = timer.phase === 'long_break' ? 'Long Break' : 'Short Break';
  const nextCycleStreak = timer.phase === 'long_break' ? 0 : timer.completedFocusCyclesInStreak;
  const focusDurationSeconds = data.settings.focusMinutes * 60;
  const autoStartNext = data.settings.autoStartNextFocus;

  const nextTimer: FocusActiveTimerState = {
    sessionId: generateFocusSessionId(nowMs),
    phase: 'focus',
    status: autoStartNext ? 'running' : 'awaiting_focus',
    mode: data.settings.mode,
    plannedDurationSeconds: focusDurationSeconds,
    startedAtMs: nowMs,
    targetEndAtMs: nowMs + focusDurationSeconds * 1000,
    pausedAtMs: null,
    totalPausedMs: 0,
    remainingSecondsAtPause: null,
    completedFocusCyclesInStreak: nextCycleStreak,
    targetSnapshot: data.selectedTarget || timer.targetSnapshot,
    pendingNotification: {
      id: `notif_${nowMs}`,
      type: 'break_complete',
      title: `${finishedBreakLabel} Complete`,
      message: autoStartNext
        ? `Recovery finished. Next ${data.settings.focusMinutes}m focus session started.`
        : `Recovery finished. Ready to begin your next ${data.settings.focusMinutes}m focus session.`,
      nextPhase: 'focus',
      createdAtMs: nowMs
    }
  };

  return {
    nextData: {
      ...data,
      activeTimer: nextTimer
    },
    completedFocusSession: null,
    event: 'break_completed',
    autoStartedBreak: false,
    autoStartedFocus: autoStartNext
  };
}

export interface StopFocusEarlyOutcome {
  nextData: FocusCommandData;
  interruptedSession: FocusSessionRecord | null;
}

/**
 * Stops a focus session early.
 * - Preserves partial focused time (>= 60 seconds) accurately labeled as 'interrupted'.
 * - Never counts an interrupted session as completed and never awards completion XP/coins.
 */
export function stopFocusSessionEarly(
  data: FocusCommandData,
  nowMs: number = Date.now(),
  userId?: string
): StopFocusEarlyOutcome {
  const timer = data.activeTimer;
  if (!timer) return { nextData: data, interruptedSession: null };

  // Stopping a break simply returns cleanly to standby without recording focus history
  if (timer.phase !== 'focus') {
    return {
      nextData: {
        ...data,
        activeTimer: null
      },
      interruptedSession: null
    };
  }

  const elapsedSeconds = computeElapsedFocusSeconds(timer, nowMs);
  const alreadyRecorded = data.sessions.some((s) => s.id === timer.sessionId);

  let interruptedSession: FocusSessionRecord | null = null;
  let updatedSessions = data.sessions;
  let updatedTasks = data.tasks;

  // Record meaningful partial focus (>= 60s) honestly as interrupted
  if (elapsedSeconds >= 60 && !alreadyRecorded) {
    const actualMinutes = Math.round((elapsedSeconds / 60) * 10) / 10;
    const plannedMinutes = Math.max(1, Math.round(timer.plannedDurationSeconds / 60));
    const target = timer.targetSnapshot || data.selectedTarget || {
      source: 'free' as const,
      title: 'Focused Deep Work',
      category: 'Personal Development'
    };

    interruptedSession = {
      id: timer.sessionId,
      userId,
      date: getLocalDateStringFromMs(nowMs),
      taskTitle: target.title,
      category: target.category || 'Personal Development',
      sessionType: timer.mode,
      phase: 'focus',
      plannedMinutes,
      actualFocusedSeconds: elapsedSeconds,
      actualFocusedMinutes: actualMinutes,
      startedAt: new Date(timer.startedAtMs).toISOString(),
      endedAt: new Date(nowMs).toISOString(),
      status: 'interrupted',
      activityKey: deriveFocusSelectionActivityKey(target),
      linkedGoalId: target.goalId,
      linkedGoalTitle: target.connectedGoalTitle,
      linkedMissionId: target.missionId,
      linkedQuestId: target.questId,
      linkedTaskId: target.taskId,
      xpAwarded: 0,
      coinsAwarded: 0
    };

    updatedSessions = [interruptedSession, ...data.sessions].slice(0, 2000);

    if (interruptedSession.linkedTaskId) {
      updatedTasks = data.tasks.map((t) =>
        t.id === interruptedSession!.linkedTaskId
          ? {
              ...t,
              totalFocusedMinutes: Math.round(((t.totalFocusedMinutes || 0) + actualMinutes) * 10) / 10,
              updatedAt: new Date(nowMs).toISOString()
            }
          : t
      );
    }
  }

  const updatedAggregates = interruptedSession
    ? applySessionToRunningAggregates(
        buildCanonicalFocusAggregates(data.sessions, data.aggregates, userId),
        interruptedSession,
        userId
      )
    : buildCanonicalFocusAggregates(data.sessions, data.aggregates, userId);

  return {
    nextData: {
      ...data,
      tasks: updatedTasks,
      sessions: updatedSessions,
      aggregates: updatedAggregates,
      activeTimer: null
    },
    interruptedSession
  };
}

// ==========================================
// REAL-DATA ANALYTICS & HISTORY FILTERS
// ==========================================

export interface DailyFocusAnalytics {
  todayDate: string;
  totalFocusedMinutes: number;
  completedFocusedMinutes: number;
  partialFocusedMinutes: number;
  completedSessions: number;
  interruptedSessions: number;
  dailyTargetMinutes: number;
  remainingMinutes: number;
  progressPercent: number;
  focusStreakDays: number;
}

export function computeFocusDayStreak(
  sessions: FocusSessionRecord[],
  todayKey: string,
  aggregates?: FocusRunningAggregates | null
): number {
  const canonical = buildCanonicalFocusAggregates(sessions, aggregates);
  const daysWithCompleted = new Set<string>();
  for (const [dateKey, bucket] of Object.entries(canonical.daily)) {
    if (bucket.completedSeconds > 0 && bucket.completedSessions > 0) {
      daysWithCompleted.add(dateKey);
    }
  }
  if (daysWithCompleted.size === 0) return 0;

  let streak = 0;
  let cursor = daysWithCompleted.has(todayKey) ? todayKey : shiftDateKey(todayKey, -1);
  while (daysWithCompleted.has(cursor)) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}

export function computeDailyFocusAnalytics(
  sessions: FocusSessionRecord[],
  settings: FocusCommandSettings,
  todayKey: string,
  aggregates?: FocusRunningAggregates | null
): DailyFocusAnalytics {
  const canonical = buildCanonicalFocusAggregates(sessions, aggregates);
  const todayBucket = canonical.daily[todayKey];

  const completedSeconds = todayBucket?.completedSeconds || 0;
  const partialSeconds = todayBucket?.interruptedSeconds || 0;
  const totalSeconds = completedSeconds + partialSeconds;

  const totalFocusedMinutes = Math.round(totalSeconds / 60);
  const completedFocusedMinutes = Math.round(completedSeconds / 60);
  const partialFocusedMinutes = Math.round(partialSeconds / 60);
  const target = settings.dailyTargetMinutes;
  const remainingMinutes = Math.max(0, target - totalFocusedMinutes);
  const progressPercent = Math.min(100, Math.round((totalFocusedMinutes / Math.max(1, target)) * 100));

  return {
    todayDate: todayKey,
    totalFocusedMinutes,
    completedFocusedMinutes,
    partialFocusedMinutes,
    completedSessions: todayBucket?.completedSessions || 0,
    interruptedSessions: todayBucket?.interruptedSessions || 0,
    dailyTargetMinutes: target,
    remainingMinutes,
    progressPercent,
    focusStreakDays: computeFocusDayStreak(sessions, todayKey, canonical)
  };
}

export interface WeeklyDayBucket {
  date: string;
  dayLabel: string;
  focusedMinutes: number;
  completedSessions: number;
}

export interface CategoryFocusStat {
  category: string;
  focusedMinutes: number;
  sessions: number;
  sharePercent: number;
}

export interface WeeklyFocusAnalytics {
  totalFocusedMinutes: number;
  totalFocusedHours: number;
  completedSessions: number;
  interruptedSessions: number;
  weeklyTargetMinutes: number;
  progressPercent: number;
  dailyDistribution: WeeklyDayBucket[];
  topCategories: CategoryFocusStat[];
  hasPreviousWeekData: boolean;
  previousWeekMinutes: number;
  deltaMinutesVsPreviousWeek: number | null;
  deltaPercentVsPreviousWeek: number | null;
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function computeWeeklyFocusAnalytics(
  sessions: FocusSessionRecord[],
  settings: FocusCommandSettings,
  todayKey: string,
  aggregates?: FocusRunningAggregates | null
): WeeklyFocusAnalytics {
  const canonical = buildCanonicalFocusAggregates(sessions, aggregates);
  const dedupedSessions = deduplicateFocusSessions(sessions);

  // Trailing 7-day window (today - 6 .. today) and prior 7-day window (today - 13 .. today - 7)
  const currentWeekDates: string[] = [];
  for (let offset = -6; offset <= 0; offset++) {
    currentWeekDates.push(shiftDateKey(todayKey, offset));
  }
  const currentWeekSet = new Set(currentWeekDates);

  const prevWeekDates = new Set<string>();
  for (let offset = -13; offset <= -7; offset++) {
    prevWeekDates.add(shiftDateKey(todayKey, offset));
  }

  const byDay = new Map<string, { seconds: number; completed: number }>();
  currentWeekDates.forEach((d) => byDay.set(d, { seconds: 0, completed: 0 }));

  const byCategory = new Map<string, { seconds: number; sessions: number }>();

  let currentTotalSeconds = 0;
  let completedSessions = 0;
  let interruptedSessions = 0;
  let prevWeekSeconds = 0;

  for (const [dateKey, bucket] of Object.entries(canonical.daily)) {
    const secs = bucket.completedSeconds + bucket.interruptedSeconds;
    if (currentWeekSet.has(dateKey)) {
      currentTotalSeconds += secs;
      completedSessions += bucket.completedSessions;
      interruptedSessions += bucket.interruptedSessions;
      const dayEntry = byDay.get(dateKey)!;
      dayEntry.seconds += secs;
      dayEntry.completed += bucket.completedSessions;
      if (bucket.categories) {
        for (const [cat, catSec] of Object.entries(bucket.categories)) {
          const prev = byCategory.get(cat) || { seconds: 0, sessions: 0 };
          prev.seconds += catSec;
          byCategory.set(cat, prev);
        }
      }
    } else if (prevWeekDates.has(dateKey)) {
      prevWeekSeconds += secs;
    }
  }

  // Enrich category session counts accurately from deduplicated sessions
  for (const s of dedupedSessions) {
    if (currentWeekSet.has(s.date)) {
      const catKey = s.category || 'Personal Development';
      const entry = byCategory.get(catKey);
      if (entry) {
        entry.sessions += 1;
      } else {
        byCategory.set(catKey, { seconds: s.actualFocusedSeconds, sessions: 1 });
      }
    }
  }

  const totalFocusedMinutes = Math.round(currentTotalSeconds / 60);
  const totalFocusedHours = Math.round((currentTotalSeconds / 3600) * 10) / 10;
  const previousWeekMinutes = Math.round(prevWeekSeconds / 60);
  const hasPreviousWeekData = prevWeekSeconds > 0;

  const dailyDistribution: WeeklyDayBucket[] = currentWeekDates.map((d) => {
    const dt = parseLocalDateKey(d);
    const entry = byDay.get(d)!;
    return {
      date: d,
      dayLabel: WEEKDAY_SHORT[dt.getDay()],
      focusedMinutes: Math.round(entry.seconds / 60),
      completedSessions: entry.completed
    };
  });

  const topCategories: CategoryFocusStat[] = Array.from(byCategory.entries())
    .map(([category, stats]) => ({
      category,
      focusedMinutes: Math.round(stats.seconds / 60),
      sessions: stats.sessions,
      sharePercent:
        currentTotalSeconds > 0 ? Math.round((stats.seconds / currentTotalSeconds) * 100) : 0
    }))
    .sort((a, b) => b.focusedMinutes - a.focusedMinutes);

  const deltaMinutesVsPreviousWeek = hasPreviousWeekData
    ? totalFocusedMinutes - previousWeekMinutes
    : null;
  const deltaPercentVsPreviousWeek =
    hasPreviousWeekData && previousWeekMinutes > 0
      ? Math.round(((totalFocusedMinutes - previousWeekMinutes) / previousWeekMinutes) * 100)
      : null;

  return {
    totalFocusedMinutes,
    totalFocusedHours,
    completedSessions,
    interruptedSessions,
    weeklyTargetMinutes: settings.weeklyTargetMinutes,
    progressPercent: Math.min(
      100,
      Math.round((totalFocusedMinutes / Math.max(1, settings.weeklyTargetMinutes)) * 100)
    ),
    dailyDistribution,
    topCategories,
    hasPreviousWeekData,
    previousWeekMinutes,
    deltaMinutesVsPreviousWeek,
    deltaPercentVsPreviousWeek
  };
}

export type FocusHistoryFilter = 'today' | 'week' | 'month' | 'all';

export function filterFocusSessions(
  sessions: FocusSessionRecord[],
  filter: FocusHistoryFilter,
  todayKey: string
): FocusSessionRecord[] {
  const clean = deduplicateFocusSessions(sessions);
  if (filter === 'all') return clean;
  if (filter === 'today') return clean.filter((s) => s.date === todayKey);

  const cutoff = filter === 'week' ? shiftDateKey(todayKey, -6) : shiftDateKey(todayKey, -29);
  return clean.filter((s) => s.date >= cutoff && s.date <= todayKey);
}

// ==========================================
// MY JOURNEY FOCUS ARCHIVE SUMMARY
// ==========================================

export interface JourneyFocusMilestone {
  id: string;
  title: string;
  detail: string;
  achieved: boolean;
  progressLabel: string;
}

export interface JourneyFocusSummary {
  totalFocusedHours: number;
  totalFocusedMinutes: number;
  completedSessions: number;
  interruptedSessions: number;
  studyHours: number;
  buildingHours: number;
  activeFocusDays: number;
  topCategory: string | null;
  milestones: JourneyFocusMilestone[];
}

export function computeJourneyFocusSummary(
  sessions: FocusSessionRecord[],
  aggregates?: FocusRunningAggregates | null
): JourneyFocusSummary {
  const canonical = buildCanonicalFocusAggregates(sessions, aggregates);
  const totalSeconds = canonical.totalCompletedSeconds + canonical.totalInterruptedSeconds;

  let studySeconds = 0;
  let buildingSeconds = 0;
  const activeDays = new Set<string>();
  const catSeconds = new Map<string, number>();

  for (const [dateKey, bucket] of Object.entries(canonical.daily)) {
    const daySecs = bucket.completedSeconds + bucket.interruptedSeconds;
    if (daySecs > 0) {
      activeDays.add(dateKey);
    }
    if (bucket.categories) {
      for (const [label, catSec] of Object.entries(bucket.categories)) {
        const catLower = (label || '').toLowerCase();
        if (
          catLower.includes('academ') ||
          catLower.includes('educat') ||
          catLower.includes('study') ||
          catLower.includes('knowl') ||
          catLower.includes('intel')
        ) {
          studySeconds += catSec;
        }
        if (
          catLower.includes('program') ||
          catLower.includes('income') ||
          catLower.includes('busin') ||
          catLower.includes('build') ||
          catLower.includes('skill') ||
          catLower.includes('career')
        ) {
          buildingSeconds += catSec;
        }
        catSeconds.set(label, (catSeconds.get(label) || 0) + catSec);
      }
    }
  }

  const totalFocusedMinutes = Math.round(totalSeconds / 60);
  const totalFocusedHours = Math.round((totalSeconds / 3600) * 10) / 10;
  const studyHours = Math.round((studySeconds / 3600) * 10) / 10;
  const buildingHours = Math.round((buildingSeconds / 3600) * 10) / 10;

  let topCategory: string | null = null;
  let topCatSec = 0;
  catSeconds.forEach((sec, cat) => {
    if (sec > topCatSec) {
      topCatSec = sec;
      topCategory = cat;
    }
  });

  const completedCount = canonical.totalCompletedSessions;
  const milestones: JourneyFocusMilestone[] = [
    {
      id: 'focus_first_block',
      title: 'First Completed Focus Block',
      detail: 'Finished a full uninterrupted focus session.',
      achieved: completedCount >= 1,
      progressLabel: `${Math.min(1, completedCount)}/1 sessions`
    },
    {
      id: 'focus_10_sessions',
      title: '10 Deep Focus Sessions',
      detail: 'Returned to intentional deep work across ten completed sessions.',
      achieved: completedCount >= 10,
      progressLabel: `${Math.min(10, completedCount)}/10 sessions`
    },
    {
      id: 'focus_10_hours',
      title: '10 Hours of Verified Focus',
      detail: 'Accumulated 10 real hours of concentrated effort.',
      achieved: totalFocusedHours >= 10,
      progressLabel: `${Math.min(10, totalFocusedHours)}/10 hrs`
    },
    {
      id: 'focus_50_hours',
      title: '50 Hours Deep Work Reserve',
      detail: 'Built sustained mastery through 50 hours of deliberate attention.',
      achieved: totalFocusedHours >= 50,
      progressLabel: `${Math.min(50, totalFocusedHours)}/50 hrs`
    }
  ];

  return {
    totalFocusedHours,
    totalFocusedMinutes,
    completedSessions: completedCount,
    interruptedSessions: canonical.totalInterruptedSessions,
    studyHours,
    buildingHours,
    activeFocusDays: activeDays.size,
    topCategory,
    milestones
  };
}

/**
 * Optional browser notification dispatch respecting permissions and platform constraints.
 */
export function sendFocusBrowserNotification(title: string, body: string, enabled: boolean): void {
  if (!enabled || typeof window === 'undefined' || typeof Notification === 'undefined') return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, { body, silent: true });
  } catch {
    // Ignore environments where Notification constructor is restricted (e.g. mobile webviews)
  }
}

export function formatCountdownMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationHuman(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  if (safe < 60) return `${safe}m`;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function persistActiveTimerSnapshot(timer: FocusActiveTimerState | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!timer) {
      window.localStorage.removeItem(FOCUS_ACTIVE_TIMER_STORAGE_KEY);
    } else {
      window.localStorage.setItem(FOCUS_ACTIVE_TIMER_STORAGE_KEY, JSON.stringify(timer));
    }
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function loadActiveTimerSnapshot(): FocusActiveTimerState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(FOCUS_ACTIVE_TIMER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FocusActiveTimerState;
    if (parsed && typeof parsed.sessionId === 'string' && typeof parsed.targetEndAtMs === 'number') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function mapQuestOrGoalCategoryToFocusCategory(rawCategory?: string): FocusTaskCategory {
  const lower = (rawCategory || '').toLowerCase();
  if (lower.includes('educat') || lower.includes('intel') || lower.includes('knowl') || lower.includes('study') || lower.includes('hsc')) return 'Academic';
  if (lower.includes('busin') || lower.includes('financ') || lower.includes('income') || lower.includes('career')) return 'Income';
  if (lower.includes('skill') || lower.includes('code') || lower.includes('program')) return 'Programming';
  if (lower.includes('fit') || lower.includes('strength') || lower.includes('agil') || lower.includes('endur') || lower.includes('vital') || lower.includes('health')) return 'Fitness';
  if (lower.includes('faith') || lower.includes('spirit')) return 'Faith';
  return 'Personal Development';
}
