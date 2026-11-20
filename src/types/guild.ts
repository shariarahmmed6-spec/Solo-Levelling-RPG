export type GuildRole = 'owner' | 'officer' | 'member';
export type GuildVisibility = 'public' | 'private';
export type GuildJoinPolicy = 'open' | 'request';
export type GuildEmblem =
  | 'crown'
  | 'shield'
  | 'swords'
  | 'flame'
  | 'dragon'
  | 'eye'
  | 'skull'
  | 'phoenix'
  | 'lightning'
  | 'castle';

export type GuildColor = 'cyan' | 'purple' | 'gold' | 'emerald' | 'crimson' | 'blue';

export type GuildFocus =
  | 'Study'
  | 'Fitness'
  | 'Faith'
  | 'Skills'
  | 'Productivity'
  | 'General Growth';

export interface Guild {
  id: string;
  name: string;
  code: string;
  codeLower: string;
  description: string;
  emblem: GuildEmblem;
  color: GuildColor;
  visibility: GuildVisibility;
  joinPolicy: GuildJoinPolicy;
  focus?: GuildFocus;
  weeklyMissionPreference?: string;
  ownerId: string;
  ownerName: string;
  memberCount: number;
  maxMembers: number;
  level: number;
  xp: number;
  createdAt: string;
  activeMissionId?: string | null;
}

export interface GuildMember {
  userId: string;
  guildId: string;
  role: GuildRole;
  displayName: string;
  rank: string;
  level: number;
  avatar: string;
  equippedFrame?: string;
  joinedAt: string;
  totalContributions: number;
}

export interface GuildJoinRequest {
  userId: string;
  guildId: string;
  displayName: string;
  rank: string;
  level: number;
  avatar: string;
  equippedFrame?: string;
  requestedAt: string;
  status: 'pending' | 'accepted' | 'declined';
}

export interface GuildInvitation {
  code: string;
  guildId: string;
  guildName: string;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  maxUses: number;
  usedCount: number;
  status: 'active' | 'revoked' | 'exhausted';
}

export type GuildMissionCategory =
  | 'focus'
  | 'workout'
  | 'learning'
  | 'quests'
  | 'faith'
  | 'skills'
  | 'general';

export interface GuildMission {
  id: string;
  guildId: string;
  title: string;
  description: string;
  category: GuildMissionCategory;
  weekId: string;
  target: number;
  currentProgress: number;
  unit: string;
  startDate: string;
  endDate: string;
  status: 'active' | 'completed' | 'expired';
  completedAt?: string | null;
  rewardGuildXp: number;
  rewardPersonalCoins: number;
  rewardPersonalXp: number;
}

export interface GuildContribution {
  id: string;
  missionId: string;
  guildId: string;
  userId: string;
  userName: string;
  userAvatar: string;
  userEquippedFrame?: string;
  amount: number;
  eventId: string;
  category: string;
  timestamp: string;
}

export interface GuildRewardClaim {
  userId: string;
  missionId: string;
  guildId: string;
  claimedAt: string;
  coinsAwarded: number;
  xpAwarded: number;
}

export interface ModerationReport {
  id: string;
  reporterUid: string;
  targetType: 'guild' | 'user' | 'invitation';
  targetId: string;
  targetName: string;
  reason: 'inappropriate_name' | 'harassment' | 'spam' | 'offensive_content' | 'other';
  description: string;
  timestamp: string;
  status: 'pending' | 'resolved' | 'dismissed';
}

export interface UserBlock {
  targetUserId: string;
  blockedAt: string;
  targetName: string;
}

export interface UserGuildIndex {
  userId: string;
  guildId: string | null;
  guildName: string | null;
  role: GuildRole | null;
  joinedAt: string | null;
}
