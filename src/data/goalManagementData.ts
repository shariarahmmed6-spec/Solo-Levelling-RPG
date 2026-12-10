import {
  AppState,
  FocusCommandData,
  Mission,
  PersonalAmbition,
  Quest,
  QuestCancellationReason,
  UserGoal,
  UserGoalStatus
} from '../types';
import {
  createPersonalizedMission,
  detectCategory,
  generateGoalQuests,
  generateMissionName
} from '../utils/aiMissions';
import { normalizePersonalJourney } from './journeyData';

export const GOAL_CATEGORIES: readonly UserGoal['category'][] = [
  'Education',
  'Fitness',
  'Faith',
  'Finance',
  'Career',
  'Business',
  'Skills',
  'Health',
  'Personal Growth'
] as const;

export const GOAL_STATUS_VALUES: readonly UserGoalStatus[] = [
  'active',
  'paused',
  'archived'
] as const;

export const GOAL_LIMITS = {
  maxTitleLength: 140,
  minTitleLength: 2,
  maxDescriptionLength: 500,
  maxTargetLength: 200,
  maxMissionNameLength: 100,
  maxGoalsPerUser: 30
} as const;

export interface GoalDraftInput {
  text: string;
  category?: UserGoal['category'];
  description?: string;
  target?: string;
  priority?: number;
  status?: UserGoalStatus;
  isPrimary?: boolean;
}

export interface GoalValidationResult {
  valid: boolean;
  error?: string;
  sanitized?: {
    text: string;
    category: UserGoal['category'];
    description?: string;
    target?: string;
    priority: number;
    status: UserGoalStatus;
    isPrimary: boolean;
  };
}

export interface GoalReconciliationSummary {
  activeGoalsCount: number;
  addedQuestsCount: number;
  updatedQuestsCount: number;
  withdrawnQuestsCount: number;
  clearedFocusSelection: boolean;
  focusSelectionNotice: string | null;
}

export interface GoalReconciliationResult {
  newState: AppState;
  summary: GoalReconciliationSummary;
}

export interface GoalMutationResult {
  success: boolean;
  error?: string;
  goal?: UserGoal;
  deletedGoalId?: string;
  affectedActiveQuestsCount?: number;
  reconciliation?: GoalReconciliationSummary;
  newState: AppState;
}

export interface GoalProgressStats {
  openQuestsCount: number;
  completedQuestsCount: number;
  focusedMinutes: number;
  linkedMission?: Mission;
}

function getLocalTodayString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidGoalCategory(value: unknown): value is UserGoal['category'] {
  return typeof value === 'string' && (GOAL_CATEGORIES as readonly string[]).includes(value);
}

export function isValidGoalStatus(value: unknown): value is UserGoalStatus {
  return typeof value === 'string' && (GOAL_STATUS_VALUES as readonly string[]).includes(value);
}

export function sanitizeGoalId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 96);
  return cleaned || `goal_${Date.now()}`;
}

export function createGoalId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `goal_${Date.now()}_${rand}`;
}

export function getGoalStatus(goal: Pick<UserGoal, 'status'>): UserGoalStatus {
  return isValidGoalStatus(goal.status) ? goal.status : 'active';
}

/**
 * Normalizes legacy and modern UserGoal lists without losing any user data.
 * Guarantees:
 * - Every goal has a valid ID, trimmed title, valid category, missionName, status, and timestamps.
 * - Active goals have contiguous sequential priorities (1..N).
 * - Exactly ONE active goal is designated Primary when at least one active goal exists.
 * - Paused and archived goals are never marked Primary.
 * - Deduplicates accidental duplicate goal IDs.
 */
export function normalizeUserGoals(
  rawGoals?: UserGoal[] | null,
  userId?: string
): UserGoal[] {
  if (!Array.isArray(rawGoals) || rawGoals.length === 0) {
    return [];
  }

  const nowIso = new Date().toISOString();
  const seenIds = new Set<string>();
  const cleaned: UserGoal[] = [];

  rawGoals.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') return;
    const text = typeof raw.text === 'string' ? raw.text.trim().slice(0, GOAL_LIMITS.maxTitleLength) : '';
    if (!text) return;

    let id =
      typeof raw.id === 'string' && raw.id.trim().length > 0
        ? sanitizeGoalId(raw.id.trim())
        : `goal_legacy_${idx + 1}`;
    while (seenIds.has(id)) {
      id = `${id}_${idx + 1}`;
    }
    seenIds.add(id);

    const category: UserGoal['category'] = isValidGoalCategory(raw.category)
      ? raw.category
      : detectCategory(text);
    const status: UserGoalStatus = isValidGoalStatus(raw.status) ? raw.status : 'active';
    const missionName =
      typeof raw.missionName === 'string' && raw.missionName.trim().length > 0
        ? raw.missionName.trim().slice(0, GOAL_LIMITS.maxMissionNameLength)
        : generateMissionName(text, category);
    const description =
      typeof raw.description === 'string' && raw.description.trim().length > 0
        ? raw.description.trim().slice(0, GOAL_LIMITS.maxDescriptionLength)
        : undefined;
    const target =
      typeof raw.target === 'string' && raw.target.trim().length > 0
        ? raw.target.trim().slice(0, GOAL_LIMITS.maxTargetLength)
        : undefined;
    const priority =
      typeof raw.priority === 'number' && Number.isFinite(raw.priority) && raw.priority >= 1
        ? Math.floor(raw.priority)
        : idx + 1;

    cleaned.push({
      id,
      text,
      category,
      priority,
      missionName,
      description,
      target,
      status,
      isPrimary: status === 'active' ? Boolean(raw.isPrimary) : false,
      createdAt: typeof raw.createdAt === 'string' && raw.createdAt.length > 0 ? raw.createdAt : nowIso,
      updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt.length > 0 ? raw.updatedAt : nowIso,
      pausedAt: status === 'paused' ? raw.pausedAt || nowIso : null,
      archivedAt: status === 'archived' ? raw.archivedAt || nowIso : null,
      userId: raw.userId || userId
    });
  });

  // Partition by status so active goals get clean 1..N priorities & a single Primary Goal
  const active = cleaned
    .filter((g) => getGoalStatus(g) === 'active')
    .sort((a, b) => {
      if (Boolean(a.isPrimary) !== Boolean(b.isPrimary)) {
        return a.isPrimary ? -1 : 1;
      }
      if (a.priority !== b.priority) return a.priority - b.priority;
      return (a.createdAt || '').localeCompare(b.createdAt || '');
    });

  if (active.length > 0) {
    const primaryIdx = active.findIndex((g) => g.isPrimary);
    const resolvedPrimaryIdx = primaryIdx >= 0 ? primaryIdx : 0;
    active.forEach((g, idx) => {
      g.isPrimary = idx === resolvedPrimaryIdx;
      g.priority = idx + 1;
    });
    if (resolvedPrimaryIdx > 0) {
      const [primary] = active.splice(resolvedPrimaryIdx, 1);
      active.unshift(primary);
      active.forEach((g, idx) => {
        g.priority = idx + 1;
        g.isPrimary = idx === 0;
      });
    }
  }

  const paused = cleaned
    .filter((g) => getGoalStatus(g) === 'paused')
    .map((g, idx) => ({
      ...g,
      isPrimary: false,
      priority: active.length + idx + 1
    }));

  const archived = cleaned
    .filter((g) => getGoalStatus(g) === 'archived')
    .map((g, idx) => ({
      ...g,
      isPrimary: false,
      priority: active.length + paused.length + idx + 1
    }));

  return [...active, ...paused, ...archived];
}

export function getActiveUserGoals(goals?: UserGoal[] | null): UserGoal[] {
  return normalizeUserGoals(goals).filter((g) => getGoalStatus(g) === 'active');
}

export function getPausedUserGoals(goals?: UserGoal[] | null): UserGoal[] {
  return normalizeUserGoals(goals).filter((g) => getGoalStatus(g) === 'paused');
}

export function getArchivedUserGoals(goals?: UserGoal[] | null): UserGoal[] {
  return normalizeUserGoals(goals).filter((g) => getGoalStatus(g) === 'archived');
}

export function getPrimaryUserGoal(goals?: UserGoal[] | null): UserGoal | null {
  const active = getActiveUserGoals(goals);
  return active.find((g) => g.isPrimary) || active[0] || null;
}

// ============================================================================
// SINGLE SOURCE OF TRUTH: GOAL-QUEST ELIGIBILITY & LINKING
// ============================================================================

/**
 * Returns true if the quest is generated from or linked to a user-defined goal,
 * as opposed to a legitimate standalone daily protocol mission or custom user quest.
 */
export function isGoalLinkedQuest(quest: Pick<Quest, 'id' | 'goalId'>): boolean {
  if (!quest) return false;
  if (typeof quest.goalId === 'string' && quest.goalId.trim().length > 0) {
    return true;
  }
  return /^q_goal_/.test(quest.id) || quest.id.includes('_goal_');
}

/**
 * Resolves the stable goalId for a goal-linked quest using:
 * 1. Explicit `quest.goalId` (primary authoritative reference)
 * 2. Deterministic quest ID suffix `q_goal_YYYY-MM-DD_<goalId>`
 * 3. One-time migration fallback for pre-goalId numeric legacy quests (`q_goal_YYYY-MM-DD_0`)
 */
export function resolveStableQuestGoalId(
  quest: Quest,
  allGoals: UserGoal[] = []
): string | undefined {
  if (typeof quest.goalId === 'string' && quest.goalId.trim().length > 0) {
    return quest.goalId.trim();
  }
  if (!isGoalLinkedQuest(quest)) return undefined;

  const idMatch = quest.id.match(/^q_goal_\d{4}-\d{2}-\d{2}_(.+)$/);
  if (idMatch && idMatch[1]) {
    const suffix = idMatch[1];
    const directGoal = allGoals.find(
      (g) => g.id === suffix || sanitizeGoalId(g.id) === suffix
    );
    if (directGoal) return directGoal.id;

    // Non-numeric suffix IS the stable sanitized goal ID (even if the goal was deleted)
    if (!/^\d+$/.test(suffix)) {
      return suffix;
    }

    // Legacy numeric-index quest (`q_goal_YYYY-MM-DD_0`): match once to recover stable ID
    if (quest.goalTitleSnapshot) {
      const snapLower = quest.goalTitleSnapshot.trim().toLowerCase();
      const bySnapshot = allGoals.find((g) => g.text.trim().toLowerCase() === snapLower);
      if (bySnapshot) return bySnapshot.id;
    }
    const lowerText = quest.text.toLowerCase();
    const byQuotedText = allGoals.find((g) => lowerText.includes(`"${g.text.trim().toLowerCase()}"`));
    if (byQuotedText) return byQuotedText.id;
  }

  return undefined;
}

/**
 * Shared authoritative eligibility predicate used by BOTH Daily Quests and Focus Command Center.
 * A quest is eligible as an active unfinished mission if and only if:
 * - It is not completed and not cancelled/withdrawn
 * - If `dateStr` is specified, it belongs to `dateStr`
 * - If it is goal-linked, its stable `goalId` exists in `goals` AND has status === 'active'
 * - Standalone daily protocol missions and custom user quests remain eligible
 */
export function isQuestEligibleForActiveDisplay(
  quest: Quest,
  goals?: UserGoal[] | null,
  dateStr?: string
): boolean {
  if (!quest) return false;
  if (quest.completed) return false;
  if (quest.status === 'cancelled') return false;
  if (dateStr && quest.date && quest.date !== dateStr) return false;

  if (!isGoalLinkedQuest(quest)) {
    return true;
  }

  const goalList = Array.isArray(goals) ? goals : [];
  const stableGoalId = resolveStableQuestGoalId(quest, goalList);
  if (!stableGoalId) return false;

  const linkedGoal = goalList.find(
    (g) => g.id === stableGoalId || sanitizeGoalId(g.id) === stableGoalId
  );
  if (!linkedGoal) return false;

  return getGoalStatus(linkedGoal) === 'active';
}

/**
 * Returns the deduplicated list of active unfinished quests eligible for display
 * in BOTH Daily Quests and Focus Command Center.
 */
export function getEligibleDailyQuests(
  quests: Quest[] = [],
  goals?: UserGoal[] | null,
  dateStr?: string
): Quest[] {
  const goalList = Array.isArray(goals) ? goals : [];
  const seenIds = new Set<string>();
  const seenActiveGoalKeys = new Set<string>();
  const eligible: Quest[] = [];

  for (const q of quests) {
    if (!isQuestEligibleForActiveDisplay(q, goalList, dateStr)) continue;
    if (seenIds.has(q.id)) continue;

    if (isGoalLinkedQuest(q)) {
      const stableGoalId = resolveStableQuestGoalId(q, goalList);
      const goalDateKey = `${q.date || dateStr || 'any'}::${stableGoalId}`;
      if (stableGoalId && seenActiveGoalKeys.has(goalDateKey)) continue;
      if (stableGoalId) seenActiveGoalKeys.add(goalDateKey);
    }

    seenIds.add(q.id);
    eligible.push(q);
  }

  return eligible;
}

/**
 * Returns completed quests (always visible in completed history regardless of whether
 * their linked goal was later edited, paused, archived, or deleted).
 */
export function getVisibleCompletedQuests(
  quests: Quest[] = [],
  dateStr?: string
): Quest[] {
  const seenIds = new Set<string>();
  return quests.filter((q) => {
    if (!q || !q.completed) return false;
    if (dateStr && q.date && q.date !== dateStr) return false;
    if (seenIds.has(q.id)) return false;
    seenIds.add(q.id);
    return true;
  });
}

/**
 * Returns withdrawn/cancelled historical quest records (excluded from active Daily Quests
 * and Focus Command Center, preserved in historical records for auditability/idempotency).
 */
export function getWithdrawnGoalQuests(
  quests: Quest[] = [],
  dateStr?: string
): Quest[] {
  return quests.filter((q) => {
    if (!q || q.completed) return false;
    if (q.status !== 'cancelled') return false;
    if (dateStr && q.date && q.date !== dateStr) return false;
    return true;
  });
}

/**
 * Checks whether a Mission track is currently active with respect to the user's Goals database.
 * Excludes goal-created mission tracks (`m_goal_<id>`) whose goal is paused, archived, or deleted.
 */
export function isMissionActiveForGoals(
  mission: Mission,
  goals?: UserGoal[] | null,
  pausedMissionIds?: string[]
): boolean {
  if (!mission) return false;
  if (pausedMissionIds?.includes(mission.id)) return false;

  const goalList = Array.isArray(goals) ? goals : [];
  if (mission.id.startsWith('m_goal_')) {
    const goalId = mission.id.slice('m_goal_'.length);
    const linkedGoal = goalList.find(
      (g) => g.id === goalId || sanitizeGoalId(g.id) === goalId
    );
    return Boolean(linkedGoal && getGoalStatus(linkedGoal) === 'active');
  }

  // Also exclude legacy personalized missions created from onboarding if their matching goal is inactive
  if (mission.originalGoal && goalList.length > 0) {
    const origLower = mission.originalGoal.trim().toLowerCase();
    const matchedGoal = goalList.find((g) => g.text.trim().toLowerCase() === origLower);
    if (matchedGoal && getGoalStatus(matchedGoal) !== 'active') {
      return false;
    }
  }

  return true;
}

/**
 * Resolves the Mission track ID for a generated goal quest using stable IDs first.
 */
export function resolveGoalQuestMissionId(goal: UserGoal, missions: Mission[] = []): string {
  const byExactId = missions.find((m) => m.id === `m_goal_${goal.id}`);
  if (byExactId) return byExactId.id;

  const byLinked = findLinkedMissionForGoal(goal, missions);
  if (byLinked) return byLinked.id;

  if (goal.category === 'Fitness' || goal.category === 'Health') return 'fitness';
  if (goal.category === 'Faith') return 'faith';
  if (goal.category === 'Finance' || goal.category === 'Business' || goal.category === 'Career') return 'creator';
  if (goal.category === 'Education' || goal.category === 'Skills') return 'hsc';
  return 'fitness';
}

/**
 * Validates create/edit goal payloads and prevents duplicate active/paused goal titles.
 */
export function validateGoalInput(
  draft: GoalDraftInput,
  existingGoals: UserGoal[] = [],
  editingGoalId?: string
): GoalValidationResult {
  const text = (draft.text || '').trim();
  if (text.length < GOAL_LIMITS.minTitleLength) {
    return { valid: false, error: 'Goal name must be at least 2 characters.' };
  }
  if (text.length > GOAL_LIMITS.maxTitleLength) {
    return {
      valid: false,
      error: `Goal name must be ${GOAL_LIMITS.maxTitleLength} characters or fewer.`
    };
  }

  const description = (draft.description || '').trim();
  if (description.length > GOAL_LIMITS.maxDescriptionLength) {
    return {
      valid: false,
      error: `Description must be ${GOAL_LIMITS.maxDescriptionLength} characters or fewer.`
    };
  }

  const target = (draft.target || '').trim();
  if (target.length > GOAL_LIMITS.maxTargetLength) {
    return {
      valid: false,
      error: `Target outcome must be ${GOAL_LIMITS.maxTargetLength} characters or fewer.`
    };
  }

  const category: UserGoal['category'] =
    draft.category && isValidGoalCategory(draft.category)
      ? draft.category
      : detectCategory(text);

  const status: UserGoalStatus =
    draft.status && isValidGoalStatus(draft.status) ? draft.status : 'active';

  const normalizedExisting = normalizeUserGoals(existingGoals);
  if (!editingGoalId && normalizedExisting.length >= GOAL_LIMITS.maxGoalsPerUser) {
    return {
      valid: false,
      error: `You can store up to ${GOAL_LIMITS.maxGoalsPerUser} goals. Archive or remove an older goal first.`
    };
  }

  // Prevent duplicate names among active/paused goals (archived historical duplicates allowed)
  const lowerTitle = text.toLowerCase();
  const duplicate = normalizedExisting.find(
    (g) =>
      g.id !== editingGoalId &&
      getGoalStatus(g) !== 'archived' &&
      g.text.trim().toLowerCase() === lowerTitle
  );
  if (duplicate) {
    return {
      valid: false,
      error: `A goal named "${duplicate.text}" already exists. Edit or resume the existing goal instead.`
    };
  }

  const activeCount = normalizedExisting.filter(
    (g) => g.id !== editingGoalId && getGoalStatus(g) === 'active'
  ).length;
  const requestedPriority =
    typeof draft.priority === 'number' && Number.isFinite(draft.priority)
      ? Math.max(1, Math.min(GOAL_LIMITS.maxGoalsPerUser, Math.floor(draft.priority)))
      : activeCount + 1;

  return {
    valid: true,
    sanitized: {
      text,
      category,
      description: description || undefined,
      target: target || undefined,
      priority: requestedPriority,
      status,
      isPrimary: status === 'active' ? Boolean(draft.isPrimary) : false
    }
  };
}

/**
 * Resolves the Mission track associated with a UserGoal (if any).
 */
export function findLinkedMissionForGoal(
  goal: UserGoal,
  missions: Mission[] = []
): Mission | undefined {
  const byGoalId = missions.find((m) => m.id === `m_goal_${goal.id}`);
  if (byGoalId) return byGoalId;

  const lowerText = goal.text.trim().toLowerCase();
  const lowerName = (goal.missionName || '').trim().toLowerCase();
  return missions.find(
    (m) =>
      (m.originalGoal && m.originalGoal.trim().toLowerCase() === lowerText) ||
      (lowerName && m.name.trim().toLowerCase() === lowerName)
  );
}

function resolveReconciliationDate(state: AppState, explicitDateStr?: string): string {
  if (explicitDateStr && /^\d{4}-\d{2}-\d{2}$/.test(explicitDateStr)) {
    return explicitDateStr;
  }
  const datedQuests = (state.quests || [])
    .map((q) => q.date)
    .filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d));
  if (datedQuests.length > 0) {
    datedQuests.sort();
    return datedQuests[datedQuests.length - 1];
  }
  return getLocalTodayString();
}

// ============================================================================
// AUTHORITATIVE GOAL <-> DAILY QUEST <-> FOCUS RECONCILIATION ENGINE
// ============================================================================

/**
 * Reconciles the entire application state against `state.character.goals` as the single source of truth.
 * Idempotent & safe to run automatically after every goal mutation, on hydration/login, and on manual sync:
 * 1. Preserves ALL completed quests, XP, coins, level, stats, and life history archives untouched.
 * 2. Withdraws/cancels unfinished goal-linked quests whose goal is paused, archived, or deleted
 *    (retaining historical records with cancellationReason, removing them from active Daily Quests & Focus).
 * 3. Updates active unfinished goal quests for `dateStr` when their active goal is edited/reprioritized.
 * 4. Generates missing eligible quests for active goals on `dateStr` using existing quest-generation rules,
 *    never creating duplicates, never backdating older dates, and never recreating user-dismissed quests.
 * 5. Synchronizes Focus Command Center's `selectedTarget` (clearing invalid quest/goal selection with notice,
 *    or updating edited active goal/quest labels) while preserving independent manual focus tasks.
 */
export function reconcileGoalsAndQuests(
  state: AppState,
  dateStrInput?: string,
  userId?: string,
  options?: {
    reactivateGoalIds?: string[];
  }
): GoalReconciliationResult {
  if (!state.character) {
    return {
      newState: state,
      summary: {
        activeGoalsCount: 0,
        addedQuestsCount: 0,
        updatedQuestsCount: 0,
        withdrawnQuestsCount: 0,
        clearedFocusSelection: false,
        focusSelectionNotice: null
      }
    };
  }

  const nowIso = new Date().toISOString();
  const dateStr = resolveReconciliationDate(state, dateStrInput);
  const normalizedGoals = normalizeUserGoals(state.character.goals, userId);
  const activeGoals = normalizedGoals.filter((g) => getGoalStatus(g) === 'active');

  const allGoalById = new Map<string, UserGoal>();
  const activeGoalById = new Map<string, UserGoal>();
  normalizedGoals.forEach((g) => {
    allGoalById.set(g.id, g);
    allGoalById.set(sanitizeGoalId(g.id), g);
    if (getGoalStatus(g) === 'active') {
      activeGoalById.set(g.id, g);
      activeGoalById.set(sanitizeGoalId(g.id), g);
    }
  });

  // Ensure every active goal has its mission track available
  const existingMissions = Array.isArray(state.missions) ? [...state.missions] : [];
  const nextMissions = existingMissions.map((m) => {
    if (!m.id.startsWith('m_goal_')) return m;
    const gId = m.id.slice('m_goal_'.length);
    const linked = allGoalById.get(gId);
    if (!linked) return m;
    return {
      ...m,
      name: linked.missionName,
      goalCategory: linked.category,
      originalGoal: linked.text,
      priority: linked.priority
    };
  });

  activeGoals.forEach((goal) => {
    if (!findLinkedMissionForGoal(goal, nextMissions)) {
      const created = createPersonalizedMission(goal, nextMissions.length);
      created.id = `m_goal_${goal.id}`;
      nextMissions.push(created);
    }
  });

  // Mirror paused/archived status on linked mission tracks in PersonalJourney without touching XP/level
  let nextJourney = state.personalJourney;
  if (nextMissions.length > 0) {
    const normalizedJourney = normalizePersonalJourney(state.personalJourney, state);
    const pausedSet = new Set(normalizedJourney.pausedMissionIds || []);
    normalizedGoals.forEach((goal) => {
      const linked = findLinkedMissionForGoal(goal, nextMissions);
      if (!linked) return;
      if (getGoalStatus(goal) === 'active') {
        pausedSet.delete(linked.id);
      } else {
        pausedSet.add(linked.id);
      }
    });
    // Also mark orphaned m_goal_* missions (from deleted goals) as paused in mission tracks so they don't show as active
    nextMissions.forEach((m) => {
      if (m.id.startsWith('m_goal_')) {
        const gId = m.id.slice('m_goal_'.length);
        if (!activeGoalById.has(gId)) {
          pausedSet.add(m.id);
        }
      }
    });
    nextJourney = {
      ...normalizedJourney,
      pausedMissionIds: Array.from(pausedSet)
    };
  }

  // Generate canonical active goal quests for `dateStr` using existing generator
  const freshGoalQuests = generateGoalQuests(activeGoals, dateStr).map((q) => {
    const goal = q.goalId ? activeGoalById.get(q.goalId) : undefined;
    return {
      ...q,
      status: 'active' as const,
      missionId: goal ? resolveGoalQuestMissionId(goal, nextMissions) : q.missionId
    };
  });
  const freshByGoalId = new Map<string, Quest>();
  freshGoalQuests.forEach((fq) => {
    if (fq.goalId) {
      freshByGoalId.set(fq.goalId, fq);
      freshByGoalId.set(sanitizeGoalId(fq.goalId), fq);
    }
  });

  let addedQuestsCount = 0;
  let updatedQuestsCount = 0;
  let withdrawnQuestsCount = 0;

  // Track which goalIds on `dateStr` already have a completed, active, or user_dismissed quest
  const handledTodayGoalIds = new Set<string>();
  const existingQuests = Array.isArray(state.quests) ? state.quests : [];

  // First pass: mark completed and user_dismissed goal quests on `dateStr` so we never duplicate or recreate them
  existingQuests.forEach((q) => {
    if (q.date !== dateStr) return;
    if (!isGoalLinkedQuest(q)) return;
    const stableGoalId = resolveStableQuestGoalId(q, normalizedGoals);
    if (!stableGoalId) return;
    if (q.completed || q.cancellationReason === 'user_dismissed') {
      handledTodayGoalIds.add(stableGoalId);
      handledTodayGoalIds.add(sanitizeGoalId(stableGoalId));
    }
  });

  const activeTodayGoalIdsPlaced = new Set<string>();
  const reconciledQuests: Quest[] = [];

  for (const q of existingQuests) {
    // 1. Completed quests are 100% immutable forever (history + rewards preserved)
    if (q.completed) {
      const stableGoalId = isGoalLinkedQuest(q) ? resolveStableQuestGoalId(q, normalizedGoals) : q.goalId;
      const goalRef = stableGoalId ? allGoalById.get(stableGoalId) : undefined;
      reconciledQuests.push({
        ...q,
        status: 'completed',
        goalId: stableGoalId || q.goalId,
        goalTitleSnapshot: q.goalTitleSnapshot || goalRef?.text,
        goalCategorySnapshot: q.goalCategorySnapshot || goalRef?.category,
        goalSyncNotice: undefined
      });
      continue;
    }

    // 2. Standalone / custom missions remain untouched
    if (!isGoalLinkedQuest(q)) {
      reconciledQuests.push({
        ...q,
        status: q.status || 'active'
      });
      continue;
    }

    // 3. Unfinished goal-linked quest: evaluate against single source of truth (`normalizedGoals`)
    const stableGoalId = resolveStableQuestGoalId(q, normalizedGoals);
    const linkedGoal = stableGoalId ? allGoalById.get(stableGoalId) : undefined;

    if (!linkedGoal || getGoalStatus(linkedGoal) !== 'active') {
      // Goal is deleted, paused, or archived -> withdraw unfinished mission cleanly (preserve historical record)
      const reason: QuestCancellationReason = !linkedGoal
        ? 'goal_deleted'
        : getGoalStatus(linkedGoal) === 'paused'
          ? 'goal_paused'
          : 'goal_archived';

      if (q.status !== 'cancelled') {
        withdrawnQuestsCount += 1;
      }

      reconciledQuests.push({
        ...q,
        goalId: stableGoalId || q.goalId,
        goalTitleSnapshot: q.goalTitleSnapshot || linkedGoal?.text,
        goalCategorySnapshot: q.goalCategorySnapshot || linkedGoal?.category,
        isPrimaryGoal: false,
        status: 'cancelled',
        cancelledAt: q.cancelledAt || nowIso,
        cancellationReason: q.cancellationReason === 'user_dismissed' ? 'user_dismissed' : reason,
        goalSyncNotice: undefined
      });
      continue;
    }

    // Goal IS active!
    const canonicalGoalId = linkedGoal.id;

    // Older date unfinished quest: keep historical record as-is (never backdate)
    if (q.date !== dateStr) {
      reconciledQuests.push({
        ...q,
        goalId: canonicalGoalId,
        goalTitleSnapshot: q.goalTitleSnapshot || linkedGoal.text,
        goalCategorySnapshot: q.goalCategorySnapshot || linkedGoal.category
      });
      continue;
    }

    // Respect explicit user dismissal (never recreate user-dismissed missions)
    if (q.status === 'cancelled' && q.cancellationReason === 'user_dismissed') {
      reconciledQuests.push(q);
      continue;
    }

    const freshTemplate = freshByGoalId.get(canonicalGoalId);

    // If this quest was previously withdrawn only because its goal was paused/archived,
    // and now the goal is active again today, reactivate it cleanly in place if not already handled
    if (q.status === 'cancelled') {
      const canReactivate =
        !handledTodayGoalIds.has(canonicalGoalId) &&
        !activeTodayGoalIdsPlaced.has(canonicalGoalId) &&
        Boolean(freshTemplate) &&
        (options?.reactivateGoalIds?.includes(canonicalGoalId) ||
          q.cancellationReason === 'goal_paused' ||
          q.cancellationReason === 'goal_archived' ||
          q.cancellationReason === 'goal_inactive');

      if (canReactivate && freshTemplate) {
        activeTodayGoalIdsPlaced.add(canonicalGoalId);
        handledTodayGoalIds.add(canonicalGoalId);
        addedQuestsCount += 1;
        reconciledQuests.push({
          ...freshTemplate,
          id: q.id, // Preserve stable quest ID
          completed: false,
          status: 'active',
          cancelledAt: undefined,
          cancellationReason: undefined,
          goalSyncNotice: undefined
        });
      } else {
        // Keep historical cancelled entry (e.g. if a completed quest already exists for this goal today)
        reconciledQuests.push(q);
      }
      continue;
    }

    // Prevent accidental duplicate active quests for the same (dateStr, canonicalGoalId)
    if (activeTodayGoalIdsPlaced.has(canonicalGoalId)) {
      continue;
    }
    activeTodayGoalIdsPlaced.add(canonicalGoalId);
    handledTodayGoalIds.add(canonicalGoalId);

    if (freshTemplate) {
      const changed =
        q.text !== freshTemplate.text ||
        q.category !== freshTemplate.category ||
        q.difficulty !== freshTemplate.difficulty ||
        q.xpReward !== freshTemplate.xpReward ||
        q.coinReward !== freshTemplate.coinReward ||
        q.missionId !== freshTemplate.missionId ||
        Boolean(q.isPrimaryGoal) !== Boolean(freshTemplate.isPrimaryGoal) ||
        q.goalPrioritySnapshot !== freshTemplate.goalPrioritySnapshot ||
        Boolean(q.goalSyncNotice);

      if (changed) {
        updatedQuestsCount += 1;
      }

      reconciledQuests.push({
        ...q,
        text: freshTemplate.text,
        difficulty: freshTemplate.difficulty,
        category: freshTemplate.category,
        xpReward: freshTemplate.xpReward,
        coinReward: freshTemplate.coinReward,
        missionId: freshTemplate.missionId,
        goalId: canonicalGoalId,
        goalTitleSnapshot: linkedGoal.text,
        goalCategorySnapshot: linkedGoal.category,
        goalPrioritySnapshot: freshTemplate.goalPrioritySnapshot,
        isPrimaryGoal: freshTemplate.isPrimaryGoal,
        status: 'active',
        cancelledAt: undefined,
        cancellationReason: undefined,
        goalSyncNotice: undefined
      });
    } else {
      reconciledQuests.push({
        ...q,
        goalId: canonicalGoalId,
        status: 'active',
        goalSyncNotice: undefined
      });
    }
  }

  // Insert newly eligible active goal quests for `dateStr` that don't yet exist
  const toPrepend: Quest[] = [];
  for (const freshQuest of freshGoalQuests) {
    const gId = freshQuest.goalId;
    if (!gId) continue;
    if (handledTodayGoalIds.has(gId) || activeTodayGoalIdsPlaced.has(gId)) continue;
    if (reconciledQuests.some((q) => q.id === freshQuest.id && q.date === dateStr)) continue;

    handledTodayGoalIds.add(gId);
    activeTodayGoalIdsPlaced.add(gId);
    toPrepend.push(freshQuest);
    addedQuestsCount += 1;
  }

  const finalQuests = [...toPrepend, ...reconciledQuests];

  // Reconcile Focus Command Center `selectedTarget` against the same active eligibility rules
  let nextFocusCommand: FocusCommandData | undefined = state.focusCommand;
  let clearedFocusSelection = false;
  let focusSelectionNotice: string | null = null;

  if (state.focusCommand?.selectedTarget) {
    const sel = state.focusCommand.selectedTarget;
    if (sel.source === 'quest' && sel.questId) {
      const matchedQuest = finalQuests.find((q) => q.id === sel.questId);
      const stillEligible = Boolean(
        matchedQuest && isQuestEligibleForActiveDisplay(matchedQuest, normalizedGoals)
      );

      if (!stillEligible) {
        clearedFocusSelection = true;
        focusSelectionNotice =
          'Your selected focus mission was cleared because its linked goal is no longer active.';
        const unavailableReason: 'deleted' | 'paused' | 'archived' =
          matchedQuest?.cancellationReason === 'goal_paused'
            ? 'paused'
            : matchedQuest?.cancellationReason === 'goal_archived'
              ? 'archived'
              : 'deleted';
        nextFocusCommand = {
          ...state.focusCommand,
          selectedTarget: null,
          selectionClearedNotice: focusSelectionNotice,
          selectionUnavailableState: {
            title: sel.title,
            source: sel.source,
            reason: unavailableReason,
            category: sel.category,
            connectedGoalTitle: sel.connectedGoalTitle,
            questId: sel.questId,
            goalId: sel.goalId,
            updatedAt: nowIso
          }
        };
      } else if (matchedQuest && matchedQuest.goalId) {
        const linked = activeGoalById.get(matchedQuest.goalId);
        if (linked && (sel.connectedGoalTitle !== linked.text || sel.title !== matchedQuest.text)) {
          nextFocusCommand = {
            ...state.focusCommand,
            selectedTarget: {
              ...sel,
              title: matchedQuest.text,
              connectedGoalTitle: linked.text
            }
          };
        }
      }
    } else if (sel.source === 'goal') {
      const rawGoalId = sel.goalId || '';
      if (rawGoalId.startsWith('mission_')) {
        const missionId = rawGoalId.slice('mission_'.length);
        const matchedMission = nextMissions.find((m) => m.id === missionId);
        const pausedIds = nextJourney?.pausedMissionIds || [];
        if (!matchedMission || !isMissionActiveForGoals(matchedMission, normalizedGoals, pausedIds)) {
          clearedFocusSelection = true;
          focusSelectionNotice =
            'Your selected focus goal was cleared because the goal is no longer active.';
          const unavailableReason: 'deleted' | 'paused' | 'archived' = matchedMission ? 'paused' : 'deleted';
          nextFocusCommand = {
            ...state.focusCommand,
            selectedTarget: null,
            selectionClearedNotice: focusSelectionNotice,
            selectionUnavailableState: {
              title: sel.title,
              source: sel.source,
              reason: unavailableReason,
              category: sel.category,
              goalId: sel.goalId,
              updatedAt: nowIso
            }
          };
        }
      } else {
        const activeAmbitions: PersonalAmbition[] =
          state.personalJourney?.identity?.longTermAmbitions || [];
        const isActiveAmbition = activeAmbitions.some(
          (a) => a.id === rawGoalId && a.status === 'active'
        );
        const matchedGoal = rawGoalId ? activeGoalById.get(rawGoalId) : undefined;
        const anyGoal = rawGoalId ? allGoalById.get(rawGoalId) : undefined;
        const anyAmbition = rawGoalId ? activeAmbitions.find((a) => a.id === rawGoalId) : undefined;

        if (!matchedGoal && !isActiveAmbition) {
          clearedFocusSelection = true;
          focusSelectionNotice =
            'Your selected focus goal was cleared because the goal is no longer active.';
          const unavailableReason: 'deleted' | 'paused' | 'archived' =
            anyGoal?.status === 'paused' || anyAmbition?.status === 'paused'
              ? 'paused'
              : anyGoal?.status === 'archived'
                ? 'archived'
                : 'deleted';
          nextFocusCommand = {
            ...state.focusCommand,
            selectedTarget: null,
            selectionClearedNotice: focusSelectionNotice,
            selectionUnavailableState: {
              title: anyGoal?.text || anyAmbition?.title || sel.title,
              source: sel.source,
              reason: unavailableReason,
              category: sel.category,
              goalId: sel.goalId,
              updatedAt: nowIso
            }
          };
        } else if (matchedGoal && sel.title !== matchedGoal.text) {
          nextFocusCommand = {
            ...state.focusCommand,
            selectedTarget: {
              ...sel,
              title: matchedGoal.text,
              connectedGoalTitle: matchedGoal.text
            }
          };
        }
      }
    }
  }

  const newState: AppState = {
    ...state,
    character: {
      ...state.character,
      goals: normalizedGoals
    },
    missions: nextMissions,
    quests: finalQuests,
    personalJourney: nextJourney,
    focusCommand: nextFocusCommand
  };

  return {
    newState,
    summary: {
      activeGoalsCount: activeGoals.length,
      addedQuestsCount,
      updatedQuestsCount,
      withdrawnQuestsCount,
      clearedFocusSelection,
      focusSelectionNotice
    }
  };
}

// ============================================================================
// GOAL LIFECYCLE MUTATIONS (ALL AUTO-SYNCHRONIZE QUESTS & FOCUS COMMAND)
// ============================================================================

/**
 * Adds a new UserGoal post-onboarding and automatically synchronizes Daily Quests
 * and Focus Command Center without resetting existing goals, quests, XP, or coins.
 */
export function addUserGoal(
  state: AppState,
  draft: GoalDraftInput,
  userId?: string,
  dateStr?: string
): GoalMutationResult {
  if (!state.character) {
    return { success: false, error: 'Profile not initialized.', newState: state };
  }

  const currentGoals = normalizeUserGoals(state.character.goals, userId);
  const validation = validateGoalInput(draft, currentGoals);
  if (!validation.valid || !validation.sanitized) {
    return {
      success: false,
      error: validation.error || 'Invalid goal details.',
      newState: state
    };
  }

  const nowIso = new Date().toISOString();
  const { text, category, description, target, priority, status, isPrimary } = validation.sanitized;
  const missionName = generateMissionName(text, category);
  const hasActiveGoals = currentGoals.some((g) => getGoalStatus(g) === 'active');
  const shouldBePrimary = status === 'active' && (isPrimary || !hasActiveGoals);

  const newGoal: UserGoal = {
    id: createGoalId(),
    text,
    category,
    priority: shouldBePrimary ? 1 : priority,
    missionName,
    description,
    target,
    status,
    isPrimary: shouldBePrimary,
    createdAt: nowIso,
    updatedAt: nowIso,
    pausedAt: status === 'paused' ? nowIso : null,
    archivedAt: status === 'archived' ? nowIso : null,
    userId
  };

  const adjustedExisting = currentGoals.map((g) => {
    if (getGoalStatus(g) !== 'active') return g;
    if (shouldBePrimary) {
      return { ...g, isPrimary: false, priority: g.priority + 1 };
    }
    if (status === 'active' && g.priority >= priority) {
      return { ...g, priority: g.priority + 1 };
    }
    return g;
  });

  const nextGoals = normalizeUserGoals([...adjustedExisting, newGoal], userId);
  const resolvedNewGoal = nextGoals.find((g) => g.id === newGoal.id) || newGoal;

  const existingMissions = Array.isArray(state.missions) ? [...state.missions] : [];
  let nextMissions = existingMissions;
  if (!findLinkedMissionForGoal(resolvedNewGoal, existingMissions)) {
    const createdMission = createPersonalizedMission(resolvedNewGoal, existingMissions.length);
    createdMission.id = `m_goal_${resolvedNewGoal.id}`;
    nextMissions = [...existingMissions, createdMission];
  }

  const intermediateState: AppState = {
    ...state,
    character: {
      ...state.character,
      goals: nextGoals
    },
    missions: nextMissions
  };

  const reconciled = reconcileGoalsAndQuests(intermediateState, dateStr, userId);
  const finalGoal =
    reconciled.newState.character?.goals?.find((g) => g.id === resolvedNewGoal.id) ||
    resolvedNewGoal;

  return {
    success: true,
    goal: finalGoal,
    reconciliation: reconciled.summary,
    newState: reconciled.newState
  };
}

/**
 * Edits an existing UserGoal while preserving its underlying ID, completed quest history,
 * XP, coins, and earned progress. Automatically reconciles active Daily Quests & Focus selection.
 */
export function editUserGoal(
  state: AppState,
  goalId: string,
  updates: Partial<GoalDraftInput>,
  userId?: string,
  dateStr?: string
): GoalMutationResult {
  if (!state.character) {
    return { success: false, error: 'Profile not initialized.', newState: state };
  }

  const currentGoals = normalizeUserGoals(state.character.goals, userId);
  const existing = currentGoals.find((g) => g.id === goalId);
  if (!existing) {
    return { success: false, error: 'Goal not found.', newState: state };
  }

  const mergedDraft: GoalDraftInput = {
    text: updates.text ?? existing.text,
    category: updates.category ?? existing.category,
    description: updates.description !== undefined ? updates.description : existing.description,
    target: updates.target !== undefined ? updates.target : existing.target,
    priority: updates.priority !== undefined ? updates.priority : existing.priority,
    status: updates.status ?? getGoalStatus(existing),
    isPrimary: updates.isPrimary !== undefined ? updates.isPrimary : existing.isPrimary
  };

  const validation = validateGoalInput(mergedDraft, currentGoals, goalId);
  if (!validation.valid || !validation.sanitized) {
    return {
      success: false,
      error: validation.error || 'Invalid goal update.',
      newState: state
    };
  }

  const nowIso = new Date().toISOString();
  const { text, category, description, target, priority, status, isPrimary } = validation.sanitized;

  const updatedMissionName =
    text !== existing.text || category !== existing.category
      ? generateMissionName(text, category)
      : existing.missionName;

  const updatedGoal: UserGoal = {
    ...existing,
    text,
    category,
    description,
    target,
    priority: isPrimary && status === 'active' ? 1 : priority,
    missionName: updatedMissionName,
    status,
    isPrimary: status === 'active' ? isPrimary : false,
    updatedAt: nowIso,
    pausedAt: status === 'paused' ? existing.pausedAt || nowIso : null,
    archivedAt: status === 'archived' ? existing.archivedAt || nowIso : null,
    userId: existing.userId || userId
  };

  const reordered = currentGoals.map((g) => {
    if (g.id === goalId) return updatedGoal;
    if (updatedGoal.isPrimary && getGoalStatus(g) === 'active') {
      return { ...g, isPrimary: false, priority: g.priority + 1 };
    }
    return g;
  });

  if (status === 'active' && !updatedGoal.isPrimary && priority !== existing.priority) {
    const activeOthers = reordered
      .filter((g) => g.id !== goalId && getGoalStatus(g) === 'active')
      .sort((a, b) => a.priority - b.priority);
    const clampedIdx = Math.max(0, Math.min(activeOthers.length, priority - 1));
    activeOthers.splice(clampedIdx, 0, updatedGoal);
    activeOthers.forEach((g, idx) => {
      g.priority = idx + 1;
    });
  }

  const nextGoals = normalizeUserGoals(reordered, userId);
  const resolvedGoal = nextGoals.find((g) => g.id === goalId) || updatedGoal;

  // Update linked mission metadata cleanly WITHOUT touching mission XP, level, or stats
  const linkedMission = findLinkedMissionForGoal(existing, state.missions || []);
  const nextMissions = (state.missions || []).map((m) =>
    linkedMission && m.id === linkedMission.id
      ? {
          ...m,
          name: resolvedGoal.missionName,
          goalCategory: resolvedGoal.category,
          originalGoal: resolvedGoal.text,
          priority: resolvedGoal.priority
        }
      : m
  );

  const intermediateState: AppState = {
    ...state,
    character: {
      ...state.character,
      goals: nextGoals
    },
    missions: nextMissions
  };

  const reconciled = reconcileGoalsAndQuests(intermediateState, dateStr, userId, {
    reactivateGoalIds: status === 'active' && getGoalStatus(existing) !== 'active' ? [goalId] : undefined
  });

  return {
    success: true,
    goal: reconciled.newState.character?.goals?.find((g) => g.id === goalId) || resolvedGoal,
    affectedActiveQuestsCount:
      reconciled.summary.updatedQuestsCount + reconciled.summary.withdrawnQuestsCount,
    reconciliation: reconciled.summary,
    newState: reconciled.newState
  };
}

/**
 * Pauses an active goal. Immediately withdraws unfinished linked missions from Daily Quests
 * and Focus Command Center, excludes it from future generation, and preserves completed history,
 * XP, coins, and goal progress.
 */
export function pauseUserGoal(
  state: AppState,
  goalId: string,
  userId?: string,
  dateStr?: string
): GoalMutationResult {
  if (!state.character) {
    return { success: false, error: 'Profile not initialized.', newState: state };
  }

  const currentGoals = normalizeUserGoals(state.character.goals, userId);
  const target = currentGoals.find((g) => g.id === goalId);
  if (!target) {
    return { success: false, error: 'Goal not found.', newState: state };
  }

  const nowIso = new Date().toISOString();
  const updatedList = currentGoals.map((g) =>
    g.id === goalId
      ? {
          ...g,
          status: 'paused' as const,
          isPrimary: false,
          pausedAt: g.pausedAt || nowIso,
          archivedAt: null,
          updatedAt: nowIso
        }
      : g
  );

  const nextGoals = normalizeUserGoals(updatedList, userId);
  const intermediateState: AppState = {
    ...state,
    character: {
      ...state.character,
      goals: nextGoals
    }
  };

  const reconciled = reconcileGoalsAndQuests(intermediateState, dateStr, userId);
  const resolvedGoal = reconciled.newState.character?.goals?.find((g) => g.id === goalId)!;

  return {
    success: true,
    goal: resolvedGoal,
    affectedActiveQuestsCount: reconciled.summary.withdrawnQuestsCount,
    reconciliation: reconciled.summary,
    newState: reconciled.newState
  };
}

/**
 * Resumes a paused or archived goal back to active planning.
 * Automatically reconciles today's eligible missions without creating duplicates or backdating.
 */
export function resumeUserGoal(
  state: AppState,
  goalId: string,
  userId?: string,
  dateStr?: string
): GoalMutationResult {
  if (!state.character) {
    return { success: false, error: 'Profile not initialized.', newState: state };
  }

  const currentGoals = normalizeUserGoals(state.character.goals, userId);
  const target = currentGoals.find((g) => g.id === goalId);
  if (!target) {
    return { success: false, error: 'Goal not found.', newState: state };
  }

  const nowIso = new Date().toISOString();
  const activeCount = currentGoals.filter((g) => getGoalStatus(g) === 'active').length;

  const updatedList = currentGoals.map((g) =>
    g.id === goalId
      ? {
          ...g,
          status: 'active' as const,
          isPrimary: activeCount === 0,
          priority: activeCount === 0 ? 1 : activeCount + 1,
          pausedAt: null,
          archivedAt: null,
          updatedAt: nowIso
        }
      : g
  );

  const nextGoals = normalizeUserGoals(updatedList, userId);
  const intermediateState: AppState = {
    ...state,
    character: {
      ...state.character,
      goals: nextGoals
    }
  };

  const reconciled = reconcileGoalsAndQuests(intermediateState, dateStr, userId, {
    reactivateGoalIds: [goalId]
  });
  const resolvedGoal = reconciled.newState.character?.goals?.find((g) => g.id === goalId)!;

  return {
    success: true,
    goal: resolvedGoal,
    reconciliation: reconciled.summary,
    newState: reconciled.newState
  };
}

/**
 * Archives a goal. Withdraws unfinished linked missions from Daily Quests and Focus Command Center,
 * excludes it from future generation, and preserves completed history and earned rewards.
 */
export function archiveUserGoal(
  state: AppState,
  goalId: string,
  userId?: string,
  dateStr?: string
): GoalMutationResult {
  if (!state.character) {
    return { success: false, error: 'Profile not initialized.', newState: state };
  }

  const currentGoals = normalizeUserGoals(state.character.goals, userId);
  const target = currentGoals.find((g) => g.id === goalId);
  if (!target) {
    return { success: false, error: 'Goal not found.', newState: state };
  }

  const nowIso = new Date().toISOString();
  const updatedList = currentGoals.map((g) =>
    g.id === goalId
      ? {
          ...g,
          status: 'archived' as const,
          isPrimary: false,
          pausedAt: null,
          archivedAt: g.archivedAt || nowIso,
          updatedAt: nowIso
        }
      : g
  );

  const nextGoals = normalizeUserGoals(updatedList, userId);
  const intermediateState: AppState = {
    ...state,
    character: {
      ...state.character,
      goals: nextGoals
    }
  };

  const reconciled = reconcileGoalsAndQuests(intermediateState, dateStr, userId);
  const resolvedGoal = reconciled.newState.character?.goals?.find((g) => g.id === goalId)!;

  return {
    success: true,
    goal: resolvedGoal,
    affectedActiveQuestsCount: reconciled.summary.withdrawnQuestsCount,
    reconciliation: reconciled.summary,
    newState: reconciled.newState
  };
}

export function restoreUserGoal(
  state: AppState,
  goalId: string,
  userId?: string,
  dateStr?: string
): GoalMutationResult {
  return resumeUserGoal(state, goalId, userId, dateStr);
}

/**
 * Permanently deletes a goal from the user's goal list while:
 * - Cancelling/withdrawing its unfinished linked missions from Daily Quests and Focus Command Center
 * - Retaining cancelled mission records in history with cancellationReason: 'goal_deleted'
 * - Preserving ALL completed quest history, immutable snapshots, XP, coins, level, stats, and archives
 */
export function deleteUserGoal(
  state: AppState,
  goalId: string,
  userId?: string,
  dateStr?: string
): GoalMutationResult {
  if (!state.character) {
    return { success: false, error: 'Profile not initialized.', newState: state };
  }

  const currentGoals = normalizeUserGoals(state.character.goals, userId);
  const target = currentGoals.find((g) => g.id === goalId);
  if (!target) {
    return { success: false, error: 'Goal not found.', newState: state };
  }

  // Stamp immutable snapshot on any linked quest (completed or unfinished) BEFORE removing goal from list
  const stampedQuests = (state.quests || []).map((q) => {
    const resolvedId = resolveStableQuestGoalId(q, currentGoals);
    if (resolvedId !== target.id) return q;
    return {
      ...q,
      goalId: target.id,
      goalTitleSnapshot: q.goalTitleSnapshot || target.text,
      goalCategorySnapshot: q.goalCategorySnapshot || target.category
    };
  });

  const remaining = currentGoals.filter((g) => g.id !== goalId);
  const nextGoals = normalizeUserGoals(remaining, userId);

  const intermediateState: AppState = {
    ...state,
    character: {
      ...state.character,
      goals: nextGoals
    },
    quests: stampedQuests
  };

  const reconciled = reconcileGoalsAndQuests(intermediateState, dateStr, userId);

  return {
    success: true,
    deletedGoalId: goalId,
    affectedActiveQuestsCount: reconciled.summary.withdrawnQuestsCount,
    reconciliation: reconciled.summary,
    newState: reconciled.newState
  };
}

/**
 * Designates one active goal as the user's Primary Goal without deactivating other goals.
 */
export function setPrimaryUserGoal(
  state: AppState,
  goalId: string,
  userId?: string,
  dateStr?: string
): GoalMutationResult {
  if (!state.character) {
    return { success: false, error: 'Profile not initialized.', newState: state };
  }

  const currentGoals = normalizeUserGoals(state.character.goals, userId);
  const target = currentGoals.find((g) => g.id === goalId);
  if (!target) {
    return { success: false, error: 'Goal not found.', newState: state };
  }
  if (getGoalStatus(target) !== 'active') {
    return {
      success: false,
      error: 'Resume this goal before setting it as your Primary Goal.',
      newState: state
    };
  }

  const nowIso = new Date().toISOString();
  const activeOthers = currentGoals
    .filter((g) => g.id !== goalId && getGoalStatus(g) === 'active')
    .sort((a, b) => a.priority - b.priority)
    .map((g, idx) => ({
      ...g,
      isPrimary: false,
      priority: idx + 2,
      updatedAt: g.isPrimary ? nowIso : g.updatedAt
    }));

  const primaryGoal: UserGoal = {
    ...target,
    isPrimary: true,
    priority: 1,
    updatedAt: nowIso
  };

  const nonActive = currentGoals.filter((g) => getGoalStatus(g) !== 'active');
  const nextGoals = normalizeUserGoals([primaryGoal, ...activeOthers, ...nonActive], userId);

  const intermediateState: AppState = {
    ...state,
    character: {
      ...state.character,
      goals: nextGoals
    }
  };

  const reconciled = reconcileGoalsAndQuests(intermediateState, dateStr, userId);
  const resolvedPrimary = reconciled.newState.character?.goals?.find((g) => g.id === goalId)!;

  return {
    success: true,
    goal: resolvedPrimary,
    reconciliation: reconciled.summary,
    newState: reconciled.newState
  };
}

/**
 * Moves an active goal up or down in priority order cleanly and synchronizes quests.
 */
export function reorderUserGoalPriority(
  state: AppState,
  goalId: string,
  direction: 'up' | 'down',
  userId?: string,
  dateStr?: string
): GoalMutationResult {
  if (!state.character) {
    return { success: false, error: 'Profile not initialized.', newState: state };
  }

  const currentGoals = normalizeUserGoals(state.character.goals, userId);
  const active = currentGoals.filter((g) => getGoalStatus(g) === 'active');
  const nonActive = currentGoals.filter((g) => getGoalStatus(g) !== 'active');

  const index = active.findIndex((g) => g.id === goalId);
  if (index < 0) {
    return { success: false, error: 'Only active goals can be reprioritized.', newState: state };
  }

  const swapIndex = direction === 'up' ? index - 1 : index + 1;
  if (swapIndex < 0 || swapIndex >= active.length) {
    return { success: true, goal: active[index], newState: state };
  }

  const reordered = [...active];
  const [moved] = reordered.splice(index, 1);
  reordered.splice(swapIndex, 0, moved);

  const nowIso = new Date().toISOString();
  const updatedActive = reordered.map((g, idx) => ({
    ...g,
    priority: idx + 1,
    isPrimary: idx === 0,
    updatedAt: g.id === goalId || idx === index || idx === swapIndex ? nowIso : g.updatedAt
  }));

  const nextGoals = normalizeUserGoals([...updatedActive, ...nonActive], userId);
  const intermediateState: AppState = {
    ...state,
    character: {
      ...state.character,
      goals: nextGoals
    }
  };

  const reconciled = reconcileGoalsAndQuests(intermediateState, dateStr, userId);
  const resolvedGoal = reconciled.newState.character?.goals?.find((g) => g.id === goalId)!;

  return {
    success: true,
    goal: resolvedGoal,
    reconciliation: reconciled.summary,
    newState: reconciled.newState
  };
}

/**
 * Safely cancels/dismisses an incomplete quest without ever deleting completed history.
 * Marks it cancelled (`user_dismissed`) so repeated synchronization will never recreate it.
 */
export function dismissIncompleteGoalQuest(
  state: AppState,
  questId: string
): { success: boolean; error?: string; newState: AppState } {
  const target = (state.quests || []).find((q) => q.id === questId);
  if (!target) {
    return { success: false, error: 'Mission not found.', newState: state };
  }
  if (target.completed) {
    return {
      success: false,
      error: 'Completed missions are permanently archived and cannot be removed.',
      newState: state
    };
  }

  const nowIso = new Date().toISOString();
  const nextQuests = state.quests.map((q) =>
    q.id === questId
      ? {
          ...q,
          status: 'cancelled' as const,
          cancelledAt: nowIso,
          cancellationReason: 'user_dismissed' as const,
          isPrimaryGoal: false,
          goalSyncNotice: undefined
        }
      : q
  );

  // Also clear Focus Command Center selection if it pointed to the dismissed quest
  let nextFocusCommand = state.focusCommand;
  if (
    state.focusCommand?.selectedTarget?.source === 'quest' &&
    state.focusCommand.selectedTarget.questId === questId
  ) {
    const sel = state.focusCommand.selectedTarget;
    nextFocusCommand = {
      ...state.focusCommand,
      selectedTarget: null,
      selectionClearedNotice: 'Your selected focus mission was cleared because it was dismissed.',
      selectionUnavailableState: {
        title: sel.title,
        source: sel.source,
        reason: 'deleted',
        category: sel.category,
        questId: sel.questId,
        updatedAt: nowIso
      }
    };
  }

  return {
    success: true,
    newState: {
      ...state,
      quests: nextQuests,
      focusCommand: nextFocusCommand
    }
  };
}

/**
 * Merges newly generated daily quests for `dateStr` while:
 * - Preserving ALL completed quests for today untouched.
 * - Preserving custom user quests (`custom_*`).
 * - Preserving cancelled/withdrawn historical records (never recreating user_dismissed quests).
 * - Excluding unfinished goal-linked quests from inactive goals.
 * - Preventing duplicate quests by ID or `(date, goalId)`.
 */
export function mergeDailyQuestsPreservingProgress(
  existingQuests: Quest[],
  freshlyGenerated: Quest[],
  dateStr: string,
  goals?: UserGoal[] | null
): Quest[] {
  const todayExisting = (existingQuests || []).filter((q) => q.date === dateStr);
  const completedToday = todayExisting.filter((q) => q.completed);
  const cancelledToday = todayExisting.filter((q) => !q.completed && q.status === 'cancelled');
  const customIncomplete = todayExisting.filter(
    (q) => !q.completed && q.status !== 'cancelled' && q.id.startsWith('custom_')
  );

  const seenIds = new Set<string>();
  const seenGoalIds = new Set<string>();
  const merged: Quest[] = [];

  const pushUnique = (q: Quest, blockGoalId: boolean = true) => {
    if (seenIds.has(q.id)) return;
    if (blockGoalId && q.goalId && seenGoalIds.has(q.goalId)) return;
    seenIds.add(q.id);
    if (blockGoalId && q.goalId) seenGoalIds.add(q.goalId);
    merged.push(q);
  };

  // 1. Always preserve completed quests untouched
  completedToday.forEach((q) => pushUnique(q, true));

  // 2. Preserve user_dismissed records so sync does NOT recreate them
  cancelledToday
    .filter((q) => q.cancellationReason === 'user_dismissed')
    .forEach((q) => pushUnique(q, true));

  // 3. Preserve custom user tasks
  customIncomplete.forEach((q) => pushUnique(q, false));

  // 4. Add freshly generated eligible active quests (filtering inactive goal quests if goals provided)
  freshlyGenerated.forEach((q) => {
    if (goals && !isQuestEligibleForActiveDisplay(q, goals, dateStr)) return;
    pushUnique({ ...q, status: 'active' }, true);
  });

  // 5. Retain non-user-dismissed withdrawn records for history if no active/completed quest replaced that ID
  cancelledToday
    .filter((q) => q.cancellationReason !== 'user_dismissed')
    .forEach((q) => {
      if (!seenIds.has(q.id)) {
        seenIds.add(q.id);
        merged.push(q);
      }
    });

  return merged;
}

/**
 * Synchronizes today's active goal quests with the current Goals database cleanly & idempotently.
 */
export function syncTodayActiveGoalQuests(
  state: AppState,
  dateStr: string,
  userId?: string
): AppState {
  return reconcileGoalsAndQuests(state, dateStr, userId).newState;
}

/**
 * Computes real progress metrics associated with a single goal from actual app state.
 */
export function getGoalProgressStats(goal: UserGoal, state: AppState): GoalProgressStats {
  const lowerTitle = goal.text.trim().toLowerCase();
  const allGoals = state.character?.goals || [goal];
  const quests = state.quests || [];
  let openQuestsCount = 0;
  let completedQuestsCount = 0;
  const countedCompletedIds = new Set<string>();

  quests.forEach((q) => {
    const resolvedId = resolveStableQuestGoalId(q, allGoals);
    const belongs =
      resolvedId === goal.id ||
      (q.goalTitleSnapshot && q.goalTitleSnapshot.trim().toLowerCase() === lowerTitle);
    if (!belongs) return;

    if (q.completed) {
      completedQuestsCount += 1;
      countedCompletedIds.add(q.id);
    } else if (isQuestEligibleForActiveDisplay(q, allGoals)) {
      openQuestsCount += 1;
    }
  });

  // Include archived historical completed quests
  const archive = state.lifeHistoryArchive || {};
  Object.values(archive).forEach((day) => {
    (day.completedQuests || []).forEach((aq) => {
      if (countedCompletedIds.has(aq.id)) return;
      const matches =
        aq.goalId === goal.id ||
        (aq.goalTitleSnapshot && aq.goalTitleSnapshot.toLowerCase() === lowerTitle) ||
        (aq.id.includes('goal_') && aq.text.toLowerCase().includes(`"${lowerTitle}"`));
      if (matches) {
        completedQuestsCount += 1;
        countedCompletedIds.add(aq.id);
      }
    });
  });

  // Include Focus Command Center sessions linked to this goal
  const sessions = state.focusCommand?.sessions || [];
  const focusedMinutes = Math.round(
    sessions.reduce((sum, s) => {
      const matchById = s.linkedGoalId === goal.id;
      const matchByTitle =
        s.linkedGoalTitle && s.linkedGoalTitle.trim().toLowerCase() === lowerTitle;
      if (matchById || matchByTitle) {
        return sum + (s.actualFocusedMinutes || 0);
      }
      return sum;
    }, 0)
  );

  const linkedMission = findLinkedMissionForGoal(goal, state.missions || []);

  return {
    openQuestsCount,
    completedQuestsCount,
    focusedMinutes,
    linkedMission
  };
}
