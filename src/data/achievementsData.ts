import { Achievement, AchievementRarity, AppState, Character } from '../types';
import { buildCanonicalFocusAggregates } from './focusCommandData';

export const MAX_PINNED_ACHIEVEMENTS = 3;

export const RARITY_RANK: Record<AchievementRarity, number> = {
  Common: 1,
  Rare: 2,
  Epic: 3,
  Legendary: 4
};

export interface RarityStyleMeta {
  label: AchievementRarity;
  unitWeight: number;
  cardBorderUnlocked: string;
  cardBorderLocked: string;
  iconBorderUnlocked: string;
  accentText: string;
  topRuleClass: string;
}

export const RARITY_META: Record<AchievementRarity, RarityStyleMeta> = {
  Common: {
    label: 'Common',
    unitWeight: 1,
    cardBorderUnlocked: 'border-[#383844]',
    cardBorderLocked: 'border-[#24242C]',
    iconBorderUnlocked: 'border-[#383844]',
    accentText: 'text-[#A1A1AA]',
    topRuleClass: 'bg-[#52525B]'
  },
  Rare: {
    label: 'Rare',
    unitWeight: 2,
    cardBorderUnlocked: 'border-[#71717A]',
    cardBorderLocked: 'border-[#24242C]',
    iconBorderUnlocked: 'border-[#71717A]',
    accentText: 'text-[#E4E4E7]',
    topRuleClass: 'bg-[#A1A1AA]'
  },
  Epic: {
    label: 'Epic',
    unitWeight: 3,
    cardBorderUnlocked: 'border-[#DC2626]/65',
    cardBorderLocked: 'border-[#24242C]',
    iconBorderUnlocked: 'border-[#DC2626]/60',
    accentText: 'text-[#EF4444]',
    topRuleClass: 'bg-[#DC2626]/80'
  },
  Legendary: {
    label: 'Legendary',
    unitWeight: 4,
    cardBorderUnlocked: 'border-[#DC2626] shadow-[0_0_0_1px_rgba(220,38,38,0.22)]',
    cardBorderLocked: 'border-[#383844]',
    iconBorderUnlocked: 'border-[#DC2626]',
    accentText: 'text-[#DC2626]',
    topRuleClass: 'bg-[#DC2626]'
  }
};

export const ACHIEVEMENT_CATEGORIES: Array<Achievement['category']> = [
  'Fitness',
  'Streak',
  'Learning',
  'Business',
  'Faith',
  'General'
];

/**
 * Full 23-achievement catalog:
 * - Preserves all 8 original achievements with identical IDs, names, and coin rewards.
 * - Adds 15 new achievements tied strictly to existing ARISE systems.
 */
export const ACHIEVEMENT_CATALOG: Achievement[] = [
  // --- ORIGINAL 8 (PRESERVED VERBATIM + RARITY & HIGHER-TIER REWARDS) ---
  {
    id: 'first_workout',
    name: 'First Awakening',
    description: 'Log your first fitness workout to awaken your stats.',
    icon: 'Zap',
    category: 'Fitness',
    rarity: 'Common',
    progressCurrent: 0,
    progressGoal: 1,
    unlocked: false,
    rewardCoins: 50
  },
  {
    id: 'streak_7',
    name: 'Iron Will',
    description: 'Maintain a 7-day completion streak of daily quests.',
    icon: 'Flame',
    category: 'Streak',
    rarity: 'Rare',
    progressCurrent: 0,
    progressGoal: 7,
    unlocked: false,
    rewardCoins: 150,
    rewardXp: 75
  },
  {
    id: 'streak_30',
    name: 'Infinite Fortitude',
    description: 'Maintain a 30-day daily quest completion streak.',
    icon: 'ShieldAlert',
    category: 'Streak',
    rarity: 'Legendary',
    progressCurrent: 0,
    progressGoal: 30,
    unlocked: false,
    rewardCoins: 450,
    rewardXp: 250,
    rewardTitle: 'Unbroken'
  },
  {
    id: 'boss_defeat_1',
    name: 'Shadow Soldier',
    description: 'Defeat your first weekly Sunday Boss Battle.',
    icon: 'Sword',
    category: 'General',
    rarity: 'Epic',
    progressCurrent: 0,
    progressGoal: 1,
    unlocked: false,
    rewardCoins: 250,
    rewardXp: 120,
    rewardTitle: 'Shadow Soldier'
  },
  {
    id: 'study_500',
    name: 'Ruler of Wisdom',
    description: 'Log 500 total minutes of learning or deep work.',
    icon: 'BookOpen',
    category: 'Learning',
    rarity: 'Rare',
    progressCurrent: 0,
    progressGoal: 500,
    unlocked: false,
    rewardCoins: 175,
    rewardXp: 80
  },
  {
    id: 'business_income',
    name: 'Monarch of Wealth',
    description: 'Earn 5,000 lifetime coins through disciplined execution.',
    icon: 'Coins',
    category: 'Business',
    rarity: 'Epic',
    progressCurrent: 0,
    progressGoal: 5000,
    unlocked: false,
    rewardCoins: 300,
    rewardXp: 150,
    rewardTitle: 'Monarch of Wealth'
  },
  {
    id: 'faithful_weekly',
    name: 'Unshakable Faith',
    description: 'Pray all 5 daily prayers on the Faith Tracker for 7 days.',
    icon: 'Compass',
    category: 'Faith',
    rarity: 'Rare',
    progressCurrent: 0,
    progressGoal: 7,
    unlocked: false,
    rewardCoins: 200,
    rewardXp: 90
  },
  {
    id: 'pushups_100',
    name: 'Strength of One',
    description: 'Log a total of 100 pushups on the Fitness Tracker.',
    icon: 'Activity',
    category: 'Fitness',
    rarity: 'Common',
    progressCurrent: 0,
    progressGoal: 100,
    unlocked: false,
    rewardCoins: 100
  },

  // --- 15 NEW SYSTEM-TIED ACHIEVEMENTS ---
  {
    id: 'focus_first',
    name: 'Locked In',
    description: 'Complete 3 verified Focus Command sessions.',
    icon: 'Clock',
    category: 'Learning',
    rarity: 'Common',
    progressCurrent: 0,
    progressGoal: 3,
    unlocked: false,
    rewardCoins: 60
  },
  {
    id: 'focus_sessions_10',
    name: 'Deep Work Rhythm',
    description: 'Complete 10 verified Focus Command sessions.',
    icon: 'Clock',
    category: 'Learning',
    rarity: 'Rare',
    progressCurrent: 0,
    progressGoal: 10,
    unlocked: false,
    rewardCoins: 140,
    rewardXp: 80
  },
  {
    id: 'focus_hours_25',
    name: 'Architect of Attention',
    description: 'Accumulate 25 total hours of verified Focus Command time.',
    icon: 'Brain',
    category: 'Learning',
    rarity: 'Epic',
    progressCurrent: 0,
    progressGoal: 25,
    unlocked: false,
    rewardCoins: 280,
    rewardXp: 150,
    rewardTitle: 'Attention Architect'
  },
  {
    id: 'quests_completed_10',
    name: 'Relentless Cadence',
    description: 'Complete 10 Daily Quests across your journey.',
    icon: 'CheckCircle',
    category: 'General',
    rarity: 'Common',
    progressCurrent: 0,
    progressGoal: 10,
    unlocked: false,
    rewardCoins: 75
  },
  {
    id: 'quests_completed_50',
    name: 'Master of Execution',
    description: 'Complete 50 Daily Quests across your journey.',
    icon: 'Target',
    category: 'General',
    rarity: 'Epic',
    progressCurrent: 0,
    progressGoal: 50,
    unlocked: false,
    rewardCoins: 260,
    rewardXp: 140,
    rewardTitle: 'Execution Vanguard'
  },
  {
    id: 'streak_14',
    name: 'Unbroken Fortnight',
    description: 'Maintain a 14-day daily quest completion streak.',
    icon: 'Flame',
    category: 'Streak',
    rarity: 'Epic',
    progressCurrent: 0,
    progressGoal: 14,
    unlocked: false,
    rewardCoins: 240,
    rewardXp: 130,
    rewardTitle: 'Relentless'
  },
  {
    id: 'goal_achieved_1',
    name: 'Promise Kept',
    description: 'Complete a long-term ambition or archived goal milestone.',
    icon: 'Flag',
    category: 'General',
    rarity: 'Rare',
    progressCurrent: 0,
    progressGoal: 1,
    unlocked: false,
    rewardCoins: 150,
    rewardXp: 75
  },
  {
    id: 'guild_ally',
    name: 'Banner Bearer',
    description: 'Join or establish a Guild and stand alongside allies.',
    icon: 'Users',
    category: 'General',
    rarity: 'Rare',
    progressCurrent: 0,
    progressGoal: 1,
    unlocked: false,
    rewardCoins: 125,
    rewardXp: 60
  },
  {
    id: 'legacy_nodes_3',
    name: 'Roots of Legacy',
    description: 'Unlock 3 milestones in the Legacy Tree.',
    icon: 'TreePine',
    category: 'General',
    rarity: 'Rare',
    progressCurrent: 0,
    progressGoal: 3,
    unlocked: false,
    rewardCoins: 160,
    rewardXp: 90
  },
  {
    id: 'legacy_nodes_10',
    name: 'Sovereign Bloodline',
    description: 'Unlock 10 milestones across the Legacy Tree.',
    icon: 'Crown',
    category: 'General',
    rarity: 'Legendary',
    progressCurrent: 0,
    progressGoal: 10,
    unlocked: false,
    rewardCoins: 500,
    rewardXp: 300,
    rewardTitle: 'Legacy Sovereign'
  },
  {
    id: 'attribute_lv5',
    name: 'Tempered Foundation',
    description: 'Elevate any character attribute to Level 5.',
    icon: 'TrendingUp',
    category: 'Fitness',
    rarity: 'Rare',
    progressCurrent: 0,
    progressGoal: 5,
    unlocked: false,
    rewardCoins: 150,
    rewardXp: 85
  },
  {
    id: 'attribute_lv10',
    name: 'Apex Parameter',
    description: 'Elevate any character attribute to Level 10.',
    icon: 'Award',
    category: 'General',
    rarity: 'Legendary',
    progressCurrent: 0,
    progressGoal: 10,
    unlocked: false,
    rewardCoins: 450,
    rewardXp: 260,
    rewardTitle: 'Apex Vessel'
  },
  {
    id: 'faith_quran_50',
    name: 'Bearer of Light',
    description: 'Read 50 total pages of Quran in the Faith Tracker.',
    icon: 'BookOpen',
    category: 'Faith',
    rarity: 'Epic',
    progressCurrent: 0,
    progressGoal: 50,
    unlocked: false,
    rewardCoins: 220,
    rewardXp: 120,
    rewardTitle: 'Steadfast Heart'
  },
  {
    id: 'business_deepwork_20',
    name: 'Builder Output',
    description: 'Log 20 total hours of business or creator deep work.',
    icon: 'TrendingUp',
    category: 'Business',
    rarity: 'Rare',
    progressCurrent: 0,
    progressGoal: 20,
    unlocked: false,
    rewardCoins: 160,
    rewardXp: 85
  },
  {
    id: 'journey_moments_5',
    name: 'Living Chronicle',
    description: 'Record 5 Journey memories or daily reflections.',
    icon: 'Bookmark',
    category: 'General',
    rarity: 'Common',
    progressCurrent: 0,
    progressGoal: 5,
    unlocked: false,
    rewardCoins: 80
  }
];

const CATALOG_BY_ID = new Map<string, Achievement>(
  ACHIEVEMENT_CATALOG.map((ach) => [ach.id, ach])
);

export function getAchievementRarity(ach: Achievement): AchievementRarity {
  if (ach.rarity && RARITY_RANK[ach.rarity]) return ach.rarity;
  const fromCatalog = CATALOG_BY_ID.get(ach.id)?.rarity;
  if (fromCatalog) return fromCatalog;
  if (ach.rewardCoins >= 400) return 'Legendary';
  if (ach.rewardCoins >= 220) return 'Epic';
  if (ach.rewardCoins >= 120) return 'Rare';
  return 'Common';
}

export interface ClampedAchievementProgress {
  rawCurrent: number;
  displayCurrent: number;
  goal: number;
  percent: number;
  remaining: number;
}

/**
 * Bug fix (b): Clamp progress display cleanly at target (e.g. 559 / 500 -> 500 / 500, 100%)
 * while keeping the real raw value stored internally on `ach.progressCurrent`.
 */
export function getClampedAchievementProgress(ach: Achievement): ClampedAchievementProgress {
  const goal = Math.max(1, Math.floor(Number.isFinite(ach.progressGoal) ? ach.progressGoal : 1));
  const rawCurrent = Math.max(0, Math.floor(Number.isFinite(ach.progressCurrent) ? ach.progressCurrent : 0));
  const displayCurrent = ach.unlocked ? goal : Math.min(rawCurrent, goal);
  const percent = ach.unlocked ? 100 : Math.min(100, Math.round((displayCurrent / goal) * 100));
  const remaining = ach.unlocked ? 0 : Math.max(0, goal - displayCurrent);
  return {
    rawCurrent,
    displayCurrent,
    goal,
    percent,
    remaining
  };
}

/**
 * Bug fix (a): Compute and backfill persistent lifetime coins earned without losing history.
 * Spending coins NEVER reduces lifetime coins earned.
 */
export function computeBackfilledLifetimeCoinsEarned(state: Pick<AppState, 'character' | 'coinTransactions' | 'achievements'>): number {
  const currentBalance = Math.max(0, Math.floor(Number.isFinite(state.character?.coins) ? state.character!.coins : 0));
  const storedLifetime = Math.max(
    0,
    Math.floor(
      typeof state.character?.lifetimeCoinsEarned === 'number' && Number.isFinite(state.character.lifetimeCoinsEarned)
        ? state.character.lifetimeCoinsEarned
        : 0
    )
  );

  const txs = Array.isArray(state.coinTransactions) ? state.coinTransactions : [];
  let earnedFromTx = 0;
  let spentFromTx = 0;
  let reversedFromTx = 0;
  for (const tx of txs) {
    const amt = Math.max(0, Math.floor(Number.isFinite(tx?.amount) ? tx.amount : 0));
    if (tx?.type === 'earn') earnedFromTx += amt;
    else if (tx?.type === 'spend') spentFromTx += amt;
    else if (tx?.type === 'reversal') reversedFromTx += amt;
  }

  const netEarnedFromTx = Math.max(0, earnedFromTx - reversedFromTx);
  const balancePlusSpent = currentBalance + spentFromTx;

  const existingWealthAch = (state.achievements || []).find((a) => a.id === 'business_income');
  const existingWealthProgress = Math.max(
    0,
    Math.floor(Number.isFinite(existingWealthAch?.progressCurrent) ? existingWealthAch!.progressCurrent : 0)
  );

  return Math.max(storedLifetime, currentBalance, balancePlusSpent, netEarnedFromTx, existingWealthProgress);
}

/**
 * Bug fix (c): Merge existing persisted achievements with the expanded catalog cleanly.
 * - Preserves every existing achievement's `unlocked`, `unlockedAt`, `unlockedByAction`, and `progressCurrent`.
 * - Never removes or re-locks already unlocked achievements.
 * - Appends any newly added catalog achievements with 0 initial progress.
 */
export function normalizeAchievementsCatalog(rawAchievements?: Achievement[] | null): Achievement[] {
  const existingList = Array.isArray(rawAchievements) ? rawAchievements : [];
  const existingMap = new Map<string, Achievement>();
  existingList.forEach((a) => {
    if (a && typeof a.id === 'string') {
      existingMap.set(a.id, a);
    }
  });

  const merged: Achievement[] = ACHIEVEMENT_CATALOG.map((catalogItem) => {
    const saved = existingMap.get(catalogItem.id);
    if (!saved) {
      return { ...catalogItem };
    }
    const safeProgress = Math.max(
      0,
      Number.isFinite(saved.progressCurrent) ? Math.floor(saved.progressCurrent) : 0
    );
    return {
      ...catalogItem,
      ...saved,
      // Enrich new catalog metadata if missing on older records, never overwrite unlock state
      name: saved.name || catalogItem.name,
      description: catalogItem.description,
      icon: saved.icon || catalogItem.icon,
      category: catalogItem.category,
      rarity: catalogItem.rarity,
      progressGoal: catalogItem.progressGoal,
      rewardCoins: typeof saved.rewardCoins === 'number' ? saved.rewardCoins : catalogItem.rewardCoins,
      rewardXp: catalogItem.rewardXp,
      rewardTitle: saved.rewardTitle || catalogItem.rewardTitle,
      progressCurrent: saved.unlocked ? Math.max(safeProgress, catalogItem.progressGoal) : safeProgress,
      unlocked: Boolean(saved.unlocked)
    };
  });

  // Preserve any custom/legacy achievement IDs not in the standard catalog
  existingList.forEach((saved) => {
    if (saved && typeof saved.id === 'string' && !CATALOG_BY_ID.has(saved.id)) {
      merged.push({
        ...saved,
        rarity: getAchievementRarity(saved),
        unlocked: Boolean(saved.unlocked)
      });
    }
  });

  return merged;
}

/**
 * Counts unique completed Daily Quests strictly from active state + archived history.
 * Never counts cancelled or incomplete quests.
 */
export function countTotalCompletedQuests(state: AppState): number {
  const seen = new Set<string>();
  (state.quests || []).forEach((q) => {
    if (q.completed && q.status !== 'cancelled') {
      seen.add(q.id);
    }
  });
  Object.values(state.lifeHistoryArchive || {}).forEach((arch) => {
    (arch?.completedQuests || []).forEach((q) => {
      if (q && q.id) {
        seen.add(q.id);
      }
    });
  });
  return seen.size;
}

/**
 * Evaluates raw real-data progress for any achievement in the catalog.
 */
export function evaluateAchievementProgress(state: AppState, ach: Achievement): number {
  switch (ach.id) {
    case 'first_workout':
      return (state.fitnessLogs || []).length;

    case 'pushups_100':
      return (state.fitnessLogs || []).reduce((acc, log) => acc + Math.max(0, log.pushups || 0), 0);

    case 'streak_7':
    case 'streak_14':
    case 'streak_30':
      return Math.max(
        0,
        state.streak?.currentStreak || 0,
        state.streak?.longestStreak || 0
      );

    case 'boss_defeat_1': {
      const weeklyDone = Boolean(state.bossBattle?.completed);
      const missionBossDone = (state.missions || []).some((m) => Boolean(m.bossBattle?.completed));
      return weeklyDone || missionBossDone ? 1 : 0;
    }

    case 'study_500': {
      const learnMins = (state.learningLogs || []).reduce(
        (acc, log) => acc + Math.max(0, log.durationMinutes || 0),
        0
      );
      const bizMins = Math.round(
        (state.businessLogs || []).reduce((acc, log) => acc + Math.max(0, log.deepWorkHours || 0), 0) * 60
      );
      const canonicalFocus = buildCanonicalFocusAggregates(
        state.focusCommand?.sessions || [],
        state.focusCommand?.aggregates
      );
      const focusMins = Math.round(canonicalFocus.totalCompletedSeconds / 60);
      return learnMins + bizMins + focusMins;
    }

    case 'business_income':
      return computeBackfilledLifetimeCoinsEarned(state);

    case 'faithful_weekly':
      return (state.faithLogs || []).filter(
        (log) =>
          log.prayers?.fajr &&
          log.prayers?.dhuhr &&
          log.prayers?.asr &&
          log.prayers?.maghrib &&
          log.prayers?.isha
      ).length;

    case 'focus_first':
    case 'focus_sessions_10':
      return buildCanonicalFocusAggregates(
        state.focusCommand?.sessions || [],
        state.focusCommand?.aggregates
      ).totalCompletedSessions;

    case 'focus_hours_25': {
      const canonicalFocus = buildCanonicalFocusAggregates(
        state.focusCommand?.sessions || [],
        state.focusCommand?.aggregates
      );
      return Math.floor(canonicalFocus.totalCompletedSeconds / 3600);
    }

    case 'quests_completed_10':
    case 'quests_completed_50':
      return countTotalCompletedQuests(state);

    case 'goal_achieved_1': {
      const completedAmbitions = (state.personalJourney?.identity?.longTermAmbitions || []).filter(
        (a) => a.status === 'completed'
      ).length;
      const archivedGoals = (state.character?.goals || []).filter((g) => g.status === 'archived').length;
      const completedMissions = (state.missions || []).filter((m) => m.level >= 5).length;
      return completedAmbitions + archivedGoals + completedMissions;
    }

    case 'guild_ally':
      return Math.max(0, Math.floor(state.guildParticipationCount || 0));

    case 'legacy_nodes_3':
    case 'legacy_nodes_10':
      return (state.legacyTree?.milestones || []).filter((m) => m.unlocked).length;

    case 'attribute_lv5':
    case 'attribute_lv10': {
      const stats = state.character?.stats;
      if (!stats) return 0;
      return Math.max(
        0,
        ...(Object.keys(stats) as Array<keyof Character['stats']>).map((k) => Math.max(1, stats[k]?.level || 1))
      );
    }

    case 'faith_quran_50':
      return (state.faithLogs || []).reduce((acc, log) => acc + Math.max(0, log.quranPages || 0), 0);

    case 'business_deepwork_20': {
      const bizHours = (state.businessLogs || []).reduce(
        (acc, log) => acc + Math.max(0, log.deepWorkHours || 0),
        0
      );
      return Math.floor(bizHours);
    }

    case 'journey_moments_5': {
      const memories = (state.personalJourney?.memories || []).length;
      const reflections = (state.personalJourney?.reflections || []).length;
      const lifeReflections = Object.values(state.lifeReflections || {}).filter(
        (txt) => typeof txt === 'string' && txt.trim().length > 0
      ).length;
      return memories + reflections + lifeReflections;
    }

    default:
      return Math.max(0, Math.floor(ach.progressCurrent || 0));
  }
}

export function formatAchievementRemainingLabel(ach: Achievement): string {
  const { remaining } = getClampedAchievementProgress(ach);
  if (remaining <= 0) return 'Ready to unlock';

  switch (ach.id) {
    case 'first_workout':
      return 'Log 1 workout to unlock';
    case 'pushups_100':
      return `${remaining.toLocaleString()} pushups remaining`;
    case 'streak_7':
    case 'streak_14':
    case 'streak_30':
      return `${remaining} ${remaining === 1 ? 'day' : 'days'} remaining in streak`;
    case 'boss_defeat_1':
      return 'Defeat 1 weekly boss battle';
    case 'study_500':
      return `${remaining.toLocaleString()} study/focus min remaining`;
    case 'business_income':
      return `${remaining.toLocaleString()} lifetime coins remaining`;
    case 'faithful_weekly':
      return `${remaining} full 5-prayer ${remaining === 1 ? 'day' : 'days'} remaining`;
    case 'focus_first':
    case 'focus_sessions_10':
      return `${remaining} focus ${remaining === 1 ? 'session' : 'sessions'} remaining`;
    case 'focus_hours_25':
      return `${remaining} focus ${remaining === 1 ? 'hour' : 'hours'} remaining`;
    case 'quests_completed_10':
    case 'quests_completed_50':
      return `${remaining} daily ${remaining === 1 ? 'quest' : 'quests'} remaining`;
    case 'goal_achieved_1':
      return 'Complete 1 long-term ambition or goal';
    case 'guild_ally':
      return 'Join or create a Guild';
    case 'legacy_nodes_3':
    case 'legacy_nodes_10':
      return `${remaining} Legacy Tree ${remaining === 1 ? 'node' : 'nodes'} remaining`;
    case 'attribute_lv5':
    case 'attribute_lv10':
      return `${remaining} attribute ${remaining === 1 ? 'level' : 'levels'} remaining on peak stat`;
    case 'faith_quran_50':
      return `${remaining} Quran ${remaining === 1 ? 'page' : 'pages'} remaining`;
    case 'business_deepwork_20':
      return `${remaining} deep-work ${remaining === 1 ? 'hour' : 'hours'} remaining`;
    case 'journey_moments_5':
      return `${remaining} Journey ${remaining === 1 ? 'entry' : 'entries'} remaining`;
    default:
      return `${remaining.toLocaleString()} remaining`;
  }
}

export function formatAchievementTriggerFallback(ach: Achievement): string {
  if (ach.unlockedByAction && ach.unlockedByAction.trim().length > 0) {
    return ach.unlockedByAction.trim();
  }
  switch (ach.id) {
    case 'first_workout':
      return 'Logged first fitness workout';
    case 'pushups_100':
      return 'Reached 100 logged pushups';
    case 'streak_7':
      return 'Completed a 7-day quest streak';
    case 'streak_14':
      return 'Completed a 14-day quest streak';
    case 'streak_30':
      return 'Completed a 30-day quest streak';
    case 'boss_defeat_1':
      return 'Defeated weekly Boss Battle';
    case 'study_500':
      return 'Reached 500 minutes of focused study';
    case 'business_income':
      return 'Reached 5,000 lifetime coins earned';
    case 'faithful_weekly':
      return 'Logged 7 complete 5-prayer days';
    case 'focus_first':
      return 'Completed 3 Focus Command sessions';
    case 'focus_sessions_10':
      return 'Completed 10 Focus Command sessions';
    case 'focus_hours_25':
      return 'Logged 25 hours in Focus Command';
    case 'quests_completed_10':
      return 'Completed 10 Daily Quests';
    case 'quests_completed_50':
      return 'Completed 50 Daily Quests';
    case 'goal_achieved_1':
      return 'Completed a long-term goal milestone';
    case 'guild_ally':
      return 'Joined a Guild';
    case 'legacy_nodes_3':
      return 'Unlocked 3 Legacy Tree milestones';
    case 'legacy_nodes_10':
      return 'Unlocked 10 Legacy Tree milestones';
    case 'attribute_lv5':
      return 'Reached Attribute Level 5';
    case 'attribute_lv10':
      return 'Reached Attribute Level 10';
    case 'faith_quran_50':
      return 'Read 50 pages of Quran';
    case 'business_deepwork_20':
      return 'Logged 20 hours of business deep work';
    case 'journey_moments_5':
      return 'Recorded 5 Journey moments or reflections';
    default:
      return `Unlocked via ${ach.category} progression`;
  }
}

export function sanitizePinnedAchievementIds(
  pinnedIds: string[] | undefined,
  achievements: Achievement[]
): string[] {
  if (!Array.isArray(pinnedIds) || pinnedIds.length === 0) return [];
  const unlockedIds = new Set(achievements.filter((a) => a.unlocked).map((a) => a.id));
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const id of pinnedIds) {
    if (typeof id === 'string' && unlockedIds.has(id) && !seen.has(id)) {
      seen.add(id);
      cleaned.push(id);
      if (cleaned.length >= MAX_PINNED_ACHIEVEMENTS) break;
    }
  }
  return cleaned;
}

export function hydrateAchievementsAndLifetimeCoins(raw: {
  achievements?: Achievement[] | null;
  pinnedAchievementIds?: string[];
  revealedAchievementIds?: string[];
  guildParticipationCount?: number;
  attributeXpLog?: AppState['attributeXpLog'];
  character?: Character | null;
  coinTransactions?: AppState['coinTransactions'];
}) {
  const achievements = normalizeAchievementsCatalog(raw.achievements);
  const pinnedAchievementIds = sanitizePinnedAchievementIds(raw.pinnedAchievementIds, achievements);
  const revealedAchievementIds = Array.from(
    new Set([
      ...(Array.isArray(raw.revealedAchievementIds)
        ? raw.revealedAchievementIds.filter((id): id is string => typeof id === 'string')
        : []),
      ...achievements.filter((a) => a.unlocked).map((a) => a.id)
    ])
  );
  const guildParticipationCount = Math.max(0, Math.floor(Number(raw.guildParticipationCount) || 0));
  const attributeXpLog = Array.isArray(raw.attributeXpLog) ? raw.attributeXpLog.slice(0, 250) : [];
  const lifetimeCoinsEarned = raw.character
    ? computeBackfilledLifetimeCoinsEarned({
        character: raw.character,
        coinTransactions: raw.coinTransactions,
        achievements
      })
    : 0;

  return {
    achievements,
    pinnedAchievementIds,
    revealedAchievementIds,
    guildParticipationCount,
    attributeXpLog,
    lifetimeCoinsEarned
  };
}

export interface AchievementsCodexSummary {
  achievements: Achievement[];
  unlockedCount: number;
  totalCount: number;
  totalCoinsFromAchievements: number;
  rarestUnlocked: { achievement: Achievement; rarity: AchievementRarity } | null;
  nextUp: {
    achievement: Achievement;
    progress: ClampedAchievementProgress;
    remainingLabel: string;
    rarity: AchievementRarity;
  } | null;
  recentlyUnlocked: Array<{
    achievement: Achievement;
    rarity: AchievementRarity;
    dateLabel: string;
    triggerAction: string;
  }>;
  pinnedAchievements: Achievement[];
}

export function buildAchievementsCodexSummary(state: AppState): AchievementsCodexSummary {
  const achievements = normalizeAchievementsCatalog(state.achievements);
  const unlocked = achievements.filter((a) => a.unlocked);
  const locked = achievements.filter((a) => !a.unlocked);

  const totalCoinsFromAchievements = unlocked.reduce(
    (sum, a) => sum + Math.max(0, Math.floor(a.rewardCoins || 0)),
    0
  );

  // Rarest unlocked (highest rarity rank, tie-broken by rewardCoins desc)
  let rarestUnlocked: AchievementsCodexSummary['rarestUnlocked'] = null;
  for (const ach of unlocked) {
    const rarity = getAchievementRarity(ach);
    if (
      !rarestUnlocked ||
      RARITY_RANK[rarity] > RARITY_RANK[rarestUnlocked.rarity] ||
      (RARITY_RANK[rarity] === RARITY_RANK[rarestUnlocked.rarity] &&
        ach.rewardCoins > rarestUnlocked.achievement.rewardCoins)
    ) {
      rarestUnlocked = { achievement: ach, rarity };
    }
  }

  // Closest-to-completion locked achievement ("Next Up")
  let nextUp: AchievementsCodexSummary['nextUp'] = null;
  if (locked.length > 0) {
    const rankedLocked = locked
      .map((ach) => {
        const progress = getClampedAchievementProgress(ach);
        return {
          ach,
          progress,
          ratio: progress.displayCurrent / Math.max(1, progress.goal),
          rarity: getAchievementRarity(ach)
        };
      })
      .sort((a, b) => {
        // Prefer highest completion ratio first
        if (b.ratio !== a.ratio) return b.ratio - a.ratio;
        // If both are at 0%, prefer approachable Common/lower-goal milestones first
        if (a.ratio === 0 && b.ratio === 0) {
          if (RARITY_RANK[a.rarity] !== RARITY_RANK[b.rarity]) {
            return RARITY_RANK[a.rarity] - RARITY_RANK[b.rarity];
          }
          return a.progress.goal - b.progress.goal;
        }
        return a.progress.remaining - b.progress.remaining;
      });

    const top = rankedLocked[0];
    nextUp = {
      achievement: top.ach,
      progress: top.progress,
      remainingLabel: formatAchievementRemainingLabel(top.ach),
      rarity: top.rarity
    };
  }

  // Recently Unlocked timeline (newest date first)
  const recentlyUnlocked = [...unlocked]
    .sort((a, b) => {
      const da = a.unlockedAt || '';
      const db = b.unlockedAt || '';
      if (da !== db) return db.localeCompare(da);
      return RARITY_RANK[getAchievementRarity(b)] - RARITY_RANK[getAchievementRarity(a)];
    })
    .map((ach) => ({
      achievement: ach,
      rarity: getAchievementRarity(ach),
      dateLabel: ach.unlockedAt && ach.unlockedAt.trim().length > 0 ? ach.unlockedAt : 'Recorded earlier',
      triggerAction: formatAchievementTriggerFallback(ach)
    }));

  const pinnedIds = sanitizePinnedAchievementIds(state.pinnedAchievementIds, achievements);
  const pinnedAchievements = pinnedIds
    .map((id) => achievements.find((a) => a.id === id))
    .filter((a): a is Achievement => Boolean(a));

  return {
    achievements,
    unlockedCount: unlocked.length,
    totalCount: achievements.length,
    totalCoinsFromAchievements,
    rarestUnlocked,
    nextUp,
    recentlyUnlocked,
    pinnedAchievements
  };
}
