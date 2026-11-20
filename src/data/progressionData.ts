import {
  AppState,
  CoinTransactionRecord,
  LevelUpHistoryRecord,
  ProgressionMilestone,
  Quest
} from '../types';

/**
 * Canonical Hardcore Escalating XP Curve:
 *   XP_required(level) = round(500 + 150 * (level - 1)^1.25)
 *
 * Verified progression checkpoints:
 *   Level 1 -> 2 :    500 XP
 *   Level 2 -> 3 :    650 XP
 *   Level 3 -> 4 :    857 XP
 *   Level 4 -> 5 :  1,092 XP
 *   Level 5 -> 6 :  1,349 XP
 *   Level 10->11 :  2,838 XP
 *   Level 20->21 :  6,450 XP
 *   Level 30->31 : 10,595 XP
 *   Level 50->51 : 19,946 XP
 *   Level 100->101: 47,342 XP
 */
export function calculateXpNeeded(level: number): number {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  return Math.round(500 + 150 * Math.pow(safeLevel - 1, 1.25));
}

/**
 * Rebalanced Attribute XP Curve:
 * Prevents single-mission stat level-ups from cascading free character levels.
 */
export function calculateStatXpNeeded(level: number): number {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  return Math.round(150 + 75 * Math.pow(safeLevel - 1, 1.15));
}

/**
 * Rebalanced Mission Track XP Curve
 */
export function calculateMissionXpNeeded(level: number): number {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  return Math.round(300 + 100 * Math.pow(safeLevel - 1, 1.2));
}

/**
 * Canonical Difficulty Reward Tiers (used across daily quests, goal missions, and custom missions)
 */
export const QUEST_REWARD_TIERS: Record<
  Quest['difficulty'],
  { xp: number; coins: number; label: string }
> = {
  easy: { xp: 15, coins: 8, label: 'Easy (+15 XP / 8 CR)' },
  medium: { xp: 30, coins: 18, label: 'Medium (+30 XP / 18 CR)' },
  hard: { xp: 55, coins: 35, label: 'Hard (+55 XP / 35 CR)' },
  extreme: { xp: 90, coins: 60, label: 'Extreme (+90 XP / 60 CR)' }
};

/**
 * Canonical Identity Frame Coin Pricing by Rarity
 * (Founder Exclusive and Mythic frames are never purchasable with coins.)
 */
export const FRAME_RARITY_COIN_PRICES = {
  common: 1500,
  rare: 3500,
  epic: 7500,
  legendary: 15000
} as const;

/**
 * Modest coin bonuses on character level-up (non-inflationary)
 */
export const STANDARD_LEVEL_UP_COIN_BONUS = 25;
export const STAT_LEVEL_UP_COIN_BONUS = 10;
export const MISSION_LEVEL_UP_COIN_BONUS = 15;

/**
 * Prestige High-Level Milestones
 * Connected to real rank progression, cosmetic eligibility, and My Journey records.
 */
export const PROGRESSION_MILESTONES: ProgressionMilestone[] = [
  {
    level: 5,
    title: 'Early Discipline',
    subtitle: 'Foundational Rhythm Established',
    tier: 'early',
    description:
      'You moved past initial impulse and proved you can return across consecutive days of deliberate effort.',
    coinBonus: 50,
    unlockedFeatures: [
      'Rank D Advancement',
      'Rare Identity Frame Eligibility (Tactical Steel & Tungsten Sentry)'
    ]
  },
  {
    level: 10,
    title: 'Established Consistency',
    subtitle: 'Sustained Habit Architecture',
    tier: 'established',
    description:
      'Consistency is no longer accidental. Your daily habits and execution blocks form a durable personal baseline.',
    coinBonus: 75,
    unlockedFeatures: [
      'Rank C Advancement',
      'Established Consistency Chronicle Record'
    ]
  },
  {
    level: 20,
    title: 'Advanced Progression',
    subtitle: 'Command-Grade Execution',
    tier: 'advanced',
    description:
      'Months of verifiable focus, physical effort, and discipline have compounded into unmistakable capability.',
    coinBonus: 125,
    unlockedFeatures: [
      'Rank B Advancement',
      'Commander Aegis Progression Frame Unlocked (Lv. 20)',
      'Epic Identity Frame Eligibility (Crimson Vanguard unlocked at Lv. 15+)'
    ]
  },
  {
    level: 30,
    title: 'Elite Progression',
    subtitle: 'High-Discipline Mastery',
    tier: 'elite',
    description:
      'You belong to a rare tier of sustained self-mastery built through real-world execution over extended time.',
    coinBonus: 200,
    unlockedFeatures: [
      'Rank A Advancement',
      'Legendary Frame Level Gate Met (Sovereign Noir eligible with 30-day streak or 5 achievements)'
    ]
  },
  {
    level: 50,
    title: 'Exceptional Long-Term Achievement',
    subtitle: 'Enduring Personal Mastery',
    tier: 'exceptional',
    description:
      'Halfway to the lifetime summit—a testament to years of unshakeable standards and quiet persistence.',
    coinBonus: 300,
    unlockedFeatures: [
      'Rank S Advancement',
      'Exceptional Mastery Chronicle Seal'
    ]
  },
  {
    level: 100,
    title: 'Legendary Lifetime Milestone',
    subtitle: 'Apex Personal Legacy',
    tier: 'legendary',
    description:
      'The ultimate lifetime progression benchmark in ARISE—earned exclusively through extraordinary long-term devotion.',
    coinBonus: 500,
    unlockedFeatures: [
      'National Level Advancement',
      'Legendary Lifetime Chronicle Seal'
    ]
  }
];

export function getMilestoneForLevel(level: number): ProgressionMilestone | undefined {
  return PROGRESSION_MILESTONES.find((m) => m.level === level);
}

export function getMilestonesCrossed(oldLevel: number, newLevel: number): ProgressionMilestone[] {
  if (newLevel <= oldLevel) return [];
  return PROGRESSION_MILESTONES.filter((m) => m.level > oldLevel && m.level <= newLevel);
}

export function getNextProgressionMilestone(currentLevel: number): ProgressionMilestone | null {
  return PROGRESSION_MILESTONES.find((m) => m.level > currentLevel) || null;
}

export function getLevelUpCoinBonus(levelReached: number): number {
  const milestone = getMilestoneForLevel(levelReached);
  return milestone ? milestone.coinBonus : STANDARD_LEVEL_UP_COIN_BONUS;
}

export function getRankTitleForLevel(level: number): string {
  if (level >= 140) return 'Shadow Monarch';
  if (level >= 120) return 'Monarch';
  if (level >= 100) return 'National Level';
  if (level >= 85) return 'Rank SSS';
  if (level >= 70) return 'Rank SS';
  if (level >= 50) return 'Rank S';
  if (level >= 30) return 'Rank A';
  if (level >= 20) return 'Rank B';
  if (level >= 10) return 'Rank C';
  if (level >= 5) return 'Rank D';
  return 'Rank E';
}

/**
 * Append a validated coin transaction while keeping the stored ledger compact (max 100 entries).
 */
export function appendCoinTransaction(
  existing: CoinTransactionRecord[] | undefined,
  entry: Omit<CoinTransactionRecord, 'id' | 'timestamp'> & { id?: string; timestamp?: string }
): CoinTransactionRecord[] {
  const list = Array.isArray(existing) ? existing : [];
  if (!Number.isFinite(entry.amount) || entry.amount === 0) {
    return list;
  }

  const record: CoinTransactionRecord = {
    id: entry.id || `ctx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: entry.timestamp || new Date().toISOString(),
    type: entry.type,
    amount: Math.abs(Math.round(entry.amount)),
    balanceAfter: Math.max(0, Math.round(entry.balanceAfter)),
    source: entry.source,
    referenceId: entry.referenceId
  };

  return [record, ...list].slice(0, 100);
}

export interface LevelUpCelebrationData {
  active: boolean;
  oldLevel: number;
  newLevel: number;
  previousRank: string;
  newRank: string;
  rankPromoted: boolean;
  xpMilestoneAchieved: number;
  nextLevelXpRequired: number;
  milestone: ProgressionMilestone | null;
  isMajorMilestone: boolean;
  unlockedRewards: string[];
  newlyUnlockedAchievements: string[];
  recordedInJourney: boolean;
}

export function buildLevelUpCelebrationData(
  prevState: AppState,
  nextState: AppState
): LevelUpCelebrationData | null {
  const oldLevel = prevState.character?.level || 1;
  const newLevel = nextState.character?.level || 1;
  if (newLevel <= oldLevel || !nextState.character) return null;

  const previousRank = prevState.character?.rank || getRankTitleForLevel(oldLevel);
  const newRank = nextState.character.rank || getRankTitleForLevel(newLevel);
  const rankPromoted = newRank !== previousRank;

  const crossedMilestones = getMilestonesCrossed(oldLevel, newLevel);
  const primaryMilestone = crossedMilestones.length > 0
    ? crossedMilestones[crossedMilestones.length - 1]
    : null;

  // XP milestone achieved is the threshold required for the highest level transition crossed
  const xpMilestoneAchieved = calculateXpNeeded(newLevel - 1);
  const nextLevelXpRequired = calculateXpNeeded(newLevel);

  // Collect genuine unlocks that happened on this transition
  const unlockedRewards: string[] = [];

  if (rankPromoted) {
    unlockedRewards.push(`Rank Promotion: ${previousRank} → ${newRank}`);
  }

  // Newly unlocked frames (e.g. Level 20 Commander Aegis)
  const prevFrames = new Set(prevState.character?.unlockedFrames || []);
  const nextFrames = nextState.character.unlockedFrames || [];
  nextFrames.forEach((fid) => {
    if (!prevFrames.has(fid)) {
      unlockedRewards.push(`Identity Frame Unlocked: ${fid === 'frame_commander' ? 'Commander Aegis' : fid}`);
    }
  });

  // Frame eligibility gates newly opened at Lv5, Lv15, Lv30
  if (oldLevel < 5 && newLevel >= 5) {
    unlockedRewards.push('Rare Identity Frame Eligibility Unlocked (Tactical Steel & Tungsten Sentry)');
  }
  if (oldLevel < 15 && newLevel >= 15) {
    unlockedRewards.push('Epic Identity Frame Eligibility Unlocked (Crimson Vanguard)');
  }
  if (oldLevel < 20 && newLevel >= 20 && !unlockedRewards.some((r) => r.includes('Commander Aegis'))) {
    unlockedRewards.push('Commander Aegis Identity Frame Unlocked');
  }
  if (oldLevel < 30 && newLevel >= 30) {
    unlockedRewards.push('Legendary Level Gate Reached (Sovereign Noir eligible with 30-day streak or 5 achievements)');
  }

  // Newly unlocked titles
  const prevTitles = new Set(prevState.character?.titles || []);
  (nextState.character.titles || []).forEach((title) => {
    if (!prevTitles.has(title)) {
      unlockedRewards.push(`Title Earned: ${title}`);
    }
  });

  // Modest level-up reserve bonus
  let totalLevelCoins = 0;
  for (let lv = oldLevel + 1; lv <= newLevel; lv++) {
    totalLevelCoins += getLevelUpCoinBonus(lv);
  }
  if (totalLevelCoins > 0) {
    unlockedRewards.push(`+${totalLevelCoins.toLocaleString()} Coins Progression Reserve`);
  }

  // Newly unlocked achievements
  const prevAch = new Set((prevState.achievements || []).filter((a) => a.unlocked).map((a) => a.id));
  const newlyUnlockedAchievements = (nextState.achievements || [])
    .filter((a) => a.unlocked && !prevAch.has(a.id))
    .map((a) => a.name);

  return {
    active: true,
    oldLevel,
    newLevel,
    previousRank,
    newRank,
    rankPromoted,
    xpMilestoneAchieved,
    nextLevelXpRequired,
    milestone: primaryMilestone,
    isMajorMilestone: Boolean(primaryMilestone || rankPromoted),
    unlockedRewards,
    newlyUnlockedAchievements,
    recordedInJourney: true
  };
}

export function createLevelUpHistoryRecords(
  oldLevel: number,
  newLevel: number,
  dateStr: string,
  unlockedAchievementNames: string[] = []
): LevelUpHistoryRecord[] {
  if (newLevel <= oldLevel) return [];
  const recordedAt = new Date().toISOString();
  const records: LevelUpHistoryRecord[] = [];

  for (let lv = oldLevel + 1; lv <= newLevel; lv++) {
    const milestone = getMilestoneForLevel(lv);
    const prevRank = getRankTitleForLevel(lv - 1);
    const currRank = getRankTitleForLevel(lv);
    const rewards: string[] = [];

    if (currRank !== prevRank) {
      rewards.push(`Promoted to ${currRank}`);
    }
    if (milestone) {
      rewards.push(...milestone.unlockedFeatures);
    } else if (lv === 15) {
      rewards.push('Epic Identity Frame Eligibility (Crimson Vanguard)');
    }
    rewards.push(`+${getLevelUpCoinBonus(lv)} Coins Progression Reserve`);

    records.push({
      id: `lvl_${lv}_${dateStr}_${Math.random().toString(36).slice(2, 6)}`,
      levelReached: lv,
      previousLevel: lv - 1,
      date: dateStr,
      recordedAt,
      xpMilestone: calculateXpNeeded(lv - 1),
      rank: currRank,
      milestoneTitle: milestone?.title,
      milestoneDescription: milestone?.description,
      isMajorMilestone: Boolean(milestone || currRank !== prevRank),
      unlockedRewards: Array.from(new Set(rewards)),
      relevantAchievements: lv === newLevel ? unlockedAchievementNames : []
    });
  }

  return records;
}
