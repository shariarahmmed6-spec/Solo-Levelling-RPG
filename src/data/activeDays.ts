import { AppState } from '../types';
import { getLocalDateStringFromMs, shiftDateKey } from './focusCommandData';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Normalizes either a YYYY-MM-DD date key or an ISO timestamp into a local YYYY-MM-DD date key.
 */
export function extractValidDateKey(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (ISO_DATE_RE.test(trimmed)) return trimmed;
  const parsedMs = Date.parse(trimmed);
  if (Number.isFinite(parsedMs)) {
    return getLocalDateStringFromMs(parsedMs);
  }
  const prefix = trimmed.slice(0, 10);
  return ISO_DATE_RE.test(prefix) ? prefix : null;
}

/**
 * SINGLE SOURCE OF TRUTH FOR ACTIVE DAYS across ARISE.
 *
 * Returns the set of distinct calendar days (YYYY-MM-DD) where the user recorded
 * at least one real, non-undone completed action:
 *  - Completed Daily Quest (not undone, not cancelled)
 *  - Completed Personal Task in Today's Plan (not undone)
 *  - Verified Focus Command session (phase === 'focus' && actualFocusedSeconds > 0)
 *  - Positive XP history entry (strictly > 0; zeroed/reverted days are excluded)
 *  - Archived day with verified completed activity (never empty rollover days)
 *  - Completed Fitness, Learning, Business, or Faith tracker log
 *  - Explicit daily reflection or check-in with real user content
 */
export function getRealActiveDates(state: AppState): Set<string> {
  const dates = new Set<string>();

  // 1. Positive XP history (strictly > 0 so undone/zeroed days never count)
  Object.entries(state.xpHistory || {}).forEach(([dateKey, xp]) => {
    if (ISO_DATE_RE.test(dateKey) && Number(xp) > 0) {
      dates.add(dateKey);
    }
  });

  // 2. Completed, non-cancelled live Daily Quests
  (state.quests || []).forEach((q) => {
    if (q.completed && q.status !== 'cancelled') {
      const key = extractValidDateKey(q.date);
      if (key) dates.add(key);
    }
  });

  // 3. Completed Personal Tasks (Today's Plan)
  (state.dailyPlan?.tasks || []).forEach((task) => {
    if (!task || !task.completed) return;
    const key = extractValidDateKey(task.completedAt) || extractValidDateKey(task.scheduledDate);
    if (key) dates.add(key);
  });

  // 4. Verified archived daily records (strictly require real activity, never empty rollovers)
  Object.values(state.lifeHistoryArchive || {}).forEach((arch) => {
    const key = extractValidDateKey(arch?.date);
    if (!key) return;
    const hasRealActivity =
      (arch.completedQuests?.length || 0) > 0 ||
      (Number(arch.xpEarned) || 0) > 0 ||
      (Number(arch.studyHours) || 0) > 0 ||
      Boolean(arch.workout) ||
      Boolean(arch.prayerCompleted) ||
      Boolean(arch.reflection && arch.reflection.trim().length > 0);
    if (hasRealActivity) {
      dates.add(key);
    }
  });

  // 5. Verified Focus Command sessions
  (state.focusCommand?.sessions || []).forEach((session) => {
    if (session.phase === 'focus' && Number(session.actualFocusedSeconds) > 0) {
      const key = extractValidDateKey(session.date) || extractValidDateKey(session.endedAt);
      if (key) dates.add(key);
    }
  });

  // 6. Tracker logs (Learning, Fitness, Business, Faith)
  (state.learningLogs || []).forEach((l) => {
    const key = extractValidDateKey(l.date);
    if (key) dates.add(key);
  });
  (state.fitnessLogs || []).forEach((l) => {
    const key = extractValidDateKey(l.date);
    if (key) dates.add(key);
  });
  (state.businessLogs || []).forEach((l) => {
    const key = extractValidDateKey(l.date);
    if (key) dates.add(key);
  });
  (state.faithLogs || []).forEach((l) => {
    const key = extractValidDateKey(l.date);
    if (key) dates.add(key);
  });

  // 7. Explicit daily reflections & check-ins with user-authored content
  (state.personalJourney?.reflections || []).forEach((ref) => {
    const key = extractValidDateKey(ref?.date);
    if (!key) return;
    const hasContent = Boolean(
      ref.gratefulFor?.trim() ||
        ref.proudOf?.trim() ||
        ref.learned?.trim() ||
        ref.whatWasDifficult?.trim() ||
        ref.whyStarted?.trim() ||
        ref.wantToRemember?.trim() ||
        ref.wantToImprove?.trim() ||
        ref.tomorrowIntention?.trim()
    );
    if (hasContent) dates.add(key);
  });

  Object.entries(state.lifeReflections || {}).forEach(([dateKey, text]) => {
    if (ISO_DATE_RE.test(dateKey) && typeof text === 'string' && text.trim().length > 0) {
      dates.add(dateKey);
    }
  });

  return dates;
}

/**
 * Returns sorted ascending unique active calendar days (YYYY-MM-DD).
 * Never fabricates a dummy date for brand-new users with zero activity.
 */
export function getSortedActiveDays(state: AppState): string[] {
  return Array.from(getRealActiveDates(state)).sort();
}

/**
 * Returns the exact count of distinct calendar days with real completed activity.
 */
export function getActiveDaysCount(state: AppState): number {
  return getRealActiveDates(state).size;
}

/**
 * Computes the longest consecutive active-day run directly from sorted active calendar days.
 */
export function getLongestActiveDayStreak(sortedActiveDays: string[]): number {
  if (!sortedActiveDays.length) return 0;
  let longest = 1;
  let current = 1;

  for (let i = 1; i < sortedActiveDays.length; i++) {
    const expectedNext = shiftDateKey(sortedActiveDays[i - 1], 1);
    if (sortedActiveDays[i] === expectedNext) {
      current += 1;
      if (current > longest) longest = current;
    } else if (sortedActiveDays[i] !== sortedActiveDays[i - 1]) {
      current = 1;
    }
  }

  return longest;
}

/**
 * Computes the current consecutive active-day streak as of today (or yesterday if today not yet logged).
 */
export function getCurrentActiveDayStreak(
  sortedActiveDays: string[],
  todayStr: string = getLocalDateStringFromMs(Date.now())
): number {
  if (!sortedActiveDays.length) return 0;
  const set = new Set(sortedActiveDays);
  let cursor = set.has(todayStr) ? todayStr : shiftDateKey(todayStr, -1);
  if (!set.has(cursor)) return 0;

  let run = 0;
  for (let i = 0; i < 3660; i++) {
    if (!set.has(cursor)) break;
    run += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return run;
}

/**
 * Computes Tree Age: elapsed calendar days since account/onboarding start.
 * Strictly separate from Awakened Days (active days with completed actions).
 */
export function getTreeAgeDays(
  state: AppState,
  nowMs: number = Date.now()
): number {
  const todayKey = getLocalDateStringFromMs(nowMs);
  const createdKey = extractValidDateKey(state.character?.createdAt);
  const activeDays = getSortedActiveDays(state);
  const earliestKey =
    createdKey && activeDays.length > 0
      ? createdKey < activeDays[0]
        ? createdKey
        : activeDays[0]
      : createdKey || activeDays[0] || todayKey;

  const [sy, sm, sd] = earliestKey.split('-').map((n) => parseInt(n, 10));
  const [ty, tm, td] = todayKey.split('-').map((n) => parseInt(n, 10));
  if (!sy || !sm || !sd || !ty || !tm || !td) return 1;

  const startUtc = Date.UTC(sy, sm - 1, sd);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const diffDays = Math.floor((todayUtc - startUtc) / (1000 * 60 * 60 * 24));
  if (!Number.isFinite(diffDays) || diffDays < 0) return 1;
  return diffDays + 1;
}
