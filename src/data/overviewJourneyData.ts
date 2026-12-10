import {
  AppState,
  Character,
  DayContextMode,
  PersonalJourneyData,
  Quest
} from '../types';
import {
  buildAccomplishmentsTimeline,
  detectReturnAndDayContext,
  normalizePersonalJourney
} from './journeyData';
import {
  computeJourneyFocusSummary,
  getLocalDateStringFromMs,
  shiftDateKey
} from './focusCommandData';
import {
  getEligibleDailyQuests,
  getVisibleCompletedQuests
} from './goalManagementData';
import { getNextProgressionMilestone } from './progressionData';
import { getClampedAchievementProgress } from './achievementsData';
import { getRealActiveDates } from './activeDays';
import { parseQuestDisplay } from '../utils/questDisplay';

export interface JourneyHeroContent {
  headline: string;
  subline: string;
  journeyDay: number;
  totalCompletedMissions: number;
  totalFocusMinutes: number;
  focusHoursLabel: string | null;
  activeDaysCount: number;
  founderLabel: string | null;
}

export type DailyJourneyDayType =
  | 'active'
  | 'quiet'
  | 'rest'
  | 'difficult'
  | 'paused_goals'
  | 'future';

export type DailyTimelineEventType =
  | 'mission'
  | 'focus'
  | 'milestone'
  | 'achievement'
  | 'task'
  | 'log'
  | 'memory'
  | 'reflection';

export interface DailyTimelineEvent {
  id: string;
  type: DailyTimelineEventType;
  typeLabel: string;
  title: string;
  detail?: string;
  /** Formatted local clock time (e.g. "2:45 PM") strictly when a real ISO timestamp exists; null otherwise */
  timeLabel: string | null;
  sortTimestampMs: number | null;
}

export interface DailyJourneyDetail {
  date: string;
  fullDateLabel: string;
  shortDateLabel: string;
  isToday: boolean;
  isFuture: boolean;
  dayType: DailyJourneyDayType;
  dayMode: DayContextMode | null;
  dayNote?: string;
  statusLabel: string;
  statusDescription: string;
  hasActivity: boolean;
  missionsCompleted: number;
  /** Non-null only when total missions assigned for that date are genuinely stored */
  totalMissions: number | null;
  focusMinutes: number;
  completedFocusSessions: number;
  interruptedFocusSessions: number;
  hasFocusRecord: boolean;
  xpEarned: number;
  hasXpRecord: boolean;
  /** Non-null only when date-specific coin earning records exist; never derived from current total balance */
  coinsEarned: number | null;
  milestonesCount: number;
  milestonesList: string[];
  /** Consecutive active-day run ending on this specific date, strictly from real active-date history */
  streakDayCount: number | null;
  streakLabel: string | null;
  timeline: DailyTimelineEvent[];
}

export interface DailyActivityBucket {
  date: string;
  dayLabel: string;
  shortDate: string;
  isToday: boolean;
  isFuture?: boolean;
  dayMode?: DayContextMode;
  xp: number;
  missionsCompleted: number;
  focusMinutes: number;
  hasActivity: boolean;
  intensityPercent: number; // 0..100 visual bar height derived strictly from real daily output
}

export interface JourneyEvidenceSummary {
  totalCompletedMissions: number;
  totalFocusMinutes: number;
  totalFocusHours: number;
  activeDaysTotal: number;
  completedMilestonesCount: number;
  hasAnyHistory: boolean;
  periodDays: 7 | 14;
  activeDaysInPeriod: number;
  missionsInPeriod: number;
  xpInPeriod: number;
  focusMinutesInPeriod: number;
  trendStatus: 'improving' | 'steady' | 'easing' | 'building';
  trendLabel: string;
  buckets: DailyActivityBucket[];
  /** Date-indexed DailyJourneyDetail map derived from the exact same data source as `buckets` */
  detailsByDate: Record<string, DailyJourneyDetail>;
}

export interface AttributeGrowthEntry {
  name: keyof Character['stats'];
  level: number;
  xp: number;
  xpNeeded: number;
  progressPercent: number;
}

export interface CapacityMilestoneSummary {
  level: number;
  rank: string;
  currentXp: number;
  xpNeeded: number;
  xpRemaining: number;
  levelProgressPercent: number;
  nextLevelLabel: string;
  nextMilestoneLabel: string | null;
  recentProgressionNote: string | null;
  attributes: AttributeGrowthEntry[];
  topAttributes: AttributeGrowthEntry[];
}

export interface JourneyMomentItem {
  id: string;
  title: string;
  date: string;
  description: string;
  category: string;
  sourceLabel: string;
  highlighted: boolean;
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
];

function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map((n) => parseInt(n, 10));
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function formatShortHumanDate(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '';
  const dt = parseLocalDate(dateStr);
  return `${MONTH_SHORT[dt.getMonth()]} ${dt.getDate()}`;
}

export function formatFullHumanDate(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '';
  const dt = parseLocalDate(dateStr);
  return `${MONTH_SHORT[dt.getMonth()]} ${dt.getDate()}, ${dt.getFullYear()}`;
}

export function formatFullWeekdayDate(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '';
  const dt = parseLocalDate(dateStr);
  return `${WEEKDAY_LONG[dt.getDay()]}, ${MONTH_LONG[dt.getMonth()]} ${dt.getDate()}, ${dt.getFullYear()}`;
}

export function formatFocusHoursCompact(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  if (safe < 60) return `${safe}m`;
  const hrs = Math.round((safe / 60) * 10) / 10;
  return `${hrs}h`;
}

export function formatFocusDurationDetailed(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  if (safe < 60) return `${safe}m`;
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

/**
 * Extracts a YYYY-MM-DD date key from either a date-only string or an ISO timestamp.
 */
function extractDateKeyFromRecord(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const ms = Date.parse(trimmed);
  if (Number.isFinite(ms)) {
    return getLocalDateStringFromMs(ms);
  }
  const prefix = trimmed.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(prefix) ? prefix : null;
}

/**
 * Formats an ISO timestamp with a genuine clock component into a clean 12-hour local time (e.g. "2:45 PM").
 * Returns null for date-only strings or invalid values so timestamps are never fabricated.
 */
function formatClockTimeFromIso(raw?: string | null): { timeLabel: string | null; sortMs: number | null } {
  if (!raw || typeof raw !== 'string') return { timeLabel: null, sortMs: null };
  const trimmed = raw.trim();
  if (!trimmed.includes('T') && !trimmed.includes(':')) {
    return { timeLabel: null, sortMs: null };
  }
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return { timeLabel: null, sortMs: null };
  const dt = new Date(ms);
  let hours = dt.getHours();
  const minutes = String(dt.getMinutes()).padStart(2, '0');
  const suffix = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return {
    timeLabel: `${hours}:${minutes} ${suffix}`,
    sortMs: ms
  };
}

/**
 * Counts unique completed missions honestly across live quests and lifeHistoryArchive,
 * deduplicating by quest ID so an archived day never double-counts live completed quests.
 */
export function countUniqueCompletedMissions(state: AppState): {
  total: number;
  byDate: Map<string, number>;
  earliestDate: string | null;
} {
  const seenIds = new Set<string>();
  const byDate = new Map<string, number>();
  let earliestDate: string | null = null;

  const registerQuest = (
    q: { id?: string; text?: string; date?: string; completed?: boolean },
    fallbackDate?: string,
    assumeCompleted: boolean = false
  ) => {
    if (!q || (!assumeCompleted && !q.completed)) return;
    const key = q.id || `${fallbackDate || q.date || ''}:${q.text || ''}`;
    if (seenIds.has(key)) return;
    seenIds.add(key);

    const d = (q.date && /^\d{4}-\d{2}-\d{2}$/.test(q.date) ? q.date : fallbackDate) || '';
    if (d) {
      byDate.set(d, (byDate.get(d) || 0) + 1);
      if (!earliestDate || d < earliestDate) {
        earliestDate = d;
      }
    }
  };

  (state.quests || []).forEach((q) => registerQuest(q, undefined, false));
  Object.values(state.lifeHistoryArchive || {}).forEach((arch) => {
    (arch.completedQuests || []).forEach((q) => registerQuest(q, arch.date, true));
  });

  return {
    total: seenIds.size,
    byDate,
    earliestDate
  };
}

/**
 * Collects all unique active calendar dates across real recorded user history.
 * Delegates to the single source of truth in activeDays.ts so Overview, My Journey,
 * Root Network, and Legacy Tree Awakened Days always match identically.
 */
export function collectRealActiveDates(state: AppState): Set<string> {
  return getRealActiveDates(state);
}

/**
 * Counts genuinely achieved milestones across achievements, legacy tree, level history,
 * completed ambitions, and completed mission challenges. Zero fabricated milestones.
 */
export function countGenuineMilestones(state: AppState, journey: PersonalJourneyData): number {
  const unlockedAchievements = (state.achievements || []).filter((a) => a.unlocked).length;
  const legacyUnlocked = (state.legacyTree?.milestones || []).filter((m) => m.unlocked).length;
  const levelMilestones = (journey.levelHistory || []).length;
  const completedAmbitions = journey.identity.longTermAmbitions.filter((a) => a.status === 'completed').length;
  const completedMissionBosses = (state.missions || []).filter((m) => m.bossBattle?.completed).length;
  const weeklyBoss = state.bossBattle?.completed ? 1 : 0;
  const focusMilestones = computeJourneyFocusSummary(
    state.focusCommand?.sessions || [],
    state.focusCommand?.aggregates
  ).milestones.filter(
    (m) => m.achieved
  ).length;

  return (
    unlockedAchievements +
    legacyUnlocked +
    levelMilestones +
    completedAmbitions +
    completedMissionBosses +
    weeklyBoss +
    focusMilestones
  );
}

/**
 * Builds context-aware emotional hero messaging strictly grounded in actual user state.
 * Never displays exaggerated praise that contradicts real performance.
 */
export function computeJourneyHeroContent(
  state: AppState,
  todayStr: string,
  journeyDay: number
): JourneyHeroContent {
  const character = state.character!;
  const pace = detectReturnAndDayContext(state, todayStr);
  const completedInfo = countUniqueCompletedMissions(state);
  const activeDates = collectRealActiveDates(state);
  const focusSummary = computeJourneyFocusSummary(
    state.focusCommand?.sessions || [],
    state.focusCommand?.aggregates
  );
  const totalFocusMinutes = focusSummary.totalFocusedMinutes;

  const todayActive = getEligibleDailyQuests(state.quests || [], character.goals, todayStr);
  const todayCompleted = getVisibleCompletedQuests(state.quests || [], todayStr);
  const totalToday = todayActive.length + todayCompleted.length;
  const completedToday = todayCompleted.length;

  const isFounder = Boolean(
    state.founderClaimed ||
      character.equippedFrame === 'frame_founder' ||
      (character.unlockedFrames || []).includes('frame_founder')
  );

  let headline = "You're becoming someone.";
  let subline = 'Every honest day you record becomes permanent evidence of who you are building.';

  if (pace.todayMode === 'rest') {
    headline = 'Rest is part of a lasting journey.';
    subline = 'Step back without guilt today. Everything you have already built stays intact.';
  } else if (pace.todayMode === 'difficult') {
    headline = 'Showing up on a hard day already counts.';
    subline = 'You do not have to carry everything today. One quiet step—or simply breathing—is enough.';
  } else if (pace.todayMode === 'paused_goals') {
    headline = 'Your pace is yours to adjust.';
    subline = 'Paused commitments wait quietly without penalty until life has room again.';
  } else if (pace.isReturningAfterAbsence) {
    headline = "Everything you've built is still here.";
    subline = 'Time away never erases past effort. Pick up gently with one clear step today.';
  } else if (completedInfo.total === 0 && activeDates.size === 0 && totalFocusMinutes === 0) {
    headline = 'Your journey begins with one kept promise.';
    subline = `Day ${journeyDay}. Your milestones, focus hours, and commitments will gather here as you build.`;
  } else if (totalToday > 0 && completedToday === totalToday) {
    headline = 'You kept your word today.';
    subline = `All ${totalToday} commitment${totalToday === 1 ? '' : 's'} complete. Take a moment to recognize what you followed through on.`;
  } else if (completedToday > 0) {
    headline = 'Every commitment you keep is shaping your future.';
    subline = `${completedToday} of ${totalToday} completed today. Steady follow-through matters more than perfection.`;
  } else if (
    (state.streak?.currentStreak ?? 0) >= 5 ||
    activeDates.size >= 7 ||
    completedInfo.total >= 15
  ) {
    headline = "Look how far you've come. Keep building.";
    subline = `${activeDates.size} active ${activeDates.size === 1 ? 'day' : 'days'} recorded and ${completedInfo.total} completed mission${completedInfo.total === 1 ? '' : 's'} behind you.`;
  } else {
    headline = "You're becoming someone.";
    subline = `${completedInfo.total} completed mission${completedInfo.total === 1 ? '' : 's'} recorded so far. Add one deliberate step today.`;
  }

  return {
    headline,
    subline,
    journeyDay,
    totalCompletedMissions: completedInfo.total,
    totalFocusMinutes,
    focusHoursLabel: totalFocusMinutes > 0 ? formatFocusHoursCompact(totalFocusMinutes) : null,
    activeDaysCount: activeDates.size,
    founderLabel: isFounder ? 'Founder · Cohort 001' : null
  };
}

/**
 * Computes the genuine consecutive active-day streak as of `date`, strictly from real
 * recorded active dates (`activeDates`). Never copies current totals onto past dates.
 */
function computeStreakAsOfDate(
  date: string,
  todayStr: string,
  activeDates: Set<string>,
  state: AppState
): { count: number | null; label: string | null } {
  if (!activeDates.has(date)) {
    return { count: null, label: null };
  }

  let run = 0;
  let cursor = date;
  // Walk backwards consecutively while every prior date is genuinely recorded in activeDates
  for (let i = 0; i < 3660; i++) {
    if (!activeDates.has(cursor)) break;
    run += 1;
    cursor = shiftDateKey(cursor, -1);
  }

  // Only on today (when streak.lastActiveDate matches today) honor existing persisted currentStreak
  if (
    date === todayStr &&
    state.streak?.lastActiveDate === todayStr &&
    typeof state.streak.currentStreak === 'number' &&
    state.streak.currentStreak > run
  ) {
    run = state.streak.currentStreak;
  }

  if (run <= 0) return { count: null, label: null };
  return {
    count: run,
    label: run === 1 ? 'Day 1 streak' : `${run}-day active streak`
  };
}

/**
 * Builds the complete date-specific Daily Journey Record and chronological activity timeline
 * for a single calendar date (`YYYY-MM-DD`).
 *
 * Strictly grounded in date-specific recorded data:
 * - Returns null for future dates (`date > todayStr`) or malformed date strings.
 * - Never fabricates missions, focus sessions, XP, coins, milestones, or timestamps.
 */
export function buildDailyJourneyDetail(
  state: AppState,
  date: string,
  todayStr: string,
  precomputed?: {
    journey: PersonalJourneyData;
    activeDates: Set<string>;
  }
): DailyJourneyDetail | null {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (date > todayStr) return null;

  const journey = precomputed?.journey ?? normalizePersonalJourney(state.personalJourney, state);
  const activeDates = precomputed?.activeDates ?? collectRealActiveDates(state);
  const archive = state.lifeHistoryArchive?.[date];
  const dayContext = journey.dayContexts?.[date];
  const dayMode: DayContextMode | null = dayContext?.mode ?? null;

  // Map coin transactions by referenceId and by date for exact timestamps & genuine date-specific coin totals
  const txTimestampByRefId = new Map<string, string>();
  const coinTxForDate = (state.coinTransactions || []).filter((tx) => {
    const txDate = extractDateKeyFromRecord(tx.timestamp);
    if (txDate !== date) return false;
    if (tx.referenceId && tx.type === 'earn' && !txTimestampByRefId.has(tx.referenceId)) {
      txTimestampByRefId.set(tx.referenceId, tx.timestamp);
    }
    return true;
  });

  // 1. Deduplicated completed missions on `date` (same deduplication logic as chart)
  const completedMissionsForDate: Array<{
    id: string;
    title: string;
    category: string;
    xpReward: number;
    coinReward: number;
    completedAtIso?: string;
  }> = [];
  const seenMissionKeys = new Set<string>();

  const registerCompletedMission = (q: {
    id?: string;
    text: string;
    category: string;
    difficulty: string;
    date?: string;
    xpReward: number;
    coinReward: number;
  }) => {
    const key = q.id || `${date}:${q.text}`;
    if (seenMissionKeys.has(key)) return;
    seenMissionKeys.add(key);

    const parsed = parseQuestDisplay(
      {
        id: q.id || key,
        text: q.text,
        difficulty: (q.difficulty as Quest['difficulty']) || 'medium',
        category: (q.category as Quest['category']) || 'General',
        completed: true,
        date: q.date || date,
        xpReward: Number(q.xpReward) || 0,
        coinReward: Number(q.coinReward) || 0
      },
      completedMissionsForDate.length
    );

    completedMissionsForDate.push({
      id: q.id || key,
      title: parsed.title,
      category: q.category || 'General',
      xpReward: Math.max(0, Number(q.xpReward) || 0),
      coinReward: Math.max(0, Number(q.coinReward) || 0),
      completedAtIso: q.id ? txTimestampByRefId.get(q.id) : undefined
    });
  };

  (state.quests || []).forEach((q) => {
    if (q.completed && q.date === date) {
      registerCompletedMission(q);
    }
  });
  (archive?.completedQuests || []).forEach((aq) => {
    registerCompletedMission({ ...aq, date });
  });

  // Total missions assigned on `date` (only known if live quests exist for that date)
  let totalMissions: number | null = null;
  if (date === todayStr && state.character) {
    const eligibleActive = getEligibleDailyQuests(state.quests || [], state.character.goals, todayStr);
    const visibleCompleted = getVisibleCompletedQuests(state.quests || [], todayStr);
    const totalToday = eligibleActive.length + Math.max(visibleCompleted.length, completedMissionsForDate.length);
    if (totalToday > 0) {
      totalMissions = totalToday;
    }
  } else {
    const liveQuestsOnDate = (state.quests || []).filter(
      (q) => q.date === date && q.status !== 'cancelled'
    );
    if (liveQuestsOnDate.length > 0) {
      const liveIds = new Set(liveQuestsOnDate.map((q) => q.id));
      const extraArchived = completedMissionsForDate.filter((m) => !liveIds.has(m.id)).length;
      totalMissions = liveQuestsOnDate.length + extraArchived;
    }
  }

  // 2. Focus sessions strictly on `date`
  const focusSessionsOnDate = (state.focusCommand?.sessions || []).filter(
    (s) => s.phase === 'focus' && s.date === date && s.actualFocusedSeconds > 0
  );
  const focusSeconds = focusSessionsOnDate.reduce((sum, s) => sum + s.actualFocusedSeconds, 0);
  const focusMinutes = Math.round(focusSeconds / 60);
  const completedFocusSessions = focusSessionsOnDate.filter((s) => s.status === 'completed').length;
  const interruptedFocusSessions = focusSessionsOnDate.filter((s) => s.status === 'interrupted').length;
  const hasFocusRecord = focusSessionsOnDate.length > 0;

  // 3. XP earned strictly on `date` (identical formula to chart bucket)
  const xpFromHistory = Math.max(0, Number(state.xpHistory?.[date]) || 0);
  const xpFromArchive = Math.max(0, Number(archive?.xpEarned) || 0);
  const xpEarned = Math.max(xpFromHistory, xpFromArchive);
  const hasXpRecord = xpEarned > 0;

  // 4. Coins earned strictly on `date` (never derived from current balance)
  let coinsEarned: number | null = null;
  const earnOrReversalTx = coinTxForDate.filter((tx) => tx.type === 'earn' || tx.type === 'reversal');
  if (earnOrReversalTx.length > 0) {
    const netFromTx = earnOrReversalTx.reduce(
      (sum, tx) => sum + (tx.type === 'earn' ? Math.max(0, tx.amount) : -Math.max(0, tx.amount)),
      0
    );
    coinsEarned = Math.max(0, netFromTx);
  } else {
    // Fall back ONLY to explicit date-stamped records from that exact date (quests, focus sessions, opened crates)
    let derivedFromDateRecords = 0;
    let hasExplicitCoinSource = false;

    completedMissionsForDate.forEach((m) => {
      if (m.coinReward > 0) {
        derivedFromDateRecords += m.coinReward;
        hasExplicitCoinSource = true;
      }
    });
    focusSessionsOnDate.forEach((s) => {
      if (s.coinsAwarded > 0) {
        derivedFromDateRecords += s.coinsAwarded;
        hasExplicitCoinSource = true;
      }
    });
    (state.crateHistory || []).forEach((crate) => {
      if (extractDateKeyFromRecord(crate.openedAt) === date && crate.coins > 0) {
        derivedFromDateRecords += crate.coins;
        hasExplicitCoinSource = true;
      }
    });

    if (hasExplicitCoinSource) {
      coinsEarned = derivedFromDateRecords;
    }
  }

  // 5. Chronological timeline + date-matched milestones & achievements
  const timeline: DailyTimelineEvent[] = [];
  const milestonesList: string[] = [];
  const seenMilestoneTitles = new Set<string>();
  const registerMilestoneTitle = (label: string) => {
    const key = label.trim().toLowerCase();
    if (!key || seenMilestoneTitles.has(key)) return;
    seenMilestoneTitles.add(key);
    milestonesList.push(label.trim());
  };

  // Missions completed
  completedMissionsForDate.forEach((m, idx) => {
    const clock = formatClockTimeFromIso(m.completedAtIso);
    const rewardParts: string[] = [];
    if (m.category) rewardParts.push(m.category);
    if (m.xpReward > 0) rewardParts.push(`+${m.xpReward} XP`);
    if (m.coinReward > 0) rewardParts.push(`+${m.coinReward} CR`);
    timeline.push({
      id: `tl_mission_${m.id}_${idx}`,
      type: 'mission',
      typeLabel: 'Mission completed',
      title: m.title,
      detail: rewardParts.length > 0 ? rewardParts.join(' · ') : undefined,
      timeLabel: clock.timeLabel,
      sortTimestampMs: clock.sortMs
    });
  });

  // Focus sessions
  focusSessionsOnDate.forEach((s) => {
    const clock = formatClockTimeFromIso(s.endedAt || s.startedAt);
    const mins = Math.max(1, Math.round(s.actualFocusedSeconds / 60));
    const detailParts = [formatFocusDurationDetailed(mins)];
    if (s.category) detailParts.push(s.category);
    if (s.status === 'interrupted') detailParts.push('Partial session');
    if (s.xpAwarded > 0) detailParts.push(`+${s.xpAwarded} XP`);
    timeline.push({
      id: `tl_focus_${s.id}`,
      type: 'focus',
      typeLabel: 'Focus session',
      title: s.taskTitle || 'Focused Deep Work',
      detail: detailParts.join(' · '),
      timeLabel: clock.timeLabel,
      sortTimestampMs: clock.sortMs
    });
  });

  // Personal tasks completed on `date` (honest record — zero XP/coins)
  (state.dailyPlan?.tasks || []).forEach((task) => {
    if (!task.completed || !task.completedAt) return;
    if (extractDateKeyFromRecord(task.completedAt) !== date) return;
    const clock = formatClockTimeFromIso(task.completedAt);
    timeline.push({
      id: `tl_task_${task.id}`,
      type: 'task',
      typeLabel: 'Personal task',
      title: task.title,
      detail: task.category || undefined,
      timeLabel: clock.timeLabel,
      sortTimestampMs: clock.sortMs
    });
  });

  // Level-up milestones recorded on `date`
  (journey.levelHistory || []).forEach((lv) => {
    if (lv.date !== date) return;
    const clock = formatClockTimeFromIso(lv.recordedAt);
    const label = lv.milestoneTitle
      ? `Level ${lv.levelReached} — ${lv.milestoneTitle}`
      : `Reached Level ${lv.levelReached} (${lv.rank})`;
    registerMilestoneTitle(label);
    timeline.push({
      id: `tl_level_${lv.id}`,
      type: 'milestone',
      typeLabel: 'Milestone unlocked',
      title: label,
      detail: lv.rank,
      timeLabel: clock.timeLabel,
      sortTimestampMs: clock.sortMs
    });
  });

  // Achievements unlocked strictly on `date`
  const seenAchievementKeys = new Set<string>();
  (state.achievements || []).forEach((ach) => {
    if (!ach.unlocked || !ach.unlockedAt) return;
    if (extractDateKeyFromRecord(ach.unlockedAt) !== date) return;
    seenAchievementKeys.add(ach.id.toLowerCase());
    seenAchievementKeys.add(ach.name.toLowerCase());
    registerMilestoneTitle(ach.name);
    const clock = formatClockTimeFromIso(ach.unlockedAt);
    timeline.push({
      id: `tl_ach_${ach.id}`,
      type: 'achievement',
      typeLabel: 'Achievement earned',
      title: ach.name,
      detail: ach.category,
      timeLabel: clock.timeLabel,
      sortTimestampMs: clock.sortMs
    });
  });

  // Archived achievement IDs/names unlocked on `date`
  (archive?.achievementsUnlocked || []).forEach((achRef, idx) => {
    const trimmed = String(achRef || '').trim();
    if (!trimmed) return;
    const matched = (state.achievements || []).find(
      (a) => a.id === trimmed || a.name.toLowerCase() === trimmed.toLowerCase()
    );
    const title = matched ? matched.name : trimmed;
    if (
      seenAchievementKeys.has(title.toLowerCase()) ||
      (matched && seenAchievementKeys.has(matched.id.toLowerCase()))
    ) {
      return;
    }
    seenAchievementKeys.add(title.toLowerCase());
    registerMilestoneTitle(title);
    timeline.push({
      id: `tl_arch_ach_${date}_${idx}`,
      type: 'achievement',
      typeLabel: 'Achievement earned',
      title,
      detail: matched?.category,
      timeLabel: null,
      sortTimestampMs: null
    });
  });

  // Legacy Tree milestones & relics unlocked on `date`
  (state.legacyTree?.milestones || []).forEach((ms) => {
    if (!ms.unlocked || !ms.unlockedAt) return;
    if (extractDateKeyFromRecord(ms.unlockedAt) !== date) return;
    registerMilestoneTitle(ms.title);
    const clock = formatClockTimeFromIso(ms.unlockedAt);
    timeline.push({
      id: `tl_legacy_ms_${ms.id}`,
      type: 'milestone',
      typeLabel: 'Milestone unlocked',
      title: ms.title,
      detail: 'Legacy Tree',
      timeLabel: clock.timeLabel,
      sortTimestampMs: clock.sortMs
    });
  });

  (state.legacyTree?.relics || []).forEach((relic) => {
    if (!relic.unlocked || !relic.unlockedAt) return;
    if (extractDateKeyFromRecord(relic.unlockedAt) !== date) return;
    registerMilestoneTitle(relic.name);
    const clock = formatClockTimeFromIso(relic.unlockedAt);
    timeline.push({
      id: `tl_legacy_relic_${relic.id}`,
      type: 'milestone',
      typeLabel: 'Milestone unlocked',
      title: relic.name,
      detail: 'Legacy Relic',
      timeLabel: clock.timeLabel,
      sortTimestampMs: clock.sortMs
    });
  });

  // Completed long-term ambitions on `date`
  (journey.identity?.longTermAmbitions || []).forEach((amb) => {
    if (amb.status !== 'completed' || !amb.completedAt) return;
    if (extractDateKeyFromRecord(amb.completedAt) !== date) return;
    registerMilestoneTitle(amb.title);
    const clock = formatClockTimeFromIso(amb.completedAt);
    timeline.push({
      id: `tl_amb_${amb.id}`,
      type: 'milestone',
      typeLabel: 'Milestone unlocked',
      title: amb.title,
      detail: 'Long-term ambition completed',
      timeLabel: clock.timeLabel,
      sortTimestampMs: clock.sortMs
    });
  });

  // System fragments discovered on `date`
  (state.systemFragments || []).forEach((frag) => {
    if (!frag.discoveryDate) return;
    if (extractDateKeyFromRecord(frag.discoveryDate) !== date) return;
    registerMilestoneTitle(frag.name);
    const clock = formatClockTimeFromIso(frag.discoveryDate);
    timeline.push({
      id: `tl_frag_${frag.id}`,
      type: 'milestone',
      typeLabel: 'Milestone unlocked',
      title: frag.name,
      detail: `Fragment #${frag.number} · ${frag.rarity}`,
      timeLabel: clock.timeLabel,
      sortTimestampMs: clock.sortMs
    });
  });

  // Date-specific tracker logs (learning, fitness, business, faith)
  (state.learningLogs || []).forEach((log) => {
    if (log.date !== date) return;
    timeline.push({
      id: `tl_learn_${log.id}`,
      type: 'log',
      typeLabel: 'Learning logged',
      title: log.title || 'Study Session',
      detail: log.durationMinutes > 0 ? formatFocusDurationDetailed(log.durationMinutes) : undefined,
      timeLabel: null,
      sortTimestampMs: null
    });
  });

  (state.fitnessLogs || []).forEach((log, idx) => {
    if (log.date !== date) return;
    const parts: string[] = [];
    const totalReps = (log.pushups || 0) + (log.pullups || 0) + (log.squats || 0);
    if (totalReps > 0) parts.push(`${totalReps} reps`);
    if (log.runKm > 0) parts.push(`${log.runKm} km run`);
    if (log.calories > 0) parts.push(`${log.calories} kcal`);
    timeline.push({
      id: `tl_fit_${date}_${idx}`,
      type: 'log',
      typeLabel: 'Training logged',
      title: 'Physical Training Session',
      detail: parts.length > 0 ? parts.join(' · ') : log.notes || undefined,
      timeLabel: null,
      sortTimestampMs: null
    });
  });

  (state.businessLogs || []).forEach((log) => {
    if (log.date !== date) return;
    const parts: string[] = [];
    if (log.deepWorkHours > 0) parts.push(`${log.deepWorkHours}h deep work`);
    if (log.completedTasksCount > 0) parts.push(`${log.completedTasksCount} deliverables`);
    timeline.push({
      id: `tl_biz_${log.id}`,
      type: 'log',
      typeLabel: 'Work logged',
      title: log.projectName || 'Deep Work Log',
      detail: parts.length > 0 ? parts.join(' · ') : undefined,
      timeLabel: null,
      sortTimestampMs: null
    });
  });

  (state.faithLogs || []).forEach((log, idx) => {
    if (log.date !== date) return;
    const prayerCount = Object.values(log.prayers || {}).filter(Boolean).length;
    const parts: string[] = [];
    if (prayerCount > 0) parts.push(`${prayerCount}/5 prayers`);
    if (log.quranPages > 0) parts.push(`${log.quranPages} Quran pages`);
    if (log.dhikrCount > 0) parts.push(`${log.dhikrCount} dhikr`);
    if (parts.length === 0) return;
    timeline.push({
      id: `tl_faith_${date}_${idx}`,
      type: 'log',
      typeLabel: 'Devotion logged',
      title: 'Faith & Devotion Record',
      detail: parts.join(' · '),
      timeLabel: null,
      sortTimestampMs: null
    });
  });

  // Personal accomplishments, milestone memories, and saved reflections on `date`
  (journey.customAccomplishments || []).forEach((acc) => {
    if (acc.date !== date) return;
    const clock = formatClockTimeFromIso(acc.createdAt);
    timeline.push({
      id: `tl_custom_acc_${acc.id}`,
      type: 'milestone',
      typeLabel: 'Personal accomplishment',
      title: acc.title,
      detail: acc.category || undefined,
      timeLabel: clock.timeLabel,
      sortTimestampMs: clock.sortMs
    });
  });

  (journey.memories || []).forEach((mem) => {
    if (mem.date !== date) return;
    if (mem.category === 'milestone') {
      registerMilestoneTitle(mem.title);
    }
    const clock = formatClockTimeFromIso(mem.createdAt);
    timeline.push({
      id: `tl_mem_${mem.id}`,
      type: 'memory',
      typeLabel: mem.category === 'milestone' ? 'Milestone memory' : 'Memory saved',
      title: mem.title,
      detail: mem.lessonLearned || undefined,
      timeLabel: clock.timeLabel,
      sortTimestampMs: clock.sortMs
    });
  });

  (journey.reflections || []).forEach((ref) => {
    if (ref.date !== date) return;
    const clock = formatClockTimeFromIso(ref.savedAt);
    timeline.push({
      id: `tl_ref_${ref.id}`,
      type: 'reflection',
      typeLabel: 'Reflection saved',
      title: ref.title || 'Daily Reflection',
      detail: ref.proudOf || ref.learned || ref.gratefulFor || undefined,
      timeLabel: clock.timeLabel,
      sortTimestampMs: clock.sortMs
    });
  });

  // Sort timeline chronologically: real timestamps ascending first, then date-only entries in stable order
  timeline.sort((a, b) => {
    if (a.sortTimestampMs !== null && b.sortTimestampMs !== null) {
      return a.sortTimestampMs - b.sortTimestampMs;
    }
    if (a.sortTimestampMs !== null) return -1;
    if (b.sortTimestampMs !== null) return 1;
    return 0;
  });

  // Determine qualifying activity strictly matching the chart bucket's criteria
  const hasTrackerLogs =
    (state.learningLogs || []).some((l) => l.date === date) ||
    (state.fitnessLogs || []).some((l) => l.date === date) ||
    (state.businessLogs || []).some((l) => l.date === date) ||
    (state.faithLogs || []).some((l) => l.date === date);

  const hasActivity =
    xpEarned > 0 || completedMissionsForDate.length > 0 || focusMinutes > 0 || hasTrackerLogs;

  // Determine honest day type & status copy
  let dayType: DailyJourneyDayType;
  let statusLabel: string;
  let statusDescription: string;

  if (dayMode === 'rest') {
    dayType = 'rest';
    statusLabel = hasActivity ? 'Rest Day · Light Activity' : 'Rest Day';
    statusDescription = hasActivity
      ? 'Marked as a rest day with light recorded activity.'
      : 'Recorded as a rest day — intentional recovery is part of a lasting rhythm.';
  } else if (dayMode === 'difficult') {
    dayType = 'difficult';
    statusLabel = hasActivity ? 'Difficult Day · Showed Up' : 'Difficult Day';
    statusDescription = hasActivity
      ? 'Marked as a difficult day — every recorded step counts.'
      : 'Marked as a difficult day with no qualifying activity recorded.';
  } else if (dayMode === 'paused_goals') {
    dayType = 'paused_goals';
    statusLabel = hasActivity ? 'Paused Pace · Activity Recorded' : 'Paused Pace';
    statusDescription = hasActivity
      ? 'Goals were paused on this date, with recorded activity logged.'
      : 'Goals were paused on this date — no qualifying activity was recorded.';
  } else if (hasActivity) {
    dayType = 'active';
    statusLabel = 'Active Day';
    statusDescription = 'Qualifying progress recorded on this date.';
  } else {
    dayType = 'quiet';
    statusLabel = 'Quiet Day';
    statusDescription = 'No qualifying activity was recorded on this date.';
  }

  const streakInfo = computeStreakAsOfDate(date, todayStr, activeDates, state);

  return {
    date,
    fullDateLabel: formatFullWeekdayDate(date),
    shortDateLabel: formatShortHumanDate(date),
    isToday: date === todayStr,
    isFuture: false,
    dayType,
    dayMode,
    dayNote: dayContext?.note,
    statusLabel,
    statusDescription,
    hasActivity,
    missionsCompleted: completedMissionsForDate.length,
    totalMissions,
    focusMinutes,
    completedFocusSessions,
    interruptedFocusSessions,
    hasFocusRecord,
    xpEarned,
    hasXpRecord,
    coinsEarned,
    milestonesCount: milestonesList.length,
    milestonesList,
    streakDayCount: streakInfo.count,
    streakLabel: streakInfo.label,
    timeline
  };
}

/**
 * Computes real historical evidence and a 7-day or 14-day daily activity visualization
 * strictly from recorded app data. Never fabricates data for days without records.
 * Both chart buckets and `detailsByDate` are derived from the exact same underlying records.
 */
export function computeJourneyEvidence(
  state: AppState,
  todayStr: string,
  periodDays: 7 | 14 = 7
): JourneyEvidenceSummary {
  const journey = normalizePersonalJourney(state.personalJourney, state);
  const completedInfo = countUniqueCompletedMissions(state);
  const activeDates = collectRealActiveDates(state);
  const focusSessions = state.focusCommand?.sessions || [];
  const focusSummary = computeJourneyFocusSummary(focusSessions, state.focusCommand?.aggregates);
  const completedMilestonesCount = countGenuineMilestones(state, journey);

  // Aggregate focus minutes by local YYYY-MM-DD (used for prior-window trend comparison too)
  const focusSecondsByDate = new Map<string, number>();
  focusSessions.forEach((s) => {
    if (s.phase === 'focus' && s.actualFocusedSeconds > 0 && s.date) {
      focusSecondsByDate.set(s.date, (focusSecondsByDate.get(s.date) || 0) + s.actualFocusedSeconds);
    }
  });

  // Aggregate log presence by date so logged study/workouts/faith/business show up honestly even if XP=0
  const logsByDate = new Map<string, number>();
  const bumpLog = (d?: string) => {
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
      logsByDate.set(d, (logsByDate.get(d) || 0) + 1);
    }
  };
  (state.learningLogs || []).forEach((l) => bumpLog(l.date));
  (state.fitnessLogs || []).forEach((l) => bumpLog(l.date));
  (state.businessLogs || []).forEach((l) => bumpLog(l.date));
  (state.faithLogs || []).forEach((l) => bumpLog(l.date));

  const detailsByDate: Record<string, DailyJourneyDetail> = {};
  const rawBuckets: Array<{
    date: string;
    dayLabel: string;
    shortDate: string;
    isToday: boolean;
    isFuture: boolean;
    dayMode?: DayContextMode;
    xp: number;
    missionsCompleted: number;
    focusMinutes: number;
    hasActivity: boolean;
    rawScore: number;
  }> = [];

  for (let offset = -(periodDays - 1); offset <= 0; offset++) {
    const date = shiftDateKey(todayStr, offset);
    const dt = parseLocalDate(date);
    const detail = buildDailyJourneyDetail(state, date, todayStr, {
      journey,
      activeDates
    });

    const xp = detail ? detail.xpEarned : 0;
    const missionsCompleted = detail ? detail.missionsCompleted : 0;
    const focusMinutes = detail ? detail.focusMinutes : 0;
    const logCount = logsByDate.get(date) || 0;
    const hasActivity = detail ? detail.hasActivity : false;
    const rawScore = hasActivity ? Math.max(15, xp + missionsCompleted * 25 + focusMinutes * 2 + logCount * 15) : 0;

    if (detail) {
      detailsByDate[date] = detail;
    }

    rawBuckets.push({
      date,
      dayLabel: WEEKDAY_SHORT[dt.getDay()],
      shortDate: formatShortHumanDate(date),
      isToday: date === todayStr,
      isFuture: date > todayStr,
      dayMode: detail?.dayMode ?? undefined,
      xp,
      missionsCompleted,
      focusMinutes,
      hasActivity,
      rawScore
    });
  }

  const maxScore = rawBuckets.reduce((m, b) => Math.max(m, b.rawScore), 0);
  const buckets: DailyActivityBucket[] = rawBuckets.map((b) => ({
    date: b.date,
    dayLabel: b.dayLabel,
    shortDate: b.shortDate,
    isToday: b.isToday,
    isFuture: b.isFuture,
    dayMode: b.dayMode,
    xp: b.xp,
    missionsCompleted: b.missionsCompleted,
    focusMinutes: b.focusMinutes,
    hasActivity: b.hasActivity,
    intensityPercent:
      !b.hasActivity || maxScore === 0
        ? 0
        : Math.max(18, Math.min(100, Math.round((b.rawScore / maxScore) * 100)))
  }));

  const activeDaysInPeriod = buckets.filter((b) => b.hasActivity).length;
  const missionsInPeriod = buckets.reduce((sum, b) => sum + b.missionsCompleted, 0);
  const xpInPeriod = buckets.reduce((sum, b) => sum + b.xp, 0);
  const focusMinutesInPeriod = buckets.reduce((sum, b) => sum + b.focusMinutes, 0);

  // Compare current window against immediately preceding window of equal length (strictly from real data)
  let prevActiveDays = 0;
  let prevScoreSum = 0;
  const currScoreSum = rawBuckets.reduce((sum, b) => sum + b.rawScore, 0);

  for (let offset = -(periodDays * 2 - 1); offset <= -periodDays; offset++) {
    const d = shiftDateKey(todayStr, offset);
    const xp = Math.max(
      Math.max(0, Number(state.xpHistory?.[d]) || 0),
      Math.max(0, Number(state.lifeHistoryArchive?.[d]?.xpEarned) || 0)
    );
    const missions = completedInfo.byDate.get(d) || 0;
    const focusMins = Math.round((focusSecondsByDate.get(d) || 0) / 60);
    const logs = logsByDate.get(d) || 0;
    if (xp > 0 || missions > 0 || focusMins > 0 || logs > 0) {
      prevActiveDays += 1;
      prevScoreSum += Math.max(15, xp + missions * 25 + focusMins * 2 + logs * 15);
    }
  }

  let trendStatus: JourneyEvidenceSummary['trendStatus'] = 'building';
  let trendLabel =
    activeDaysInPeriod > 0
      ? `${activeDaysInPeriod} of ${periodDays} days active`
      : 'Ready for your first recorded day';

  if (prevActiveDays > 0 && activeDaysInPeriod > 0) {
    if (activeDaysInPeriod > prevActiveDays || currScoreSum >= prevScoreSum * 1.15) {
      trendStatus = 'improving';
      trendLabel = `Up from ${prevActiveDays} active ${prevActiveDays === 1 ? 'day' : 'days'} prior`;
    } else if (activeDaysInPeriod === prevActiveDays || currScoreSum >= prevScoreSum * 0.85) {
      trendStatus = 'steady';
      trendLabel = `Steady rhythm (${activeDaysInPeriod} active days)`;
    } else {
      trendStatus = 'easing';
      trendLabel = `Lighter pace (${activeDaysInPeriod} active days)`;
    }
  }

  const hasAnyHistory =
    completedInfo.total > 0 ||
    activeDates.size > 0 ||
    focusSummary.totalFocusedMinutes > 0 ||
    completedMilestonesCount > 0;

  return {
    totalCompletedMissions: completedInfo.total,
    totalFocusMinutes: focusSummary.totalFocusedMinutes,
    totalFocusHours: focusSummary.totalFocusedHours,
    activeDaysTotal: activeDates.size,
    completedMilestonesCount,
    hasAnyHistory,
    periodDays,
    activeDaysInPeriod,
    missionsInPeriod,
    xpInPeriod,
    focusMinutesInPeriod,
    trendStatus,
    trendLabel,
    buckets,
    detailsByDate
  };
}

/**
 * Computes Capacity & Growth details strictly from existing character XP, level,
 * attributes, progression milestones, and achievement progress.
 */
export function computeCapacityAndMilestones(state: AppState): CapacityMilestoneSummary {
  const character = state.character!;
  const journey = normalizePersonalJourney(state.personalJourney, state);
  const currentXp = Math.max(0, character.xp ?? 0);
  const xpNeeded = Math.max(1, character.xpNeeded ?? 500);
  const xpRemaining = Math.max(0, xpNeeded - currentXp);
  const levelProgressPercent = Math.min(100, Math.round((currentXp / xpNeeded) * 100));

  const nextMajor = getNextProgressionMilestone(character.level);

  // Find closest genuinely tracked locked achievement with non-zero progress (or smallest goal)
  const lockedWithProgress = (state.achievements || [])
    .filter((a) => !a.unlocked && a.progressGoal > 0)
    .map((a) => {
      const clamped = getClampedAchievementProgress(a);
      return {
        ach: a,
        clamped,
        ratio: clamped.displayCurrent / clamped.goal,
        remaining: clamped.remaining
      };
    })
    .sort((a, b) => b.ratio - a.ratio || a.remaining - b.remaining);

  let nextMilestoneLabel: string | null = null;
  if (lockedWithProgress.length > 0 && lockedWithProgress[0].clamped.displayCurrent > 0) {
    const top = lockedWithProgress[0];
    nextMilestoneLabel = `Next achievement: ${top.ach.name} (${top.clamped.displayCurrent}/${top.clamped.goal})`;
  } else if (nextMajor) {
    const levelsAway = nextMajor.level - character.level;
    nextMilestoneLabel = `Next rank milestone: Level ${nextMajor.level} — ${nextMajor.title} (${levelsAway} ${levelsAway === 1 ? 'level' : 'levels'} away)`;
  }

  const attributes: AttributeGrowthEntry[] = (
    Object.keys(character.stats) as Array<keyof Character['stats']>
  )
    .map((name) => {
      const stat = character.stats[name];
      const safeNeeded = Math.max(1, stat.xpNeeded || 150);
      return {
        name,
        level: stat.level,
        xp: stat.xp,
        xpNeeded: safeNeeded,
        progressPercent: Math.min(100, Math.round((stat.xp / safeNeeded) * 100))
      };
    })
    .sort((a, b) => b.level - a.level || b.progressPercent - a.progressPercent || a.name.localeCompare(b.name));

  // Recent genuine progression note (level history or latest active XP date)
  let recentProgressionNote: string | null = null;
  const latestLevelUp = (journey.levelHistory || [])[0];
  if (latestLevelUp) {
    recentProgressionNote = `Reached Level ${latestLevelUp.levelReached} (${latestLevelUp.rank}) on ${formatShortHumanDate(latestLevelUp.date)}`;
  } else {
    const xpDates = Object.keys(state.xpHistory || {})
      .filter((d) => (state.xpHistory[d] || 0) > 0)
      .sort();
    if (xpDates.length > 0) {
      const latestDate = xpDates[xpDates.length - 1];
      recentProgressionNote = `+${state.xpHistory[latestDate].toLocaleString()} XP recorded on ${formatShortHumanDate(latestDate)}`;
    }
  }

  return {
    level: character.level,
    rank: character.rank,
    currentXp,
    xpNeeded,
    xpRemaining,
    levelProgressPercent,
    nextLevelLabel: `Next level (Lv. ${character.level + 1}): ${xpRemaining.toLocaleString()} XP remaining`,
    nextMilestoneLabel,
    recentProgressionNote,
    attributes,
    topAttributes: attributes.slice(0, 6)
  };
}

/**
 * Surfaces genuinely achieved Journey Moments ("Moments That Matter") strictly from
 * real history: achievements, level milestones, first completed mission, focus milestones,
 * completed goals/ambitions, consistency records, and saved memories.
 * Never fabricates historical milestones and never grants rewards.
 */
export function buildJourneyMoments(state: AppState): JourneyMomentItem[] {
  const journey = normalizePersonalJourney(state.personalJourney, state);
  const completedInfo = countUniqueCompletedMissions(state);
  const moments: JourneyMomentItem[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (item: JourneyMomentItem) => {
    const dedupeKey = `${item.id}::${item.title.toLowerCase()}`;
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);
    moments.push(item);
  };

  // 1. Saved meaningful personal memories (victories, proud, perseverance, milestones)
  journey.memories
    .filter((m) => m.category === 'victory' || m.category === 'proud' || m.category === 'milestone' || m.category === 'perseverance')
    .slice(0, 3)
    .forEach((mem) => {
      pushUnique({
        id: `moment_mem_${mem.id}`,
        title: mem.title,
        date: mem.date,
        description: mem.lessonLearned || mem.content,
        category: 'Personal Moment',
        sourceLabel: 'Saved Memory',
        highlighted: Boolean(mem.pinnedToLegacy)
      });
    });

  // 2. Real accomplishments timeline (achievements, level milestones, completed ambitions, focus milestones, legacy milestones, custom entries)
  const timeline = buildAccomplishmentsTimeline(state);
  timeline
    .filter((item) => item.sourceLabel !== 'Recorded Day') // Keep Moments focused on true milestones, not routine days
    .forEach((item) => {
      pushUnique({
        id: item.id,
        title: item.title,
        date: item.date,
        description: item.detail,
        category: item.category,
        sourceLabel: item.sourceLabel,
        highlighted: item.highlighted
      });
    });

  // 3. First completed mission milestone (only when a real completed quest exists)
  if (completedInfo.total >= 1) {
    pushUnique({
      id: 'moment_first_mission',
      title: 'First Completed Mission',
      date: completedInfo.earliestDate || state.character?.createdAt || '',
      description: `Kept your first recorded commitment (${completedInfo.total} total completed to date).`,
      category: 'Commitment',
      sourceLabel: 'Journey Marker',
      highlighted: completedInfo.total === 1
    });
  }

  // 4. Genuine consistency milestone (7+ day streak record if not already covered by streak_7 achievement)
  const peakStreak = state.streak?.longestStreak ?? 0;
  const hasStreak7Ach = (state.achievements || []).some((a) => a.id === 'streak_7' && a.unlocked);
  if (peakStreak >= 7 && !hasStreak7Ach) {
    pushUnique({
      id: 'moment_streak_7',
      title: `${peakStreak}-Day Consistency Record`,
      date: state.streak?.lastActiveDate || '',
      description: `Maintained ${peakStreak} consecutive days of recorded follow-through.`,
      category: 'Consistency',
      sourceLabel: 'Personal Record',
      highlighted: true
    });
  }

  return moments.sort((a, b) => {
    if (a.highlighted !== b.highlighted) return a.highlighted ? -1 : 1;
    return (b.date || '').localeCompare(a.date || '');
  });
}

/**
 * Prioritizes today's eligible commitments cleanly:
 * Incomplete primary-goal & high-priority commitments first, then remaining incomplete,
 * then today's completed commitments so the user sees both progress made and next focus.
 */
export function getPrioritizedTodayCommitments(
  quests: Quest[],
  character: Character,
  todayStr: string,
  limit: number = 5
): {
  featured: Quest[];
  activeCount: number;
  completedCount: number;
  totalCount: number;
  completionPercent: number;
} {
  const active = getEligibleDailyQuests(quests, character.goals, todayStr);
  const completed = getVisibleCompletedQuests(quests, todayStr);

  const sortedActive = [...active].sort((a, b) => {
    if (Boolean(a.isPrimaryGoal) !== Boolean(b.isPrimaryGoal)) {
      return a.isPrimaryGoal ? -1 : 1;
    }
    const pa = typeof a.goalPrioritySnapshot === 'number' ? a.goalPrioritySnapshot : 999;
    const pb = typeof b.goalPrioritySnapshot === 'number' ? b.goalPrioritySnapshot : 999;
    if (pa !== pb) return pa - pb;
    return 0;
  });

  // Show up to (limit - 1) active + at least 1 completed if available so completed progress is visibly honored
  let featured: Quest[];
  if (sortedActive.length === 0) {
    featured = completed.slice(0, limit);
  } else if (completed.length > 0 && sortedActive.length >= limit) {
    featured = [...sortedActive.slice(0, limit - 1), completed[0]];
  } else {
    featured = [...sortedActive, ...completed].slice(0, limit);
  }

  const totalCount = active.length + completed.length;
  const completionPercent = totalCount > 0 ? Math.round((completed.length / totalCount) * 100) : 0;

  return {
    featured,
    activeCount: active.length,
    completedCount: completed.length,
    totalCount,
    completionPercent
  };
}

/**
 * Contextual guidance for Daily Pace controls — communicates that rest and difficult days
 * are legitimate parts of a sustainable journey without guilt.
 */
export const PACE_MODE_DESCRIPTIONS: Record<
  DayContextMode,
  { label: string; shortHint: string; explanation: string }
> = {
  active: {
    label: 'Focused',
    shortHint: 'Steady execution',
    explanation: 'Full commitment rhythm — move deliberately through today’s priorities.'
  },
  rest: {
    label: 'Rest Day',
    shortHint: 'Intentional recovery',
    explanation: 'Rest protects longevity. Step back without guilt — your progress stays intact.'
  },
  difficult: {
    label: 'Difficult Day',
    shortHint: 'Gentle minimum',
    explanation: 'Hard days are part of a real journey. One small step or quiet check-in is enough.'
  },
  paused_goals: {
    label: 'Paused',
    shortHint: 'Temporarily on hold',
    explanation: 'Commitments wait quietly without penalty while you tend to life.'
  }
};
