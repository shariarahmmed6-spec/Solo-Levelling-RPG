import {
  DailyPlanData,
  FocusSessionRecord,
  FocusTargetSelection,
  PersonalTask,
  PersonalTaskPriority
} from '../types';
import { getLocalDateStringFromMs, parseLocalDateKey, shiftDateKey } from './focusCommandData';

export const DEFAULT_PERSONAL_TASK_CATEGORIES = [
  'Academic',
  'Business',
  'Physical Health',
  'Faith',
  'Personal',
  'Creative',
  'Other'
] as const;

export type PersonalTaskFilter = 'all' | 'pending' | 'completed' | 'high';

export interface PersonalTaskDraft {
  title: string;
  description?: string;
  category?: string;
  priority?: PersonalTaskPriority;
  estimatedMinutes?: number;
  deadline?: string;
  reminder?: string;
  scheduledDate?: string;
  linkedGoalId?: string;
  linkedGoalTitle?: string;
}

export interface DailyPlanProgress {
  completed: number;
  pending: number;
  total: number;
  percent: number;
}

export interface DailyTaskHistoryGroup {
  date: string;
  tasks: PersonalTask[];
  completedCount: number;
}

export function createDefaultDailyPlanData(): DailyPlanData {
  return {
    tasks: [],
    customCategories: []
  };
}

export function sanitizeTaskCategory(raw?: string): string {
  const cleaned = (raw || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  return cleaned.length > 0 ? cleaned : 'Personal';
}

export function sanitizeTaskPriority(raw?: string): PersonalTaskPriority {
  if (raw === 'high' || raw === 'medium' || raw === 'low') return raw;
  return 'medium';
}

export function sanitizeOptionalEstimatedMinutes(raw?: unknown): number | undefined {
  if (raw === null || raw === undefined || raw === '') return undefined;
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num) || num <= 0) return undefined;
  return Math.max(5, Math.min(720, Math.round(num)));
}

export function sanitizeDateKey(raw?: string, fallback?: string): string {
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    return raw.trim();
  }
  return fallback || getLocalDateStringFromMs(Date.now());
}

export function generatePersonalTaskId(nowMs: number = Date.now()): string {
  return `ptask_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getAvailableTaskCategories(customCategories?: string[]): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const cat of DEFAULT_PERSONAL_TASK_CATEGORIES) {
    seen.add(cat.toLowerCase());
    list.push(cat);
  }
  if (Array.isArray(customCategories)) {
    for (const raw of customCategories) {
      const cleaned = (raw || '').trim().replace(/\s+/g, ' ').slice(0, 40);
      if (!cleaned) continue;
      const lower = cleaned.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        list.push(cleaned);
      }
    }
  }
  return list;
}

export function addCustomTaskCategory(
  plan: DailyPlanData,
  categoryName: string
): DailyPlanData {
  const cleaned = (categoryName || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  if (!cleaned) return plan;
  const existing = getAvailableTaskCategories(plan.customCategories);
  if (existing.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
    return plan;
  }
  return {
    ...plan,
    customCategories: [...plan.customCategories, cleaned].slice(0, 20)
  };
}

export function normalizePersonalTask(
  raw: Partial<PersonalTask>,
  fallbackOrder: number,
  todayStr: string,
  userId?: string
): PersonalTask | null {
  if (!raw || typeof raw !== 'object') return null;
  const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 160) : '';
  const id = typeof raw.id === 'string' && raw.id.trim().length > 0 ? raw.id.trim().slice(0, 128) : '';
  if (!id || !title) return null;

  const nowIso = new Date().toISOString();
  const completed = Boolean(raw.completed);
  const createdAt =
    typeof raw.createdAt === 'string' && raw.createdAt.trim().length > 0
      ? raw.createdAt.trim().slice(0, 40)
      : nowIso;
  const updatedAt =
    typeof raw.updatedAt === 'string' && raw.updatedAt.trim().length > 0
      ? raw.updatedAt.trim().slice(0, 40)
      : createdAt;

  const task: PersonalTask = {
    id,
    userId: typeof raw.userId === 'string' && raw.userId.trim() ? raw.userId.trim().slice(0, 128) : userId,
    title,
    category: sanitizeTaskCategory(raw.category),
    priority: sanitizeTaskPriority(raw.priority),
    completed,
    completedAt: completed
      ? typeof raw.completedAt === 'string' && raw.completedAt.trim().length > 0
        ? raw.completedAt.trim().slice(0, 40)
        : updatedAt
      : null,
    scheduledDate: sanitizeDateKey(raw.scheduledDate, createdAt.slice(0, 10) || todayStr),
    order:
      typeof raw.order === 'number' && Number.isFinite(raw.order)
        ? Math.max(0, Math.floor(raw.order))
        : fallbackOrder,
    createdAt,
    updatedAt
  };

  if (typeof raw.description === 'string' && raw.description.trim().length > 0) {
    task.description = raw.description.trim().slice(0, 800);
  }
  const est = sanitizeOptionalEstimatedMinutes(raw.estimatedMinutes);
  if (est !== undefined) {
    task.estimatedMinutes = est;
  }
  if (typeof raw.deadline === 'string' && raw.deadline.trim().length > 0) {
    task.deadline = raw.deadline.trim().slice(0, 40);
  }
  if (typeof raw.reminder === 'string' && raw.reminder.trim().length > 0) {
    task.reminder = raw.reminder.trim().slice(0, 80);
  }
  if (typeof raw.linkedGoalId === 'string' && raw.linkedGoalId.trim().length > 0) {
    task.linkedGoalId = raw.linkedGoalId.trim().slice(0, 128);
  }
  if (typeof raw.linkedGoalTitle === 'string' && raw.linkedGoalTitle.trim().length > 0) {
    task.linkedGoalTitle = raw.linkedGoalTitle.trim().slice(0, 160);
  }
  if (
    typeof raw.carryOverDismissedDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(raw.carryOverDismissedDate.trim())
  ) {
    task.carryOverDismissedDate = raw.carryOverDismissedDate.trim();
  }

  return task;
}

export function normalizeDailyPlanData(
  raw?: Partial<DailyPlanData> | null,
  todayStr: string = getLocalDateStringFromMs(Date.now()),
  userId?: string
): DailyPlanData {
  if (!raw || typeof raw !== 'object') {
    return createDefaultDailyPlanData();
  }

  const seenIds = new Set<string>();
  const tasks: PersonalTask[] = [];

  if (Array.isArray(raw.tasks)) {
    raw.tasks.forEach((item, idx) => {
      const normalized = normalizePersonalTask(item, idx, todayStr, userId);
      if (!normalized || seenIds.has(normalized.id)) return;
      seenIds.add(normalized.id);
      tasks.push(normalized);
    });
  }

  tasks.sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return a.createdAt.localeCompare(b.createdAt);
  });

  const reindexed = tasks.slice(0, 300).map((t, index) => ({ ...t, order: index }));

  const defaultLower = new Set(DEFAULT_PERSONAL_TASK_CATEGORIES.map((c) => c.toLowerCase()));
  const customSeen = new Set<string>();
  const customCategories: string[] = [];

  const candidateCustoms = [
    ...(Array.isArray(raw.customCategories) ? raw.customCategories : []),
    ...reindexed.map((t) => t.category)
  ];

  for (const cat of candidateCustoms) {
    if (typeof cat !== 'string') continue;
    const cleaned = cat.trim().replace(/\s+/g, ' ').slice(0, 40);
    if (!cleaned) continue;
    const lower = cleaned.toLowerCase();
    if (!defaultLower.has(lower) && !customSeen.has(lower)) {
      customSeen.add(lower);
      customCategories.push(cleaned);
    }
    if (customCategories.length >= 20) break;
  }

  return {
    tasks: reindexed,
    customCategories
  };
}

/**
 * Creates a personal task with duplicate-click protection (ignores identical title + date
 * created within 2 seconds so double-clicks never insert duplicate records).
 */
export function createPersonalTask(
  plan: DailyPlanData,
  draft: PersonalTaskDraft,
  todayStr: string,
  userId?: string,
  nowMs: number = Date.now()
): { nextPlan: DailyPlanData; created: PersonalTask | null; duplicateBlocked?: boolean } {
  const title = (draft.title || '').trim().slice(0, 160);
  if (!title) {
    return { nextPlan: plan, created: null };
  }

  const scheduledDate = sanitizeDateKey(draft.scheduledDate, todayStr);
  const normalizedTitle = title.toLowerCase();

  const recentDuplicate = plan.tasks.find((existing) => {
    if (existing.completed) return false;
    if (existing.scheduledDate !== scheduledDate) return false;
    if (existing.title.trim().toLowerCase() !== normalizedTitle) return false;
    const createdMs = Date.parse(existing.createdAt);
    return Number.isFinite(createdMs) && Math.abs(nowMs - createdMs) <= 2000;
  });

  if (recentDuplicate) {
    return { nextPlan: plan, created: null, duplicateBlocked: true };
  }

  const nowIso = new Date(nowMs).toISOString();
  const category = sanitizeTaskCategory(draft.category);
  const nextOrder =
    plan.tasks.length > 0 ? Math.max(...plan.tasks.map((t) => t.order)) + 1 : 0;

  const created: PersonalTask = {
    id: generatePersonalTaskId(nowMs),
    userId,
    title,
    category,
    priority: sanitizeTaskPriority(draft.priority),
    completed: false,
    completedAt: null,
    scheduledDate,
    order: nextOrder,
    createdAt: nowIso,
    updatedAt: nowIso
  };

  if (draft.description && draft.description.trim().length > 0) {
    created.description = draft.description.trim().slice(0, 800);
  }
  const est = sanitizeOptionalEstimatedMinutes(draft.estimatedMinutes);
  if (est !== undefined) {
    created.estimatedMinutes = est;
  }
  if (draft.deadline && draft.deadline.trim().length > 0) {
    created.deadline = draft.deadline.trim().slice(0, 40);
  }
  if (draft.reminder && draft.reminder.trim().length > 0) {
    created.reminder = draft.reminder.trim().slice(0, 80);
  }
  if (draft.linkedGoalId && draft.linkedGoalId.trim().length > 0) {
    created.linkedGoalId = draft.linkedGoalId.trim().slice(0, 128);
  }
  if (draft.linkedGoalTitle && draft.linkedGoalTitle.trim().length > 0) {
    created.linkedGoalTitle = draft.linkedGoalTitle.trim().slice(0, 160);
  }

  const withCategory = addCustomTaskCategory(plan, category);

  return {
    nextPlan: {
      ...withCategory,
      tasks: [...withCategory.tasks, created]
    },
    created
  };
}

export function updatePersonalTask(
  plan: DailyPlanData,
  taskId: string,
  updates: Partial<PersonalTaskDraft>,
  nowMs: number = Date.now()
): DailyPlanData {
  const nowIso = new Date(nowMs).toISOString();
  let updatedCategory: string | null = null;

  const nextTasks = plan.tasks.map((task) => {
    if (task.id !== taskId) return task;

    const nextTitle =
      updates.title !== undefined ? updates.title.trim().slice(0, 160) : task.title;
    if (!nextTitle) return task;

    const nextCategory =
      updates.category !== undefined ? sanitizeTaskCategory(updates.category) : task.category;
    updatedCategory = nextCategory;

    const next: PersonalTask = {
      ...task,
      title: nextTitle,
      category: nextCategory,
      priority:
        updates.priority !== undefined ? sanitizeTaskPriority(updates.priority) : task.priority,
      scheduledDate:
        updates.scheduledDate !== undefined
          ? sanitizeDateKey(updates.scheduledDate, task.scheduledDate)
          : task.scheduledDate,
      updatedAt: nowIso
    };

    if (updates.description !== undefined) {
      const desc = updates.description.trim().slice(0, 800);
      if (desc) next.description = desc;
      else delete next.description;
    }

    if (updates.estimatedMinutes !== undefined) {
      const est = sanitizeOptionalEstimatedMinutes(updates.estimatedMinutes);
      if (est !== undefined) next.estimatedMinutes = est;
      else delete next.estimatedMinutes;
    }

    if (updates.deadline !== undefined) {
      const dl = updates.deadline.trim().slice(0, 40);
      if (dl) next.deadline = dl;
      else delete next.deadline;
    }

    if (updates.reminder !== undefined) {
      const rem = updates.reminder.trim().slice(0, 80);
      if (rem) next.reminder = rem;
      else delete next.reminder;
    }

    if (updates.linkedGoalId !== undefined) {
      const gId = updates.linkedGoalId.trim().slice(0, 128);
      if (gId) {
        next.linkedGoalId = gId;
        if (updates.linkedGoalTitle !== undefined) {
          next.linkedGoalTitle = updates.linkedGoalTitle.trim().slice(0, 160) || undefined;
        }
      } else {
        delete next.linkedGoalId;
        delete next.linkedGoalTitle;
      }
    } else if (updates.linkedGoalTitle !== undefined) {
      const gTitle = updates.linkedGoalTitle.trim().slice(0, 160);
      if (gTitle) next.linkedGoalTitle = gTitle;
      else delete next.linkedGoalTitle;
    }

    return next;
  });

  const basePlan: DailyPlanData = { ...plan, tasks: nextTasks };
  return updatedCategory ? addCustomTaskCategory(basePlan, updatedCategory) : basePlan;
}

export function deletePersonalTask(plan: DailyPlanData, taskId: string): DailyPlanData {
  const remaining = plan.tasks
    .filter((t) => t.id !== taskId)
    .map((t, index) => ({ ...t, order: index }));
  return {
    ...plan,
    tasks: remaining
  };
}

/**
 * Sets completion status on a personal task.
 * Strictly NEVER modifies XP, coins, quests, or progression stats.
 */
export function setPersonalTaskCompleted(
  plan: DailyPlanData,
  taskId: string,
  completed: boolean,
  todayStr: string,
  nowMs: number = Date.now()
): { nextPlan: DailyPlanData; updatedTask: PersonalTask | null } {
  const nowIso = new Date(nowMs).toISOString();
  let updatedTask: PersonalTask | null = null;

  const nextTasks = plan.tasks.map((task) => {
    if (task.id !== taskId) return task;
    updatedTask = {
      ...task,
      completed,
      completedAt: completed ? nowIso : null,
      scheduledDate: !completed && task.scheduledDate < todayStr ? todayStr : task.scheduledDate,
      updatedAt: nowIso
    };
    return updatedTask;
  });

  return {
    nextPlan: { ...plan, tasks: nextTasks },
    updatedTask
  };
}

export function duplicatePersonalTask(
  plan: DailyPlanData,
  taskId: string,
  todayStr: string,
  userId?: string,
  nowMs: number = Date.now()
): { nextPlan: DailyPlanData; duplicated: PersonalTask | null } {
  const source = plan.tasks.find((t) => t.id === taskId);
  if (!source) return { nextPlan: plan, duplicated: null };

  const nowIso = new Date(nowMs).toISOString();
  const copyTitle = `${source.title} (Copy)`.slice(0, 160);
  const duplicated: PersonalTask = {
    ...source,
    id: generatePersonalTaskId(nowMs),
    userId: source.userId || userId,
    title: copyTitle,
    completed: false,
    completedAt: null,
    scheduledDate: source.scheduledDate < todayStr ? todayStr : source.scheduledDate,
    createdAt: nowIso,
    updatedAt: nowIso
  };
  delete duplicated.carryOverDismissedDate;

  const sourceIdx = plan.tasks.findIndex((t) => t.id === taskId);
  const inserted = [...plan.tasks];
  inserted.splice(sourceIdx + 1, 0, duplicated);

  const reindexed = inserted.map((t, index) => ({ ...t, order: index }));
  return {
    nextPlan: {
      ...plan,
      tasks: reindexed
    },
    duplicated
  };
}

export function movePersonalTaskToTomorrow(
  plan: DailyPlanData,
  taskId: string,
  todayStr: string,
  nowMs: number = Date.now()
): DailyPlanData {
  const tomorrowStr = shiftDateKey(todayStr, 1);
  const nowIso = new Date(nowMs).toISOString();
  return {
    ...plan,
    tasks: plan.tasks.map((task) =>
      task.id === taskId && !task.completed
        ? {
            ...task,
            scheduledDate: tomorrowStr,
            updatedAt: nowIso
          }
        : task
    )
  };
}

export function movePersonalTaskToToday(
  plan: DailyPlanData,
  taskId: string,
  todayStr: string,
  nowMs: number = Date.now()
): DailyPlanData {
  const nowIso = new Date(nowMs).toISOString();
  return {
    ...plan,
    tasks: plan.tasks.map((task) => {
      if (task.id !== taskId) return task;
      const next: PersonalTask = {
        ...task,
        scheduledDate: todayStr,
        updatedAt: nowIso
      };
      delete next.carryOverDismissedDate;
      return next;
    })
  };
}

export function carryOverPersonalTaskToToday(
  plan: DailyPlanData,
  taskId: string,
  todayStr: string,
  nowMs: number = Date.now()
): DailyPlanData {
  return movePersonalTaskToToday(plan, taskId, todayStr, nowMs);
}

export function carryOverAllPersonalTasksToToday(
  plan: DailyPlanData,
  todayStr: string,
  nowMs: number = Date.now()
): DailyPlanData {
  const candidateIds = new Set(getCarryOverCandidateTasks(plan.tasks, todayStr).map((t) => t.id));
  if (candidateIds.size === 0) return plan;
  const nowIso = new Date(nowMs).toISOString();
  return {
    ...plan,
    tasks: plan.tasks.map((task) => {
      if (!candidateIds.has(task.id)) return task;
      const next: PersonalTask = {
        ...task,
        scheduledDate: todayStr,
        updatedAt: nowIso
      };
      delete next.carryOverDismissedDate;
      return next;
    })
  };
}

export function dismissCarryOverTask(
  plan: DailyPlanData,
  taskId: string,
  todayStr: string,
  nowMs: number = Date.now()
): DailyPlanData {
  const nowIso = new Date(nowMs).toISOString();
  return {
    ...plan,
    tasks: plan.tasks.map((task) =>
      task.id === taskId
        ? {
            ...task,
            carryOverDismissedDate: todayStr,
            updatedAt: nowIso
          }
        : task
    )
  };
}

/**
 * Reorders tasks by moving `sourceTaskId` onto `targetTaskId`'s position while
 * preserving the relative order of all other tasks and reassigning deterministic `order` indices.
 */
export function reorderPersonalTasks(
  plan: DailyPlanData,
  sourceTaskId: string,
  targetTaskId: string,
  nowMs: number = Date.now()
): DailyPlanData {
  if (!sourceTaskId || !targetTaskId || sourceTaskId === targetTaskId) return plan;

  const sorted = [...plan.tasks].sort((a, b) => a.order - b.order);
  const fromIdx = sorted.findIndex((t) => t.id === sourceTaskId);
  const toIdx = sorted.findIndex((t) => t.id === targetTaskId);
  if (fromIdx === -1 || toIdx === -1) return plan;

  const [moved] = sorted.splice(fromIdx, 1);
  sorted.splice(toIdx, 0, moved);

  const nowIso = new Date(nowMs).toISOString();
  const reindexed = sorted.map((t, index) => ({
    ...t,
    order: index,
    updatedAt: t.id === sourceTaskId ? nowIso : t.updatedAt
  }));

  return {
    ...plan,
    tasks: reindexed
  };
}

export function movePersonalTaskStep(
  plan: DailyPlanData,
  taskId: string,
  direction: 'up' | 'down',
  visibleIds: string[],
  nowMs: number = Date.now()
): DailyPlanData {
  const currentPos = visibleIds.indexOf(taskId);
  if (currentPos === -1) return plan;
  const targetPos = direction === 'up' ? currentPos - 1 : currentPos + 1;
  if (targetPos < 0 || targetPos >= visibleIds.length) return plan;
  return reorderPersonalTasks(plan, taskId, visibleIds[targetPos], nowMs);
}

/**
 * Returns today's fresh daily task list:
 * - Tasks scheduled for today (`scheduledDate === todayStr`)
 * - Tasks completed today (`completedAt` date === `todayStr`)
 * Unfinished tasks from previous days are offered explicitly via `getCarryOverCandidateTasks`.
 */
export function getTodayPlanTasks(tasks: PersonalTask[], todayStr: string): PersonalTask[] {
  return [...tasks]
    .filter((task) => {
      if (task.scheduledDate === todayStr) return true;
      if (task.completed && task.completedAt && task.completedAt.slice(0, 10) === todayStr) {
        return true;
      }
      return false;
    })
    .sort((a, b) => a.order - b.order);
}

/**
 * Returns unfinished tasks from earlier days that have NOT been dismissed for today,
 * offered to the user for intentional carry-over instead of disappearing or auto-completing.
 */
export function getCarryOverCandidateTasks(tasks: PersonalTask[], todayStr: string): PersonalTask[] {
  return [...tasks]
    .filter(
      (task) =>
        !task.completed &&
        task.scheduledDate < todayStr &&
        task.carryOverDismissedDate !== todayStr
    )
    .sort((a, b) => {
      if (a.scheduledDate !== b.scheduledDate) return b.scheduledDate.localeCompare(a.scheduledDate);
      return a.order - b.order;
    });
}

export function getUpcomingPersonalTasks(tasks: PersonalTask[], todayStr: string): PersonalTask[] {
  return [...tasks]
    .filter((task) => !task.completed && task.scheduledDate > todayStr)
    .sort((a, b) => {
      if (a.scheduledDate !== b.scheduledDate) return a.scheduledDate.localeCompare(b.scheduledDate);
      return a.order - b.order;
    });
}

export function getHistoricalCompletedPersonalTasks(
  tasks: PersonalTask[],
  todayStr: string
): PersonalTask[] {
  return [...tasks]
    .filter((task) => {
      if (!task.completed) return false;
      const completedDay = task.completedAt ? task.completedAt.slice(0, 10) : task.scheduledDate;
      return completedDay !== todayStr && task.scheduledDate < todayStr;
    })
    .sort((a, b) => (b.completedAt || b.updatedAt).localeCompare(a.completedAt || a.updatedAt));
}

/**
 * Groups previous days' personal tasks (completed and historical) by date descending
 * so previous daily task history is permanently preserved.
 */
export function getDailyTaskHistoryByDate(
  tasks: PersonalTask[],
  todayStr: string
): DailyTaskHistoryGroup[] {
  const byDate = new Map<string, PersonalTask[]>();
  for (const task of tasks) {
    const dayKey =
      task.completed && task.completedAt
        ? task.completedAt.slice(0, 10)
        : task.scheduledDate;
    if (dayKey >= todayStr) continue;
    if (!task.completed && task.carryOverDismissedDate !== todayStr) continue;
    const list = byDate.get(dayKey) || [];
    list.push(task);
    byDate.set(dayKey, list);
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, list]) => ({
      date,
      tasks: list.sort((a, b) => a.order - b.order),
      completedCount: list.filter((t) => t.completed).length
    }));
}

export function isCarriedForwardTask(task: PersonalTask, todayStr: string): boolean {
  return !task.completed && task.scheduledDate < todayStr;
}

export function computeDailyPlanProgress(
  tasks: PersonalTask[],
  todayStr: string
): DailyPlanProgress {
  const todayTasks = getTodayPlanTasks(tasks, todayStr);
  const completed = todayTasks.filter((t) => t.completed).length;
  const total = todayTasks.length;
  const pending = total - completed;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { completed, pending, total, percent };
}

export function filterDailyPlanTasks(
  tasks: PersonalTask[],
  filter: PersonalTaskFilter,
  categoryFilter: string = 'All'
): PersonalTask[] {
  return tasks.filter((task) => {
    if (categoryFilter !== 'All' && task.category !== categoryFilter) {
      return false;
    }
    if (filter === 'pending') return !task.completed;
    if (filter === 'completed') return task.completed;
    if (filter === 'high') return !task.completed && task.priority === 'high';
    return true;
  });
}

export function getTaskAccumulatedFocusMinutes(
  taskId: string,
  sessions: FocusSessionRecord[] = [],
  aggregates?: { activities?: Record<string, { completedSeconds: number; interruptedSeconds: number }> } | null
): number {
  const seenIds = new Set<string>();
  let totalSeconds = 0;
  for (const session of sessions) {
    if (
      session &&
      session.phase === 'focus' &&
      !session.undone &&
      session.linkedTaskId === taskId &&
      !seenIds.has(session.id)
    ) {
      seenIds.add(session.id);
      totalSeconds += Math.max(0, Number(session.actualFocusedSeconds) || 0);
    }
  }
  const aggBucket = aggregates?.activities?.[`task:${taskId}`];
  if (aggBucket) {
    const aggSeconds = (aggBucket.completedSeconds || 0) + (aggBucket.interruptedSeconds || 0);
    totalSeconds = Math.max(totalSeconds, aggSeconds);
  }
  return Math.round(totalSeconds / 60);
}

export function buildFocusTargetFromPersonalTask(task: PersonalTask): FocusTargetSelection {
  return {
    source: 'task',
    taskId: task.id,
    title: task.title,
    category: task.category || 'Personal',
    goalId: task.linkedGoalId,
    connectedGoalTitle: task.linkedGoalTitle,
    estimatedMinutes: task.estimatedMinutes,
    activityKey: `task:${task.id}`
  };
}

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday'
];

const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
];

export function formatTodayPlanDate(todayStr: string): {
  weekday: string;
  dateLabel: string;
  fullLabel: string;
} {
  const dt = parseLocalDateKey(todayStr);
  const weekday = WEEKDAY_NAMES[dt.getDay()] || 'Today';
  const month = MONTH_SHORT_NAMES[dt.getMonth()] || '';
  const day = dt.getDate();
  const year = dt.getFullYear();
  const dateLabel = `${month} ${day}, ${year}`;
  return {
    weekday,
    dateLabel,
    fullLabel: `${weekday} · ${dateLabel}`
  };
}
