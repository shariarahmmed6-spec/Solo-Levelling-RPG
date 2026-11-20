import {
  AppState,
  CrateMilestoneClaim,
  SupplyCrateId,
  SupplyCrateRarity
} from '../types';

export interface CrateRewardPreviewItem {
  id: string;
  name: string;
  category: 'Coins' | 'XP' | 'Recovery Supply' | 'Identity Frame' | 'Exclusive Title' | 'System Fragment';
  rarity: SupplyCrateRarity;
  detail: string;
  guaranteed?: boolean;
}

export interface SupplyCrateDefinition {
  id: SupplyCrateId;
  name: string;
  tierLabel: 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';
  rarity: SupplyCrateRarity;
  shortDescription: string;
  earnSummary: string;
  materialSpec: string;
  rewardPreviews: CrateRewardPreviewItem[];
}

export interface CrateMilestoneProgress {
  claimKey: string;
  crateId: SupplyCrateId;
  title: string;
  metricLabel: string;
  current: number;
  target: number;
  unit: string;
  percent: number;
  completed: boolean;
  claimed: boolean;
  claimable: boolean;
  remainingText: string;
}

export interface TierProgressionSummary {
  crate: SupplyCrateDefinition;
  ownedQuantity: number;
  openedCount: number;
  milestones: CrateMilestoneProgress[];
  claimableMilestones: CrateMilestoneProgress[];
  primaryMilestone: CrateMilestoneProgress;
  overallPercent: number;
}

export const SUPPLY_CRATE_CATALOG: SupplyCrateDefinition[] = [
  {
    id: 'crate_common',
    name: 'Standard Supply Crate',
    tierLabel: 'COMMON',
    rarity: 'common',
    shortDescription:
      'Utilitarian graphite-steel container allocated for sustained daily discipline and task sweeps.',
    earnSummary: 'Earn through 3-day streaks and daily task clears.',
    materialSpec: 'Stamped Matte Graphite Steel · Dual Spring Clasps',
    rewardPreviews: [
      {
        id: 'common_coins',
        name: '25 – 60 ARISE Coins',
        category: 'Coins',
        rarity: 'common',
        detail: 'Guaranteed operational credit allocation',
        guaranteed: true
      },
      {
        id: 'common_xp',
        name: '20 – 45 Operative XP',
        category: 'XP',
        rarity: 'common',
        detail: 'Guaranteed progression credit',
        guaranteed: true
      },
      {
        id: 'common_supplies',
        name: 'HP Potion or Energy Surge',
        category: 'Recovery Supply',
        rarity: 'common',
        detail: 'Field recovery supply added directly to inventory',
        guaranteed: true
      },
      {
        id: 'common_frag24',
        name: 'Fragment #24 · Crate Infiltrator',
        category: 'System Fragment',
        rarity: 'rare',
        detail: 'Unlocks on your first opened supply cache'
      }
    ]
  },
  {
    id: 'chest_rare',
    name: 'Reinforced Cache',
    tierLabel: 'RARE',
    rarity: 'rare',
    shortDescription:
      'Machined tungsten-armored lockbox issued for 7-day streak consistency and weekly sprint clears.',
    earnSummary: 'Earn through weekly sprints and 7-day streaks.',
    materialSpec: 'Anodized Tungsten Armor · Optical Seal Strip',
    rewardPreviews: [
      {
        id: 'rare_coins',
        name: '75 – 160 ARISE Coins',
        category: 'Coins',
        rarity: 'rare',
        detail: 'Guaranteed operational bounty (+40 coin reserve fallback)',
        guaranteed: true
      },
      {
        id: 'rare_xp',
        name: '50 – 110 Operative XP',
        category: 'XP',
        rarity: 'rare',
        detail: 'Guaranteed weekly progression boost',
        guaranteed: true
      },
      {
        id: 'rare_frames',
        name: 'Tactical Steel or Tungsten Sentry',
        category: 'Identity Frame',
        rarity: 'rare',
        detail: 'Unowned rare identity frame drop (zero duplicates)'
      },
      {
        id: 'rare_potion',
        name: 'HP Recovery Potion',
        category: 'Recovery Supply',
        rarity: 'common',
        detail: 'Field recovery allocation when frames are owned'
      }
    ]
  },
  {
    id: 'chest_epic',
    name: 'Senior Command Cache',
    tierLabel: 'EPIC',
    rarity: 'epic',
    shortDescription:
      'High-clearance obsidian carbon vault forged for 30-day discipline streaks and major milestone clears.',
    earnSummary: 'Earn through 30-day streaks and major milestone clears.',
    materialSpec: 'Chamfered Obsidian Carbon · Dual Compression Locks',
    rewardPreviews: [
      {
        id: 'epic_coins',
        name: '180 – 380 ARISE Coins',
        category: 'Coins',
        rarity: 'epic',
        detail: 'Guaranteed command treasury disbursement (+100 bonus fallback)',
        guaranteed: true
      },
      {
        id: 'epic_xp',
        name: '100 – 220 Operative XP',
        category: 'XP',
        rarity: 'epic',
        detail: 'Guaranteed high-clearance experience yield',
        guaranteed: true
      },
      {
        id: 'epic_frame',
        name: 'Crimson Vanguard',
        category: 'Identity Frame',
        rarity: 'epic',
        detail: 'Unowned epic identity frame drop'
      },
      {
        id: 'epic_titles',
        name: 'Knight Sentry · Dungeon Raider · White Flame Lord',
        category: 'Exclusive Title',
        rarity: 'epic',
        detail: 'Unowned command title (bonus coins if all owned)'
      },
      {
        id: 'epic_frag57',
        name: 'Fragment #57 · Monarch’s Relic Crate',
        category: 'System Fragment',
        rarity: 'epic',
        detail: 'Unlocks on your first Epic or Legendary cache'
      }
    ]
  },
  {
    id: 'chest_legendary',
    name: 'Sovereign Reliquary',
    tierLabel: 'LEGENDARY',
    rarity: 'legendary',
    shortDescription:
      'Architectural obsidian-titanium reliquary reserved for 60+ day streaks and peak achievements.',
    earnSummary: 'Earn through 60+ day streaks and peak achievements.',
    materialSpec: 'Milled Dark Titanium & Obsidian · Sovereign Core Seal',
    rewardPreviews: [
      {
        id: 'leg_coins',
        name: '450 – 900 ARISE Coins',
        category: 'Coins',
        rarity: 'legendary',
        detail: 'Guaranteed sovereign reserve (+250 bonus if frame owned)',
        guaranteed: true
      },
      {
        id: 'leg_xp',
        name: '220 – 450 Operative XP',
        category: 'XP',
        rarity: 'legendary',
        detail: 'Guaranteed apex operative XP grant',
        guaranteed: true
      },
      {
        id: 'leg_frame',
        name: 'Sovereign Noir',
        category: 'Identity Frame',
        rarity: 'legendary',
        detail: 'Guaranteed unowned legendary identity frame'
      },
      {
        id: 'leg_title',
        name: 'Shadow Monarch Legacy',
        category: 'Exclusive Title',
        rarity: 'legendary',
        detail: 'Exclusive permanent sovereign operative title',
        guaranteed: true
      },
      {
        id: 'leg_frag57',
        name: 'Fragment #57 · Monarch’s Relic Crate',
        category: 'System Fragment',
        rarity: 'epic',
        detail: 'Guaranteed if not yet discovered'
      }
    ]
  }
];

export function getCrateDefinition(crateId: string): SupplyCrateDefinition | undefined {
  return SUPPLY_CRATE_CATALOG.find((c) => c.id === crateId);
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCrateOwnedCount(state: Pick<AppState, 'inventory'>, crateId: SupplyCrateId): number {
  const items = Array.isArray(state.inventory) ? state.inventory : [];
  const match = items.find((i) => i.id === crateId || i.type === crateId);
  return match && Number.isFinite(match.quantity) ? Math.max(0, Math.floor(match.quantity)) : 0;
}

/**
 * Evaluate real, verifiable merit-based Supply Cache milestones from actual AppState data.
 * Never fabricates progress or grants unverified claims.
 */
export function evaluateCrateProgression(
  state: AppState,
  todayKey: string = getLocalDateKey()
): {
  tiers: TierProgressionSummary[];
  allMilestones: CrateMilestoneProgress[];
  claimableMilestones: CrateMilestoneProgress[];
  totalAvailableCrates: number;
  totalOpenedCrates: number;
} {
  const claimedKeys = new Set<string>(
    (state.crateClaims || []).map((c) => c.claimKey)
  );
  const history = Array.isArray(state.crateHistory) ? state.crateHistory : [];

  const currentStreak = Math.max(0, Number(state.streak?.currentStreak ?? 0));
  const longestStreak = Math.max(currentStreak, Number(state.streak?.longestStreak ?? 0));
  const level = Math.max(1, Number(state.character?.level ?? 1));

  const quests = Array.isArray(state.quests) ? state.quests : [];
  const todayQuests = quests.filter((q) => q.date === todayKey);
  const todayCompleted = todayQuests.filter((q) => q.completed).length;
  const todayTotal = todayQuests.length;
  const totalCompletedQuests = quests.filter((q) => q.completed).length;

  const missions = Array.isArray(state.missions) ? state.missions : [];
  const completedWeeklyObjectives = missions.reduce(
    (sum, m) => sum + (m.weeklyObjectives || []).filter((o) => o.completed).length,
    0
  );
  const completedMonthlyObjectives = missions.reduce(
    (sum, m) => sum + (m.monthlyObjectives || []).filter((o) => o.completed).length,
    0
  );

  const bossTasks = state.bossBattle?.tasks || [];
  const completedBossTasks = bossTasks.filter((t) => t.completed).length;
  const bossDefeated = Boolean(
    state.bossBattle?.completed || missions.some((m) => m.bossBattle?.completed)
  );
  const bossWeekKey = state.bossBattle?.weekStartDate || todayKey.slice(0, 7);

  const achievements = Array.isArray(state.achievements) ? state.achievements : [];
  const unlockedAchievements = achievements.filter((a) => a.unlocked).length;

  const buildMilestone = (params: {
    claimKey: string;
    crateId: SupplyCrateId;
    title: string;
    metricLabel: string;
    current: number;
    target: number;
    unit: string;
    completedOverride?: boolean;
    remainingOverride?: string;
  }): CrateMilestoneProgress => {
    const safeTarget = Math.max(1, params.target);
    const safeCurrent = Math.max(0, params.current);
    const completed =
      params.completedOverride !== undefined
        ? params.completedOverride
        : safeCurrent >= safeTarget;
    const claimed = claimedKeys.has(params.claimKey);
    const percent = completed
      ? 100
      : Math.min(99, Math.round((safeCurrent / safeTarget) * 100));
    const remaining = Math.max(0, safeTarget - safeCurrent);

    return {
      claimKey: params.claimKey,
      crateId: params.crateId,
      title: params.title,
      metricLabel: params.metricLabel,
      current: Math.min(safeCurrent, safeTarget),
      target: safeTarget,
      unit: params.unit,
      percent,
      completed,
      claimed,
      claimable: completed && !claimed,
      remainingText: completed
        ? claimed
          ? 'Already claimed'
          : 'Requirement verified — ready to claim'
        : params.remainingOverride || `${remaining} more ${params.unit} needed`
    };
  };

  // --- COMMON: 3-day streaks & daily task clears ---
  const commonMilestones: CrateMilestoneProgress[] = [
    buildMilestone({
      claimKey: 'common_streak_3',
      crateId: 'crate_common',
      title: '3-Day Discipline Streak',
      metricLabel: 'Streak',
      current: longestStreak,
      target: 3,
      unit: 'days'
    }),
    buildMilestone({
      claimKey: `common_daily_clear_${todayKey}`,
      crateId: 'crate_common',
      title: 'Daily Task Sweep',
      metricLabel: 'Today’s Tasks',
      current: todayCompleted,
      target: Math.max(1, todayTotal),
      unit: 'tasks',
      completedOverride: todayTotal > 0 && todayCompleted >= todayTotal,
      remainingOverride:
        todayTotal === 0
          ? 'Complete today’s daily quests to earn'
          : `${Math.max(0, todayTotal - todayCompleted)} daily task${todayTotal - todayCompleted === 1 ? '' : 's'} remaining today`
    }),
    buildMilestone({
      claimKey: 'common_quests_5',
      crateId: 'crate_common',
      title: '5 Completed Daily Tasks',
      metricLabel: 'Tasks Cleared',
      current: totalCompletedQuests,
      target: 5,
      unit: 'tasks'
    })
  ];

  // --- RARE: Weekly sprints & 7-day streaks ---
  const rareMilestones: CrateMilestoneProgress[] = [
    buildMilestone({
      claimKey: 'rare_streak_7',
      crateId: 'chest_rare',
      title: '7-Day Discipline Streak',
      metricLabel: 'Streak',
      current: longestStreak,
      target: 7,
      unit: 'days'
    }),
    buildMilestone({
      claimKey: 'rare_weekly_sprint_1',
      crateId: 'chest_rare',
      title: 'Weekly Mission Sprint',
      metricLabel: 'Weekly Objectives',
      current: completedWeeklyObjectives,
      target: 1,
      unit: 'objective'
    }),
    buildMilestone({
      claimKey: `rare_boss_sprint_${bossWeekKey}`,
      crateId: 'chest_rare',
      title: 'Weekly Boss Sprint (2 Tasks)',
      metricLabel: 'Boss Tasks',
      current: completedBossTasks,
      target: 2,
      unit: 'tasks'
    })
  ];

  // --- EPIC: 30-day streaks & major milestone clears ---
  const epicMilestones: CrateMilestoneProgress[] = [
    buildMilestone({
      claimKey: 'epic_streak_30',
      crateId: 'chest_epic',
      title: '30-Day Discipline Streak',
      metricLabel: 'Streak',
      current: longestStreak,
      target: 30,
      unit: 'days'
    }),
    buildMilestone({
      claimKey: 'epic_achievements_3',
      crateId: 'chest_epic',
      title: 'Major Milestone Clears (3 Achievements)',
      metricLabel: 'Achievements',
      current: unlockedAchievements,
      target: 3,
      unit: 'achievements'
    }),
    buildMilestone({
      claimKey: 'epic_level_10',
      crateId: 'chest_epic',
      title: 'Senior Command Level 10',
      metricLabel: 'Operative Level',
      current: level,
      target: 10,
      unit: 'levels'
    }),
    buildMilestone({
      claimKey: 'epic_monthly_milestone_1',
      crateId: 'chest_epic',
      title: 'Monthly Objective Clear',
      metricLabel: 'Monthly Objectives',
      current: completedMonthlyObjectives,
      target: 1,
      unit: 'objective'
    })
  ];

  // --- LEGENDARY: 60+ day streaks & peak achievements ---
  const legendaryMilestones: CrateMilestoneProgress[] = [
    buildMilestone({
      claimKey: 'legendary_streak_60',
      crateId: 'chest_legendary',
      title: '60-Day Sovereign Streak',
      metricLabel: 'Streak',
      current: longestStreak,
      target: 60,
      unit: 'days'
    }),
    buildMilestone({
      claimKey: 'legendary_achievements_6',
      crateId: 'chest_legendary',
      title: 'Peak Achievement Mastery (6 Unlocked)',
      metricLabel: 'Peak Achievements',
      current: unlockedAchievements,
      target: 6,
      unit: 'achievements'
    }),
    buildMilestone({
      claimKey: `legendary_boss_${bossWeekKey}`,
      crateId: 'chest_legendary',
      title: 'Weekly Boss Defeat',
      metricLabel: 'Boss Clear',
      current: bossDefeated ? 1 : 0,
      target: 1,
      unit: 'boss clear'
    })
  ];

  const milestoneMap: Record<SupplyCrateId, CrateMilestoneProgress[]> = {
    crate_common: commonMilestones,
    chest_rare: rareMilestones,
    chest_epic: epicMilestones,
    chest_legendary: legendaryMilestones
  };

  const tiers: TierProgressionSummary[] = SUPPLY_CRATE_CATALOG.map((crate) => {
    const milestones = milestoneMap[crate.id];
    const claimable = milestones.filter((m) => m.claimable);
    const unclaimedIncomplete = milestones
      .filter((m) => !m.claimed)
      .sort((a, b) => b.percent - a.percent);

    const primaryMilestone =
      claimable[0] || unclaimedIncomplete[0] || milestones[0];

    const ownedQuantity = getCrateOwnedCount(state, crate.id);
    const openedCount = history.filter((h) => h.crateId === crate.id).length;

    return {
      crate,
      ownedQuantity,
      openedCount,
      milestones,
      claimableMilestones: claimable,
      primaryMilestone,
      overallPercent: primaryMilestone.percent
    };
  });

  const allMilestones = tiers.flatMap((t) => t.milestones);
  const claimableMilestones = tiers.flatMap((t) => t.claimableMilestones);
  const totalAvailableCrates = tiers.reduce((sum, t) => sum + t.ownedQuantity, 0);

  return {
    tiers,
    allMilestones,
    claimableMilestones,
    totalAvailableCrates,
    totalOpenedCrates: history.length
  };
}

/**
 * Contextually selects the default Featured Supply Cache:
 * 1. Highest-rarity crate the user currently owns (> 0 available), OR
 * 2. Highest-rarity crate with a verified claimable milestone, OR
 * 3. Tier with the closest real earning progress (highest percentage toward next crate).
 */
export function selectContextualFeaturedCrateId(
  tiers: TierProgressionSummary[]
): SupplyCrateId {
  const prestigeOrder: SupplyCrateId[] = [
    'chest_legendary',
    'chest_epic',
    'chest_rare',
    'crate_common'
  ];

  for (const id of prestigeOrder) {
    const found = tiers.find((t) => t.crate.id === id);
    if (found && found.ownedQuantity > 0) return id;
  }

  for (const id of prestigeOrder) {
    const found = tiers.find((t) => t.crate.id === id);
    if (found && found.claimableMilestones.length > 0) return id;
  }

  const byClosest = [...tiers].sort((a, b) => b.overallPercent - a.overallPercent);
  return byClosest[0]?.crate.id || 'crate_common';
}

/**
 * Pure state transition to claim a verified earned Supply Cache milestone.
 * Validates eligibility against real state data and enforces strict idempotency via `claimKey`.
 */
export function claimEarnedCrateInState(
  state: AppState,
  claimKey: string,
  todayKey: string = getLocalDateKey()
): {
  success: boolean;
  error?: string;
  alreadyClaimed?: boolean;
  crateId?: SupplyCrateId;
  claim?: CrateMilestoneClaim;
  newState: AppState;
} {
  if (!state.character) {
    return { success: false, error: 'Operative profile not initialized.', newState: state };
  }

  const evaluation = evaluateCrateProgression(state, todayKey);
  const targetMilestone = evaluation.allMilestones.find((m) => m.claimKey === claimKey);

  if (!targetMilestone) {
    return { success: false, error: 'Invalid supply cache milestone.', newState: state };
  }

  if (targetMilestone.claimed) {
    return {
      success: false,
      alreadyClaimed: true,
      error: `${targetMilestone.title} has already been claimed.`,
      newState: state
    };
  }

  if (!targetMilestone.completed) {
    return {
      success: false,
      error: `Requirement not met: ${targetMilestone.remainingText}.`,
      newState: state
    };
  }

  const crateDef = getCrateDefinition(targetMilestone.crateId);
  if (!crateDef) {
    return { success: false, error: 'Supply cache tier not found.', newState: state };
  }

  const nowIso = new Date().toISOString();
  const newClaim: CrateMilestoneClaim = {
    claimKey: targetMilestone.claimKey,
    crateId: targetMilestone.crateId,
    sourceLabel: targetMilestone.title,
    claimedAt: nowIso
  };

  const existingInventory = Array.isArray(state.inventory) ? [...state.inventory] : [];
  const idx = existingInventory.findIndex(
    (item) => item.id === targetMilestone.crateId || item.type === targetMilestone.crateId
  );

  if (idx !== -1) {
    existingInventory[idx] = {
      ...existingInventory[idx],
      quantity: Math.max(0, Number(existingInventory[idx].quantity || 0)) + 1
    };
  } else {
    existingInventory.push({
      id: crateDef.id,
      name: crateDef.name,
      type: crateDef.id,
      description: crateDef.shortDescription,
      quantity: 1,
      rarity: crateDef.rarity,
      icon:
        crateDef.rarity === 'legendary'
          ? 'Crown'
          : crateDef.rarity === 'epic'
          ? 'Gem'
          : 'Box'
    });
  }

  const nextClaims = [...(state.crateClaims || []), newClaim];

  return {
    success: true,
    crateId: targetMilestone.crateId,
    claim: newClaim,
    newState: {
      ...state,
      inventory: existingInventory,
      crateClaims: nextClaims
    }
  };
}
