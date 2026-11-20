import { ProfileFrame } from '../types';

export const DEFAULT_FRAME_ID = 'frame_default';
export const ORIGIN_FRAME_REQUIRED_FRAGMENTS = 100;

export const ALL_PROFILE_FRAMES: ProfileFrame[] = [
  {
    id: 'frame_default',
    name: 'Standard Operative',
    description: 'Baseline structural interface casing assigned upon operative registration.',
    rarity: 'common',
    unlockType: 'default',
    unlockRequirement: 'Default Unlock',
    borderStyle: 'border-[#32323E]',
    glowColor: '#52525B'
  },
  {
    id: 'frame_bronze',
    name: 'Graphite Vanguard',
    description: 'Reinforced industrial bronze-graphite plating issued to Level 5 field operatives.',
    rarity: 'common',
    unlockType: 'level',
    unlockRequirement: 'Reach Level 5',
    requiredLevel: 5,
    borderStyle: 'border-[#B47B4C]',
    glowColor: '#B47B4C'
  },
  {
    id: 'frame_emerald',
    name: 'Tactical Steel',
    description: 'Machined high-tensile steel bezel calibrated with emerald-slate tactical optics.',
    rarity: 'rare',
    unlockType: 'coins',
    unlockRequirement: '500 Coins or obtain from Rare Crate',
    coinCost: 500,
    crateTiers: ['chest_rare'],
    borderStyle: 'border-[#10B981]',
    glowColor: '#10B981'
  },
  {
    id: 'frame_cyber_blue',
    name: 'Tungsten Sentry',
    description: 'Cold-rolled tungsten armor rim fitted with dual sentry telemetry rails.',
    rarity: 'rare',
    unlockType: 'crate',
    unlockRequirement: 'Rare Mystery Crate or 600 Coins',
    coinCost: 600,
    crateTiers: ['chest_rare'],
    borderStyle: 'border-[#38BDF8]',
    glowColor: '#38BDF8'
  },
  {
    id: 'frame_crimson_knight',
    name: 'Crimson Vanguard',
    description: 'Obsidian command casing forged with surgical crimson corner chevrons.',
    rarity: 'epic',
    unlockType: 'crate',
    unlockRequirement: 'Epic Mystery Crate or 1,200 Coins',
    coinCost: 1200,
    crateTiers: ['chest_epic'],
    animated: true,
    borderStyle: 'border-[#DC2626]',
    glowColor: '#DC2626'
  },
  {
    id: 'frame_commander',
    name: 'Commander Aegis',
    description: 'High-command double-rail gold-obsidian bezel issued exclusively to Level 20 Commanders.',
    rarity: 'epic',
    unlockType: 'level',
    unlockRequirement: 'Reach Level 20',
    requiredLevel: 20,
    animated: true,
    borderStyle: 'border-[#F59E0B]',
    glowColor: '#F59E0B'
  },
  {
    id: 'frame_legendary',
    name: 'Sovereign Noir',
    description: 'Monolithic obsidian-silver plate engineered for unbroken 30-day discipline.',
    rarity: 'legendary',
    unlockType: 'streak',
    unlockRequirement: 'Legendary Crate or 30-Day Streak',
    requiredStreak: 30,
    crateTiers: ['chest_legendary'],
    animated: true,
    borderStyle: 'border-[#E4E4E7]',
    glowColor: '#A855F7'
  },
  {
    id: 'frame_founder',
    name: 'Founder Vanguard 001',
    description: 'Permanent archival casing reserved for verified Cohort 001 Founder Collection accounts.',
    rarity: 'mythic',
    unlockType: 'founder',
    unlockRequirement: 'Founder Collection',
    animated: true,
    borderStyle: 'border-[#DC2626]',
    glowColor: '#DC2626'
  },
  {
    id: 'frame_origin',
    name: 'Origin Protocol Sovereign',
    description: 'Architectural apex monolith unlocked by synchronizing all 100 System Fragments.',
    rarity: 'mythic',
    unlockType: 'fragments',
    unlockRequirement: 'Discover all 100 System Fragments',
    requiredFragments: ORIGIN_FRAME_REQUIRED_FRAGMENTS,
    animated: true,
    borderStyle: 'border-[#FAFAFA]',
    glowColor: '#DC2626'
  },
  {
    id: 'frame_eternal',
    name: 'Eternal Legacy Seal',
    description: 'Ceremonial white-gold seal awarded upon awakening the Eternal Legacy Tree and all 5 Relics.',
    rarity: 'mythic',
    unlockType: 'legacy',
    unlockRequirement: 'Awaken the Eternal Tree and uncover all 5 Relics',
    animated: true,
    borderStyle: 'border-[#FDE68A]',
    glowColor: '#F59E0B'
  }
];

export interface FrameEligibilityContext {
  level: number;
  currentStreak: number;
  longestStreak: number;
  discoveredFragments: number;
  founderClaimed: boolean;
  allLegacyRelicsUnlocked: boolean;
}

export interface FrameProgressionEvaluation {
  eligible: boolean;
  progressLabel?: string;
  requirementError?: string;
}

/**
 * Strict catalog lookup — returns undefined for unknown or invalid frame IDs.
 */
export function getFrameCatalogItem(id?: string | null): ProfileFrame | undefined {
  if (!id) return undefined;
  return ALL_PROFILE_FRAMES.find((f) => f.id === id);
}

/**
 * Safe catalog lookup — always falls back to Standard Operative (`frame_default`).
 */
export function getFrameById(id?: string | null): ProfileFrame {
  return getFrameCatalogItem(id) || ALL_PROFILE_FRAMES[0];
}

/**
 * Whether a frame can be purchased directly with ARISE Coins.
 */
export function isFrameCoinPurchasable(frame: ProfileFrame): boolean {
  return typeof frame.coinCost === 'number' && frame.coinCost > 0;
}

/**
 * Strict ownership check against a user's persisted unlockedFrames list.
 * Standard Operative (`frame_default`) is always owned.
 */
export function isFrameOwned(frameId: string, unlockedFrames?: string[]): boolean {
  if (frameId === DEFAULT_FRAME_ID) return true;
  if (!Array.isArray(unlockedFrames)) return false;
  return unlockedFrames.includes(frameId);
}

/**
 * Evaluate non-coin progression/collection unlock conditions for a frame.
 */
export function evaluateFrameProgression(
  frame: ProfileFrame,
  ctx: FrameEligibilityContext
): FrameProgressionEvaluation {
  const bestStreak = Math.max(Number(ctx.currentStreak || 0), Number(ctx.longestStreak || 0));

  if (frame.id === DEFAULT_FRAME_ID || frame.unlockType === 'default') {
    return { eligible: true, progressLabel: 'Unlocked by default' };
  }

  if (frame.requiredLevel !== undefined) {
    const eligible = Number(ctx.level || 1) >= frame.requiredLevel;
    return {
      eligible,
      progressLabel: `Level ${Math.min(Number(ctx.level || 1), frame.requiredLevel)} / ${frame.requiredLevel}`,
      requirementError: eligible
        ? undefined
        : `Requires Level ${frame.requiredLevel} (currently Level ${Number(ctx.level || 1)}).`
    };
  }

  if (frame.requiredStreak !== undefined) {
    const eligible = bestStreak >= frame.requiredStreak;
    return {
      eligible,
      progressLabel: `${Math.min(bestStreak, frame.requiredStreak)} / ${frame.requiredStreak} Day Streak`,
      requirementError: eligible
        ? undefined
        : `Requires a ${frame.requiredStreak}-Day Streak or a Legendary Mystery Crate (best streak: ${bestStreak} days).`
    };
  }

  if (frame.id === 'frame_origin' || frame.unlockType === 'fragments') {
    const req = frame.requiredFragments ?? ORIGIN_FRAME_REQUIRED_FRAGMENTS;
    const count = Number(ctx.discoveredFragments || 0);
    const eligible = count >= req;
    return {
      eligible,
      progressLabel: `${Math.min(count, req)} / ${req} Fragments`,
      requirementError: eligible
        ? undefined
        : `Requires all ${req} System Fragments (${count}/${req} discovered).`
    };
  }

  if (frame.id === 'frame_founder' || frame.unlockType === 'founder') {
    const eligible = Boolean(ctx.founderClaimed);
    return {
      eligible,
      progressLabel: eligible ? 'Founder Cohort 001 Verified' : 'Founder Collection Required',
      requirementError: eligible
        ? undefined
        : 'Founder Vanguard 001 is restricted to verified Founder Collection accounts.'
    };
  }

  if (frame.id === 'frame_eternal' || frame.unlockType === 'legacy') {
    const eligible = Boolean(ctx.allLegacyRelicsUnlocked);
    return {
      eligible,
      progressLabel: eligible ? 'All 5 Legacy Relics Awakened' : 'Awaken Eternal Tree (5/5 Relics)',
      requirementError: eligible
        ? undefined
        : 'Requires awakening the Eternal Legacy Tree and uncovering all 5 Legacy Relics.'
    };
  }

  return {
    eligible: false,
    progressLabel: frame.unlockRequirement,
    requirementError: frame.unlockRequirement
  };
}

/**
 * Normalize a user's owned frames list:
 * - Always includes `frame_default`
 * - Drops unknown/deprecated frame IDs (e.g. legacy typo `frame_monarch_shadow`)
 * - Preserves legitimate coin/crate unlocks
 * - Automatically syncs verified level/streak/fragment/legacy progression unlocks
 * - Enforces strict Founder eligibility (`frame_founder` requires `founderClaimed === true`)
 */
export function resolveAuthorizedFrames(
  unlockedFrames: string[] | undefined,
  ctx: FrameEligibilityContext
): {
  normalizedUnlocked: string[];
  newlyEarnedProgressionFrames: string[];
} {
  const validCatalogIds = new Set(ALL_PROFILE_FRAMES.map((f) => f.id));
  const existingValid = new Set<string>([DEFAULT_FRAME_ID]);

  if (Array.isArray(unlockedFrames)) {
    for (const id of unlockedFrames) {
      // Migrate deprecated typo `frame_monarch_shadow` -> `frame_origin` only if 100 fragments discovered
      if (id === 'frame_monarch_shadow') {
        if (ctx.discoveredFragments >= ORIGIN_FRAME_REQUIRED_FRAGMENTS) {
          existingValid.add('frame_origin');
        }
        continue;
      }
      if (!validCatalogIds.has(id)) continue;
      // Enforce strict Founder eligibility
      if (id === 'frame_founder' && !ctx.founderClaimed) continue;
      existingValid.add(id);
    }
  }

  const newlyEarnedProgressionFrames: string[] = [];

  for (const frame of ALL_PROFILE_FRAMES) {
    if (frame.id === DEFAULT_FRAME_ID) continue;
    // Only auto-grant progression/collection frames whose real requirement is met
    if (
      frame.requiredLevel !== undefined ||
      frame.requiredStreak !== undefined ||
      frame.id === 'frame_origin' ||
      frame.id === 'frame_founder' ||
      frame.id === 'frame_eternal'
    ) {
      const evalRes = evaluateFrameProgression(frame, ctx);
      if (evalRes.eligible && !existingValid.has(frame.id)) {
        existingValid.add(frame.id);
        newlyEarnedProgressionFrames.push(frame.id);
      }
    }
  }

  return {
    normalizedUnlocked: Array.from(existingValid),
    newlyEarnedProgressionFrames
  };
}

/**
 * Resolve equipped frame safely — guarantees the equipped frame exists in catalog AND is owned.
 */
export function resolveEquippedFrame(
  equippedFrame: string | undefined | null,
  authorizedUnlocked: string[]
): string {
  if (!equippedFrame) return DEFAULT_FRAME_ID;
  const candidate = equippedFrame === 'frame_monarch_shadow' ? 'frame_origin' : equippedFrame;
  if (!getFrameCatalogItem(candidate)) return DEFAULT_FRAME_ID;
  if (!isFrameOwned(candidate, authorizedUnlocked)) return DEFAULT_FRAME_ID;
  return candidate;
}

/**
 * Helper to extract FrameEligibilityContext from an AppState-like object.
 */
export function extractFrameEligibilityContext(state: {
  character?: { level?: number } | null;
  streak?: { currentStreak?: number; longestStreak?: number };
  systemFragments?: { discoveryDate: string | null }[];
  founderClaimed?: boolean;
  legacyTree?: { relics?: { unlocked: boolean }[]; isEternalAwakened?: boolean };
}): FrameEligibilityContext {
  const discoveredFragments = Array.isArray(state.systemFragments)
    ? state.systemFragments.filter((f) => f.discoveryDate !== null).length
    : 0;

  const relics = state.legacyTree?.relics || [];
  const allLegacyRelicsUnlocked =
    relics.length >= 5 &&
    relics.every((r) => r.unlocked) &&
    Boolean(state.legacyTree?.isEternalAwakened);

  return {
    level: Number(state.character?.level ?? 1),
    currentStreak: Number(state.streak?.currentStreak ?? 0),
    longestStreak: Number(state.streak?.longestStreak ?? 0),
    discoveredFragments,
    founderClaimed: Boolean(state.founderClaimed),
    allLegacyRelicsUnlocked
  };
}
