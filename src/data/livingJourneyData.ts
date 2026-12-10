import {
  Achievement,
  AppState,
  Character,
  PersonalJourneyData
} from '../types';
import {
  buildAccomplishmentsTimeline,
  computeGrowthComparisons,
  detectReturnAndDayContext,
  normalizePersonalJourney
} from './journeyData';
import {
  collectRealActiveDates,
  countGenuineMilestones,
  countUniqueCompletedMissions,
  formatFullHumanDate,
  formatShortHumanDate
} from './overviewJourneyData';
import { computeJourneyFocusSummary } from './focusCommandData';
import {
  calculateXpNeeded,
  getNextProgressionMilestone,
  PROGRESSION_MILESTONES
} from './progressionData';
import { getActiveUserGoals, getPrimaryUserGoal } from './goalManagementData';
import { calculateMissionDay } from '../utils/missionDay';

export type JourneyMapNodeKind =
  | 'origin'
  | 'major_milestone'
  | 'progress_event'
  | 'present'
  | 'future_horizon';

export interface JourneyMapNode {
  id: string;
  kind: JourneyMapNodeKind;
  date: string; // YYYY-MM-DD or '' for undated / future horizon
  dateLabel: string;
  title: string;
  description: string;
  category: string;
  recordLabel: string;
  highlighted?: boolean;
  timelineHighlightId?: string;
  customAccomplishmentId?: string;
  achievementId?: string;
  isFuture?: boolean;
  progressHint?: string;
}

export interface LivingJourneyHeroData {
  journeyDay: number;
  chapterLabel: string;
  personalStatement: string;
  supportingContext: string;
  futureSelfTitle: string | null;
  level: number;
  rank: string;
  levelProgressPercent: number;
  xpCurrent: number;
  xpNeeded: number;
  nextMilestoneTitle: string | null;
  nextMilestoneLevel: number | null;
  activeDaysCount: number;
  completedMissionsCount: number;
  unlockedAchievementsCount: number;
  preservedMomentsCount: number;
  focusHours: number;
}

export interface GrowthPortraitDimension {
  id: string;
  title: string;
  subtitle: string;
  hasHistoricalData: boolean;
  startingState: string;
  currentState: string;
  progressRatio: number; // 0..100 grounded strictly in real attribute/history data
  statLevel?: number;
  evidenceSummary: string;
  trendPoints: { label: string; value: number }[];
  actionLabel: string;
  actionTab: string;
}

export type AchievementImportance = 'signature' | 'notable' | 'foundational';

export interface AchievementShowcaseItem {
  achievement: Achievement;
  importance: AchievementImportance;
  importanceLabel: string;
  dateEarnedLabel: string | null;
  highlightKey: string;
  highlighted: boolean;
  progressPercent: number;
  rewardSummary: string | null;
}

export interface IdentityProgressBridge {
  activeDaysCount: number;
  completedMissionsCount: number;
  focusHours: number;
  unlockedAchievementsCount: number;
  reflectionsCount: number;
  topStrengths: { name: keyof Character['stats']; level: number }[];
  primaryGoalTitle: string | null;
  activeGoalsCount: number;
}

export interface ReflectionPromptOption {
  id: string;
  question: string;
  field: 'proudOf' | 'whatWasDifficult' | 'learned' | 'whyStarted' | 'wantToRemember' | 'wantToImprove';
  shortTag: string;
}

export const REFLECTION_PROMPTS: ReflectionPromptOption[] = [
  {
    id: 'prompt_past_self',
    question: 'What is one thing you did today that your past self would be proud of?',
    field: 'proudOf',
    shortTag: 'Proud Of'
  },
  {
    id: 'prompt_difficult',
    question: 'What was difficult, but you did it anyway?',
    field: 'whatWasDifficult',
    shortTag: 'Endurance'
  },
  {
    id: 'prompt_learned',
    question: 'What did you learn about yourself this week?',
    field: 'learned',
    shortTag: 'Self-Knowledge'
  },
  {
    id: 'prompt_why_matters',
    question: 'Why does your journey still matter to you?',
    field: 'whyStarted',
    shortTag: 'Purpose'
  },
  {
    id: 'prompt_remember',
    question: 'What moment or quiet shift from this season do you want to remember?',
    field: 'wantToRemember',
    shortTag: 'Memory'
  },
  {
    id: 'prompt_improve',
    question: 'What is one honest adjustment you want to carry into the days ahead?',
    field: 'wantToImprove',
    shortTag: 'Direction'
  }
];

function deriveJourneyChapter(level: number, activeDays: number): string {
  if (level >= 50 || activeDays >= 180) return 'Chapter IV · Enduring Legacy';
  if (level >= 20 || activeDays >= 60) return 'Chapter III · Sustained Craft';
  if (level >= 5 || activeDays >= 14) return 'Chapter II · Building Rhythm';
  return 'Chapter I · First Footsteps';
}

/**
 * Computes the editorial Journey Hero strictly from genuine user records.
 * Never fabricates statistics or generic hype.
 */
export function computeLivingJourneyHero(
  state: AppState,
  todayStr: string
): LivingJourneyHeroData {
  const character = state.character;
  const journey = normalizePersonalJourney(state.personalJourney, state);
  const pace = detectReturnAndDayContext(state, todayStr);
  const activeDates = collectRealActiveDates(state);
  const completedMissions = countUniqueCompletedMissions(state);
  const focusSummary = computeJourneyFocusSummary(
    state.focusCommand?.sessions || [],
    state.focusCommand?.aggregates
  );
  const unlockedAchievementsCount = (state.achievements || []).filter((a) => a.unlocked).length;
  const preservedMomentsCount = journey.memories.length + journey.reflections.length;

  const level = character?.level ?? 1;
  const rank = character?.rank ?? 'Rank E';
  const xpCurrent = Math.max(0, character?.xp ?? 0);
  const xpNeeded = Math.max(1, character?.xpNeeded ?? calculateXpNeeded(level));
  const levelProgressPercent = Math.min(100, Math.round((xpCurrent / xpNeeded) * 100));
  const nextMilestone = getNextProgressionMilestone(level);
  const journeyDay = calculateMissionDay(character?.createdAt || todayStr);

  const chapterLabel = deriveJourneyChapter(level, activeDates.size);
  const futureSelfTitle = journey.identity.futureSelfTitle?.trim() || null;

  const hasHistory =
    activeDates.size > 0 ||
    completedMissions.total > 0 ||
    unlockedAchievementsCount > 0 ||
    preservedMomentsCount > 0;

  let personalStatement =
    'Your life is being shaped by the things you choose to do repeatedly.';
  let supportingContext =
    'Every honest commitment, quiet reflection, and difficult day you endure becomes permanent proof of who you are becoming.';

  if (pace.todayMode === 'difficult') {
    personalStatement =
      'Look at what you have already built. One heavy day never erases your story.';
    supportingContext =
      hasHistory
        ? `${activeDates.size} recorded ${activeDates.size === 1 ? 'day' : 'days'} and ${completedMissions.total} kept ${completedMissions.total === 1 ? 'commitment' : 'commitments'} still stand behind you.`
        : 'Showing up honestly — even on a quiet or difficult day — is where real transformation begins.';
  } else if (pace.todayMode === 'rest') {
    personalStatement =
      'Stepping back to breathe is part of a life built to last.';
    supportingContext =
      'Your archive holds every effort you have invested so far — nothing disappears when you rest.';
  } else if (pace.isReturningAfterAbsence) {
    personalStatement =
      'Everything you built is still here. Your story picks up right where you left off.';
    supportingContext =
      `${activeDates.size} active ${activeDates.size === 1 ? 'day' : 'days'} and ${countGenuineMilestones(state, journey)} recorded ${countGenuineMilestones(state, journey) === 1 ? 'milestone' : 'milestones'} remain permanently yours.`;
  } else if (!hasHistory) {
    personalStatement =
      'Your life is being shaped by the things you choose to do repeatedly.';
    supportingContext =
      'This chronicle begins with your first completed commitment, reflection, or preserved moment — nothing here is fabricated.';
  } else if (activeDates.size >= 7 || completedMissions.total >= 10) {
    personalStatement =
      'Your life is being shaped by the things you choose to do repeatedly.';
    supportingContext =
      `Look at what you have built across ${activeDates.size} recorded ${activeDates.size === 1 ? 'day' : 'days'} — quiet proof of the person you are becoming.`;
  }

  return {
    journeyDay,
    chapterLabel,
    personalStatement,
    supportingContext,
    futureSelfTitle,
    level,
    rank,
    levelProgressPercent,
    xpCurrent,
    xpNeeded,
    nextMilestoneTitle: nextMilestone?.title || null,
    nextMilestoneLevel: nextMilestone?.level || null,
    activeDaysCount: activeDates.size,
    completedMissionsCount: completedMissions.total,
    unlockedAchievementsCount,
    preservedMomentsCount,
    focusHours: focusSummary.totalFocusedHours
  };
}

/**
 * Classifies an achievement's visual importance strictly from its real properties
 * (title/frame/fragment/crate tier or multi-day streak category).
 */
export function classifyAchievementImportance(ach: Achievement): {
  importance: AchievementImportance;
  label: string;
} {
  if (
    ach.rewardTitle ||
    ach.rewardFrameId ||
    ach.rewardFragmentNumber ||
    ach.rewardCrate === 'legendary' ||
    ach.rewardCrate === 'epic' ||
    ach.rewardCoins >= 250
  ) {
    return { importance: 'signature', label: 'Signature Milestone' };
  }
  if (
    ach.rewardCrate === 'rare' ||
    ach.category === 'Streak' ||
    ach.progressGoal >= 10 ||
    ach.rewardCoins >= 100
  ) {
    return { importance: 'notable', label: 'Notable Achievement' };
  }
  return { importance: 'foundational', label: 'Foundational Milestone' };
}

/**
 * Builds the Achievement Milestone Showcase strictly from real state.achievements
 * and persisted highlight preferences.
 */
export function buildAchievementShowcase(
  state: AppState,
  journey?: PersonalJourneyData
): AchievementShowcaseItem[] {
  const normalizedJourney = journey || normalizePersonalJourney(state.personalJourney, state);
  const highlightedSet = new Set(normalizedJourney.dashboardPreferences.highlightedAchievementIds);

  return (state.achievements || []).map((ach) => {
    const { importance, label } = classifyAchievementImportance(ach);
    const highlightKey = `ach_${ach.id}`;
    const safeGoal = Math.max(1, ach.progressGoal || 1);
    const progressPercent = ach.unlocked
      ? 100
      : Math.min(99, Math.round((Math.min(ach.progressCurrent, safeGoal) / safeGoal) * 100));

    const rewardParts: string[] = [];
    if (ach.rewardTitle) rewardParts.push(`Title: ${ach.rewardTitle}`);
    if (ach.rewardCoins > 0) rewardParts.push(`+${ach.rewardCoins.toLocaleString()} Coins`);
    if (ach.rewardCrate) {
      const crateName = ach.rewardCrate.charAt(0).toUpperCase() + ach.rewardCrate.slice(1);
      rewardParts.push(`${crateName} Supply Cache`);
    }

    const rawDate = ach.unlockedAt ? ach.unlockedAt.slice(0, 10) : '';
    const dateEarnedLabel = ach.unlocked
      ? rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
        ? formatFullHumanDate(rawDate)
        : 'Earned on Your Journey'
      : null;

    return {
      achievement: ach,
      importance,
      importanceLabel: label,
      dateEarnedLabel,
      highlightKey,
      highlighted: highlightedSet.has(highlightKey),
      progressPercent,
      rewardSummary: rewardParts.length > 0 ? rewardParts.join(' · ') : null
    };
  });
}

/**
 * Builds the chronological Visual Journey Map from the genuine beginning of the user's
 * ARISE journey through real past milestones to Today ("Current Position") and honest
 * Upcoming Future Milestones. Never fabricates or backdates milestones.
 */
export function buildVisualJourneyMap(
  state: AppState,
  todayStr: string
): {
  nodes: JourneyMapNode[];
  historicalCount: number;
  majorCount: number;
  futureCount: number;
} {
  const character = state.character;
  const journey = normalizePersonalJourney(state.personalJourney, state);
  const highlightedSet = new Set(journey.dashboardPreferences.highlightedAchievementIds);
  const completedInfo = countUniqueCompletedMissions(state);
  const activeDates = collectRealActiveDates(state);
  const focusSummary = computeJourneyFocusSummary(
    state.focusCommand?.sessions || [],
    state.focusCommand?.aggregates
  );
  const timeline = buildAccomplishmentsTimeline(state);

  const originDate =
    character?.createdAt && /^\d{4}-\d{2}-\d{2}$/.test(character.createdAt)
      ? character.createdAt
      : todayStr;

  const originNode: JourneyMapNode = {
    id: 'map_origin',
    kind: 'origin',
    date: originDate,
    dateLabel: formatFullHumanDate(originDate),
    title: 'Journey Began',
    description: character?.name
      ? `${character.name} opened this chronicle and committed to deliberate personal growth.`
      : 'You opened this chronicle and committed to deliberate personal growth.',
    category: 'Origin',
    recordLabel: 'Day 1'
  };

  const historicalNodes: JourneyMapNode[] = [];
  const seenIds = new Set<string>();

  const pushHistorical = (node: JourneyMapNode) => {
    if (seenIds.has(node.id)) return;
    seenIds.add(node.id);
    historicalNodes.push(node);
  };

  // 1. First completed mission (strictly when a real completed quest exists)
  if (completedInfo.total >= 1) {
    const firstDate = completedInfo.earliestDate || originDate;
    pushHistorical({
      id: 'map_first_mission',
      kind: 'major_milestone',
      date: firstDate,
      dateLabel: formatFullHumanDate(firstDate),
      title: 'First Completed Commitment',
      description: `Followed through on your first recorded mission (${completedInfo.total} total completed to date).`,
      category: 'Commitment',
      recordLabel: 'Foundation Milestone',
      highlighted: highlightedSet.has('map_first_mission'),
      timelineHighlightId: 'map_first_mission'
    });
  }

  // 2. First meaningful streak record (only when real longestStreak >= 3)
  const peakStreak = state.streak?.longestStreak ?? 0;
  if (peakStreak >= 3) {
    const streakDate =
      state.streak?.lastActiveDate && /^\d{4}-\d{2}-\d{2}$/.test(state.streak.lastActiveDate)
        ? state.streak.lastActiveDate
        : todayStr;
    pushHistorical({
      id: 'map_streak_record',
      kind: 'major_milestone',
      date: streakDate,
      dateLabel: formatFullHumanDate(streakDate),
      title:
        peakStreak >= 7
          ? `${peakStreak}-Day Consistency Milestone`
          : `${peakStreak}-Day Early Consistency Streak`,
      description: `Sustained ${peakStreak} consecutive days of genuine follow-through without breaking your rhythm.`,
      category: 'Consistency',
      recordLabel: 'Streak Record',
      highlighted: highlightedSet.has('map_streak_record') || peakStreak >= 7,
      timelineHighlightId: 'map_streak_record'
    });
  }

  // 3. Real accomplishments timeline entries (achievements, level history, completed ambitions,
  //    focus milestones, custom accomplishments, legacy milestones, learning/fitness logs)
  const achievementLookup = new Map<string, Achievement>(
    (state.achievements || []).map((a) => [`ach_${a.id}`, a])
  );

  timeline.forEach((item) => {
    const linkedAch = achievementLookup.get(item.id);
    const achClass = linkedAch ? classifyAchievementImportance(linkedAch) : null;
    const isMajor =
      item.sourceLabel === 'Major Milestone' ||
      item.sourceLabel === 'Completed Goal' ||
      item.sourceLabel === 'Milestone Challenge' ||
      item.sourceLabel === 'Weekly Sprint' ||
      item.sourceLabel === 'Legacy Milestone' ||
      achClass?.importance === 'signature' ||
      (item.sourceLabel === 'Focus Milestone' && item.title.includes('Hours')) ||
      item.highlighted;

    const cleanDate =
      item.date && /^\d{4}-\d{2}-\d{2}$/.test(item.date) ? item.date : '';

    pushHistorical({
      id: `map_${item.id}`,
      kind: isMajor ? 'major_milestone' : 'progress_event',
      date: cleanDate,
      dateLabel: cleanDate ? formatFullHumanDate(cleanDate) : 'Recorded Milestone',
      title: item.title,
      description: item.detail,
      category: item.category,
      recordLabel: item.sourceLabel,
      highlighted: item.highlighted,
      timelineHighlightId: item.id,
      customAccomplishmentId: item.customId,
      achievementId: linkedAch?.id
    });
  });

  // 4. Meaningful saved memories pinned to legacy or marked victory/milestone/perseverance
  journey.memories
    .filter(
      (m) =>
        m.pinnedToLegacy ||
        m.category === 'victory' ||
        m.category === 'milestone' ||
        m.category === 'perseverance'
    )
    .forEach((mem) => {
      pushHistorical({
        id: `map_memory_${mem.id}`,
        kind: mem.pinnedToLegacy ? 'major_milestone' : 'progress_event',
        date: mem.date,
        dateLabel: formatFullHumanDate(mem.date),
        title: mem.title,
        description: mem.lessonLearned ? `${mem.content} — Lesson: ${mem.lessonLearned}` : mem.content,
        category: 'Personal Memory',
        recordLabel: 'Preserved Moment',
        highlighted: Boolean(mem.pinnedToLegacy)
      });
    });

  // Sort historical events chronologically: oldest -> newest so the story flows from Beginning to Today
  historicalNodes.sort((a, b) => {
    const da = a.date || originDate;
    const db = b.date || originDate;
    if (da !== db) return da.localeCompare(db);
    if (a.kind !== b.kind) {
      return a.kind === 'major_milestone' ? -1 : 1;
    }
    return a.title.localeCompare(b.title);
  });

  // 5. Present Anchor ("Where You Stand Today")
  const journeyDay = calculateMissionDay(originDate);
  const currentBits: string[] = [
    `Level ${character?.level ?? 1} (${character?.rank ?? 'Rank E'})`,
    `${activeDates.size} active ${activeDates.size === 1 ? 'day' : 'days'}`
  ];
  if (completedInfo.total > 0) {
    currentBits.push(`${completedInfo.total} completed ${completedInfo.total === 1 ? 'mission' : 'missions'}`);
  }
  if (focusSummary.totalFocusedHours > 0) {
    currentBits.push(`${focusSummary.totalFocusedHours}h deep focus`);
  }

  const presentNode: JourneyMapNode = {
    id: 'map_present',
    kind: 'present',
    date: todayStr,
    dateLabel: `Today · ${formatShortHumanDate(todayStr)}`,
    title: `Where You Stand — Day ${journeyDay}`,
    description: journey.identity.futureSelfTitle
      ? `${currentBits.join(' · ')}. Walking toward: ${journey.identity.futureSelfTitle}.`
      : `${currentBits.join(' · ')}. Your chronicle continues from here.`,
    category: 'Present',
    recordLabel: 'Current Position'
  };

  // 6. Future Horizon Nodes (Unachieved genuine milestones ahead)
  const futureNodes: JourneyMapNode[] = [];
  const nextLevelMilestone = getNextProgressionMilestone(character?.level ?? 1);
  if (nextLevelMilestone) {
    const levelsAway = Math.max(1, nextLevelMilestone.level - (character?.level ?? 1));
    futureNodes.push({
      id: `map_future_lvl_${nextLevelMilestone.level}`,
      kind: 'future_horizon',
      date: '',
      dateLabel: 'Ahead on Your Path',
      title: `Level ${nextLevelMilestone.level} — ${nextLevelMilestone.title}`,
      description: nextLevelMilestone.description,
      category: 'Upcoming Milestone',
      recordLabel: `${levelsAway} ${levelsAway === 1 ? 'level' : 'levels'} ahead`,
      isFuture: true,
      progressHint: `Current Level ${character?.level ?? 1} / ${nextLevelMilestone.level}`
    });
  }

  // Next closest locked achievement
  const nextLockedAch = (state.achievements || [])
    .filter((a) => !a.unlocked && a.progressGoal > 0)
    .sort((a, b) => {
      const ra = a.progressCurrent / a.progressGoal;
      const rb = b.progressCurrent / b.progressGoal;
      return rb - ra || a.progressGoal - b.progressGoal;
    })[0];

  if (nextLockedAch) {
    futureNodes.push({
      id: `map_future_ach_${nextLockedAch.id}`,
      kind: 'future_horizon',
      date: '',
      dateLabel: 'In Progress',
      title: nextLockedAch.name,
      description: nextLockedAch.description,
      category: nextLockedAch.category,
      recordLabel: 'Upcoming Achievement',
      isFuture: true,
      progressHint: `${nextLockedAch.progressCurrent} / ${nextLockedAch.progressGoal}`
    });
  }

  // Primary active goal on the horizon
  const primaryGoal = getPrimaryUserGoal(character?.goals);
  if (primaryGoal) {
    futureNodes.push({
      id: `map_future_goal_${primaryGoal.id}`,
      kind: 'future_horizon',
      date: '',
      dateLabel: 'Active Direction',
      title: primaryGoal.text,
      description: primaryGoal.target
        ? `Target outcome: ${primaryGoal.target}`
        : `Your primary active ${primaryGoal.category.toLowerCase()} goal guiding daily commitments.`,
      category: primaryGoal.category,
      recordLabel: 'Primary Goal',
      isFuture: true
    });
  } else {
    // Show next major lifetime milestone beyond the immediate next one if no primary goal exists
    const furtherMilestone = PROGRESSION_MILESTONES.find(
      (m) => m.level > (nextLevelMilestone?.level ?? 0)
    );
    if (furtherMilestone) {
      futureNodes.push({
        id: `map_future_lvl_${furtherMilestone.level}`,
        kind: 'future_horizon',
        date: '',
        dateLabel: 'Long-Term Horizon',
        title: `Level ${furtherMilestone.level} — ${furtherMilestone.title}`,
        description: furtherMilestone.description,
        category: 'Long-Term Milestone',
        recordLabel: 'Future Chapter',
        isFuture: true
      });
    }
  }

  const allNodes = [originNode, ...historicalNodes, presentNode, ...futureNodes];

  return {
    nodes: allNodes,
    historicalCount: historicalNodes.length,
    majorCount: historicalNodes.filter((n) => n.kind === 'major_milestone').length,
    futureCount: futureNodes.length
  };
}

/**
 * Builds the "How I've Grown" Growth Portrait across real ARISE-supported dimensions.
 * Displays honest starting states whenever historical logs are unavailable.
 */
export function buildGrowthPortrait(state: AppState): GrowthPortraitDimension[] {
  const character = state.character;
  const journey = normalizePersonalJourney(state.personalJourney, state);
  const baseComparisons = computeGrowthComparisons(state);
  const focusSummary = computeJourneyFocusSummary(
    state.focusCommand?.sessions || [],
    state.focusCommand?.aggregates
  );
  const activeDates = collectRealActiveDates(state);
  const completedMissions = countUniqueCompletedMissions(state);

  const byId = new Map(baseComparisons.map((c) => [c.id, c]));
  const statLevel = (key: keyof Character['stats']): number =>
    character?.stats?.[key]?.level ?? 1;
  const statProgress = (key: keyof Character['stats']): number => {
    const s = character?.stats?.[key];
    if (!s) return 0;
    const baseFromLevel = Math.min(85, Math.max(0, (s.level - 1) * 14));
    const intra = s.xpNeeded > 0 ? Math.round((s.xp / s.xpNeeded) * 15) : 0;
    return Math.min(100, baseFromLevel + intra);
  };

  const studyComp = byId.get('study');
  const fitComp = byId.get('fitness');
  const faithComp = byId.get('faith');
  const bizComp = byId.get('business');
  const discComp = byId.get('discipline');

  const xpPoints = Object.entries(state.xpHistory || {})
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-8)
    .map(([d, v]) => ({ label: formatShortHumanDate(d), value: v }));

  const focusPointsMap = new Map<string, number>();
  (state.focusCommand?.sessions || []).forEach((s) => {
    if (s.phase === 'focus' && s.actualFocusedSeconds > 0 && s.date) {
      focusPointsMap.set(
        s.date,
        (focusPointsMap.get(s.date) || 0) + Math.round(s.actualFocusedSeconds / 60)
      );
    }
  });
  const focusPoints = Array.from(focusPointsMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-8)
    .map(([d, mins]) => ({ label: formatShortHumanDate(d), value: mins }));

  const dimensions: GrowthPortraitDimension[] = [
    {
      id: 'portrait_discipline',
      title: 'Discipline',
      subtitle: 'Follow-through on daily promises',
      hasHistoricalData: completedMissions.total > 0 || Boolean(discComp?.hasData),
      startingState: completedMissions.total > 0 ? 'First commitment kept' : 'Starting point — Lv. 1',
      currentState:
        completedMissions.total > 0
          ? `Lv. ${statLevel('Discipline')} · ${completedMissions.total} missions kept`
          : `Lv. ${statLevel('Discipline')} · Ready to begin`,
      progressRatio:
        completedMissions.total > 0 ? Math.max(18, statProgress('Discipline')) : 0,
      statLevel: statLevel('Discipline'),
      evidenceSummary:
        completedMissions.total > 0
          ? discComp?.evidenceSummary ||
            `${completedMissions.total} completed missions recorded across your chronicle.`
          : 'Complete your first daily commitment to begin charting real discipline growth.',
      trendPoints: xpPoints,
      actionLabel: 'Open Daily Quests',
      actionTab: 'quests'
    },
    {
      id: 'portrait_consistency',
      title: 'Consistency',
      subtitle: 'Showing up across calendar days',
      hasHistoricalData: activeDates.size > 0 || (state.streak?.longestStreak ?? 0) > 0,
      startingState: activeDates.size > 0 ? 'Day 1 recorded' : 'Starting point — 0 active days',
      currentState:
        activeDates.size > 0
          ? `${activeDates.size} active ${activeDates.size === 1 ? 'day' : 'days'} · Peak ${state.streak?.longestStreak ?? 0}d`
          : 'Awaiting your first active day',
      progressRatio:
        activeDates.size > 0
          ? Math.min(100, Math.max(14, Math.round((activeDates.size / 30) * 100)))
          : 0,
      evidenceSummary:
        activeDates.size > 0
          ? `Peak rhythm of ${state.streak?.longestStreak ?? 0} consecutive days across ${activeDates.size} total active days.`
          : 'Consistency takes shape automatically as you record real days — no fabricated streaks.',
      trendPoints: xpPoints,
      actionLabel: 'View Analytics',
      actionTab: 'analytics'
    },
    {
      id: 'portrait_focus',
      title: 'Deep Focus',
      subtitle: 'Verified attention invested',
      hasHistoricalData: focusSummary.totalFocusedMinutes > 0,
      startingState:
        focusSummary.totalFocusedMinutes > 0
          ? 'First focus block logged'
          : 'Starting point — 0h verified',
      currentState:
        focusSummary.totalFocusedMinutes > 0
          ? `${focusSummary.totalFocusedHours}h across ${focusSummary.completedSessions} blocks`
          : 'No focus sessions recorded yet',
      progressRatio:
        focusSummary.totalFocusedMinutes > 0
          ? Math.min(100, Math.max(15, Math.round((focusSummary.totalFocusedHours / 25) * 100)))
          : 0,
      evidenceSummary:
        focusSummary.totalFocusedMinutes > 0
          ? `${focusSummary.studyHours}h studying and ${focusSummary.buildingHours}h building across ${focusSummary.activeFocusDays} active ${focusSummary.activeFocusDays === 1 ? 'day' : 'days'}.`
          : 'Run a real session in Focus Command to start building your verified deep work record.',
      trendPoints: focusPoints,
      actionLabel: 'Open Focus Command',
      actionTab: 'focus'
    },
    {
      id: 'portrait_physical',
      title: 'Physical Development',
      subtitle: 'Strength, endurance & vitality',
      hasHistoricalData: Boolean(fitComp?.hasData),
      startingState: fitComp?.hasData ? fitComp.startLabel : 'Starting point — no workouts logged',
      currentState: fitComp?.hasData
        ? `Lv. ${statLevel('Strength')} · ${fitComp.currentLabel}`
        : `Lv. ${statLevel('Strength')} · Awaiting first session`,
      progressRatio: fitComp?.hasData ? Math.max(18, statProgress('Strength')) : 0,
      statLevel: statLevel('Strength'),
      evidenceSummary:
        fitComp?.evidenceSummary ||
        'Log real physical training to track genuine progression from your baseline.',
      trendPoints: fitComp?.series || [],
      actionLabel: 'Log Training',
      actionTab: 'trackers'
    },
    {
      id: 'portrait_learning',
      title: 'Learning & Mastery',
      subtitle: 'Intelligence & deliberate study',
      hasHistoricalData: Boolean(studyComp?.hasData),
      startingState: studyComp?.hasData ? studyComp.startLabel : 'Starting point — no study logs yet',
      currentState: studyComp?.hasData
        ? `Lv. ${statLevel('Intelligence')} · ${studyComp.currentLabel}`
        : `Lv. ${statLevel('Intelligence')} · Ready for first study log`,
      progressRatio: studyComp?.hasData ? Math.max(18, statProgress('Intelligence')) : 0,
      statLevel: statLevel('Intelligence'),
      evidenceSummary:
        studyComp?.evidenceSummary ||
        'Every book, course, or study block you log builds measurable intellectual evidence.',
      trendPoints: studyComp?.series || [],
      actionLabel: 'Log Learning',
      actionTab: 'trackers'
    },
    {
      id: 'portrait_craft',
      title: 'Craft & Ambition',
      subtitle: 'Creative work, projects & career',
      hasHistoricalData: Boolean(bizComp?.hasData),
      startingState: bizComp?.hasData ? bizComp.startLabel : 'Starting point — no work sessions logged',
      currentState: bizComp?.hasData
        ? `Lv. ${statLevel('Business')} · ${bizComp.currentLabel}`
        : `Lv. ${statLevel('Business')} · Awaiting first entry`,
      progressRatio: bizComp?.hasData ? Math.max(18, statProgress('Business')) : 0,
      statLevel: statLevel('Business'),
      evidenceSummary:
        bizComp?.evidenceSummary ||
        'Record project hours, creative work, or output milestones to trace your craft over time.',
      trendPoints: bizComp?.series || [],
      actionLabel: 'Log Work',
      actionTab: 'trackers'
    },
    {
      id: 'portrait_values',
      title: 'Personal Values & Reflection',
      subtitle: 'Character, faith & inner clarity',
      hasHistoricalData:
        Boolean(faithComp?.hasData) ||
        journey.identity.personalValues.length > 0 ||
        journey.reflections.length > 0 ||
        journey.memories.length > 0,
      startingState:
        journey.identity.personalValues.length > 0
          ? `${journey.identity.personalValues.length} core ${journey.identity.personalValues.length === 1 ? 'value' : 'values'} defined`
          : 'Starting point — define your principles',
      currentState:
        journey.reflections.length > 0 || journey.memories.length > 0 || faithComp?.hasData
          ? `${journey.reflections.length} reflections · ${journey.memories.length} memories${faithComp?.hasData ? ` · ${faithComp.currentLabel}` : ''}`
          : journey.identity.personalValues.length > 0
            ? journey.identity.personalValues.slice(0, 3).join(' · ')
            : 'No reflections or values recorded yet',
      progressRatio:
        journey.identity.personalValues.length > 0 ||
        journey.reflections.length > 0 ||
        Boolean(faithComp?.hasData)
          ? Math.min(
              100,
              Math.max(
                20,
                journey.identity.personalValues.length * 15 +
                  journey.reflections.length * 12 +
                  journey.memories.length * 10 +
                  (faithComp?.hasData ? 25 : 0)
              )
            )
          : 0,
      statLevel: statLevel('Faith'),
      evidenceSummary:
        journey.reflections.length > 0 || journey.memories.length > 0
          ? 'Your private reflections, preserved memories, and guiding principles anchor who you are becoming.'
          : 'Define your personal values or record a reflection whenever you want to articulate what matters most.',
      trendPoints: faithComp?.series || [],
      actionLabel: 'Open Reflections',
      actionTab: 'reflections'
    }
  ];

  return dimensions;
}

/**
 * Computes the subtle visual bridge connecting current real progress to the user's future identity.
 */
export function buildIdentityProgressBridge(state: AppState): IdentityProgressBridge {
  const character = state.character;
  const journey = normalizePersonalJourney(state.personalJourney, state);
  const activeDates = collectRealActiveDates(state);
  const completedMissions = countUniqueCompletedMissions(state);
  const focusSummary = computeJourneyFocusSummary(
    state.focusCommand?.sessions || [],
    state.focusCommand?.aggregates
  );
  const unlockedAchievementsCount = (state.achievements || []).filter((a) => a.unlocked).length;
  const activeGoals = getActiveUserGoals(character?.goals);
  const primaryGoal = getPrimaryUserGoal(character?.goals);

  const topStrengths = character?.stats
    ? (Object.keys(character.stats) as Array<keyof Character['stats']>)
        .map((name) => ({ name, level: character.stats[name].level }))
        .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name))
        .slice(0, 3)
    : [];

  return {
    activeDaysCount: activeDates.size,
    completedMissionsCount: completedMissions.total,
    focusHours: focusSummary.totalFocusedHours,
    unlockedAchievementsCount,
    reflectionsCount: journey.reflections.length,
    topStrengths,
    primaryGoalTitle: primaryGoal?.text || null,
    activeGoalsCount: activeGoals.length
  };
}
