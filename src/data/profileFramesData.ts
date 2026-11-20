import { AppState, ProfileFrame } from '../types';
import { FRAME_RARITY_COIN_PRICES } from './progressionData';

export const DEFAULT_FRAME_ID = 'frame_default';

// Backward-compatible mapping for any deprecated/typo IDs persisted in older states
const LEGACY_FRAME_ID_ALIASES: Record<string, string> = {
  frame_monarch_shadow: 'frame_origin'
};

export const ALL_PROFILE_FRAMES: ProfileFrame[] = [
  {
    id: 'frame_default',
    name: 'Standard Operative',
    description: 'Precision machined dark graphite casing with calibrated tactical ticks.',
    rarity: 'common',
    unlockType: 'default',
    unlockRequirement: 'Default Unlock',
    borderStyle: 'border-2 border-[#383844]',
    glowColor: '#A1A1AA'
  },
  {
    id: 'frame_bronze',
    name: 'Graphite Vanguard',
    description: 'Brushed gunmetal bezel with reinforced corner brackets for committed operatives.',
    rarity: 'common',
    unlockType: 'coins',
    unlockRequirement: '1,500 Coins',
    coinCost: FRAME_RARITY_COIN_PRICES.common,
    borderStyle: 'border-2 border-[#71717A]',
    glowColor: '#A1A1AA'
  },
  {
    id: 'frame_emerald',
    name: 'Tactical Steel',
    description: 'Beveled titanium chassis with precision corner bolts and matte metallic finish.',
    rarity: 'rare',
    unlockType: 'coins',
    unlockRequirement: '3,500 Coins · Min. Level 5 (or Rare Cache)',
    coinCost: FRAME_RARITY_COIN_PRICES.rare,
    requiredLevel: 5,
    crateTiers: ['chest_rare'],
    borderStyle: 'border-2 border-[#A1A1AA]',
    glowColor: '#D4D4D8'
  },
  {
    id: 'frame_cyber_blue',
    name: 'Tungsten Sentry',
    description: 'Heavy-gauge chamfered steel collar engineered for sustained deep-work focus.',
    rarity: 'rare',
    unlockType: 'crate',
    unlockRequirement: '3,500 Coins · Min. Level 5 (or Rare Cache)',
    coinCost: FRAME_RARITY_COIN_PRICES.rare,
    requiredLevel: 5,
    crateTiers: ['chest_rare'],
    borderStyle: 'border-2 border-[#D4D4D8]',
    glowColor: '#E4E4E7'
  },
  {
    id: 'frame_crimson_knight',
    name: 'Crimson Vanguard',
    description: 'High-contrast obsidian armor trimmed with a laser-cut crimson tactical line.',
    rarity: 'epic',
    unlockType: 'crate',
    unlockRequirement: '7,500 Coins · Min. Level 15 (or Epic Cache)',
    coinCost: FRAME_RARITY_COIN_PRICES.epic,
    requiredLevel: 15,
    crateTiers: ['chest_epic'],
    animated: true,
    borderStyle: 'border-2 border-[#DC2626]',
    glowColor: '#DC2626'
  },
  {
    id: 'frame_commander',
    name: 'Commander Aegis',
    description: 'Dual-rail anodized slate casing forged exclusively for Level 20 command mastery.',
    rarity: 'epic',
    unlockType: 'level',
    unlockRequirement: 'Reach Level 20 (Progression Only)',
    requiredLevel: 20,
    animated: true,
    borderStyle: 'border-2 border-[#FAFAFA]',
    glowColor: '#FAFAFA'
  },
  {
    id: 'frame_legendary',
    name: 'Sovereign Noir',
    description: 'Architectural crimson-trimmed carbon monolith honoring enduring multi-month mastery.',
    rarity: 'legendary',
    unlockType: 'streak',
    unlockRequirement: '15,000 Coins · Lv. 30 + 30d Streak or 5 Achievements (or Legendary Reliquary)',
    coinCost: FRAME_RARITY_COIN_PRICES.legendary,
    requiredLevel: 30,
    requiredStreak: 30,
    requiredAchievements: 5,
    crateTiers: ['chest_legendary'],
    animated: true,
    borderStyle: 'border-2 border-[#DC2626]',
    glowColor: '#DC2626'
  },
  {
    id: 'frame_founder',
    name: 'Founder Vanguard 001',
    description: 'Numbered archival casing reserved exclusively for verified ARISE Founder accounts.',
    rarity: 'mythic',
    unlockType: 'founder',
    unlockRequirement: 'Founder Collection Exclusive (Not Purchasable)',
    animated: true,
    borderStyle: 'border-2 border-[#FAFAFA]',
    glowColor: '#DC2626'
  },
  {
    id: 'frame_origin',
    name: 'Origin Protocol Sovereign',
    description: 'Precision telemetry chassis unlocked upon collecting all 100 System Fragments.',
    rarity: 'mythic',
    unlockType: 'fragments',
    unlockRequirement: 'Collect All 100 System Fragments (Not Purchasable)',
    requiredFragments: 100,
    animated: true,
    borderStyle: 'border-2 border-[#DC2626]',
    glowColor: '#DC2626'
  },
  {
    id: 'frame_eternal',
    name: 'Eternal Legacy Seal',
    description: 'Monolithic archival casing earned by awakening all 5 Legacy Tree Relics.',
    rarity: 'mythic',
    unlockType: 'legacy',
    unlockRequirement: 'Awaken Eternal Legacy Tree (All 5 Relics · Not Purchasable)',
    animated: true,
    borderStyle: 'border-2 border-[#FAFAFA]',
    glowColor: '#DC2626'
  }
];

export interface FrameEligibilityContext {
  level: number;
  currentStreak: number;
  longestStreak: number;
  unlockedAchievementsCount?: number;
  discoveredFragments: number;
  founderClaimed: boolean;
  allLegacyRelicsUnlocked: boolean;
}

export interface FrameProgressionEvaluation {
  eligible: boolean;
  progressLabel?: string;
  requirementError?: string;
}

export interface FramePurchaseEvaluation {
  purchasable: boolean;
  eligible: boolean;
  coinCost?: number;
  progressLabel?: string;
  requirementError?: string;
}

export function normalizeFrameId(frameId?: string | null): string {
  if (!frameId || typeof frameId !== 'string') return DEFAULT_FRAME_ID;
  const trimmed = frameId.trim();
  if (!trimmed) return DEFAULT_FRAME_ID;
  return LEGACY_FRAME_ID_ALIASES[trimmed] || trimmed;
}

export function getFrameCatalogItem(frameId?: string | null): ProfileFrame | undefined {
  const normalized = normalizeFrameId(frameId);
  return ALL_PROFILE_FRAMES.find((f) => f.id === normalized);
}

export function getFrameById(frameId?: string | null): ProfileFrame {
  return getFrameCatalogItem(frameId) || ALL_PROFILE_FRAMES[0];
}

export function isFrameCoinPurchasable(frame: ProfileFrame): boolean {
  if (
    frame.rarity === 'mythic' ||
    frame.unlockType === 'founder' ||
    frame.unlockType === 'fragments' ||
    frame.unlockType === 'legacy' ||
    frame.unlockType === 'level' ||
    frame.unlockType === 'default'
  ) {
    return false;
  }
  return typeof frame.coinCost === 'number' && frame.coinCost > 0;
}

export function isFrameOwned(frameId: string, unlockedFrames?: string[]): boolean {
  const normalized = normalizeFrameId(frameId);
  if (normalized === DEFAULT_FRAME_ID) return true;
  if (!Array.isArray(unlockedFrames)) return false;
  return unlockedFrames.some((id) => normalizeFrameId(id) === normalized);
}

export function extractFrameEligibilityContext(state: Partial<AppState>): FrameEligibilityContext {
  const discoveredFragments = (state.systemFragments || []).filter(
    (f) => f.discoveryDate !== null
  ).length;
  const unlockedAchievementsCount = (state.achievements || []).filter(
    (a) => a.unlocked
  ).length;
  const relics = state.legacyTree?.relics || [];
  const allLegacyRelicsUnlocked =
    Boolean(state.legacyTree?.isEternalAwakened) ||
    (relics.length >= 5 && relics.every((r) => r.unlocked));

  return {
    level: state.character?.level || 1,
    currentStreak: state.streak?.currentStreak || 0,
    longestStreak: Math.max(state.streak?.currentStreak || 0, state.streak?.longestStreak || 0),
    unlockedAchievementsCount,
    discoveredFragments,
    founderClaimed: Boolean(state.founderClaimed),
    allLegacyRelicsUnlocked
  };
}

/**
 * Evaluate whether a user satisfies the progression gates required to BUY a coin-purchasable frame.
 * Common (1,500 CR): no level gate.
 * Rare (3,500 CR): minimum Level 5.
 * Epic (7,500 CR): minimum Level 15.
 * Legendary (15,000 CR): minimum Level 30 + (30-day streak OR 5 unlocked achievements).
 */
export function evaluateFramePurchaseEligibility(
  frame: ProfileFrame,
  ctx: FrameEligibilityContext
): FramePurchaseEvaluation {
  if (!isFrameCoinPurchasable(frame) || typeof frame.coinCost !== 'number') {
    return {
      purchasable: false,
      eligible: false,
      requirementError: `${frame.name} cannot be purchased with coins.`
    };
  }

  const missingGates: string[] = [];
  const progressParts: string[] = [];

  if (typeof frame.requiredLevel === 'number' && frame.requiredLevel > 1) {
    progressParts.push(`Lv. ${ctx.level} / ${frame.requiredLevel}`);
    if (ctx.level < frame.requiredLevel) {
      missingGates.push(`Level ${frame.requiredLevel} (currently Level ${ctx.level})`);
    }
  }

  const bestStreak = Math.max(ctx.currentStreak, ctx.longestStreak);
  const unlockedAchievements = ctx.unlockedAchievementsCount || 0;

  if (typeof frame.requiredStreak === 'number' && typeof frame.requiredAchievements === 'number') {
    const streakMet = bestStreak >= frame.requiredStreak;
    const achMet = unlockedAchievements >= frame.requiredAchievements;
    progressParts.push(
      `${bestStreak}/${frame.requiredStreak}d streak · ${unlockedAchievements}/${frame.requiredAchievements} achievements`
    );
    if (!streakMet && !achMet) {
      missingGates.push(
        `a ${frame.requiredStreak}-day streak (${bestStreak}/${frame.requiredStreak}) or ${frame.requiredAchievements} achievements (${unlockedAchievements}/${frame.requiredAchievements})`
      );
    }
  } else if (typeof frame.requiredStreak === 'number') {
    progressParts.push(`${bestStreak} / ${frame.requiredStreak}d streak`);
    if (bestStreak < frame.requiredStreak) {
      missingGates.push(`a ${frame.requiredStreak}-day streak (${bestStreak}/${frame.requiredStreak})`);
    }
  }

  if (missingGates.length > 0) {
    return {
      purchasable: true,
      eligible: false,
      coinCost: frame.coinCost,
      progressLabel: progressParts.join(' · '),
      requirementError: `${frame.name} requires ${missingGates.join(' and ')} before coin purchase.`
    };
  }

  return {
    purchasable: true,
    eligible: true,
    coinCost: frame.coinCost,
    progressLabel: progressParts.length > 0 ? progressParts.join(' · ') : 'Eligible for Unlock'
  };
}

/**
 * Evaluate pure progression-only (non-coin) unlock eligibility.
 * Coin-purchasable frames return eligible: false here so they are never auto-granted for free.
 */
export function evaluateFrameProgression(
  frame: ProfileFrame,
  ctx: FrameEligibilityContext
): FrameProgressionEvaluation {
  if (frame.unlockType === 'default') {
    return { eligible: true, progressLabel: 'Default Unlock' };
  }

  if (isFrameCoinPurchasable(frame)) {
    const purchaseEval = evaluateFramePurchaseEligibility(frame, ctx);
    return {
      eligible: false,
      progressLabel: purchaseEval.progressLabel,
      requirementError: purchaseEval.requirementError || frame.unlockRequirement
    };
  }

  if (frame.unlockType === 'level' && typeof frame.requiredLevel === 'number') {
    const eligible = ctx.level >= frame.requiredLevel;
    return {
      eligible,
      progressLabel: `Level ${ctx.level} / ${frame.requiredLevel}`,
      requirementError: eligible
        ? undefined
        : `Reach Level ${frame.requiredLevel} to unlock ${frame.name} (currently Level ${ctx.level}).`
    };
  }

  if (frame.unlockType === 'streak' && typeof frame.requiredStreak === 'number') {
    const bestStreak = Math.max(ctx.currentStreak, ctx.longestStreak);
    const eligible = bestStreak >= frame.requiredStreak;
    return {
      eligible,
      progressLabel: `${bestStreak} / ${frame.requiredStreak} Days`,
      requirementError: eligible
        ? undefined
        : `Maintain a ${frame.requiredStreak}-day streak to unlock ${frame.name} (current best: ${bestStreak} days).`
    };
  }

  if (frame.unlockType === 'fragments' && typeof frame.requiredFragments === 'number') {
    const eligible = ctx.discoveredFragments >= frame.requiredFragments;
    return {
      eligible,
      progressLabel: `${ctx.discoveredFragments} / ${frame.requiredFragments} Fragments`,
      requirementError: eligible
        ? undefined
        : `Collect all ${frame.requiredFragments} System Fragments to unlock ${frame.name} (${ctx.discoveredFragments}/${frame.requiredFragments} discovered).`
    };
  }

  if (frame.unlockType === 'founder') {
    const eligible = ctx.founderClaimed;
    return {
      eligible,
      progressLabel: eligible ? 'Founder Verified' : 'Founder Collection Only',
      requirementError: eligible
        ? undefined
        : 'Founder Vanguard 001 is restricted to verified Founder Collection accounts and cannot be purchased.'
    };
  }

  if (frame.unlockType === 'legacy') {
    const eligible = ctx.allLegacyRelicsUnlocked;
    return {
      eligible,
      progressLabel: eligible ? 'All 5 Relics Awakened' : 'Requires 5 Legacy Relics',
      requirementError: eligible
        ? undefined
        : 'Awaken the Eternal Legacy Tree by unlocking all 5 Legacy Relics.'
    };
  }

  return {
    eligible: false,
    progressLabel: frame.unlockRequirement,
    requirementError: `Unlock requirement not met: ${frame.unlockRequirement}`
  };
}

/**
 * Reconciles a user's persisted `unlockedFrames` with canonical catalog IDs and pure progression unlocks:
 * - Always guarantees `frame_default` is owned.
 * - Preserves ALL legitimately owned frames (including pre-rebalance owned frames — never revokes cosmetics!).
 * - Automatically adds newly earned pure progression frames (`frame_commander` at Lv20, `frame_origin` at 100 fragments, `frame_eternal` at 5 relics, `frame_founder` when founderClaimed).
 * - Strips unauthorized `frame_founder` if `founderClaimed` is false.
 */
export function resolveAuthorizedFrames(
  rawUnlockedFrames: string[] | undefined,
  ctx: FrameEligibilityContext
): {
  normalizedUnlocked: string[];
  newlyEarnedProgressionFrames: string[];
} {
  const validIds = new Set(ALL_PROFILE_FRAMES.map((f) => f.id));
  const ownedSet = new Set<string>([DEFAULT_FRAME_ID]);

  if (Array.isArray(rawUnlockedFrames)) {
    for (const rawId of rawUnlockedFrames) {
      const normalized = normalizeFrameId(rawId);
      if (!validIds.has(normalized)) continue;
      if (normalized === 'frame_founder' && !ctx.founderClaimed) continue;
      ownedSet.add(normalized);
    }
  }

  const newlyEarnedProgressionFrames: string[] = [];

  for (const frame of ALL_PROFILE_FRAMES) {
    if (ownedSet.has(frame.id)) continue;
    if (isFrameCoinPurchasable(frame)) continue;

    if (
      frame.unlockType === 'level' ||
      frame.unlockType === 'streak' ||
      frame.unlockType === 'fragments' ||
      frame.unlockType === 'founder' ||
      frame.unlockType === 'legacy'
    ) {
      const evalRes = evaluateFrameProgression(frame, ctx);
      if (evalRes.eligible) {
        ownedSet.add(frame.id);
        newlyEarnedProgressionFrames.push(frame.id);
      }
    }
  }

  return {
    normalizedUnlocked: Array.from(ownedSet),
    newlyEarnedProgressionFrames
  };
}

/**
 * Resolves the active equipped frame strictly against owned frames.
 */
export function resolveEquippedFrame(
  rawEquippedFrame: string | undefined | null,
  authorizedUnlockedFrames: string[]
): string {
  const normalized = normalizeFrameId(rawEquippedFrame);
  if (isFrameOwned(normalized, authorizedUnlockedFrames)) {
    return normalized;
  }
  return DEFAULT_FRAME_ID;
}
