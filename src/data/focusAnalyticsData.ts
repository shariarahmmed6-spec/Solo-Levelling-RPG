import {
  FocusActivityAggregateBucket,
  FocusCommandData,
  FocusCommandSettings,
  FocusDailyAggregateBucket,
  FocusRunningAggregates,
  FocusSelectionUnavailableState,
  FocusSessionRecord,
  FocusTargetSelection,
  FocusTask,
  Mission,
  PersonalAmbition,
  PersonalTask,
  Quest,
  UserGoal
} from '../types';

// ==========================================
// DATE & FORMATTING HELPERS (LOCAL TIMEZONE SAFE)
// ==========================================

export function getLocalDateStringFromMs(ms: number): string {
  const d = new Date(ms);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDateKey(dateStr: string): Date {
  const [y, m, d] = (dateStr || '').split('-').map((n) => parseInt(n, 10));
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return new Date();
  }
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function shiftDateKey(dateStr: string, deltaDays: number): string {
  const d = parseLocalDateKey(dateStr);
  d.setDate(d.getDate() + deltaDays);
  return getLocalDateStringFromMs(d.getTime());
}

export function diffDaysBetweenKeys(startDateKey: string, endDateKey: string): number {
  const a = parseLocalDateKey(startDateKey);
  const b = parseLocalDateKey(endDateKey);
  return Math.round((b.getTime() - a.getTime()) / (24 * 60 * 60 * 1000));
}

export function formatDurationCompact(totalSeconds: number): string {
  const safeSecs = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const totalMinutes = Math.round(safeSecs / 60);
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

// ==========================================
// CANONICAL ACTIVITY KEY & SELECTION RESOLUTION
// ==========================================

export function deriveFocusSelectionActivityKey(target?: FocusTargetSelection | null): string {
  if (!target) return 'free:focused-deep-work';
  if (target.activityKey && target.activityKey.trim()) return target.activityKey.trim();
  if (target.source === 'task' && target.taskId) return `task:${target.taskId}`;
  if (target.source === 'quest' && target.questId) return `quest:${target.questId}`;
  if (target.source === 'goal' && target.goalId) return `goal:${target.goalId}`;
  if (target.taskId) return `task:${target.taskId}`;
  if (target.questId) return `quest:${target.questId}`;
  if (target.goalId) return `goal:${target.goalId}`;
  const slug = (target.title || 'Focused Deep Work')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .slice(0, 80);
  return `free:${slug || 'focused-deep-work'}`;
}

export function deriveSessionActivityKey(session: Partial<FocusSessionRecord>): string {
  if (session.activityKey && session.activityKey.trim()) return session.activityKey.trim();
  if (session.linkedTaskId) return `task:${session.linkedTaskId}`;
  if (session.linkedQuestId) return `quest:${session.linkedQuestId}`;
  if (session.linkedGoalId) return `goal:${session.linkedGoalId}`;
  const slug = (session.taskTitle || 'Focused Deep Work')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .slice(0, 80);
  return `free:${slug || 'focused-deep-work'}`;
}

export interface FocusSelectionResolution {
  status: 'none' | 'active' | 'completed' | 'deleted' | 'paused' | 'archived' | 'free';
  displayTarget: FocusTargetSelection | null;
  isCompleted: boolean;
  isUnavailable: boolean;
  unavailableReason: 'deleted' | 'paused' | 'archived' | null;
  unavailableTitle: string | null;
}

export interface ResolveFocusSelectionSources {
  tasks: FocusTask[];
  personalTasks?: PersonalTask[];
  quests: Quest[];
  goals: UserGoal[];
  ambitions?: PersonalAmbition[];
  missions?: Mission[];
  unavailableState?: FocusSelectionUnavailableState | null;
}

/**
 * Single source of truth for resolving what the Current Task header should display
 * from `selectedTarget` and live entity collections without silent task switching.
 */
export function resolveFocusSelectionStatus(
  selectedTarget: FocusTargetSelection | null,
  sources: ResolveFocusSelectionSources
): FocusSelectionResolution {
  if (!selectedTarget) {
    if (sources.unavailableState) {
      return {
        status: sources.unavailableState.reason,
        displayTarget: null,
        isCompleted: false,
        isUnavailable: true,
        unavailableReason: sources.unavailableState.reason,
        unavailableTitle: sources.unavailableState.title
      };
    }
    return {
      status: 'none',
      displayTarget: null,
      isCompleted: false,
      isUnavailable: false,
      unavailableReason: null,
      unavailableTitle: null
    };
  }

  if (selectedTarget.source === 'free') {
    return {
      status: 'free',
      displayTarget: {
        ...selectedTarget,
        activityKey: deriveFocusSelectionActivityKey(selectedTarget)
      },
      isCompleted: false,
      isUnavailable: false,
      unavailableReason: null,
      unavailableTitle: null
    };
  }

  if (selectedTarget.source === 'task' && selectedTarget.taskId) {
    const focusTask = (sources.tasks || []).find((t) => t.id === selectedTarget.taskId);
    if (focusTask) {
      const liveTarget: FocusTargetSelection = {
        source: 'task',
        taskId: focusTask.id,
        title: focusTask.title,
        category: focusTask.category,
        goalId: focusTask.linkedGoalId,
        missionId: focusTask.linkedMissionId,
        connectedGoalTitle: focusTask.linkedGoalTitle,
        estimatedMinutes: focusTask.estimatedMinutes,
        activityKey: `task:${focusTask.id}`
      };
      return {
        status: focusTask.completed ? 'completed' : 'active',
        displayTarget: liveTarget,
        isCompleted: Boolean(focusTask.completed),
        isUnavailable: false,
        unavailableReason: null,
        unavailableTitle: null
      };
    }

    const pTask = (sources.personalTasks || []).find((t) => t.id === selectedTarget.taskId);
    if (pTask) {
      const liveTarget: FocusTargetSelection = {
        source: 'task',
        taskId: pTask.id,
        title: pTask.title,
        category: pTask.category || 'Personal',
        goalId: pTask.linkedGoalId,
        connectedGoalTitle: pTask.linkedGoalTitle,
        estimatedMinutes: pTask.estimatedMinutes,
        activityKey: `task:${pTask.id}`
      };
      return {
        status: pTask.completed ? 'completed' : 'active',
        displayTarget: liveTarget,
        isCompleted: Boolean(pTask.completed),
        isUnavailable: false,
        unavailableReason: null,
        unavailableTitle: null
      };
    }

    return {
      status: 'deleted',
      displayTarget: null,
      isCompleted: false,
      isUnavailable: true,
      unavailableReason: 'deleted',
      unavailableTitle: selectedTarget.title
    };
  }

  if (selectedTarget.source === 'quest' && selectedTarget.questId) {
    const quest = (sources.quests || []).find((q) => q.id === selectedTarget.questId);
    if (!quest) {
      return {
        status: 'deleted',
        displayTarget: null,
        isCompleted: false,
        isUnavailable: true,
        unavailableReason: 'deleted',
        unavailableTitle: selectedTarget.title
      };
    }
    if (quest.status === 'cancelled') {
      const reason =
        quest.cancellationReason === 'goal_paused'
          ? 'paused'
          : quest.cancellationReason === 'goal_archived'
            ? 'archived'
            : 'deleted';
      return {
        status: reason,
        displayTarget: null,
        isCompleted: false,
        isUnavailable: true,
        unavailableReason: reason,
        unavailableTitle: selectedTarget.title
      };
    }
    if (quest.goalId) {
      const goal = (sources.goals || []).find((g) => g.id === quest.goalId);
      if (goal && (goal.status === 'paused' || goal.status === 'archived')) {
        return {
          status: goal.status,
          displayTarget: null,
          isCompleted: false,
          isUnavailable: true,
          unavailableReason: goal.status,
          unavailableTitle: selectedTarget.title
        };
      }
    }

    return {
      status: quest.completed ? 'completed' : 'active',
      displayTarget: {
        ...selectedTarget,
        activityKey: `quest:${quest.id}`
      },
      isCompleted: Boolean(quest.completed),
      isUnavailable: false,
      unavailableReason: null,
      unavailableTitle: null
    };
  }

  if (selectedTarget.source === 'goal' && selectedTarget.goalId) {
    if (selectedTarget.goalId.startsWith('mission_')) {
      const missionId = selectedTarget.goalId.slice('mission_'.length);
      const mission = (sources.missions || []).find((m) => m.id === missionId);
      if (!mission) {
        return {
          status: 'deleted',
          displayTarget: null,
          isCompleted: false,
          isUnavailable: true,
          unavailableReason: 'deleted',
          unavailableTitle: selectedTarget.title
        };
      }
      return {
        status: 'active',
        displayTarget: {
          ...selectedTarget,
          title: mission.name,
          activityKey: `goal:${selectedTarget.goalId}`
        },
        isCompleted: false,
        isUnavailable: false,
        unavailableReason: null,
        unavailableTitle: null
      };
    }

    const goal = (sources.goals || []).find((g) => g.id === selectedTarget.goalId);
    if (goal) {
      if (goal.status === 'paused' || goal.status === 'archived') {
        return {
          status: goal.status,
          displayTarget: null,
          isCompleted: false,
          isUnavailable: true,
          unavailableReason: goal.status,
          unavailableTitle: goal.text
        };
      }
      return {
        status: 'active',
        displayTarget: {
          ...selectedTarget,
          title: goal.text,
          connectedGoalTitle: goal.text,
          activityKey: `goal:${goal.id}`
        },
        isCompleted: false,
        isUnavailable: false,
        unavailableReason: null,
        unavailableTitle: null
      };
    }

    const ambition = (sources.ambitions || []).find((a) => a.id === selectedTarget.goalId);
    if (ambition) {
      if (ambition.status === 'paused') {
        return {
          status: 'paused',
          displayTarget: null,
          isCompleted: false,
          isUnavailable: true,
          unavailableReason: 'paused',
          unavailableTitle: ambition.title
        };
      }
      return {
        status: ambition.status === 'completed' ? 'completed' : 'active',
        displayTarget: {
          ...selectedTarget,
          title: ambition.title,
          connectedGoalTitle: ambition.title,
          activityKey: `goal:${ambition.id}`
        },
        isCompleted: ambition.status === 'completed',
        isUnavailable: false,
        unavailableReason: null,
        unavailableTitle: null
      };
    }

    return {
      status: 'deleted',
      displayTarget: null,
      isCompleted: false,
      isUnavailable: true,
      unavailableReason: 'deleted',
      unavailableTitle: selectedTarget.title
    };
  }

  return {
    status: 'active',
    displayTarget: {
      ...selectedTarget,
      activityKey: deriveFocusSelectionActivityKey(selectedTarget)
    },
    isCompleted: false,
    isUnavailable: false,
    unavailableReason: null,
    unavailableTitle: null
  };
}

// ==========================================
// RUNNING AGGREGATES & CANONICAL DEDUP LEDGER
// ==========================================

export function isValidCountableFocusSession(session?: FocusSessionRecord | null): session is FocusSessionRecord {
  if (!session || typeof session.id !== 'string') return false;
  if (session.phase !== 'focus') return false;
  if (session.undone) return false;
  if (session.status !== 'completed' && session.status !== 'interrupted') return false;
  const secs = Number(session.actualFocusedSeconds);
  return Number.isFinite(secs) && secs > 0;
}

export function deduplicateFocusSessions(sessions: FocusSessionRecord[] = []): FocusSessionRecord[] {
  const byId = new Map<string, FocusSessionRecord>();
  for (const s of sessions) {
    if (!isValidCountableFocusSession(s)) continue;
    if (!byId.has(s.id)) {
      byId.set(s.id, {
        ...s,
        activityKey: deriveSessionActivityKey(s)
      });
    }
  }
  return Array.from(byId.values()).sort((a, b) =>
    (b.startedAt || b.endedAt || b.date).localeCompare(a.startedAt || a.endedAt || a.date)
  );
}

export function createEmptyFocusRunningAggregates(userId?: string): FocusRunningAggregates {
  return {
    id: 'summary',
    userId,
    version: 1,
    updatedAt: new Date().toISOString(),
    totalCompletedSeconds: 0,
    totalInterruptedSeconds: 0,
    totalCompletedSessions: 0,
    totalInterruptedSessions: 0,
    daily: {},
    activities: {},
    accountedSessionIds: []
  };
}

export function sanitizeFocusRunningAggregates(
  raw?: Partial<FocusRunningAggregates> | null,
  userId?: string
): FocusRunningAggregates {
  if (!raw || typeof raw !== 'object') {
    return createEmptyFocusRunningAggregates(userId);
  }
  const daily: { [date: string]: FocusDailyAggregateBucket } = {};
  if (raw.daily && typeof raw.daily === 'object') {
    for (const [dateKey, bucket] of Object.entries(raw.daily)) {
      if (!dateKey || !bucket || typeof bucket !== 'object') continue;
      daily[dateKey] = {
        date: bucket.date || dateKey,
        completedSeconds: Math.max(0, Math.round(Number(bucket.completedSeconds) || 0)),
        interruptedSeconds: Math.max(0, Math.round(Number(bucket.interruptedSeconds) || 0)),
        completedSessions: Math.max(0, Math.round(Number(bucket.completedSessions) || 0)),
        interruptedSessions: Math.max(0, Math.round(Number(bucket.interruptedSessions) || 0)),
        categories:
          bucket.categories && typeof bucket.categories === 'object' ? { ...bucket.categories } : undefined
      };
    }
  }

  const activities: { [key: string]: FocusActivityAggregateBucket } = {};
  if (raw.activities && typeof raw.activities === 'object') {
    for (const [actKey, bucket] of Object.entries(raw.activities)) {
      if (!actKey || !bucket || typeof bucket !== 'object') continue;
      activities[actKey] = {
        activityKey: bucket.activityKey || actKey,
        taskId: bucket.taskId,
        questId: bucket.questId,
        goalId: bucket.goalId,
        missionId: bucket.missionId,
        title: typeof bucket.title === 'string' && bucket.title ? bucket.title : 'Focused Deep Work',
        category: typeof bucket.category === 'string' && bucket.category ? bucket.category : 'Personal Development',
        linkedGoalTitle: bucket.linkedGoalTitle,
        completedSeconds: Math.max(0, Math.round(Number(bucket.completedSeconds) || 0)),
        interruptedSeconds: Math.max(0, Math.round(Number(bucket.interruptedSeconds) || 0)),
        completedSessions: Math.max(0, Math.round(Number(bucket.completedSessions) || 0)),
        interruptedSessions: Math.max(0, Math.round(Number(bucket.interruptedSessions) || 0)),
        longestSessionSeconds: Math.max(0, Math.round(Number(bucket.longestSessionSeconds) || 0)),
        firstSessionDate: bucket.firstSessionDate || '',
        lastSessionDate: bucket.lastSessionDate || '',
        lastStartedAt: bucket.lastStartedAt || '',
        dailySeconds:
          bucket.dailySeconds && typeof bucket.dailySeconds === 'object'
            ? { ...bucket.dailySeconds }
            : undefined
      };
    }
  }

  return {
    id: 'summary',
    userId: raw.userId || userId,
    version: Math.max(1, Number(raw.version) || 1),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    totalCompletedSeconds: Math.max(0, Math.round(Number(raw.totalCompletedSeconds) || 0)),
    totalInterruptedSeconds: Math.max(0, Math.round(Number(raw.totalInterruptedSeconds) || 0)),
    totalCompletedSessions: Math.max(0, Math.round(Number(raw.totalCompletedSessions) || 0)),
    totalInterruptedSessions: Math.max(0, Math.round(Number(raw.totalInterruptedSessions) || 0)),
    daily,
    activities,
    accountedSessionIds: Array.isArray(raw.accountedSessionIds)
      ? Array.from(new Set(raw.accountedSessionIds.filter((x): x is string => typeof x === 'string'))).slice(-5000)
      : []
  };
}

/**
 * Idempotently folds a single FocusSessionRecord into running daily & per-activity aggregates.
 */
export function applySessionToRunningAggregates(
  existing: FocusRunningAggregates | undefined | null,
  session: FocusSessionRecord,
  userId?: string
): FocusRunningAggregates {
  const base = sanitizeFocusRunningAggregates(existing, userId || session.userId);
  if (!isValidCountableFocusSession(session)) return base;
  if (base.accountedSessionIds.includes(session.id)) return base;

  const secs = Math.max(0, Math.round(session.actualFocusedSeconds));
  const isCompleted = session.status === 'completed';
  const dateKey = (session.date || getLocalDateStringFromMs(Date.now())).slice(0, 10);
  const category = session.category || 'Personal Development';
  const actKey = deriveSessionActivityKey(session);

  const prevDaily = base.daily[dateKey] || {
    date: dateKey,
    completedSeconds: 0,
    interruptedSeconds: 0,
    completedSessions: 0,
    interruptedSessions: 0,
    categories: {}
  };

  const nextCategories = { ...(prevDaily.categories || {}) };
  nextCategories[category] = (nextCategories[category] || 0) + secs;

  const nextDaily: FocusDailyAggregateBucket = {
    date: dateKey,
    completedSeconds: prevDaily.completedSeconds + (isCompleted ? secs : 0),
    interruptedSeconds: prevDaily.interruptedSeconds + (isCompleted ? 0 : secs),
    completedSessions: prevDaily.completedSessions + (isCompleted ? 1 : 0),
    interruptedSessions: prevDaily.interruptedSessions + (isCompleted ? 0 : 1),
    categories: nextCategories
  };

  const prevAct = base.activities[actKey] || {
    activityKey: actKey,
    taskId: session.linkedTaskId,
    questId: session.linkedQuestId,
    goalId: session.linkedGoalId,
    missionId: session.linkedMissionId,
    title: session.taskTitle || 'Focused Deep Work',
    category,
    linkedGoalTitle: session.linkedGoalTitle,
    completedSeconds: 0,
    interruptedSeconds: 0,
    completedSessions: 0,
    interruptedSessions: 0,
    longestSessionSeconds: 0,
    firstSessionDate: dateKey,
    lastSessionDate: dateKey,
    lastStartedAt: session.startedAt || '',
    dailySeconds: {}
  };

  const prevFirst = prevAct.firstSessionDate && prevAct.firstSessionDate < dateKey ? prevAct.firstSessionDate : dateKey;
  const isNewer = !prevAct.lastSessionDate || dateKey >= prevAct.lastSessionDate;
  const nextActDaily = { ...(prevAct.dailySeconds || {}) };
  nextActDaily[dateKey] = (nextActDaily[dateKey] || 0) + secs;

  const nextAct: FocusActivityAggregateBucket = {
    activityKey: actKey,
    taskId: session.linkedTaskId || prevAct.taskId,
    questId: session.linkedQuestId || prevAct.questId,
    goalId: session.linkedGoalId || prevAct.goalId,
    missionId: session.linkedMissionId || prevAct.missionId,
    title: isNewer && session.taskTitle ? session.taskTitle : prevAct.title,
    category: isNewer && category ? category : prevAct.category,
    linkedGoalTitle: session.linkedGoalTitle || prevAct.linkedGoalTitle,
    completedSeconds: prevAct.completedSeconds + (isCompleted ? secs : 0),
    interruptedSeconds: prevAct.interruptedSeconds + (isCompleted ? 0 : secs),
    completedSessions: prevAct.completedSessions + (isCompleted ? 1 : 0),
    interruptedSessions: prevAct.interruptedSessions + (isCompleted ? 0 : 1),
    longestSessionSeconds: Math.max(prevAct.longestSessionSeconds, secs),
    firstSessionDate: prevFirst,
    lastSessionDate: prevAct.lastSessionDate && prevAct.lastSessionDate > dateKey ? prevAct.lastSessionDate : dateKey,
    lastStartedAt:
      prevAct.lastStartedAt && prevAct.lastStartedAt > (session.startedAt || '')
        ? prevAct.lastStartedAt
        : session.startedAt || prevAct.lastStartedAt,
    dailySeconds: nextActDaily
  };

  return {
    ...base,
    updatedAt: new Date().toISOString(),
    totalCompletedSeconds: base.totalCompletedSeconds + (isCompleted ? secs : 0),
    totalInterruptedSeconds: base.totalInterruptedSeconds + (isCompleted ? 0 : secs),
    totalCompletedSessions: base.totalCompletedSessions + (isCompleted ? 1 : 0),
    totalInterruptedSessions: base.totalInterruptedSessions + (isCompleted ? 0 : 1),
    daily: {
      ...base.daily,
      [dateKey]: nextDaily
    },
    activities: {
      ...base.activities,
      [actKey]: nextAct
    },
    accountedSessionIds: [...base.accountedSessionIds, session.id].slice(-5000)
  };
}

/**
 * Reconciles a session list and optional persisted aggregates into ONE single canonical
 * non-overlapping view.
 * - If `aggregates` is omitted (or only `sessions` exist), builds aggregates purely from deduplicated `sessions`.
 * - If `aggregates` contains historical sessions not currently in `sessions`, folds any un-accounted
 *   `sessions` into it without double-counting.
 */
export function buildCanonicalFocusAggregates(
  sessions: FocusSessionRecord[] = [],
  existingAggregates?: FocusRunningAggregates | null,
  userId?: string
): FocusRunningAggregates {
  const deduped = deduplicateFocusSessions(sessions);
  const sanitizedExisting = existingAggregates
    ? sanitizeFocusRunningAggregates(existingAggregates, userId)
    : null;

  // When existing aggregates are absent or empty, build fresh directly from sessions
  if (
    !sanitizedExisting ||
    (sanitizedExisting.accountedSessionIds.length === 0 &&
      sanitizedExisting.totalCompletedSessions === 0 &&
      sanitizedExisting.totalInterruptedSessions === 0)
  ) {
    let acc = createEmptyFocusRunningAggregates(userId);
    for (let i = deduped.length - 1; i >= 0; i--) {
      acc = applySessionToRunningAggregates(acc, deduped[i], userId);
    }
    return acc;
  }

  let acc = sanitizedExisting;
  const accounted = new Set(acc.accountedSessionIds);
  for (let i = deduped.length - 1; i >= 0; i--) {
    if (!accounted.has(deduped[i].id)) {
      acc = applySessionToRunningAggregates(acc, deduped[i], userId);
      accounted.add(deduped[i].id);
    }
  }
  return acc;
}

// ==========================================
// PART 2: PER-ACTIVITY HISTORY & DETAIL SELECTORS
// ==========================================

export type ActivityGroupBy = 'task' | 'goal_category';
export type ActivityDateRange = '7d' | '30d' | '12m' | 'lifetime';

export interface ActivityHistorySummary {
  key: string;
  groupBy: ActivityGroupBy;
  title: string;
  subtitle?: string;
  category: string;
  linkedGoalTitle?: string;
  taskId?: string;
  questId?: string;
  goalId?: string;
  isRemoved: boolean;
  isCompletedEntity: boolean;
  totalSeconds: number;
  totalMinutes: number;
  completedSeconds: number;
  interruptedSeconds: number;
  sessionCount: number;
  completedSessions: number;
  interruptedSessions: number;
  averageSessionSeconds: number;
  averageSessionMinutes: number;
  longestSessionSeconds: number;
  longestSessionMinutes: number;
  firstSessionDate: string;
  lastSessionDate: string;
  dailyBuckets: { date: string; seconds: number; minutes: number }[];
}

export interface ActivityLookupEntities {
  tasks?: FocusTask[];
  personalTasks?: PersonalTask[];
  goals?: UserGoal[];
  ambitions?: PersonalAmbition[];
  missions?: Mission[];
  quests?: Quest[];
}

export function getCutoffDateForRange(range: ActivityDateRange, todayKey: string): string | null {
  if (range === 'lifetime') return null;
  if (range === '7d') return shiftDateKey(todayKey, -6);
  if (range === '30d') return shiftDateKey(todayKey, -29);
  // 12m (~365 trailing days)
  return shiftDateKey(todayKey, -364);
}

function resolveEntityLiveMetadata(
  bucket: {
    activityKey: string;
    taskId?: string;
    questId?: string;
    goalId?: string;
    title: string;
    category: string;
    linkedGoalTitle?: string;
  },
  entities: ActivityLookupEntities
): {
  title: string;
  category: string;
  linkedGoalTitle?: string;
  isRemoved: boolean;
  isCompletedEntity: boolean;
} {
  const tasks = entities.tasks || [];
  const personalTasks = entities.personalTasks || [];
  const goals = entities.goals || [];
  const ambitions = entities.ambitions || [];
  const quests = entities.quests || [];

  if (bucket.taskId) {
    const fTask = tasks.find((t) => t.id === bucket.taskId);
    if (fTask) {
      return {
        title: fTask.title,
        category: fTask.category || bucket.category,
        linkedGoalTitle: fTask.linkedGoalTitle || bucket.linkedGoalTitle,
        isRemoved: false,
        isCompletedEntity: Boolean(fTask.completed)
      };
    }
    const pTask = personalTasks.find((t) => t.id === bucket.taskId);
    if (pTask) {
      return {
        title: pTask.title,
        category: pTask.category || bucket.category,
        linkedGoalTitle: pTask.linkedGoalTitle || bucket.linkedGoalTitle,
        isRemoved: false,
        isCompletedEntity: Boolean(pTask.completed)
      };
    }
    return {
      title: bucket.title,
      category: bucket.category,
      linkedGoalTitle: bucket.linkedGoalTitle,
      isRemoved: true,
      isCompletedEntity: false
    };
  }

  if (bucket.questId) {
    const q = quests.find((item) => item.id === bucket.questId);
    return {
      title: bucket.title,
      category: bucket.category,
      linkedGoalTitle: bucket.linkedGoalTitle,
      isRemoved: Boolean(q && q.status === 'cancelled'),
      isCompletedEntity: Boolean(q?.completed)
    };
  }

  if (bucket.goalId && !bucket.goalId.startsWith('mission_')) {
    const g = goals.find((item) => item.id === bucket.goalId);
    const a = ambitions.find((item) => item.id === bucket.goalId);
    if (g) {
      return {
        title: g.text,
        category: bucket.category,
        linkedGoalTitle: g.text,
        isRemoved: false,
        isCompletedEntity: false
      };
    }
    if (a) {
      return {
        title: a.title,
        category: bucket.category,
        linkedGoalTitle: a.title,
        isRemoved: false,
        isCompletedEntity: a.status === 'completed'
      };
    }
  }

  return {
    title: bucket.title,
    category: bucket.category,
    linkedGoalTitle: bucket.linkedGoalTitle,
    isRemoved: false,
    isCompletedEntity: false
  };
}

export function computeActivityHistory(
  sessions: FocusSessionRecord[],
  entities: ActivityLookupEntities,
  options: {
    groupBy: ActivityGroupBy;
    range: ActivityDateRange;
    todayKey: string;
    aggregates?: FocusRunningAggregates | null;
  }
): ActivityHistorySummary[] {
  const { groupBy, range, todayKey, aggregates } = options;
  const canonical = buildCanonicalFocusAggregates(sessions, aggregates);
  const dedupedSessions = deduplicateFocusSessions(sessions);
  const cutoff = getCutoffDateForRange(range, todayKey);

  // Use canonical aggregate buckets when range is lifetime AND groupBy is 'task' OR if sessions cover everything
  // Note: When sessions cover all accounted IDs, computing directly from dedupedSessions supports arbitrary ranges cleanly.
  // If canonical.activities has historical items NOT in dedupedSessions (for >2000 sessions), merge those from dailySeconds!
  const sessionIdsInMemory = new Set(dedupedSessions.map((s) => s.id));
  const hasUnloadedCloudAggregates =
    canonical.accountedSessionIds.some((id) => !sessionIdsInMemory.has(id)) ||
    canonical.totalCompletedSessions + canonical.totalInterruptedSessions > dedupedSessions.length;

  interface MutableGroup {
    key: string;
    title: string;
    category: string;
    linkedGoalTitle?: string;
    taskId?: string;
    questId?: string;
    goalId?: string;
    isRemoved: boolean;
    isCompletedEntity: boolean;
    completedSeconds: number;
    interruptedSeconds: number;
    completedSessions: number;
    interruptedSessions: number;
    longestSessionSeconds: number;
    firstSessionDate: string;
    lastSessionDate: string;
    dailyMap: Map<string, number>;
  }

  const groups = new Map<string, MutableGroup>();

  const ensureGroup = (
    key: string,
    seed: {
      title: string;
      category: string;
      linkedGoalTitle?: string;
      taskId?: string;
      questId?: string;
      goalId?: string;
      isRemoved: boolean;
      isCompletedEntity: boolean;
      date: string;
    }
  ): MutableGroup => {
    const existing = groups.get(key);
    if (existing) return existing;
    const created: MutableGroup = {
      key,
      title: seed.title,
      category: seed.category,
      linkedGoalTitle: seed.linkedGoalTitle,
      taskId: seed.taskId,
      questId: seed.questId,
      goalId: seed.goalId,
      isRemoved: seed.isRemoved,
      isCompletedEntity: seed.isCompletedEntity,
      completedSeconds: 0,
      interruptedSeconds: 0,
      completedSessions: 0,
      interruptedSessions: 0,
      longestSessionSeconds: 0,
      firstSessionDate: seed.date,
      lastSessionDate: seed.date,
      dailyMap: new Map()
    };
    groups.set(key, created);
    return created;
  };

  if (hasUnloadedCloudAggregates && range === 'lifetime' && groupBy === 'task') {
    for (const act of Object.values(canonical.activities)) {
      const meta = resolveEntityLiveMetadata(act, entities);
      const totalSec = act.completedSeconds + act.interruptedSeconds;
      if (totalSec <= 0) continue;
      const g = ensureGroup(act.activityKey, {
        title: meta.title,
        category: meta.category,
        linkedGoalTitle: meta.linkedGoalTitle,
        taskId: act.taskId,
        questId: act.questId,
        goalId: act.goalId,
        isRemoved: meta.isRemoved,
        isCompletedEntity: meta.isCompletedEntity,
        date: act.firstSessionDate || todayKey
      });
      g.completedSeconds += act.completedSeconds;
      g.interruptedSeconds += act.interruptedSeconds;
      g.completedSessions += act.completedSessions;
      g.interruptedSessions += act.interruptedSessions;
      g.longestSessionSeconds = Math.max(g.longestSessionSeconds, act.longestSessionSeconds);
      if (act.firstSessionDate && act.firstSessionDate < g.firstSessionDate) {
        g.firstSessionDate = act.firstSessionDate;
      }
      if (act.lastSessionDate && act.lastSessionDate > g.lastSessionDate) {
        g.lastSessionDate = act.lastSessionDate;
      }
      if (act.dailySeconds) {
        for (const [dKey, sec] of Object.entries(act.dailySeconds)) {
          g.dailyMap.set(dKey, (g.dailyMap.get(dKey) || 0) + sec);
        }
      }
    }
  } else {
    for (const session of dedupedSessions) {
      if (cutoff && (session.date < cutoff || session.date > todayKey)) continue;

      const secs = Math.max(0, Math.round(session.actualFocusedSeconds));
      const isCompleted = session.status === 'completed';

      if (groupBy === 'task') {
        const actKey = deriveSessionActivityKey(session);
        const meta = resolveEntityLiveMetadata(
          {
            activityKey: actKey,
            taskId: session.linkedTaskId,
            questId: session.linkedQuestId,
            goalId: session.linkedGoalId,
            title: session.taskTitle,
            category: session.category,
            linkedGoalTitle: session.linkedGoalTitle
          },
          entities
        );
        const g = ensureGroup(actKey, {
          title: meta.title,
          category: meta.category,
          linkedGoalTitle: meta.linkedGoalTitle,
          taskId: session.linkedTaskId,
          questId: session.linkedQuestId,
          goalId: session.linkedGoalId,
          isRemoved: meta.isRemoved,
          isCompletedEntity: meta.isCompletedEntity,
          date: session.date
        });
        if (isCompleted) {
          g.completedSeconds += secs;
          g.completedSessions += 1;
        } else {
          g.interruptedSeconds += secs;
          g.interruptedSessions += 1;
        }
        g.longestSessionSeconds = Math.max(g.longestSessionSeconds, secs);
        if (session.date < g.firstSessionDate) g.firstSessionDate = session.date;
        if (session.date > g.lastSessionDate) g.lastSessionDate = session.date;
        g.dailyMap.set(session.date, (g.dailyMap.get(session.date) || 0) + secs);
      } else {
        // Group by Goal or Category
        const goalTitle = session.linkedGoalTitle?.trim();
        const goalId = session.linkedGoalId?.trim();
        const matchedGoal = goalId ? (entities.goals || []).find((g) => g.id === goalId) : undefined;
        const matchedAmbition = goalId ? (entities.ambitions || []).find((a) => a.id === goalId) : undefined;

        const displayTitle = matchedGoal?.text || matchedAmbition?.title || goalTitle || session.category || 'Personal Development';
        const isGoalRemoved = Boolean(goalId && !goalId.startsWith('mission_') && !matchedGoal && !matchedAmbition);
        const groupKey = goalId
          ? `goal:${goalId}`
          : goalTitle
            ? `goal_title:${goalTitle.toLowerCase()}`
            : `cat:${(session.category || 'Personal Development').trim().toLowerCase()}`;

        const g = ensureGroup(groupKey, {
          title: displayTitle,
          category: session.category || 'Personal Development',
          linkedGoalTitle: goalTitle || matchedGoal?.text,
          goalId,
          isRemoved: isGoalRemoved,
          isCompletedEntity: false,
          date: session.date
        });
        if (isCompleted) {
          g.completedSeconds += secs;
          g.completedSessions += 1;
        } else {
          g.interruptedSeconds += secs;
          g.interruptedSessions += 1;
        }
        g.longestSessionSeconds = Math.max(g.longestSessionSeconds, secs);
        if (session.date < g.firstSessionDate) g.firstSessionDate = session.date;
        if (session.date > g.lastSessionDate) g.lastSessionDate = session.date;
        g.dailyMap.set(session.date, (g.dailyMap.get(session.date) || 0) + secs);
      }
    }
  }

  return Array.from(groups.values())
    .map((g) => {
      const totalSeconds = g.completedSeconds + g.interruptedSeconds;
      const sessionCount = g.completedSessions + g.interruptedSessions;
      const avgSecs = sessionCount > 0 ? Math.round(totalSeconds / sessionCount) : 0;
      const sortedDates = Array.from(g.dailyMap.keys()).sort();
      const dailyBuckets = sortedDates.map((d) => {
        const secs = g.dailyMap.get(d) || 0;
        return {
          date: d,
          seconds: secs,
          minutes: Math.round(secs / 60)
        };
      });

      return {
        key: g.key,
        groupBy,
        title: g.title,
        subtitle:
          groupBy === 'task'
            ? g.linkedGoalTitle
              ? `${g.category} · Goal: ${g.linkedGoalTitle}`
              : g.category
            : g.goalId || g.linkedGoalTitle
              ? `Goal · ${g.category}`
              : 'Category',
        category: g.category,
        linkedGoalTitle: g.linkedGoalTitle,
        taskId: g.taskId,
        questId: g.questId,
        goalId: g.goalId,
        isRemoved: g.isRemoved,
        isCompletedEntity: g.isCompletedEntity,
        totalSeconds,
        totalMinutes: Math.round(totalSeconds / 60),
        completedSeconds: g.completedSeconds,
        interruptedSeconds: g.interruptedSeconds,
        sessionCount,
        completedSessions: g.completedSessions,
        interruptedSessions: g.interruptedSessions,
        averageSessionSeconds: avgSecs,
        averageSessionMinutes: Math.round(avgSecs / 60),
        longestSessionSeconds: g.longestSessionSeconds,
        longestSessionMinutes: Math.round(g.longestSessionSeconds / 60),
        firstSessionDate: g.firstSessionDate,
        lastSessionDate: g.lastSessionDate,
        dailyBuckets
      };
    })
    .sort((a, b) => b.totalSeconds - a.totalSeconds);
}

export function filterSessionsForActivity(
  sessions: FocusSessionRecord[],
  activityKey: string,
  groupBy: ActivityGroupBy,
  range: ActivityDateRange,
  todayKey: string
): FocusSessionRecord[] {
  const deduped = deduplicateFocusSessions(sessions);
  const cutoff = getCutoffDateForRange(range, todayKey);
  return deduped.filter((s) => {
    if (cutoff && (s.date < cutoff || s.date > todayKey)) return false;
    if (groupBy === 'task') {
      return deriveSessionActivityKey(s) === activityKey;
    }
    const goalTitle = s.linkedGoalTitle?.trim();
    const goalId = s.linkedGoalId?.trim();
    const gKey = goalId
      ? `goal:${goalId}`
      : goalTitle
        ? `goal_title:${goalTitle.toLowerCase()}`
        : `cat:${(s.category || 'Personal Development').trim().toLowerCase()}`;
    return gKey === activityKey;
  });
}

// ==========================================
// PART 3: MULTI-RANGE & LIFETIME ANALYTICS
// ==========================================

export type FocusProgressRange = 'week' | 'month' | 'year' | 'lifetime';

export interface FocusPeriodBucket {
  id: string;
  label: string;
  fullLabel: string;
  startDate: string;
  endDate: string;
  focusedSeconds: number;
  focusedMinutes: number;
  completedSeconds: number;
  interruptedSeconds: number;
  completedSessions: number;
  interruptedSessions: number;
  topActivityTitle: string | null;
}

export interface LifetimeMilestoneStatus {
  currentMilestoneHours: number;
  nextMilestoneHours: number;
  totalHours: number;
  remainingHours: number;
  progressPercent: number;
  achievedMilestones: number[];
}

export interface ActivityBreakdownShare {
  activityKey: string;
  title: string;
  category: string;
  totalSeconds: number;
  totalMinutes: number;
  sharePercent: number;
}

export interface FocusRangeAnalytics {
  range: FocusProgressRange;
  totalSeconds: number;
  totalMinutes: number;
  totalHours: number;
  completedSeconds: number;
  interruptedSeconds: number;
  interruptedMinutes: number;
  completedSessions: number;
  interruptedSessions: number;
  totalSessions: number;
  activeDays: number;
  averagePerActiveDayMinutes: number;
  longestStreakDays: number;
  currentStreakDays: number;
  bestDay: { date: string; minutes: number } | null;
  bestWeek: { startDate: string; endDate: string; minutes: number } | null;
  buckets: FocusPeriodBucket[];
  milestone: LifetimeMilestoneStatus;
  activityBreakdown: ActivityBreakdownShare[];
  firstSessionDate: string | null;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LIFETIME_BASE_MILESTONES = [10, 50, 100, 250, 500, 1000];

export function computeLifetimeMilestoneStatus(totalSeconds: number): LifetimeMilestoneStatus {
  const safeSecs = Math.max(0, Number(totalSeconds) || 0);
  const totalHours = Math.round((safeSecs / 3600) * 10) / 10;

  let currentMilestoneHours = 0;
  let nextMilestoneHours = LIFETIME_BASE_MILESTONES[0];

  for (let i = 0; i < LIFETIME_BASE_MILESTONES.length; i++) {
    const m = LIFETIME_BASE_MILESTONES[i];
    if (totalHours >= m) {
      currentMilestoneHours = m;
      nextMilestoneHours =
        i + 1 < LIFETIME_BASE_MILESTONES.length ? LIFETIME_BASE_MILESTONES[i + 1] : m + 500;
    } else {
      nextMilestoneHours = m;
      break;
    }
  }

  while (totalHours >= nextMilestoneHours) {
    currentMilestoneHours = nextMilestoneHours;
    nextMilestoneHours += 500;
  }

  const span = Math.max(1, nextMilestoneHours - currentMilestoneHours);
  const progressPercent = Math.max(
    0,
    Math.min(100, Math.round(((totalHours - currentMilestoneHours) / span) * 100))
  );
  const remainingHours = Math.max(0, Math.round((nextMilestoneHours - totalHours) * 10) / 10);

  const achievedMilestones = LIFETIME_BASE_MILESTONES.filter((m) => totalHours >= m);
  let extra = 1500;
  while (totalHours >= extra) {
    achievedMilestones.push(extra);
    extra += 500;
  }

  return {
    currentMilestoneHours,
    nextMilestoneHours,
    totalHours,
    remainingHours,
    progressPercent,
    achievedMilestones
  };
}

export function computeLongestAndCurrentStreak(
  completedDayKeys: string[],
  todayKey: string
): { currentStreakDays: number; longestStreakDays: number } {
  const sortedUnique = Array.from(new Set(completedDayKeys.filter(Boolean))).sort();
  if (sortedUnique.length === 0) {
    return { currentStreakDays: 0, longestStreakDays: 0 };
  }

  let longest = 1;
  let run = 1;
  for (let i = 1; i < sortedUnique.length; i++) {
    const gap = diffDaysBetweenKeys(sortedUnique[i - 1], sortedUnique[i]);
    if (gap === 1) {
      run += 1;
      if (run > longest) longest = run;
    } else if (gap > 1) {
      run = 1;
    }
  }

  const daySet = new Set(sortedUnique);
  let current = 0;
  let cursor = daySet.has(todayKey) ? todayKey : shiftDateKey(todayKey, -1);
  while (daySet.has(cursor)) {
    current += 1;
    cursor = shiftDateKey(cursor, -1);
  }

  return {
    currentStreakDays: current,
    longestStreakDays: Math.max(longest, current)
  };
}

function getCanonicalDailyMap(
  sessions: FocusSessionRecord[],
  aggregates?: FocusRunningAggregates | null
): {
  canonical: FocusRunningAggregates;
  dailyMap: Map<string, FocusDailyAggregateBucket>;
  dedupedSessions: FocusSessionRecord[];
} {
  const dedupedSessions = deduplicateFocusSessions(sessions);
  const canonical = buildCanonicalFocusAggregates(dedupedSessions, aggregates);
  const dailyMap = new Map<string, FocusDailyAggregateBucket>();
  for (const [dateKey, bucket] of Object.entries(canonical.daily)) {
    dailyMap.set(dateKey, bucket);
  }
  return { canonical, dailyMap, dedupedSessions };
}

function buildPeriodBucketFromDateRange(
  id: string,
  label: string,
  fullLabel: string,
  startDate: string,
  endDate: string,
  dailyMap: Map<string, FocusDailyAggregateBucket>,
  sessions: FocusSessionRecord[]
): FocusPeriodBucket {
  let completedSeconds = 0;
  let interruptedSeconds = 0;
  let completedSessions = 0;
  let interruptedSessions = 0;

  for (const [dateKey, bucket] of dailyMap.entries()) {
    if (dateKey >= startDate && dateKey <= endDate) {
      completedSeconds += bucket.completedSeconds;
      interruptedSeconds += bucket.interruptedSeconds;
      completedSessions += bucket.completedSessions;
      interruptedSessions += bucket.interruptedSessions;
    }
  }

  const activitySec = new Map<string, { title: string; seconds: number }>();
  for (const s of sessions) {
    if (s.date >= startDate && s.date <= endDate) {
      const k = deriveSessionActivityKey(s);
      const prev = activitySec.get(k) || { title: s.taskTitle, seconds: 0 };
      prev.seconds += s.actualFocusedSeconds;
      activitySec.set(k, prev);
    }
  }

  let topActivityTitle: string | null = null;
  let topSec = 0;
  for (const entry of activitySec.values()) {
    if (entry.seconds > topSec) {
      topSec = entry.seconds;
      topActivityTitle = entry.title;
    }
  }

  const totalSeconds = completedSeconds + interruptedSeconds;
  return {
    id,
    label,
    fullLabel,
    startDate,
    endDate,
    focusedSeconds: totalSeconds,
    focusedMinutes: Math.round(totalSeconds / 60),
    completedSeconds,
    interruptedSeconds,
    completedSessions,
    interruptedSessions,
    topActivityTitle
  };
}

export function computeFocusRangeAnalytics(
  sessions: FocusSessionRecord[],
  _settings: FocusCommandSettings,
  range: FocusProgressRange,
  todayKey: string,
  aggregates?: FocusRunningAggregates | null
): FocusRangeAnalytics {
  const { canonical, dailyMap, dedupedSessions } = getCanonicalDailyMap(sessions, aggregates);

  const allDatesSorted = Array.from(dailyMap.keys())
    .filter((d) => {
      const b = dailyMap.get(d)!;
      return b.completedSeconds + b.interruptedSeconds > 0;
    })
    .sort();
  const firstSessionDate = allDatesSorted[0] || null;

  // Build timeline buckets for requested range
  const buckets: FocusPeriodBucket[] = [];

  if (range === 'week') {
    const weekdayShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    for (let offset = -6; offset <= 0; offset++) {
      const d = shiftDateKey(todayKey, offset);
      const dt = parseLocalDateKey(d);
      buckets.push(
        buildPeriodBucketFromDateRange(
          d,
          weekdayShort[dt.getDay()],
          `${weekdayShort[dt.getDay()]} · ${d}`,
          d,
          d,
          dailyMap,
          dedupedSessions
        )
      );
    }
  } else if (range === 'month') {
    // 30 daily bars
    for (let offset = -29; offset <= 0; offset++) {
      const d = shiftDateKey(todayKey, offset);
      const dt = parseLocalDateKey(d);
      const dayNum = dt.getDate();
      const shortLabel =
        offset === 0 || offset === -29 || dayNum === 1 || dayNum % 5 === 0
          ? `${MONTH_SHORT[dt.getMonth()]} ${dayNum}`
          : '';
      buckets.push(
        buildPeriodBucketFromDateRange(
          d,
          shortLabel,
          `${MONTH_SHORT[dt.getMonth()]} ${dayNum}, ${dt.getFullYear()}`,
          d,
          d,
          dailyMap,
          dedupedSessions
        )
      );
    }
  } else if (range === 'year') {
    // 12 trailing calendar months
    const todayDt = parseLocalDateKey(todayKey);
    for (let offset = -11; offset <= 0; offset++) {
      const mDt = new Date(todayDt.getFullYear(), todayDt.getMonth() + offset, 1, 12, 0, 0, 0);
      const y = mDt.getFullYear();
      const m = mDt.getMonth();
      const startDate = `${y}-${String(m + 1).padStart(2, '0')}-01`;
      const lastDay = new Date(y, m + 1, 0, 12, 0, 0, 0).getDate();
      const candidateEnd = `${y}-${String(m + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      const endDate = candidateEnd > todayKey ? todayKey : candidateEnd;
      buckets.push(
        buildPeriodBucketFromDateRange(
          `${y}-${String(m + 1).padStart(2, '0')}`,
          MONTH_SHORT[m],
          `${MONTH_SHORT[m]} ${y}`,
          startDate,
          endDate,
          dailyMap,
          dedupedSessions
        )
      );
    }
  } else {
    // LIFETIME TIMELINE:
    // Bars per week for the first year of data, then per month thereafter
    if (firstSessionDate) {
      const firstYearEnd = shiftDateKey(firstSessionDate, 363); // 52 * 7 - 1 days
      const effectiveWeekPhaseEnd = todayKey < firstYearEnd ? todayKey : firstYearEnd;

      let weekCursor = firstSessionDate;
      let weekIndex = 1;
      while (weekCursor <= effectiveWeekPhaseEnd) {
        const candidateEnd = shiftDateKey(weekCursor, 6);
        const endDate = candidateEnd > effectiveWeekPhaseEnd ? effectiveWeekPhaseEnd : candidateEnd;
        const sDt = parseLocalDateKey(weekCursor);
        const eDt = parseLocalDateKey(endDate);
        const rangeText = `${MONTH_SHORT[sDt.getMonth()]} ${sDt.getDate()} – ${MONTH_SHORT[eDt.getMonth()]} ${eDt.getDate()}, ${eDt.getFullYear()}`;
        buckets.push(
          buildPeriodBucketFromDateRange(
            `w_${weekCursor}`,
            weekIndex === 1 || weekIndex % 4 === 0 ? `${MONTH_SHORT[sDt.getMonth()]} W${weekIndex}` : `W${weekIndex}`,
            rangeText,
            weekCursor,
            endDate,
            dailyMap,
            dedupedSessions
          )
        );
        weekCursor = shiftDateKey(weekCursor, 7);
        weekIndex += 1;
        if (weekIndex > 55) break; // safety guard
      }

      // After first year -> monthly buckets through todayKey
      if (todayKey > firstYearEnd) {
        const startAfterYear = shiftDateKey(firstYearEnd, 1);
        const startDt = parseLocalDateKey(startAfterYear);
        const todayDt = parseLocalDateKey(todayKey);
        let curY = startDt.getFullYear();
        let curM = startDt.getMonth();
        const endY = todayDt.getFullYear();
        const endM = todayDt.getMonth();

        let guard = 0;
        while ((curY < endY || (curY === endY && curM <= endM)) && guard < 240) {
          const ymPrefix = `${curY}-${String(curM + 1).padStart(2, '0')}`;
          const candidateStart = `${ymPrefix}-01`;
          const startDate = candidateStart < startAfterYear ? startAfterYear : candidateStart;
          const lastDay = new Date(curY, curM + 1, 0, 12, 0, 0, 0).getDate();
          const candidateEnd = `${ymPrefix}-${String(lastDay).padStart(2, '0')}`;
          const endDate = candidateEnd > todayKey ? todayKey : candidateEnd;

          buckets.push(
            buildPeriodBucketFromDateRange(
              `m_${ymPrefix}`,
              `${MONTH_SHORT[curM]} '${String(curY).slice(-2)}`,
              `${MONTH_SHORT[curM]} ${curY}`,
              startDate,
              endDate,
              dailyMap,
              dedupedSessions
            )
          );

          curM += 1;
          if (curM > 11) {
            curM = 0;
            curY += 1;
          }
          guard += 1;
        }
      }
    }
  }

  // Range-scoped totals vs lifetime totals
  const rangeStart = buckets[0]?.startDate || null;
  const rangeEnd = buckets[buckets.length - 1]?.endDate || todayKey;

  let completedSeconds = 0;
  let interruptedSeconds = 0;
  let completedSessions = 0;
  let interruptedSessions = 0;
  let activeDays = 0;
  const completedDayKeys: string[] = [];
  let bestDay: { date: string; minutes: number } | null = null;
  let bestDaySeconds = 0;

  for (const [dateKey, bucket] of dailyMap.entries()) {
    const daySecs = bucket.completedSeconds + bucket.interruptedSeconds;
    if (daySecs <= 0) continue;

    if (bucket.completedSeconds > 0) {
      completedDayKeys.push(dateKey);
    }

    if (range !== 'lifetime' && rangeStart && (dateKey < rangeStart || dateKey > rangeEnd)) {
      continue;
    }

    completedSeconds += bucket.completedSeconds;
    interruptedSeconds += bucket.interruptedSeconds;
    completedSessions += bucket.completedSessions;
    interruptedSessions += bucket.interruptedSessions;
    activeDays += 1;

    if (daySecs > bestDaySeconds) {
      bestDaySeconds = daySecs;
      bestDay = { date: dateKey, minutes: Math.round(daySecs / 60) };
    }
  }

  // Compute Best Week (7-day Mon-Sun or calendar week bucket over matching days)
  let bestWeek: { startDate: string; endDate: string; minutes: number } | null = null;
  const weekTotals = new Map<string, { startDate: string; endDate: string; seconds: number }>();
  for (const [dateKey, bucket] of dailyMap.entries()) {
    const secs = bucket.completedSeconds + bucket.interruptedSeconds;
    if (secs <= 0) continue;
    if (range !== 'lifetime' && rangeStart && (dateKey < rangeStart || dateKey > rangeEnd)) continue;
    const dt = parseLocalDateKey(dateKey);
    const dayOfWeek = dt.getDay(); // 0=Sun..6=Sat
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const weekStart = shiftDateKey(dateKey, mondayOffset);
    const weekEnd = shiftDateKey(weekStart, 6);
    const entry = weekTotals.get(weekStart) || { startDate: weekStart, endDate: weekEnd, seconds: 0 };
    entry.seconds += secs;
    weekTotals.set(weekStart, entry);
  }
  let bestWeekSecs = 0;
  for (const entry of weekTotals.values()) {
    if (entry.seconds > bestWeekSecs) {
      bestWeekSecs = entry.seconds;
      bestWeek = {
        startDate: entry.startDate,
        endDate: entry.endDate,
        minutes: Math.round(entry.seconds / 60)
      };
    }
  }

  const totalSeconds = completedSeconds + interruptedSeconds;
  const totalMinutes = Math.round(totalSeconds / 60);
  const totalHours = Math.round((totalSeconds / 3600) * 10) / 10;
  const interruptedMinutes = Math.round(interruptedSeconds / 60);
  const averagePerActiveDayMinutes = activeDays > 0 ? Math.round(totalSeconds / activeDays / 60) : 0;

  const streaks = computeLongestAndCurrentStreak(completedDayKeys, todayKey);
  const lifetimeTotalSeconds = canonical.totalCompletedSeconds + canonical.totalInterruptedSeconds;
  const milestone = computeLifetimeMilestoneStatus(lifetimeTotalSeconds);

  // Activity breakdown share bar (for lifetime or selected range)
  const breakdownMap = new Map<string, { title: string; category: string; seconds: number }>();
  if (range === 'lifetime') {
    for (const act of Object.values(canonical.activities)) {
      const secs = act.completedSeconds + act.interruptedSeconds;
      if (secs <= 0) continue;
      breakdownMap.set(act.activityKey, {
        title: act.title,
        category: act.category,
        seconds: secs
      });
    }
  } else {
    for (const s of dedupedSessions) {
      if (rangeStart && (s.date < rangeStart || s.date > rangeEnd)) continue;
      const k = deriveSessionActivityKey(s);
      const prev = breakdownMap.get(k) || {
        title: s.taskTitle || 'Focused Deep Work',
        category: s.category || 'Personal Development',
        seconds: 0
      };
      prev.seconds += s.actualFocusedSeconds;
      breakdownMap.set(k, prev);
    }
  }

  const activityBreakdown: ActivityBreakdownShare[] = Array.from(breakdownMap.entries())
    .map(([activityKey, item]) => ({
      activityKey,
      title: item.title,
      category: item.category,
      totalSeconds: item.seconds,
      totalMinutes: Math.round(item.seconds / 60),
      sharePercent: totalSeconds > 0 ? Math.round((item.seconds / totalSeconds) * 100) : 0
    }))
    .sort((a, b) => b.totalSeconds - a.totalSeconds);

  return {
    range,
    totalSeconds,
    totalMinutes,
    totalHours,
    completedSeconds,
    interruptedSeconds,
    interruptedMinutes,
    completedSessions,
    interruptedSessions,
    totalSessions: completedSessions + interruptedSessions,
    activeDays,
    averagePerActiveDayMinutes,
    longestStreakDays: streaks.longestStreakDays,
    currentStreakDays: streaks.currentStreakDays,
    bestDay,
    bestWeek,
    buckets,
    milestone,
    activityBreakdown,
    firstSessionDate
  };
}

export interface CanonicalFocusOverview {
  totalSeconds: number;
  totalMinutes: number;
  totalHours: number;
  completedSessions: number;
  interruptedSessions: number;
  todayMinutes: number;
  weekMinutes: number;
  activeDays: number;
}

/**
 * Shared overview selector for AnalyticsView, Dashboard summaries, etc.
 */
export function selectCanonicalFocusOverview(
  focusData?: Partial<FocusCommandData> | null,
  todayKey: string = getLocalDateStringFromMs(Date.now())
): CanonicalFocusOverview {
  const sessions = focusData?.sessions || [];
  const aggregates = focusData?.aggregates || null;
  const canonical = buildCanonicalFocusAggregates(sessions, aggregates);

  const totalSeconds = canonical.totalCompletedSeconds + canonical.totalInterruptedSeconds;
  const weekStart = shiftDateKey(todayKey, -6);

  let todaySecs = 0;
  let weekSecs = 0;
  let activeDays = 0;

  for (const [dateKey, bucket] of Object.entries(canonical.daily)) {
    const secs = bucket.completedSeconds + bucket.interruptedSeconds;
    if (secs <= 0) continue;
    activeDays += 1;
    if (dateKey === todayKey) todaySecs += secs;
    if (dateKey >= weekStart && dateKey <= todayKey) weekSecs += secs;
  }

  return {
    totalSeconds,
    totalMinutes: Math.round(totalSeconds / 60),
    totalHours: Math.round((totalSeconds / 3600) * 10) / 10,
    completedSessions: canonical.totalCompletedSessions,
    interruptedSessions: canonical.totalInterruptedSessions,
    todayMinutes: Math.round(todaySecs / 60),
    weekMinutes: Math.round(weekSecs / 60),
    activeDays
  };
}
