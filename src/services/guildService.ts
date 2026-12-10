import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  orderBy,
  startAfter,
  onSnapshot,
  runTransaction,
  increment,
  QueryDocumentSnapshot,
  DocumentData,
  Unsubscribe
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  Guild,
  GuildMember,
  GuildJoinRequest,
  GuildInvitation,
  GuildMission,
  GuildContribution,
  GuildRewardClaim,
  GuildActivityEvent,
  GuildActivityType,
  GuildVaultLedgerEntry,
  GuildEmblemConfig,
  ModerationReport,
  UserBlock,
  UserGuildIndex,
  GuildRole,
  GuildVisibility,
  GuildJoinPolicy,
  GuildEmblem,
  GuildColor,
  GuildFocus,
  GuildMissionCategory
} from '../types/guild';
import { Character } from '../types';
import {
  MIN_GUILD_CREATE_LEVEL,
  GUILD_REJOIN_COOLDOWN_MS,
  getGuildTierInfo,
  validateGuildName,
  validateGuildTag,
  validateGuildMotto,
  containsProfanity,
  checkGuildCreateRateLimit,
  checkRejoinCooldown,
  resolveGuildEmblemConfig,
  getRoleDisplayLabel
} from '../data/guildSystemData';

// Helper to normalize guild name/code into a guaranteed non-empty valid Firestore document ID
function toSafeRegistryId(prefix: string, raw: string): string {
  const alnum = raw.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (alnum.length > 0) {
    return `${prefix}_${alnum}`.slice(0, 120);
  }
  const hex = Array.from(raw.trim().toLowerCase())
    .map((c) => c.charCodeAt(0).toString(16))
    .join('');
  return `${prefix}_u_${hex || 'empty'}`.slice(0, 120);
}

function makeActivityId(prefix: string): string {
  return `act_${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
}

// Non-fatal helper to record public-safe guild activity feed entries (never includes private user data)
async function logGuildActivity(
  guildId: string,
  type: GuildActivityType,
  actorUid: string,
  actorName: string,
  message: string,
  meta?: Record<string, string | number>
): Promise<void> {
  try {
    const id = makeActivityId(type);
    const event: GuildActivityEvent = {
      id,
      guildId,
      type,
      actorUid,
      actorName: actorName || 'Member',
      message,
      timestamp: new Date().toISOString(),
      ...(meta ? { meta } : {})
    };
    await setDoc(doc(db, 'guilds', guildId, 'activity', id), event);
  } catch (err) {
    console.warn('[GuildService] Non-fatal activity log skipped:', err);
  }
}

// Helper to calculate current ISO week string, e.g. "2026-W42"
export function getCurrentWeekId(): string {
  const now = new Date();
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

// Generate weekly collective operation templates
export function generateWeeklyMissionTemplate(
  guildId: string,
  weekId: string,
  preferredCategory?: 'focus' | 'workout' | 'quests' | 'faith' | 'skills'
): Omit<GuildMission, 'id'> {
  const templates = [
    {
      title: 'Collective Focus Mastery',
      description: 'Accumulate 60 verified deep-work and study hours across all active guild members.',
      category: 'focus' as const,
      target: 60,
      unit: 'Hours',
      rewardGuildXp: 1500,
      rewardPersonalCoins: 220,
      rewardPersonalXp: 240
    },
    {
      title: 'Physical Conditioning Surge',
      description: 'Complete 100 collective workout sessions and physical training routines.',
      category: 'workout' as const,
      target: 100,
      unit: 'Sessions',
      rewardGuildXp: 1800,
      rewardPersonalCoins: 260,
      rewardPersonalXp: 280
    },
    {
      title: 'Daily Operations Sweep',
      description: 'Finish 150 verified daily quests across the entire guild.',
      category: 'quests' as const,
      target: 150,
      unit: 'Quests',
      rewardGuildXp: 2000,
      rewardPersonalCoins: 320,
      rewardPersonalXp: 340
    },
    {
      title: 'Sanctuary Devotion',
      description: 'Log 70 collective prayer, scripture, and mindfulness reflections.',
      category: 'faith' as const,
      target: 70,
      unit: 'Sessions',
      rewardGuildXp: 1600,
      rewardPersonalCoins: 240,
      rewardPersonalXp: 260
    },
    {
      title: 'Skill Capability Surge',
      description: 'Complete 80 deliberate skill practice blocks and learning milestones.',
      category: 'skills' as const,
      target: 80,
      unit: 'Milestones',
      rewardGuildXp: 1900,
      rewardPersonalCoins: 280,
      rewardPersonalXp: 300
    }
  ];

  let chosen = templates[0];
  if (preferredCategory) {
    const found = templates.find((t) => t.category === preferredCategory);
    if (found) chosen = found;
  } else {
    const weekNum = parseInt(weekId.split('-W')[1] || '1', 10);
    chosen = templates[weekNum % templates.length];
  }

  const now = new Date();
  const endOfWeek = new Date(now);
  endOfWeek.setDate(now.getDate() + (7 - (now.getDay() || 7)));
  endOfWeek.setHours(23, 59, 59, 999);

  return {
    guildId,
    title: chosen.title,
    description: chosen.description,
    category: chosen.category,
    weekId,
    target: chosen.target,
    currentProgress: 0,
    unit: chosen.unit,
    startDate: now.toISOString(),
    endDate: endOfWeek.toISOString(),
    status: 'active',
    completedAt: null,
    rewardGuildXp: chosen.rewardGuildXp,
    rewardPersonalCoins: chosen.rewardPersonalCoins,
    rewardPersonalXp: chosen.rewardPersonalXp
  };
}

/**
 * 1. Fetch user's active guild index
 */
export async function getUserGuildIndex(userId: string): Promise<UserGuildIndex | null> {
  const path = `user_guild_indexes/${userId}`;
  try {
    const snap = await getDoc(doc(db, 'user_guild_indexes', userId));
    if (!snap.exists()) return null;
    return snap.data() as UserGuildIndex;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

/**
 * 2. Get guild master record by ID
 */
export async function getGuildById(guildId: string): Promise<Guild | null> {
  const path = `guilds/${guildId}`;
  try {
    const snap = await getDoc(doc(db, 'guilds', guildId));
    if (!snap.exists()) return null;
    return snap.data() as Guild;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

/**
 * 3. Fetch public guilds for discovery (backward-compatible)
 */
export async function getPublicGuilds(searchTerm: string = ''): Promise<Guild[]> {
  const path = 'guilds';
  try {
    const q = query(collection(db, 'guilds'), where('visibility', '==', 'public'), limit(40));
    const snap = await getDocs(q);
    const guilds: Guild[] = [];
    snap.forEach((d) => {
      guilds.push(d.data() as Guild);
    });

    if (!searchTerm.trim()) {
      return guilds.sort((a, b) => (b.memberCount || 0) - (a.memberCount || 0));
    }

    const term = searchTerm.toLowerCase().trim();
    return guilds.filter(
      (g) =>
        g.name.toLowerCase().includes(term) ||
        g.code.toLowerCase().includes(term) ||
        (g.motto && g.motto.toLowerCase().includes(term)) ||
        (g.description && g.description.toLowerCase().includes(term))
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * 3b. Paginated public guild discovery (avoids repeated full scans)
 */
export async function getPublicGuildsPage(options: {
  pageSize?: number;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
} = {}): Promise<{
  guilds: Guild[];
  nextCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}> {
  const pageSize = Math.max(6, Math.min(options.pageSize || 12, 30));
  const path = 'guilds';
  try {
    const constraints: any[] = [
      where('visibility', '==', 'public'),
      limit(pageSize + 1)
    ];
    if (options.cursor) {
      constraints.splice(1, 0, startAfter(options.cursor));
    }
    const q = query(collection(db, 'guilds'), ...constraints);
    const snap = await getDocs(q);
    const docs = snap.docs;
    const hasMore = docs.length > pageSize;
    const slice = hasMore ? docs.slice(0, pageSize) : docs;
    const guilds = slice.map((d) => d.data() as Guild);
    const nextCursor = slice.length > 0 ? slice[slice.length - 1] : null;

    return { guilds, nextCursor, hasMore };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * 4. Fetch members of a guild
 */
export async function getGuildMembers(guildId: string): Promise<GuildMember[]> {
  const path = `guilds/${guildId}/members`;
  try {
    const snap = await getDocs(collection(db, 'guilds', guildId, 'members'));
    const members: GuildMember[] = [];
    snap.forEach((d) => {
      members.push(d.data() as GuildMember);
    });

    const roleWeight: Record<GuildRole, number> = { owner: 3, officer: 2, member: 1 };
    return members.sort((a, b) => {
      const rw = (roleWeight[b.role] || 0) - (roleWeight[a.role] || 0);
      if (rw !== 0) return rw;
      return (b.totalContributions || 0) - (a.totalContributions || 0);
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * Real-time listeners for active guild state (cleaned up by callers on unmount)
 */
export function subscribeToGuild(
  guildId: string,
  onData: (guild: Guild | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'guilds', guildId),
    (snap) => {
      onData(snap.exists() ? (snap.data() as Guild) : null);
    },
    (err) => {
      console.warn('[GuildService] subscribeToGuild error:', err);
      onError?.(err);
    }
  );
}

export function subscribeToGuildMembers(
  guildId: string,
  onData: (members: GuildMember[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'guilds', guildId, 'members'),
    (snap) => {
      const roleWeight: Record<GuildRole, number> = { owner: 3, officer: 2, member: 1 };
      const members = snap.docs
        .map((d) => d.data() as GuildMember)
        .sort((a, b) => {
          const rw = (roleWeight[b.role] || 0) - (roleWeight[a.role] || 0);
          if (rw !== 0) return rw;
          return (b.totalContributions || 0) - (a.totalContributions || 0);
        });
      onData(members);
    },
    (err) => {
      console.warn('[GuildService] subscribeToGuildMembers error:', err);
      onError?.(err);
    }
  );
}

export function subscribeToActiveGuildMission(
  guildId: string,
  missionId: string,
  onData: (mission: GuildMission | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'guilds', guildId, 'missions', missionId),
    (snap) => {
      onData(snap.exists() ? (snap.data() as GuildMission) : null);
    },
    (err) => {
      console.warn('[GuildService] subscribeToActiveGuildMission error:', err);
      onError?.(err);
    }
  );
}

export function subscribeToGuildActivity(
  guildId: string,
  onData: (events: GuildActivityEvent[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'guilds', guildId, 'activity'),
    orderBy('timestamp', 'desc'),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const events = snap.docs.map((d) => d.data() as GuildActivityEvent);
      onData(events);
    },
    (err) => {
      console.warn('[GuildService] subscribeToGuildActivity error:', err);
      onError?.(err);
    }
  );
}

export function subscribeToGuildJoinRequests(
  guildId: string,
  onData: (requests: GuildJoinRequest[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'guilds', guildId, 'join_requests'),
    (snap) => {
      const pending = snap.docs
        .map((d) => d.data() as GuildJoinRequest)
        .filter((r) => r.status === 'pending');
      onData(pending);
    },
    (err) => {
      console.warn('[GuildService] subscribeToGuildJoinRequests error:', err);
      onError?.(err);
    }
  );
}

/**
 * 5. Create a new guild
 */
export async function createGuild(
  user: { uid: string; displayName?: string | null; email?: string | null },
  character: Character,
  data: {
    name: string;
    code: string;
    motto?: string;
    description: string;
    emblem: GuildEmblem;
    color: GuildColor;
    emblemConfig?: GuildEmblemConfig;
    visibility: GuildVisibility;
    joinPolicy: GuildJoinPolicy;
    focus?: GuildFocus;
    weeklyMissionPreference?: 'focus' | 'workout' | 'quests' | 'faith' | 'skills';
    maxMembers?: number;
  }
): Promise<Guild> {
  if (!user || !user.uid) {
    throw new Error('Authentication required. Sign in with Google to create a guild.');
  }

  if ((character.level || 1) < MIN_GUILD_CREATE_LEVEL) {
    throw new Error(
      `Level ${MIN_GUILD_CREATE_LEVEL} is required to found a guild. Complete daily quests to advance from Level ${character.level || 1}.`
    );
  }

  const nameCheck = validateGuildName(data.name);
  if (!nameCheck.valid) {
    throw new Error(nameCheck.error);
  }
  const cleanName = nameCheck.clean;

  const tagCheck = validateGuildTag(data.code, { strictNew: true });
  if (!tagCheck.valid) {
    throw new Error(tagCheck.error);
  }
  const cleanCode = tagCheck.clean;

  const mottoCheck = validateGuildMotto(data.motto || '');
  if (!mottoCheck.valid) {
    throw new Error(mottoCheck.error);
  }
  const cleanMotto = mottoCheck.clean;

  const cleanDesc = data.description.trim();
  if (cleanDesc.length < 5 || cleanDesc.length > 250) {
    throw new Error('Please provide a guild description between 5 and 250 characters.');
  }
  if (containsProfanity(cleanDesc)) {
    throw new Error('Guild description contains restricted language.');
  }

  const normalizedName = toSafeRegistryId('n', cleanName);
  const normalizedCode = toSafeRegistryId('c', cleanCode);

  const guildId = `guild_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();
  const weekId = getCurrentWeekId();
  const initialMissionId = `mission_${guildId}_${weekId}`;
  const resolvedEmblem = resolveGuildEmblemConfig({
    emblem: data.emblem,
    color: data.color,
    emblemConfig: data.emblemConfig
  });

  const initialMission: GuildMission = {
    id: initialMissionId,
    ...generateWeeklyMissionTemplate(guildId, weekId, data.weeklyMissionPreference)
  };

  const newGuild: Guild = {
    id: guildId,
    name: cleanName,
    code: cleanCode,
    codeLower: cleanCode.toLowerCase(),
    motto: cleanMotto,
    description: cleanDesc,
    emblem: resolvedEmblem.icon,
    color: data.color,
    emblemConfig: resolvedEmblem,
    bannerStyle: 'slate',
    visibility: data.visibility,
    joinPolicy: data.visibility === 'private' ? 'request' : data.joinPolicy,
    focus: data.focus || 'General Growth',
    weeklyMissionPreference: data.weeklyMissionPreference || 'focus',
    ownerId: user.uid,
    ownerName: character.name || user.displayName || 'Guild Founder',
    memberCount: 1,
    maxMembers: data.maxMembers || 25,
    level: 1,
    xp: 0,
    createdAt: now,
    activeMissionId: initialMissionId,
    activeMissionTitle: initialMission.title,
    activeMissionProgress: 0,
    activeMissionTarget: initialMission.target,
    activeMissionUnit: initialMission.unit,
    activeMissionEndDate: initialMission.endDate,
    lastActivityAt: now
  };

  const founderMember: GuildMember = {
    userId: user.uid,
    guildId,
    role: 'owner',
    displayName: character.name || user.displayName || 'Founder',
    rank: character.rank || 'Rank E',
    level: character.level || 1,
    avatar: character.avatar || '',
    equippedFrame: character.equippedFrame || 'frame_default',
    joinedAt: now,
    lastActiveAt: now,
    totalContributions: 0,
    weeklyContributions: 0,
    weeklyWeekId: weekId
  };

  const guildRef = doc(db, 'guilds', guildId);
  const memberRef = doc(db, 'guilds', guildId, 'members', user.uid);
  const userIndexRef = doc(db, 'user_guild_indexes', user.uid);
  const missionRef = doc(db, 'guilds', guildId, 'missions', initialMissionId);
  const nameRef = doc(db, 'guild_names', normalizedName);
  const codeRef = doc(db, 'guild_codes', normalizedCode);
  const initActId = makeActivityId('created');
  const activityRef = doc(db, 'guilds', guildId, 'activity', initActId);

  try {
    return await runTransaction(db, async (tx) => {
      // Phase A: ALL reads first
      const nameSnap = await tx.get(nameRef);
      if (nameSnap.exists()) {
        throw new Error(`A guild named "${cleanName}" already exists. Choose a unique name.`);
      }

      const codeSnap = await tx.get(codeRef);
      if (codeSnap.exists()) {
        throw new Error(`Guild tag "[${cleanCode}]" is already taken. Choose another tag.`);
      }

      const existingIndexSnap = await tx.get(userIndexRef);
      let oldGuildToRetire: { id: string; guild: Guild } | null = null;
      let oldGuildToLeaveId: string | null = null;
      let preservedCooldowns: Record<string, string> = {};

      if (existingIndexSnap.exists()) {
        const existingIndex = existingIndexSnap.data() as UserGuildIndex;
        preservedCooldowns = existingIndex.leftGuildCooldowns || {};

        // Enforce creation cooldown unless replacing a solo guild
        const rateLimit = checkGuildCreateRateLimit(existingIndex.lastCreatedGuildAt);
        if (!rateLimit.allowed) {
          throw new Error(rateLimit.message || 'Guild creation cooldown active.');
        }

        if (existingIndex.guildId) {
          const oldGuildRef = doc(db, 'guilds', existingIndex.guildId);
          const oldGuildSnap = await tx.get(oldGuildRef);
          if (oldGuildSnap.exists()) {
            const oldGuild = oldGuildSnap.data() as Guild;
            if (existingIndex.role === 'owner' || oldGuild.ownerId === user.uid) {
              if (oldGuild.memberCount > 1) {
                throw new Error(
                  `You currently lead "${oldGuild.name}" with ${oldGuild.memberCount} members. Transfer leadership or disband it before founding a new guild.`
                );
              }
              oldGuildToRetire = { id: existingIndex.guildId, guild: oldGuild };
            } else {
              oldGuildToLeaveId = existingIndex.guildId;
            }
          }
        }
      }

      const userIndex: UserGuildIndex = {
        userId: user.uid,
        guildId,
        guildName: newGuild.name,
        role: 'owner',
        joinedAt: now,
        lastCreatedGuildAt: now,
        leftGuildCooldowns: preservedCooldowns
      };

      const initialActivity: GuildActivityEvent = {
        id: initActId,
        guildId,
        type: 'created',
        actorUid: user.uid,
        actorName: founderMember.displayName,
        message: `${founderMember.displayName} established ${cleanName} [${cleanCode}].`,
        timestamp: now
      };

      // Phase B: Atomic writes
      if (oldGuildToRetire) {
        const oldG = oldGuildToRetire.guild;
        tx.delete(doc(db, 'guilds', oldGuildToRetire.id));
        tx.delete(doc(db, 'guilds', oldGuildToRetire.id, 'members', user.uid));
        tx.delete(doc(db, 'guild_names', toSafeRegistryId('n', oldG.name)));
        tx.delete(doc(db, 'guild_codes', toSafeRegistryId('c', oldG.code)));
      } else if (oldGuildToLeaveId) {
        tx.delete(doc(db, 'guilds', oldGuildToLeaveId, 'members', user.uid));
        tx.update(doc(db, 'guilds', oldGuildToLeaveId), { memberCount: increment(-1) });
      }

      tx.set(nameRef, { guildId, name: cleanName, ownerId: user.uid, createdAt: now });
      tx.set(codeRef, { guildId, code: cleanCode, ownerId: user.uid, createdAt: now });
      tx.set(guildRef, newGuild);
      tx.set(memberRef, founderMember);
      tx.set(userIndexRef, userIndex);
      tx.set(missionRef, initialMission);
      tx.set(activityRef, initialActivity);

      return newGuild;
    });
  } catch (err: any) {
    const msg = err?.message || '';
    const isPermissionOrNetwork =
      err?.code === 'permission-denied' ||
      msg.toLowerCase().includes('permission') ||
      msg.toLowerCase().includes('network') ||
      msg.toLowerCase().includes('offline');
    if (msg && !isPermissionOrNetwork) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `guilds/${guildId}`);
  }
}

/**
 * 6. Join a public open guild (or submit request if approval-required)
 */
export async function joinOrRequestGuild(
  guildId: string,
  user: { uid: string; displayName?: string | null },
  character: Character
): Promise<{ status: 'joined' | 'requested'; guild: Guild }> {
  const guildRef = doc(db, 'guilds', guildId);
  const memberRef = doc(db, 'guilds', guildId, 'members', user.uid);
  const requestRef = doc(db, 'guilds', guildId, 'join_requests', user.uid);
  const indexRef = doc(db, 'user_guild_indexes', user.uid);
  const now = new Date().toISOString();
  const weekId = getCurrentWeekId();

  try {
    const result = await runTransaction(db, async (tx) => {
      const gSnap = await tx.get(guildRef);
      if (!gSnap.exists()) {
        throw new Error('Guild does not exist.');
      }
      const guild = gSnap.data() as Guild;

      const userIndexSnap = await tx.get(indexRef);
      let prevIndex: UserGuildIndex | null = null;
      if (userIndexSnap.exists()) {
        prevIndex = userIndexSnap.data() as UserGuildIndex;
        if (prevIndex.guildId && prevIndex.guildId !== guildId) {
          throw new Error('Leave your current guild before joining another.');
        }
        const cooldown = checkRejoinCooldown(prevIndex.leftGuildCooldowns, guildId);
        if (!cooldown.allowed) {
          throw new Error(cooldown.message || 'Rejoin cooldown active.');
        }
      }

      if (guild.memberCount >= guild.maxMembers) {
        throw new Error('This guild has reached its maximum member capacity.');
      }

      const existingMemberSnap = await tx.get(memberRef);
      if (existingMemberSnap.exists()) {
        throw new Error('You are already a member of this guild.');
      }

      if (guild.joinPolicy === 'request' || guild.visibility === 'private') {
        const reqData: GuildJoinRequest = {
          userId: user.uid,
          guildId,
          displayName: character.name || user.displayName || 'Member',
          rank: character.rank || 'Rank E',
          level: character.level || 1,
          avatar: character.avatar || '',
          equippedFrame: character.equippedFrame || 'frame_default',
          requestedAt: now,
          status: 'pending'
        };
        tx.set(requestRef, reqData);
        return { status: 'requested' as const, guild };
      }

      const newMember: GuildMember = {
        userId: user.uid,
        guildId,
        role: 'member',
        displayName: character.name || user.displayName || 'Member',
        rank: character.rank || 'Rank E',
        level: character.level || 1,
        avatar: character.avatar || '',
        equippedFrame: character.equippedFrame || 'frame_default',
        joinedAt: now,
        lastActiveAt: now,
        totalContributions: 0,
        weeklyContributions: 0,
        weeklyWeekId: weekId
      };

      const userIndex: UserGuildIndex = {
        userId: user.uid,
        guildId,
        guildName: guild.name,
        role: 'member',
        joinedAt: now,
        lastCreatedGuildAt: prevIndex?.lastCreatedGuildAt || null,
        leftGuildCooldowns: prevIndex?.leftGuildCooldowns || {}
      };

      tx.set(memberRef, newMember);
      tx.set(indexRef, userIndex);
      tx.update(guildRef, { memberCount: increment(1), lastActivityAt: now });

      return { status: 'joined' as const, guild: { ...guild, memberCount: guild.memberCount + 1 } };
    });

    if (result.status === 'joined') {
      const displayName = character.name || user.displayName || 'Member';
      await logGuildActivity(guildId, 'joined', user.uid, displayName, `${displayName} joined the guild.`);
    }

    return result;
  } catch (err: any) {
    const msg = err?.message || '';
    if (msg && !msg.toLowerCase().includes('permission') && !msg.toLowerCase().includes('network')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `guilds/${guildId}`);
  }
}

/**
 * 7. Get pending join requests (for officers/owner)
 */
export async function getGuildJoinRequests(guildId: string): Promise<GuildJoinRequest[]> {
  const path = `guilds/${guildId}/join_requests`;
  try {
    const snap = await getDocs(collection(db, 'guilds', guildId, 'join_requests'));
    const list: GuildJoinRequest[] = [];
    snap.forEach((d) => {
      const r = d.data() as GuildJoinRequest;
      if (r.status === 'pending') {
        list.push(r);
      }
    });
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * 8. Accept or decline a join request
 */
export async function respondToJoinRequest(
  guildId: string,
  request: GuildJoinRequest,
  accept: boolean,
  actorUid?: string,
  actorName?: string
): Promise<void> {
  const guildRef = doc(db, 'guilds', guildId);
  const reqRef = doc(db, 'guilds', guildId, 'join_requests', request.userId);
  const memberRef = doc(db, 'guilds', guildId, 'members', request.userId);
  const indexRef = doc(db, 'user_guild_indexes', request.userId);
  const now = new Date().toISOString();
  const weekId = getCurrentWeekId();

  try {
    await runTransaction(db, async (tx) => {
      const gSnap = await tx.get(guildRef);
      if (!gSnap.exists()) throw new Error('Guild does not exist');
      const guild = gSnap.data() as Guild;

      if (accept) {
        if (guild.memberCount >= guild.maxMembers) {
          throw new Error('Guild is already at maximum capacity.');
        }

        const newMember: GuildMember = {
          userId: request.userId,
          guildId,
          role: 'member',
          displayName: request.displayName,
          rank: request.rank,
          level: request.level,
          avatar: request.avatar,
          equippedFrame: request.equippedFrame || 'frame_default',
          joinedAt: now,
          lastActiveAt: now,
          totalContributions: 0,
          weeklyContributions: 0,
          weeklyWeekId: weekId
        };

        const indexData: UserGuildIndex = {
          userId: request.userId,
          guildId,
          guildName: guild.name,
          role: 'member',
          joinedAt: now
        };

        tx.set(memberRef, newMember);
        tx.set(indexRef, indexData, { merge: true });
        tx.update(guildRef, { memberCount: increment(1), lastActivityAt: now });
      }

      tx.delete(reqRef);
    });

    if (accept && actorUid) {
      await logGuildActivity(
        guildId,
        'joined',
        actorUid,
        actorName || 'Officer',
        `${request.displayName} was admitted to the guild.`
      );
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `guilds/${guildId}/join_requests/${request.userId}`);
  }
}

/**
 * 9. Cancel a user's own pending join request
 */
export async function cancelJoinRequest(guildId: string, userId: string): Promise<void> {
  const path = `guilds/${guildId}/join_requests/${userId}`;
  try {
    await deleteDoc(doc(db, 'guilds', guildId, 'join_requests', userId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * 10. Leave a guild (or disband if sole owner) with 24h rejoin cooldown
 */
export async function leaveGuild(guildId: string, userId: string): Promise<void> {
  const guildRef = doc(db, 'guilds', guildId);
  const memberRef = doc(db, 'guilds', guildId, 'members', userId);
  const indexRef = doc(db, 'user_guild_indexes', userId);
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const cooldownUntil = new Date(nowMs + GUILD_REJOIN_COOLDOWN_MS).toISOString();

  let departedName = 'Member';
  let wasDisbanded = false;

  try {
    await runTransaction(db, async (tx) => {
      const gSnap = await tx.get(guildRef);
      if (!gSnap.exists()) return;
      const guild = gSnap.data() as Guild;

      const memSnap = await tx.get(memberRef);
      if (!memSnap.exists()) return;
      const member = memSnap.data() as GuildMember;
      departedName = member.displayName || 'Member';

      const idxSnap = await tx.get(indexRef);
      const prevIdx = idxSnap.exists() ? (idxSnap.data() as UserGuildIndex) : null;
      const nextCooldowns: Record<string, string> = {
        ...(prevIdx?.leftGuildCooldowns || {}),
        [guildId]: cooldownUntil
      };

      if (member.role === 'owner') {
        if (guild.memberCount > 1) {
          throw new Error('As the Guild Founder, transfer leadership to another member before leaving.');
        }
        wasDisbanded = true;
        tx.delete(guildRef);
        tx.delete(doc(db, 'guild_names', toSafeRegistryId('n', guild.name)));
        tx.delete(doc(db, 'guild_codes', toSafeRegistryId('c', guild.code)));
      } else {
        tx.update(guildRef, { memberCount: increment(-1), lastActivityAt: now });
      }

      tx.delete(memberRef);
      // Preserve cooldowns & creation rate limit timestamp instead of wiping index document
      tx.set(indexRef, {
        userId,
        guildId: null,
        guildName: null,
        role: null,
        joinedAt: null,
        lastCreatedGuildAt: prevIdx?.lastCreatedGuildAt || null,
        leftGuildCooldowns: nextCooldowns
      });
    });

    if (!wasDisbanded) {
      // Member document is already deleted so logGuildActivity is skipped if non-member; that's intentional & secure
      void departedName;
    }
  } catch (err: any) {
    const msg = err?.message || '';
    if (msg && !msg.toLowerCase().includes('permission') && !msg.toLowerCase().includes('network')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `guilds/${guildId}/members/${userId}`);
  }
}

/**
 * 10b. Disband a guild permanently (Owner only)
 */
export async function disbandGuild(guild: Guild, _ownerId: string): Promise<void> {
  const guildRef = doc(db, 'guilds', guild.id);
  const normalizedName = toSafeRegistryId('n', guild.name);
  const normalizedCode = toSafeRegistryId('c', guild.code);

  try {
    const membersSnap = await getDocs(collection(db, 'guilds', guild.id, 'members'));

    await runTransaction(db, async (tx) => {
      tx.delete(guildRef);
      tx.delete(doc(db, 'guild_names', normalizedName));
      tx.delete(doc(db, 'guild_codes', normalizedCode));

      for (const mDoc of membersSnap.docs) {
        tx.delete(doc(db, 'guilds', guild.id, 'members', mDoc.id));
        tx.set(
          doc(db, 'user_guild_indexes', mDoc.id),
          {
            userId: mDoc.id,
            guildId: null,
            guildName: null,
            role: null,
            joinedAt: null
          },
          { merge: true }
        );
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `guilds/${guild.id}`);
  }
}

/**
 * 10c. Update Guild Settings (Owner only)
 */
export async function updateGuildSettings(
  currentGuild: Guild,
  updates: {
    name: string;
    motto?: string;
    description: string;
    emblem: GuildEmblem;
    color: GuildColor;
    emblemConfig?: GuildEmblemConfig;
    visibility: GuildVisibility;
    joinPolicy: GuildJoinPolicy;
    focus: GuildFocus;
    maxMembers: number;
  }
): Promise<Guild> {
  const nameCheck = validateGuildName(updates.name);
  if (!nameCheck.valid) {
    throw new Error(nameCheck.error);
  }
  const cleanName = nameCheck.clean;

  const mottoCheck = validateGuildMotto(updates.motto ?? currentGuild.motto ?? '');
  if (!mottoCheck.valid) {
    throw new Error(mottoCheck.error);
  }

  const cleanDesc = updates.description.trim();
  if (cleanDesc.length < 5 || cleanDesc.length > 250) {
    throw new Error('Description must be between 5 and 250 characters.');
  }
  if (containsProfanity(cleanDesc)) {
    throw new Error('Description contains restricted language.');
  }
  if (updates.maxMembers < currentGuild.memberCount) {
    throw new Error(`Capacity cannot be reduced below current member count (${currentGuild.memberCount}).`);
  }

  const guildRef = doc(db, 'guilds', currentGuild.id);
  const oldNameKey = toSafeRegistryId('n', currentGuild.name);
  const newNameKey = toSafeRegistryId('n', cleanName);
  const nameChanged = oldNameKey !== newNameKey;
  const now = new Date().toISOString();

  const resolvedEmblem = resolveGuildEmblemConfig({
    emblem: updates.emblem,
    color: updates.color,
    emblemConfig: updates.emblemConfig || currentGuild.emblemConfig
  });

  try {
    return await runTransaction(db, async (tx) => {
      if (nameChanged) {
        const newNameSnap = await tx.get(doc(db, 'guild_names', newNameKey));
        if (newNameSnap.exists()) {
          throw new Error(`A guild named "${cleanName}" already exists.`);
        }
        tx.delete(doc(db, 'guild_names', oldNameKey));
        tx.set(doc(db, 'guild_names', newNameKey), {
          guildId: currentGuild.id,
          name: cleanName,
          ownerId: currentGuild.ownerId,
          createdAt: now
        });
      }

      const patch = {
        name: cleanName,
        motto: mottoCheck.clean,
        description: cleanDesc,
        emblem: resolvedEmblem.icon,
        color: updates.color,
        emblemConfig: resolvedEmblem,
        visibility: updates.visibility,
        joinPolicy: updates.visibility === 'private' ? ('request' as GuildJoinPolicy) : updates.joinPolicy,
        focus: updates.focus,
        maxMembers: updates.maxMembers,
        lastActivityAt: now
      };

      tx.update(guildRef, patch);
      return { ...currentGuild, ...patch };
    });
  } catch (err: any) {
    const msg = err?.message || '';
    if (msg && !msg.toLowerCase().includes('permission') && !msg.toLowerCase().includes('network')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `guilds/${currentGuild.id}`);
  }
}

/**
 * 10d. Configure or Launch Weekly Guild Mission (Owner or Officer)
 */
export async function configureWeeklyGuildMission(
  guildId: string,
  category: 'focus' | 'workout' | 'quests' | 'faith' | 'skills',
  customTarget?: number,
  actorUid?: string,
  actorName?: string
): Promise<GuildMission> {
  const weekId = getCurrentWeekId();
  const missionDocId = `mission_${guildId}_${weekId}`;
  const missionRef = doc(db, 'guilds', guildId, 'missions', missionDocId);
  const guildRef = doc(db, 'guilds', guildId);
  const now = new Date().toISOString();

  const template = generateWeeklyMissionTemplate(guildId, weekId, category);
  const safeTarget =
    typeof customTarget === 'number' && customTarget >= 10 && customTarget <= 1000
      ? Math.round(customTarget)
      : template.target;

  try {
    const mission = await runTransaction(db, async (tx) => {
      const mSnap = await tx.get(missionRef);
      if (mSnap.exists()) {
        const existing = mSnap.data() as GuildMission;
        const updatedMission: GuildMission = {
          ...existing,
          title: template.title,
          description: template.description,
          category: template.category,
          unit: template.unit,
          target: safeTarget,
          rewardGuildXp: template.rewardGuildXp,
          rewardPersonalCoins: template.rewardPersonalCoins,
          rewardPersonalXp: template.rewardPersonalXp
        };
        tx.update(missionRef, {
          title: updatedMission.title,
          description: updatedMission.description,
          category: updatedMission.category,
          unit: updatedMission.unit,
          target: updatedMission.target
        });
        tx.update(guildRef, {
          activeMissionId: missionDocId,
          activeMissionTitle: updatedMission.title,
          activeMissionTarget: updatedMission.target,
          activeMissionUnit: updatedMission.unit,
          activeMissionEndDate: updatedMission.endDate,
          lastActivityAt: now
        });
        return updatedMission;
      } else {
        const newMission: GuildMission = {
          id: missionDocId,
          ...template,
          target: safeTarget
        };
        tx.set(missionRef, newMission);
        tx.update(guildRef, {
          activeMissionId: missionDocId,
          activeMissionTitle: newMission.title,
          activeMissionProgress: 0,
          activeMissionTarget: newMission.target,
          activeMissionUnit: newMission.unit,
          activeMissionEndDate: newMission.endDate,
          lastActivityAt: now
        });
        return newMission;
      }
    });

    if (actorUid) {
      await logGuildActivity(
        guildId,
        'mission_launched',
        actorUid,
        actorName || 'Officer',
        `Weekly operation configured: ${mission.title} (${mission.target} ${mission.unit}).`
      );
    }

    return mission;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `guilds/${guildId}/missions/${missionDocId}`);
  }
}

/**
 * 11. Promote or demote member
 */
export async function updateMemberRole(
  guildId: string,
  targetUserId: string,
  newRole: GuildRole,
  actorUid?: string,
  actorName?: string,
  targetName?: string
): Promise<void> {
  const path = `guilds/${guildId}/members/${targetUserId}`;
  try {
    await updateDoc(doc(db, 'guilds', guildId, 'members', targetUserId), {
      role: newRole
    });
    await updateDoc(doc(db, 'user_guild_indexes', targetUserId), {
      role: newRole
    });

    if (actorUid) {
      await logGuildActivity(
        guildId,
        'role_changed',
        actorUid,
        actorName || 'Founder',
        `${targetName || 'A member'} is now ${getRoleDisplayLabel(newRole)}.`
      );
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/**
 * 12. Transfer Guild Ownership
 */
export async function transferGuildOwnership(
  guildId: string,
  currentOwnerId: string,
  newOwnerId: string,
  newOwnerName: string
): Promise<void> {
  const guildRef = doc(db, 'guilds', guildId);
  const currentOwnerMemberRef = doc(db, 'guilds', guildId, 'members', currentOwnerId);
  const newOwnerMemberRef = doc(db, 'guilds', guildId, 'members', newOwnerId);
  const currentOwnerIndexRef = doc(db, 'user_guild_indexes', currentOwnerId);
  const newOwnerIndexRef = doc(db, 'user_guild_indexes', newOwnerId);

  try {
    await runTransaction(db, async (tx) => {
      tx.update(guildRef, {
        ownerId: newOwnerId,
        ownerName: newOwnerName,
        lastActivityAt: new Date().toISOString()
      });
      tx.update(currentOwnerMemberRef, { role: 'officer' });
      tx.update(newOwnerMemberRef, { role: 'owner' });
      tx.update(currentOwnerIndexRef, { role: 'officer' });
      tx.update(newOwnerIndexRef, { role: 'owner' });
    });

    await logGuildActivity(
      guildId,
      'role_changed',
      currentOwnerId,
      newOwnerName,
      `Leadership transferred to ${newOwnerName} (Founder).`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `guilds/${guildId}`);
  }
}

/**
 * 13. Remove / kick a member from the guild
 */
export async function kickMember(guildId: string, targetUserId: string): Promise<void> {
  const guildRef = doc(db, 'guilds', guildId);
  const memberRef = doc(db, 'guilds', guildId, 'members', targetUserId);
  const indexRef = doc(db, 'user_guild_indexes', targetUserId);
  const now = new Date().toISOString();

  try {
    await runTransaction(db, async (tx) => {
      tx.delete(memberRef);
      tx.set(
        indexRef,
        {
          userId: targetUserId,
          guildId: null,
          guildName: null,
          role: null,
          joinedAt: null
        },
        { merge: true }
      );
      tx.update(guildRef, { memberCount: increment(-1), lastActivityAt: now });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `guilds/${guildId}/members/${targetUserId}`);
  }
}

/**
 * 14. Create a private invitation code
 */
export async function createGuildInvitation(
  guildId: string,
  guildName: string,
  createdBy: string,
  maxUses: number = 5,
  expiresInDays: number = 7,
  maxMembers: number = 25
): Promise<GuildInvitation> {
  const prefix = guildName.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, '') || 'ARI';
  const code = `${prefix.padEnd(3, 'X')}-${Math.random()
    .toString(36)
    .substring(2, 6)
    .toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

  const now = new Date();
  const expiresAt = new Date(now.getTime() + expiresInDays * 24 * 60 * 60 * 1000).toISOString();

  const invite: GuildInvitation = {
    code,
    guildId,
    guildName,
    createdBy,
    createdAt: now.toISOString(),
    expiresAt,
    maxUses: Math.max(1, Math.min(maxUses, 50)),
    usedCount: 0,
    maxMembers,
    status: 'active'
  };

  const path = `guilds/${guildId}/invitations/${code}`;
  try {
    await setDoc(doc(db, 'guilds', guildId, 'invitations', code), invite);
    await setDoc(doc(db, 'guild_invites', code), invite);
    return invite;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 15. Fetch active invitations for a guild (Officers/Owner only)
 */
export async function getGuildInvitations(guildId: string): Promise<GuildInvitation[]> {
  const path = `guilds/${guildId}/invitations`;
  try {
    const snap = await getDocs(collection(db, 'guilds', guildId, 'invitations'));
    const list: GuildInvitation[] = [];
    snap.forEach((d) => {
      list.push(d.data() as GuildInvitation);
    });
    return list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * 16. Revoke an invitation
 */
export async function revokeGuildInvitation(guildId: string, code: string): Promise<void> {
  const path = `guilds/${guildId}/invitations/${code}`;
  try {
    await updateDoc(doc(db, 'guilds', guildId, 'invitations', code), {
      status: 'revoked'
    });
    try {
      await updateDoc(doc(db, 'guild_invites', code), { status: 'revoked' });
    } catch {
      // Non-fatal if global index already pruned
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/**
 * 17. Redeem a private invitation code to join
 * Security-hardened: NEVER reads private guilds/{guildId} prior to joining;
 * verifies against guild_invites/{cleanCode} and proves invite authorization in Firestore rules.
 */
export async function redeemGuildInvitation(
  inviteCode: string,
  user: { uid: string; displayName?: string | null },
  character: Character
): Promise<Guild> {
  const cleanCode = inviteCode.trim().toUpperCase();
  if (!cleanCode) {
    throw new Error('Enter a valid invitation token.');
  }

  try {
    const inviteIndexRef = doc(db, 'guild_invites', cleanCode);
    const indexSnap = await getDoc(inviteIndexRef);
    if (!indexSnap.exists()) {
      throw new Error('Invalid invitation code. Check spelling or request a new invite.');
    }

    const foundInvite = indexSnap.data() as GuildInvitation;
    const foundGuildId = foundInvite.guildId;

    if (foundInvite.status !== 'active') {
      throw new Error('This invitation has been revoked or exhausted.');
    }
    if (new Date(foundInvite.expiresAt) < new Date()) {
      throw new Error('This invitation token has expired.');
    }
    if (foundInvite.usedCount >= foundInvite.maxUses) {
      throw new Error('This invitation token has reached its maximum usage limit.');
    }

    const guildRef = doc(db, 'guilds', foundGuildId);
    const inviteRef = doc(db, 'guilds', foundGuildId, 'invitations', cleanCode);
    const memberRef = doc(db, 'guilds', foundGuildId, 'members', user.uid);
    const userIndexRef = doc(db, 'user_guild_indexes', user.uid);
    const now = new Date().toISOString();
    const weekId = getCurrentWeekId();

    await runTransaction(db, async (tx) => {
      // Only read documents the non-member is authorized to read
      const liveIndexSnap = await tx.get(inviteIndexRef);
      if (!liveIndexSnap.exists()) {
        throw new Error('Invitation token no longer exists.');
      }
      const liveInvite = liveIndexSnap.data() as GuildInvitation;

      if (liveInvite.status !== 'active') {
        throw new Error('This invitation has been revoked or exhausted.');
      }
      if (new Date(liveInvite.expiresAt) < new Date()) {
        throw new Error('This invitation token has expired.');
      }
      if (liveInvite.usedCount >= liveInvite.maxUses) {
        throw new Error('This invitation token has reached its maximum usage limit.');
      }

      const userIdxSnap = await tx.get(userIndexRef);
      const prevIdx = userIdxSnap.exists() ? (userIdxSnap.data() as UserGuildIndex) : null;
      if (prevIdx?.guildId && prevIdx.guildId !== foundGuildId) {
        throw new Error('Leave your current guild before redeeming an invite to another guild.');
      }
      if (prevIdx?.guildId === foundGuildId) {
        throw new Error('You are already a member of this guild.');
      }
      const cooldown = checkRejoinCooldown(prevIdx?.leftGuildCooldowns, foundGuildId);
      if (!cooldown.allowed) {
        throw new Error(cooldown.message || 'Rejoin cooldown active for this guild.');
      }

      const newMember: GuildMember = {
        userId: user.uid,
        guildId: foundGuildId,
        role: 'member',
        displayName: character.name || user.displayName || 'Member',
        rank: character.rank || 'Rank E',
        level: character.level || 1,
        avatar: character.avatar || '',
        equippedFrame: character.equippedFrame || 'frame_default',
        joinedAt: now,
        lastActiveAt: now,
        totalContributions: 0,
        weeklyContributions: 0,
        weeklyWeekId: weekId,
        inviteCode: cleanCode
      };

      const nextUserIndex: UserGuildIndex = {
        userId: user.uid,
        guildId: foundGuildId,
        guildName: liveInvite.guildName,
        role: 'member',
        joinedAt: now,
        lastCreatedGuildAt: prevIdx?.lastCreatedGuildAt || null,
        leftGuildCooldowns: prevIdx?.leftGuildCooldowns || {}
      };

      const nextUsed = liveInvite.usedCount + 1;
      const nextStatus = nextUsed >= liveInvite.maxUses ? 'exhausted' : 'active';

      // Atomic writes: rules verify invite token validity + memberCount <= maxMembers
      tx.set(memberRef, newMember);
      tx.set(userIndexRef, nextUserIndex);
      tx.update(inviteIndexRef, { usedCount: increment(1), status: nextStatus });
      tx.update(guildRef, { memberCount: increment(1), lastActivityAt: now });
      tx.update(inviteRef, { usedCount: increment(1), status: nextStatus });
    });

    // Now caller is an authorized guild member — fetch full guild record & log join event
    const joinedGuild = await getGuildById(foundGuildId);
    if (!joinedGuild) {
      throw new Error('Joined guild could not be loaded.');
    }

    const displayName = character.name || user.displayName || 'Member';
    await logGuildActivity(
      foundGuildId,
      'joined',
      user.uid,
      displayName,
      `${displayName} joined via private invitation.`
    );

    return joinedGuild;
  } catch (err: any) {
    const msg = err?.message || '';
    if (msg && !msg.toLowerCase().includes('permission') && !msg.toLowerCase().includes('network')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `invitations/${cleanCode}`);
  }
}

/**
 * 18. Fetch or ensure active weekly raid mission
 */
export async function getActiveGuildMission(guildId: string): Promise<GuildMission> {
  const currentWeekId = getCurrentWeekId();
  const missionDocId = `mission_${guildId}_${currentWeekId}`;
  const path = `guilds/${guildId}/missions/${missionDocId}`;

  try {
    const snap = await getDoc(doc(db, 'guilds', guildId, 'missions', missionDocId));
    if (snap.exists()) {
      return snap.data() as GuildMission;
    }

    const newMissionData: GuildMission = {
      id: missionDocId,
      ...generateWeeklyMissionTemplate(guildId, currentWeekId)
    };
    await setDoc(doc(db, 'guilds', guildId, 'missions', missionDocId), newMissionData);
    await updateDoc(doc(db, 'guilds', guildId), {
      activeMissionId: missionDocId,
      activeMissionTitle: newMissionData.title,
      activeMissionProgress: 0,
      activeMissionTarget: newMissionData.target,
      activeMissionUnit: newMissionData.unit,
      activeMissionEndDate: newMissionData.endDate
    });

    return newMissionData;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

/**
 * 19. Contribute verified non-undone ARISE progress to weekly mission
 * Idempotent, transaction-backed, tracks weekly breakdown and Guild Tier-ups
 */
export async function contributeToGuildMission(
  guildId: string,
  missionId: string,
  user: { uid: string; displayName?: string | null },
  character: Character,
  category: GuildMissionCategory,
  amount: number,
  eventId: string
): Promise<{
  contributed: boolean;
  missionCompletedNow: boolean;
  currentProgress: number;
  previousTier: number;
  newTier: number;
  guildXpAwarded: number;
}> {
  const cleanAmount = Math.max(1, Math.min(amount, 50));
  const contributionId = `${user.uid}_${eventId}`;
  const contribRef = doc(db, 'guilds', guildId, 'missions', missionId, 'contributions', contributionId);
  const missionRef = doc(db, 'guilds', guildId, 'missions', missionId);
  const memberRef = doc(db, 'guilds', guildId, 'members', user.uid);
  const guildRef = doc(db, 'guilds', guildId);
  const now = new Date().toISOString();

  try {
    const txRes = await runTransaction(db, async (tx) => {
      const existingContrib = await tx.get(contribRef);
      if (existingContrib.exists()) {
        return {
          contributed: false,
          missionCompletedNow: false,
          currentProgress: 0,
          previousTier: 1,
          newTier: 1,
          guildXpAwarded: 0,
          missionTitle: ''
        };
      }

      const [mSnap, gSnap, memSnap] = await Promise.all([
        tx.get(missionRef),
        tx.get(guildRef),
        tx.get(memberRef)
      ]);
      if (!mSnap.exists() || !gSnap.exists() || !memSnap.exists()) {
        return {
          contributed: false,
          missionCompletedNow: false,
          currentProgress: 0,
          previousTier: 1,
          newTier: 1,
          guildXpAwarded: 0,
          missionTitle: ''
        };
      }

      const mission = mSnap.data() as GuildMission;
      const guild = gSnap.data() as Guild;
      const member = memSnap.data() as GuildMember;

      const prevTierInfo = getGuildTierInfo(guild.xp || 0);

      if (mission.status === 'expired') {
        return {
          contributed: false,
          missionCompletedNow: false,
          currentProgress: mission.currentProgress,
          previousTier: prevTierInfo.tier,
          newTier: prevTierInfo.tier,
          guildXpAwarded: 0,
          missionTitle: mission.title
        };
      }

      const newProgress = Math.min(mission.target, mission.currentProgress + cleanAmount);
      const isCompletingNow = newProgress >= mission.target && mission.status !== 'completed';

      const contribData: GuildContribution = {
        id: contributionId,
        missionId,
        guildId,
        userId: user.uid,
        userName: character.name || user.displayName || 'Member',
        userAvatar: character.avatar || '',
        userEquippedFrame: character.equippedFrame || 'frame_default',
        amount: cleanAmount,
        eventId,
        category,
        timestamp: now
      };
      tx.set(contribRef, contribData);

      const nextWeekly =
        member.weeklyWeekId === mission.weekId
          ? (member.weeklyContributions || 0) + cleanAmount
          : cleanAmount;

      tx.update(memberRef, {
        totalContributions: increment(cleanAmount),
        weeklyContributions: nextWeekly,
        weeklyWeekId: mission.weekId,
        lastActiveAt: now,
        equippedFrame: character.equippedFrame || 'frame_default',
        level: character.level || member.level,
        rank: character.rank || member.rank
      });

      const missionUpdates: Record<string, unknown> = {
        currentProgress: newProgress
      };
      const guildUpdates: Record<string, unknown> = {
        activeMissionProgress: newProgress,
        lastActivityAt: now
      };

      let nextTierInfo = prevTierInfo;
      let xpAwarded = 0;

      if (isCompletingNow) {
        missionUpdates.status = 'completed';
        missionUpdates.completedAt = now;
        xpAwarded = mission.rewardGuildXp;
        const nextTotalXp = (guild.xp || 0) + xpAwarded;
        nextTierInfo = getGuildTierInfo(nextTotalXp);
        guildUpdates.xp = increment(xpAwarded);
        guildUpdates.level = nextTierInfo.level;
        guildUpdates.bannerStyle = nextTierInfo.bannerStyle;
      }

      tx.update(missionRef, missionUpdates);
      tx.update(guildRef, guildUpdates);

      return {
        contributed: true,
        missionCompletedNow: isCompletingNow,
        currentProgress: newProgress,
        previousTier: prevTierInfo.tier,
        newTier: nextTierInfo.tier,
        guildXpAwarded: xpAwarded,
        missionTitle: mission.title,
        newTierName: nextTierInfo.name
      };
    });

    if (txRes.contributed && txRes.missionCompletedNow) {
      const displayName = character.name || user.displayName || 'Member';
      await logGuildActivity(
        guildId,
        'completed_operation',
        user.uid,
        displayName,
        `Weekly operation completed: ${txRes.missionTitle} (+${txRes.guildXpAwarded} Guild XP).`
      );
      if (txRes.newTier > txRes.previousTier) {
        await logGuildActivity(
          guildId,
          'tier_up',
          user.uid,
          displayName,
          `Guild advanced to Tier ${txRes.newTier}: ${txRes.newTierName}.`
        );
      }
    }

    return {
      contributed: txRes.contributed,
      missionCompletedNow: txRes.missionCompletedNow,
      currentProgress: txRes.currentProgress,
      previousTier: txRes.previousTier,
      newTier: txRes.newTier,
      guildXpAwarded: txRes.guildXpAwarded
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `guilds/${guildId}/missions/${missionId}/contributions`);
  }
}

/**
 * 20. Claim Weekly Mission Reward
 * Enforces single-claim ledger per user and mission
 */
export async function claimMissionReward(
  guildId: string,
  missionId: string,
  userId: string
): Promise<{ coinsAwarded: number; xpAwarded: number }> {
  const missionRef = doc(db, 'guilds', guildId, 'missions', missionId);
  const claimRef = doc(db, 'guilds', guildId, 'missions', missionId, 'claims', userId);
  const now = new Date().toISOString();

  try {
    return await runTransaction(db, async (tx) => {
      const claimSnap = await tx.get(claimRef);
      if (claimSnap.exists()) {
        throw new Error('Reward has already been claimed for this weekly mission.');
      }

      const mSnap = await tx.get(missionRef);
      if (!mSnap.exists()) throw new Error('Mission not found.');
      const mission = mSnap.data() as GuildMission;

      if (mission.status !== 'completed') {
        throw new Error('Mission target has not been reached yet.');
      }

      const claimData: GuildRewardClaim = {
        userId,
        missionId,
        guildId,
        claimedAt: now,
        coinsAwarded: mission.rewardPersonalCoins,
        xpAwarded: mission.rewardPersonalXp
      };
      tx.set(claimRef, claimData);

      return {
        coinsAwarded: mission.rewardPersonalCoins,
        xpAwarded: mission.rewardPersonalXp
      };
    });
  } catch (err: any) {
    const msg = err?.message || '';
    if (msg && !msg.toLowerCase().includes('permission') && !msg.toLowerCase().includes('network')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `guilds/${guildId}/missions/${missionId}/claims/${userId}`);
  }
}

/**
 * 21. Check if user has already claimed reward
 */
export async function checkRewardClaimed(guildId: string, missionId: string, userId: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'guilds', guildId, 'missions', missionId, 'claims', userId));
    return snap.exists();
  } catch {
    return false;
  }
}

/**
 * 22. Get mission contributions leaderboard
 */
export async function getMissionContributions(guildId: string, missionId: string): Promise<GuildContribution[]> {
  const path = `guilds/${guildId}/missions/${missionId}/contributions`;
  try {
    const snap = await getDocs(collection(db, 'guilds', guildId, 'missions', missionId, 'contributions'));
    const list: GuildContribution[] = [];
    snap.forEach((d) => list.push(d.data() as GuildContribution));
    return list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * 22b. Fetch transparent Guild Vault & Reward Ledger (bounded to recent 12 missions)
 */
export async function getGuildVaultLedger(
  guildId: string,
  userId: string
): Promise<GuildVaultLedgerEntry[]> {
  const path = `guilds/${guildId}/missions`;
  try {
    const missionsSnap = await getDocs(
      query(collection(db, 'guilds', guildId, 'missions'), orderBy('startDate', 'desc'), limit(12))
    );
    const missions = missionsSnap.docs.map((d) => d.data() as GuildMission);

    const entries = await Promise.all(
      missions.map(async (mission) => {
        try {
          const claimsSnap = await getDocs(
            collection(db, 'guilds', guildId, 'missions', mission.id, 'claims')
          );
          const claims = claimsSnap.docs
            .map((c) => c.data() as GuildRewardClaim)
            .sort((a, b) => Date.parse(b.claimedAt) - Date.parse(a.claimedAt));
          const userClaim = claims.find((c) => c.userId === userId) || null;
          return {
            mission,
            userClaim,
            totalClaimsCount: claims.length,
            claims
          };
        } catch {
          return {
            mission,
            userClaim: null,
            totalClaimsCount: 0,
            claims: []
          };
        }
      })
    );

    return entries;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * 22c. Lightweight member presence heartbeat (throttled by caller)
 */
export async function updateMemberPresence(guildId: string, userId: string): Promise<void> {
  if (!guildId || !userId) return;
  try {
    await updateDoc(doc(db, 'guilds', guildId, 'members', userId), {
      lastActiveAt: new Date().toISOString()
    });
  } catch {
    // Non-fatal presence update
  }
}

/**
 * 23. Submit Moderation Report
 */
export async function submitModerationReport(
  reporterUid: string,
  targetType: 'guild' | 'user' | 'invitation',
  targetId: string,
  targetName: string,
  reason: 'inappropriate_name' | 'harassment' | 'spam' | 'offensive_content' | 'other',
  description: string
): Promise<void> {
  const reportId = `rep_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const path = `moderation_reports/${reportId}`;

  const report: ModerationReport = {
    id: reportId,
    reporterUid,
    targetType,
    targetId,
    targetName,
    reason,
    description: description.trim(),
    timestamp: new Date().toISOString(),
    status: 'pending'
  };

  try {
    await setDoc(doc(db, 'moderation_reports', reportId), report);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

/**
 * 24. Block a user
 */
export async function blockUser(userId: string, targetUserId: string, targetName: string): Promise<void> {
  const path = `user_blocks/${userId}/blocked_users/${targetUserId}`;
  try {
    await setDoc(doc(db, 'user_blocks', userId, 'blocked_users', targetUserId), {
      targetUserId,
      targetName,
      blockedAt: new Date().toISOString()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

/**
 * 25. Unblock a user
 */
export async function unblockUser(userId: string, targetUserId: string): Promise<void> {
  const path = `user_blocks/${userId}/blocked_users/${targetUserId}`;
  try {
    await deleteDoc(doc(db, 'user_blocks', userId, 'blocked_users', targetUserId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * 26. Get list of blocked users
 */
export async function getBlockedUsers(userId: string): Promise<UserBlock[]> {
  const path = `user_blocks/${userId}/blocked_users`;
  try {
    const snap = await getDocs(collection(db, 'user_blocks', userId, 'blocked_users'));
    const list: UserBlock[] = [];
    snap.forEach((d) => list.push(d.data() as UserBlock));
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * 27. Sync the user's equipped Identity Frame (and optional avatar) to their active Guild member document.
 * Non-fatal if the user is not currently in a guild.
 */
export async function syncUserGuildMemberFrame(
  userId: string,
  equippedFrame: string,
  avatar?: string
): Promise<void> {
  if (!userId) return;
  try {
    const indexSnap = await getDoc(doc(db, 'user_guild_indexes', userId));
    if (!indexSnap.exists()) return;
    const indexData = indexSnap.data() as UserGuildIndex;
    if (!indexData.guildId) return;

    const patch: Record<string, unknown> = {
      equippedFrame: equippedFrame || 'frame_default',
      lastActiveAt: new Date().toISOString()
    };
    if (avatar) {
      patch.avatar = avatar;
    }

    await updateDoc(doc(db, 'guilds', indexData.guildId, 'members', userId), patch);
  } catch (err) {
    console.warn('[GuildService] Non-fatal guild member frame sync failed:', err);
  }
}
