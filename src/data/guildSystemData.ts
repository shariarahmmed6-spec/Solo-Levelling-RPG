import {
  Guild,
  GuildColor,
  GuildEmblem,
  GuildEmblemConfig,
  GuildEmblemPattern,
  GuildEmblemShape,
  GuildMember,
  GuildRole
} from '../types/guild';

export const MIN_GUILD_CREATE_LEVEL = 3;
export const GUILD_CREATE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
export const GUILD_REJOIN_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export interface GuildTierDefinition {
  tier: number;
  level: number;
  name: string;
  minXp: number;
  bannerStyle: 'slate' | 'steel' | 'crimson' | 'obsidian' | 'sovereign' | 'dominion';
  emblemFrameTier: number;
  accentHex: string;
  unlockedPerk: string;
}

export const GUILD_TIERS: GuildTierDefinition[] = [
  {
    tier: 1,
    level: 1,
    name: 'Iron Vanguard',
    minXp: 0,
    bannerStyle: 'slate',
    emblemFrameTier: 1,
    accentHex: '#71717A',
    unlockedPerk: 'Weekly Collective Operations & Guild Ledger'
  },
  {
    tier: 2,
    level: 2,
    name: 'Steel Cohort',
    minXp: 1500,
    bannerStyle: 'steel',
    emblemFrameTier: 2,
    accentHex: '#A1A1AA',
    unlockedPerk: 'Animated Steel Banner & Engraved Emblem Rim'
  },
  {
    tier: 3,
    level: 3,
    name: 'Crimson Syndicate',
    minXp: 4500,
    bannerStyle: 'crimson',
    emblemFrameTier: 3,
    accentHex: '#DC2626',
    unlockedPerk: 'Crimson Banner Shimmer & Double Corner Crest'
  },
  {
    tier: 4,
    level: 4,
    name: 'Obsidian Order',
    minXp: 10000,
    bannerStyle: 'obsidian',
    emblemFrameTier: 4,
    accentHex: '#E4E4E7',
    unlockedPerk: 'Obsidian Lattice Banner & Forged Halo Crest'
  },
  {
    tier: 5,
    level: 5,
    name: 'Sovereign Citadel',
    minXp: 20000,
    bannerStyle: 'sovereign',
    emblemFrameTier: 5,
    accentHex: '#D4A853',
    unlockedPerk: 'Sovereign Gold-Crimson Banner & Crowned Emblem'
  },
  {
    tier: 6,
    level: 6,
    name: 'Eternal Dominion',
    minXp: 38000,
    bannerStyle: 'dominion',
    emblemFrameTier: 6,
    accentHex: '#F59E0B',
    unlockedPerk: 'Apex Dominion Banner & Twin-Ring Insignia'
  }
];

export interface GuildTierProgress {
  tier: number;
  level: number;
  name: string;
  currentXp: number;
  minXp: number;
  nextTierXp: number | null;
  nextTierName: string | null;
  progressPercent: number;
  bannerStyle: GuildTierDefinition['bannerStyle'];
  emblemFrameTier: number;
  accentHex: string;
  unlockedPerk: string;
}

export function getGuildTierInfo(xp: number = 0): GuildTierProgress {
  const safeXp = Math.max(0, Number.isFinite(xp) ? xp : 0);
  let active = GUILD_TIERS[0];
  let next: GuildTierDefinition | null = GUILD_TIERS[1] || null;

  for (let i = 0; i < GUILD_TIERS.length; i++) {
    if (safeXp >= GUILD_TIERS[i].minXp) {
      active = GUILD_TIERS[i];
      next = GUILD_TIERS[i + 1] || null;
    }
  }

  let progressPercent = 100;
  if (next) {
    const span = Math.max(1, next.minXp - active.minXp);
    progressPercent = Math.max(0, Math.min(100, Math.round(((safeXp - active.minXp) / span) * 100)));
  }

  return {
    tier: active.tier,
    level: active.level,
    name: active.name,
    currentXp: safeXp,
    minXp: active.minXp,
    nextTierXp: next ? next.minXp : null,
    nextTierName: next ? next.name : null,
    progressPercent,
    bannerStyle: active.bannerStyle,
    emblemFrameTier: active.emblemFrameTier,
    accentHex: active.accentHex,
    unlockedPerk: active.unlockedPerk
  };
}

export interface GuildEmblemPalette {
  id: string;
  label: string;
  legacyColor: GuildColor;
  primaryColor: string;
  accentColor: string;
}

export const GUILD_EMBLEM_PALETTES: GuildEmblemPalette[] = [
  {
    id: 'crimson_obsidian',
    label: 'Crimson Obsidian',
    legacyColor: 'crimson',
    primaryColor: '#121216',
    accentColor: '#DC2626'
  },
  {
    id: 'steel_titanium',
    label: 'Steel Titanium',
    legacyColor: 'blue',
    primaryColor: '#14171F',
    accentColor: '#94A3B8'
  },
  {
    id: 'sovereign_gold',
    label: 'Sovereign Gold',
    legacyColor: 'gold',
    primaryColor: '#16130E',
    accentColor: '#D4A853'
  },
  {
    id: 'arctic_cyan',
    label: 'Arctic Cyan',
    legacyColor: 'cyan',
    primaryColor: '#0E1519',
    accentColor: '#38BDF8'
  },
  {
    id: 'amethyst_slate',
    label: 'Amethyst Slate',
    legacyColor: 'purple',
    primaryColor: '#15121C',
    accentColor: '#A78BFA'
  },
  {
    id: 'emerald_graphite',
    label: 'Emerald Graphite',
    legacyColor: 'emerald',
    primaryColor: '#0F1714',
    accentColor: '#34D399'
  }
];

export const GUILD_EMBLEM_SHAPES: { id: GuildEmblemShape; label: string }[] = [
  { id: 'shield', label: 'Shield' },
  { id: 'hexagon', label: 'Hexagon' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'crest', label: 'Crest' },
  { id: 'octagon', label: 'Octagon' }
];

export const GUILD_EMBLEM_PATTERNS: { id: GuildEmblemPattern; label: string }[] = [
  { id: 'none', label: 'Clean' },
  { id: 'grid', label: 'Grid' },
  { id: 'diagonal', label: 'Diagonal' },
  { id: 'radial', label: 'Radial' },
  { id: 'chevron', label: 'Chevron' },
  { id: 'circuit', label: 'Circuit' }
];

export const GUILD_EMBLEM_ICONS: { id: GuildEmblem; label: string }[] = [
  { id: 'crown', label: 'Crown' },
  { id: 'shield', label: 'Aegis' },
  { id: 'swords', label: 'Blades' },
  { id: 'flame', label: 'Flame' },
  { id: 'dragon', label: 'Apex' },
  { id: 'eye', label: 'Sentinel' },
  { id: 'skull', label: 'Reaper' },
  { id: 'phoenix', label: 'Phoenix' },
  { id: 'lightning', label: 'Surge' },
  { id: 'castle', label: 'Citadel' }
];

export function resolveGuildEmblemConfig(
  guild?: Pick<Guild, 'emblem' | 'color' | 'emblemConfig'> | null
): GuildEmblemConfig {
  if (guild?.emblemConfig && guild.emblemConfig.shape && guild.emblemConfig.icon) {
    return guild.emblemConfig;
  }
  const palette =
    GUILD_EMBLEM_PALETTES.find((p) => p.legacyColor === (guild?.color || 'crimson')) ||
    GUILD_EMBLEM_PALETTES[0];
  return {
    shape: 'shield',
    icon: guild?.emblem || 'shield',
    pattern: 'diagonal',
    paletteId: palette.id,
    primaryColor: palette.primaryColor,
    accentColor: palette.accentColor
  };
}

export const GUILD_CREATION_PERKS = [
  {
    title: 'Weekly Collective Operations',
    detail: 'Pool verified daily completions, focus sessions, and training logs toward shared weekly targets.'
  },
  {
    title: 'Bonus Coins & Personal XP',
    detail: 'Every member claims single-issue coin and XP payouts when the weekly guild objective completes.'
  },
  {
    title: 'Tiered Banners & Emblem Frames',
    detail: 'Advance through 6 named Guild Tiers to unlock animated banners and prestige emblem frames.'
  },
  {
    title: 'Private Invites & Role Hierarchy',
    detail: 'Assign Founder, Officer, and Member roles with single-use or expiring invite tokens.'
  }
];

export function getRoleDisplayLabel(role: GuildRole): string {
  if (role === 'owner') return 'Founder';
  if (role === 'officer') return 'Officer';
  return 'Member';
}

// Concise, deterministic profanity & abuse filter for guild names, tags, and mottos
const BLOCKED_TERMS = [
  'fuck',
  'shit',
  'bitch',
  'cunt',
  'nigger',
  'nigga',
  'faggot',
  'retard',
  'slut',
  'whore',
  'nazi',
  'hitler',
  'porn',
  'rape',
  'kys'
];

export function containsProfanity(input: string): boolean {
  const normalized = input
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/[^a-z\s]/g, '');

  const compact = normalized.replace(/\s+/g, '');
  const words = normalized.split(/\s+/).filter(Boolean);

  for (const term of BLOCKED_TERMS) {
    if (words.includes(term)) return true;
    if (term.length >= 4 && compact.includes(term)) return true;
  }
  return false;
}

export function validateGuildName(rawName: string): { valid: boolean; error?: string; clean: string } {
  const clean = rawName.trim().replace(/\s+/g, ' ');
  if (clean.length < 3 || clean.length > 30) {
    return { valid: false, clean, error: 'Guild name must be between 3 and 30 characters.' };
  }
  if (containsProfanity(clean)) {
    return { valid: false, clean, error: 'Guild name contains restricted language. Choose another name.' };
  }
  return { valid: true, clean };
}

export function validateGuildTag(
  rawTag: string,
  options: { strictNew?: boolean } = {}
): { valid: boolean; error?: string; clean: string } {
  const strict = options.strictNew !== false;
  const clean = rawTag
    .toUpperCase()
    .trim()
    .replace(strict ? /[^A-Z0-9]/g : /[^A-Z0-9-]/g, '');
  const maxLen = strict ? 4 : 8;
  if (clean.length < 3 || clean.length > maxLen) {
    return {
      valid: false,
      clean,
      error: strict
        ? 'Guild tag must be 3–4 letters or numbers (e.g. VNG, ARIS).'
        : 'Guild tag must be between 3 and 8 alphanumeric characters.'
    };
  }
  if (containsProfanity(clean)) {
    return { valid: false, clean, error: 'Guild tag contains restricted language.' };
  }
  return { valid: true, clean };
}

export function validateGuildMotto(rawMotto: string): { valid: boolean; error?: string; clean: string } {
  const clean = rawMotto.trim().replace(/\s+/g, ' ');
  if (clean.length > 80) {
    return { valid: false, clean, error: 'Motto cannot exceed 80 characters.' };
  }
  if (clean.length > 0 && containsProfanity(clean)) {
    return { valid: false, clean, error: 'Guild motto contains restricted language.' };
  }
  return { valid: true, clean };
}

export function checkGuildCreateRateLimit(
  lastCreatedGuildAt?: string | null,
  nowMs: number = Date.now()
): { allowed: boolean; remainingMs: number; message?: string } {
  if (!lastCreatedGuildAt) return { allowed: true, remainingMs: 0 };
  const lastMs = Date.parse(lastCreatedGuildAt);
  if (!Number.isFinite(lastMs)) return { allowed: true, remainingMs: 0 };
  const elapsed = nowMs - lastMs;
  if (elapsed >= GUILD_CREATE_COOLDOWN_MS) {
    return { allowed: true, remainingMs: 0 };
  }
  const remainingMs = GUILD_CREATE_COOLDOWN_MS - elapsed;
  const hours = Math.max(1, Math.ceil(remainingMs / (60 * 60 * 1000)));
  return {
    allowed: false,
    remainingMs,
    message: `Guild creation rate limit active. You can found another guild in ~${hours}h.`
  };
}

export function checkRejoinCooldown(
  leftGuildCooldowns: Record<string, string> | undefined,
  guildId: string,
  nowMs: number = Date.now()
): { allowed: boolean; remainingMs: number; message?: string } {
  if (!leftGuildCooldowns || !leftGuildCooldowns[guildId]) {
    return { allowed: true, remainingMs: 0 };
  }
  const expiresMs = Date.parse(leftGuildCooldowns[guildId]);
  if (!Number.isFinite(expiresMs) || nowMs >= expiresMs) {
    return { allowed: true, remainingMs: 0 };
  }
  const remainingMs = expiresMs - nowMs;
  const hours = Math.max(1, Math.ceil(remainingMs / (60 * 60 * 1000)));
  return {
    allowed: false,
    remainingMs,
    message: `Rejoin cooldown active for this guild. You can rejoin in ~${hours}h.`
  };
}

export interface RankedLeaderboardEntry<T> {
  rank: number;
  isTied: boolean;
  score: number;
  item: T;
}

/**
 * Standard competition ranking (1, 1, 3) with deterministic tie-breaking by secondary key
 */
export function rankGuildLeaderboard<T>(
  items: T[],
  getScore: (item: T) => number,
  getTieBreakLabel: (item: T) => string
): RankedLeaderboardEntry<T>[] {
  if (items.length === 0) return [];
  const sorted = [...items].sort((a, b) => {
    const diff = getScore(b) - getScore(a);
    if (diff !== 0) return diff;
    return getTieBreakLabel(a).localeCompare(getTieBreakLabel(b));
  });

  const scoreCounts = new Map<number, number>();
  for (const item of sorted) {
    const sc = getScore(item);
    scoreCounts.set(sc, (scoreCounts.get(sc) || 0) + 1);
  }

  const ranked: RankedLeaderboardEntry<T>[] = [];
  let prevScore: number | null = null;
  let currentRank = 0;

  sorted.forEach((item, index) => {
    const score = getScore(item);
    if (prevScore === null || score !== prevScore) {
      currentRank = index + 1;
      prevScore = score;
    }
    ranked.push({
      rank: currentRank,
      isTied: (scoreCounts.get(score) || 0) > 1,
      score,
      item
    });
  });

  return ranked;
}

export type MemberPresenceStatus = 'online' | 'recent' | 'away';

export function getMemberPresenceStatus(
  lastActiveAt?: string | null,
  nowMs: number = Date.now()
): MemberPresenceStatus {
  if (!lastActiveAt) return 'away';
  const ts = Date.parse(lastActiveAt);
  if (!Number.isFinite(ts)) return 'away';
  const delta = Math.max(0, nowMs - ts);
  if (delta <= 10 * 60 * 1000) return 'online';
  if (delta <= 24 * 60 * 60 * 1000) return 'recent';
  return 'away';
}

export function formatRelativeTime(iso?: string | null, nowMs: number = Date.now()): string {
  if (!iso) return 'Offline';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'Offline';
  const deltaSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (deltaSec < 60) return 'Active now';
  const mins = Math.floor(deltaSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

export function formatTimeRemaining(endIso?: string | null, nowMs: number = Date.now()): string {
  if (!endIso) return 'Ends Sunday';
  const endMs = Date.parse(endIso);
  if (!Number.isFinite(endMs)) return 'Ends Sunday';
  const diff = endMs - nowMs;
  if (diff <= 0) return 'Window Closed';
  const totalMins = Math.floor(diff / 60000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${Math.max(1, mins)}m left`;
}

/**
 * Clearly labeled Sample Guild Preview shown ONLY when the live public directory is empty
 */
export const SAMPLE_GUILD_PREVIEW: {
  guild: Guild;
  members: Pick<GuildMember, 'displayName' | 'role' | 'rank' | 'level' | 'totalContributions'>[];
  weeklyMission: {
    title: string;
    currentProgress: number;
    target: number;
    unit: string;
    rewardPersonalCoins: number;
    rewardGuildXp: number;
  };
} = {
  guild: {
    id: 'sample_preview_vanguard',
    name: 'Iron Citadel Vanguard',
    code: 'ICV',
    codeLower: 'icv',
    motto: 'Disciplined execution every single morning.',
    description:
      'Focused cohort running daily deep-work blocks, structured training sessions, and weekly collective operations.',
    emblem: 'shield',
    color: 'crimson',
    emblemConfig: {
      shape: 'shield',
      icon: 'shield',
      pattern: 'chevron',
      paletteId: 'crimson_obsidian',
      primaryColor: '#121216',
      accentColor: '#DC2626'
    },
    visibility: 'public',
    joinPolicy: 'open',
    focus: 'Productivity',
    ownerId: 'sample_founder',
    ownerName: 'K. Vance',
    memberCount: 14,
    maxMembers: 25,
    level: 3,
    xp: 5400,
    createdAt: '2026-01-15T08:00:00.000Z',
    activeMissionTitle: 'Collective Focus Mastery',
    activeMissionProgress: 44,
    activeMissionTarget: 60,
    activeMissionUnit: 'Hours',
    isSamplePreview: true
  },
  members: [
    { displayName: 'K. Vance', role: 'owner', rank: 'Rank A', level: 24, totalContributions: 142 },
    { displayName: 'M. Sato', role: 'officer', rank: 'Rank B', level: 19, totalContributions: 118 },
    { displayName: 'R. Idris', role: 'member', rank: 'Rank C', level: 14, totalContributions: 91 }
  ],
  weeklyMission: {
    title: 'Collective Focus Mastery',
    currentProgress: 44,
    target: 60,
    unit: 'Hours',
    rewardPersonalCoins: 240,
    rewardGuildXp: 1500
  }
};
