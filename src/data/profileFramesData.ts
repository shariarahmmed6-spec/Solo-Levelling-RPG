import { AppState, ProfileFrame } from '../types';
import { FRAME_RARITY_COIN_PRICES } from './progressionData';
import { getSystemFragmentStats } from './systemFragmentsData';

export const DEFAULT_FRAME_ID = 'frame_default';

// Backward-compatible mapping for any deprecated/typo IDs persisted in older states
const LEGACY_FRAME_ID_ALIASES: Record<string, string> = {
  frame_monarch_shadow: 'frame_origin'
};

export const ALL_PROFILE_FRAMES: ProfileFrame[] = [
  // =========================================================================
  // EXISTING 10 FRAMES — PRESERVED VERBATIM (IDs, names, rarities, costs, gates)
  // =========================================================================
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
  },

  // =========================================================================
  // NEW ULTRA-PREMIUM COLLECTIBLE SERIES (9 LAYERED SVG FRAMES)
  // =========================================================================
  {
    id: 'frame_frostbound_regent',
    name: 'Frostbound Regent',
    description: 'Cold steel-blue crystalline bezel with chamfered glacier facets and calibrated frost highlights.',
    rarity: 'rare',
    unlockType: 'coins',
    unlockRequirement: '5,500 Coins · Lv. 10 + 14-Day Streak',
    coinCost: 5500,
    requiredLevel: 10,
    requiredStreak: 14,
    premiumSvg: true,
    motionTier: 'static',
    borderStyle: 'border-2 border-[#38BDF8]',
    glowColor: '#38BDF8'
  },
  {
    id: 'frame_circuit_ascendant',
    name: 'Circuit Ascendant',
    description: 'Precision etched silicon-slate frame with technical circuit traces and slow traveling data pulses.',
    rarity: 'epic',
    unlockType: 'coins',
    unlockRequirement: '9,500 Coins · Lv. 18 + 20,000 Lifetime Coins Earned',
    coinCost: 9500,
    requiredLevel: 18,
    requiredLifetimeCoins: 20000,
    animated: true,
    premiumSvg: true,
    motionTier: 'shimmer',
    borderStyle: 'border-2 border-[#22D3EE]',
    glowColor: '#22D3EE'
  },
  {
    id: 'frame_phantom_ronin',
    name: 'Phantom Ronin',
    description: 'Smoky dark-forged steel casing with asymmetric katana corner guards and drifting blade-slash highlight.',
    rarity: 'epic',
    unlockType: 'coins',
    unlockRequirement: '11,000 Coins · Lv. 22 + 21-Day Streak or 8 Achievements',
    coinCost: 11000,
    requiredLevel: 22,
    requiredStreak: 21,
    requiredAchievements: 8,
    animated: true,
    premiumSvg: true,
    motionTier: 'shimmer',
    borderStyle: 'border-2 border-[#E4E4E7]',
    glowColor: '#DC2626'
  },
  {
    id: 'frame_obsidian_monarch',
    name: 'Obsidian Monarch',
    description: 'Smoked black-glass monolith with razor crimson inner edge light, titanium corner brackets, and continuous light sweep.',
    rarity: 'legendary',
    unlockType: 'coins',
    unlockRequirement: '18,000 Coins · Lv. 35 + 45-Day Streak + 35,000 Lifetime Coins',
    coinCost: 18000,
    requiredLevel: 35,
    requiredStreak: 45,
    requiredLifetimeCoins: 35000,
    animated: true,
    premiumSvg: true,
    motionTier: 'sweep',
    borderStyle: 'border-2 border-[#DC2626]',
    glowColor: '#DC2626'
  },
  {
    id: 'frame_crimson_reactor',
    name: 'Crimson Reactor',
    description: 'Armored industrial reactor housing with recessed containment clamps and a pulsing crimson core.',
    rarity: 'legendary',
    unlockType: 'coins',
    unlockRequirement: '16,500 Coins · Lv. 32 + 10 Achievements + 30,000 Lifetime Coins',
    coinCost: 16500,
    requiredLevel: 32,
    requiredAchievements: 10,
    requiredLifetimeCoins: 30000,
    animated: true,
    premiumSvg: true,
    motionTier: 'sweep',
    borderStyle: 'border-2 border-[#EF4444]',
    glowColor: '#EF4444'
  },
  {
    id: 'frame_void_sovereign',
    name: 'Void Sovereign',
    description: 'Deep violet-black singularity bezel with embedded star dust and a slow orbiting astral flare.',
    rarity: 'legendary',
    unlockType: 'fragments',
    unlockRequirement: '50 System Fragments + Lv. 25 (Progression Only · Not Purchasable)',
    requiredFragments: 50,
    requiredLevel: 25,
    animated: true,
    premiumSvg: true,
    motionTier: 'sweep',
    borderStyle: 'border-2 border-[#8B5CF6]',
    glowColor: '#8B5CF6'
  },
  {
    id: 'frame_aurum_dominion',
    name: 'Aurum Dominion',
    description: 'Brushed sovereign gold alloy bezel with fine engraved linework and continuous gilded specular sweep.',
    rarity: 'legendary',
    unlockType: 'coins',
    unlockRequirement: '22,000 Coins · Lv. 30 + 75,000 Lifetime Coins Earned',
    coinCost: 22000,
    requiredLevel: 30,
    requiredLifetimeCoins: 75000,
    animated: true,
    premiumSvg: true,
    motionTier: 'sweep',
    borderStyle: 'border-2 border-[#F59E0B]',
    glowColor: '#F59E0B'
  },
  {
    id: 'frame_eclipse_warden',
    name: 'Eclipse Warden',
    description: 'Dual-plane solar-eclipse halo with counter-rotating coronal rings and incandescent particle glow.',
    rarity: 'mythic',
    unlockType: 'streak',
    unlockRequirement: '60-Day Streak + 15 Achievements + 3 Legacy Relics (Not Purchasable)',
    requiredStreak: 60,
    requiredAchievements: 15,
    requiredRelicsCount: 3,
    animated: true,
    premiumSvg: true,
    motionTier: 'layered',
    borderStyle: 'border-2 border-[#F59E0B]',
    glowColor: '#F59E0B'
  },
  {
    id: 'frame_eternal_sovereign',
    name: 'Eternal Sovereign',
    description: 'Pinnacle ARISE collectible featuring multi-tiered obsidian-gold rings, rotating celestial halo, and orbital particle aura.',
    rarity: 'mythic',
    unlockType: 'legacy',
    unlockRequirement: 'Lv. 50 + All 5 Relics + 75 Fragments + 100,000 Lifetime Coins (Not Purchasable)',
    requiredLevel: 50,
    requiredRelicsCount: 5,
    requiredFragments: 75,
    requiredLifetimeCoins: 100000,
    animated: true,
    premiumSvg: true,
    motionTier: 'layered',
    borderStyle: 'border-2 border-[#FDE047]',
    glowColor: '#F59E0B'
  }
];

export interface FrameGateProgress {
  label: string;
  current: number;
  target: number;
  met: boolean;
  percent: number;
  unit?: string;
}

export interface FrameEligibilityContext {
  level: number;
  currentStreak: number;
  longestStreak: number;
  unlockedAchievementsCount?: number;
  discoveredFragments: number;
  founderClaimed: boolean;
  allLegacyRelicsUnlocked: boolean;
  unlockedRelicsCount?: number;
  lifetimeCoinsEarned?: number;
}

export interface FrameProgressionEvaluation {
  eligible: boolean;
  progressLabel?: string;
  requirementError?: string;
  gates?: FrameGateProgress[];
}

export interface FramePurchaseEvaluation {
  purchasable: boolean;
  eligible: boolean;
  coinCost?: number;
  progressLabel?: string;
  requirementError?: string;
  gates?: FrameGateProgress[];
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
  const discoveredFragments = getSystemFragmentStats(state.systemFragments).foundCount;
  const unlockedAchievementsCount = (state.achievements || []).filter(
    (a) => a.unlocked
  ).length;
  const relics = state.legacyTree?.relics || [];
  const unlockedRelicsCount = relics.filter((r) => r.unlocked).length;
  const allLegacyRelicsUnlocked =
    Boolean(state.legacyTree?.isEternalAwakened) ||
    (relics.length >= 5 && relics.every((r) => r.unlocked));
  const lifetimeCoinsEarned = Math.max(
    0,
    Number(state.character?.lifetimeCoinsEarned ?? 0),
    Number(state.character?.coins ?? 0)
  );

  return {
    level: state.character?.level || 1,
    currentStreak: state.streak?.currentStreak || 0,
    longestStreak: Math.max(state.streak?.currentStreak || 0, state.streak?.longestStreak || 0),
    unlockedAchievementsCount,
    discoveredFragments,
    founderClaimed: Boolean(state.founderClaimed),
    allLegacyRelicsUnlocked,
    unlockedRelicsCount: allLegacyRelicsUnlocked ? Math.max(5, unlockedRelicsCount) : unlockedRelicsCount,
    lifetimeCoinsEarned
  };
}

function makeGate(
  label: string,
  current: number,
  target: number,
  unit?: string
): FrameGateProgress {
  const safeCurrent = Math.max(0, Math.floor(current));
  const safeTarget = Math.max(1, Math.floor(target));
  return {
    label,
    current: safeCurrent,
    target: safeTarget,
    met: safeCurrent >= safeTarget,
    percent: Math.min(100, Math.round((safeCurrent / safeTarget) * 100)),
    unit
  };
}

/**
 * Evaluate whether a user satisfies the progression gates required to BUY a coin-purchasable frame.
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
  const gates: FrameGateProgress[] = [];

  if (typeof frame.requiredLevel === 'number' && frame.requiredLevel > 1) {
    gates.push(makeGate('Operative Level', ctx.level, frame.requiredLevel, 'Lv'));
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
    const combinedMet = streakMet || achMet;
    gates.push({
      label: `${frame.requiredStreak}d Streak or ${frame.requiredAchievements} Achievements`,
      current: streakMet ? bestStreak : unlockedAchievements,
      target: streakMet ? frame.requiredStreak : frame.requiredAchievements,
      met: combinedMet,
      percent: Math.min(
        100,
        Math.max(
          Math.round((bestStreak / frame.requiredStreak) * 100),
          Math.round((unlockedAchievements / frame.requiredAchievements) * 100)
        )
      )
    });
    progressParts.push(
      `${bestStreak}/${frame.requiredStreak}d streak · ${unlockedAchievements}/${frame.requiredAchievements} achievements`
    );
    if (!combinedMet) {
      missingGates.push(
        `a ${frame.requiredStreak}-day streak (${bestStreak}/${frame.requiredStreak}) or ${frame.requiredAchievements} achievements (${unlockedAchievements}/${frame.requiredAchievements})`
      );
    }
  } else {
    if (typeof frame.requiredStreak === 'number') {
      gates.push(makeGate('Longest Streak', bestStreak, frame.requiredStreak, 'd'));
      progressParts.push(`${bestStreak} / ${frame.requiredStreak}d streak`);
      if (bestStreak < frame.requiredStreak) {
        missingGates.push(`a ${frame.requiredStreak}-day streak (${bestStreak}/${frame.requiredStreak})`);
      }
    }
    if (typeof frame.requiredAchievements === 'number') {
      gates.push(makeGate('Achievements', unlockedAchievements, frame.requiredAchievements));
      progressParts.push(`${unlockedAchievements} / ${frame.requiredAchievements} achievements`);
      if (unlockedAchievements < frame.requiredAchievements) {
        missingGates.push(
          `${frame.requiredAchievements} achievements (${unlockedAchievements}/${frame.requiredAchievements})`
        );
      }
    }
  }

  if (typeof frame.requiredLifetimeCoins === 'number' && frame.requiredLifetimeCoins > 0) {
    const lifetimeCoins = Math.max(0, ctx.lifetimeCoinsEarned ?? 0);
    gates.push(makeGate('Lifetime Coins', lifetimeCoins, frame.requiredLifetimeCoins, 'CR'));
    progressParts.push(
      `${lifetimeCoins.toLocaleString()} / ${frame.requiredLifetimeCoins.toLocaleString()} lifetime coins`
    );
    if (lifetimeCoins < frame.requiredLifetimeCoins) {
      missingGates.push(
        `${frame.requiredLifetimeCoins.toLocaleString()} lifetime coins earned (${lifetimeCoins.toLocaleString()}/${frame.requiredLifetimeCoins.toLocaleString()})`
      );
    }
  }

  if (missingGates.length > 0) {
    return {
      purchasable: true,
      eligible: false,
      coinCost: frame.coinCost,
      progressLabel: progressParts.join(' · '),
      requirementError: `${frame.name} requires ${missingGates.join(' and ')} before coin purchase.`,
      gates
    };
  }

  return {
    purchasable: true,
    eligible: true,
    coinCost: frame.coinCost,
    progressLabel: progressParts.length > 0 ? progressParts.join(' · ') : 'Eligible for Unlock',
    gates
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
    return { eligible: true, progressLabel: 'Default Unlock', gates: [] };
  }

  if (isFrameCoinPurchasable(frame)) {
    const purchaseEval = evaluateFramePurchaseEligibility(frame, ctx);
    return {
      eligible: false,
      progressLabel: purchaseEval.progressLabel,
      requirementError: purchaseEval.requirementError || frame.unlockRequirement,
      gates: purchaseEval.gates
    };
  }

  if (frame.unlockType === 'founder') {
    const eligible = ctx.founderClaimed;
    return {
      eligible,
      progressLabel: eligible ? 'Founder Verified' : 'Founder Collection Only',
      requirementError: eligible
        ? undefined
        : 'Founder Vanguard 001 is restricted to verified Founder Collection accounts and cannot be purchased.',
      gates: [makeGate('Founder Allocation', eligible ? 1 : 0, 1)]
    };
  }

  // Compound pure-progression gate evaluator (supports single and multi-gate progression frames)
  const gates: FrameGateProgress[] = [];
  const missing: string[] = [];
  const parts: string[] = [];

  if (typeof frame.requiredLevel === 'number' && frame.requiredLevel > 1) {
    gates.push(makeGate('Operative Level', ctx.level, frame.requiredLevel, 'Lv'));
    parts.push(`Level ${ctx.level} / ${frame.requiredLevel}`);
    if (ctx.level < frame.requiredLevel) {
      missing.push(`Level ${frame.requiredLevel} (currently Level ${ctx.level})`);
    }
  }

  const bestStreak = Math.max(ctx.currentStreak, ctx.longestStreak);
  if (typeof frame.requiredStreak === 'number') {
    gates.push(makeGate('Longest Streak', bestStreak, frame.requiredStreak, 'd'));
    parts.push(`${bestStreak} / ${frame.requiredStreak} Days`);
    if (bestStreak < frame.requiredStreak) {
      missing.push(`a ${frame.requiredStreak}-day streak (current best: ${bestStreak} days)`);
    }
  }

  const unlockedAchievements = ctx.unlockedAchievementsCount || 0;
  if (typeof frame.requiredAchievements === 'number') {
    gates.push(makeGate('Achievements', unlockedAchievements, frame.requiredAchievements));
    parts.push(`${unlockedAchievements} / ${frame.requiredAchievements} Achievements`);
    if (unlockedAchievements < frame.requiredAchievements) {
      missing.push(`${frame.requiredAchievements} achievements (${unlockedAchievements}/${frame.requiredAchievements})`);
    }
  }

  if (typeof frame.requiredFragments === 'number') {
    gates.push(makeGate('System Fragments', ctx.discoveredFragments, frame.requiredFragments));
    parts.push(`${ctx.discoveredFragments} / ${frame.requiredFragments} Fragments`);
    if (ctx.discoveredFragments < frame.requiredFragments) {
      missing.push(
        `${frame.requiredFragments} System Fragments (${ctx.discoveredFragments}/${frame.requiredFragments} discovered)`
      );
    }
  }

  const relicsCount = ctx.allLegacyRelicsUnlocked
    ? Math.max(5, ctx.unlockedRelicsCount ?? 5)
    : Math.max(0, ctx.unlockedRelicsCount ?? 0);

  if (typeof frame.requiredRelicsCount === 'number') {
    gates.push(makeGate('Legacy Relics', relicsCount, frame.requiredRelicsCount));
    parts.push(`${relicsCount} / ${frame.requiredRelicsCount} Relics`);
    if (relicsCount < frame.requiredRelicsCount) {
      missing.push(`${frame.requiredRelicsCount} Legacy Relics (${relicsCount}/${frame.requiredRelicsCount})`);
    }
  } else if (frame.unlockType === 'legacy') {
    gates.push(makeGate('Legacy Relics', ctx.allLegacyRelicsUnlocked ? 5 : relicsCount, 5));
    parts.push(ctx.allLegacyRelicsUnlocked ? 'All 5 Relics Awakened' : `${relicsCount} / 5 Relics`);
    if (!ctx.allLegacyRelicsUnlocked) {
      missing.push('all 5 Legacy Relics');
    }
  }

  if (typeof frame.requiredLifetimeCoins === 'number' && frame.requiredLifetimeCoins > 0) {
    const lifetimeCoins = Math.max(0, ctx.lifetimeCoinsEarned ?? 0);
    gates.push(makeGate('Lifetime Coins', lifetimeCoins, frame.requiredLifetimeCoins, 'CR'));
    parts.push(`${lifetimeCoins.toLocaleString()} / ${frame.requiredLifetimeCoins.toLocaleString()} Lifetime Coins`);
    if (lifetimeCoins < frame.requiredLifetimeCoins) {
      missing.push(
        `${frame.requiredLifetimeCoins.toLocaleString()} lifetime coins earned (${lifetimeCoins.toLocaleString()}/${frame.requiredLifetimeCoins.toLocaleString()})`
      );
    }
  }

  if (gates.length === 0) {
    return {
      eligible: false,
      progressLabel: frame.unlockRequirement,
      requirementError: `Unlock requirement not met: ${frame.unlockRequirement}`,
      gates: []
    };
  }

  const eligible = missing.length === 0;
  return {
    eligible,
    progressLabel: parts.join(' · '),
    requirementError: eligible
      ? undefined
      : `Unlock ${frame.name} by reaching ${missing.join(' and ')}.`,
    gates
  };
}

/**
 * Reconciles a user's persisted `unlockedFrames` with canonical catalog IDs and pure progression unlocks:
 * - Always guarantees `frame_default` is owned.
 * - Preserves ALL legitimately owned frames (never revokes previously earned or purchased cosmetics).
 * - Automatically adds newly earned pure progression frames when real conditions are met.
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
