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
  runTransaction,
  serverTimestamp,
  increment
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

// Generate weekly raid mission templates
export function generateWeeklyMissionTemplate(
  guildId: string,
  weekId: string,
  preferredCategory?: 'focus' | 'workout' | 'quests' | 'faith' | 'skills'
): Omit<GuildMission, 'id'> {
  const templates = [
    {
      title: 'Dungeon Raid: Collective Focus Mastery',
      description: 'Accumulate 60 deep work and study hours across all active guild hunters.',
      category: 'focus' as const,
      target: 60,
      unit: 'Hours',
      rewardGuildXp: 1500,
      rewardPersonalCoins: 500,
      rewardPersonalXp: 750
    },
    {
      title: 'Monarch Gate: Physical Awakening Surge',
      description: 'Complete 100 collective workout sessions and fitness routines.',
      category: 'workout' as const,
      target: 100,
      unit: 'Sessions',
      rewardGuildXp: 1800,
      rewardPersonalCoins: 600,
      rewardPersonalXp: 850
    },
    {
      title: 'Shadow Extermination: Daily Quests Protocol',
      description: 'Finish 150 verified daily quests across the entire faction.',
      category: 'quests' as const,
      target: 150,
      unit: 'Quests',
      rewardGuildXp: 2000,
      rewardPersonalCoins: 750,
      rewardPersonalXp: 1000
    },
    {
      title: 'Sanctuary Raid: Devotion & Reflection',
      description: 'Log 70 collective prayer, scripture, and mindfulness reflections.',
      category: 'faith' as const,
      target: 70,
      unit: 'Sessions',
      rewardGuildXp: 1600,
      rewardPersonalCoins: 550,
      rewardPersonalXp: 800
    },
    {
      title: 'Arsenal Protocol: Skill Capability Surge',
      description: 'Complete 80 deliberate skill practice blocks and learning modules.',
      category: 'skills' as const,
      target: 80,
      unit: 'Milestones',
      rewardGuildXp: 1900,
      rewardPersonalCoins: 650,
      rewardPersonalXp: 900
    }
  ];

  let chosen = templates[0];
  if (preferredCategory) {
    const found = templates.find((t) => t.category === preferredCategory);
    if (found) chosen = found;
  } else {
    // Rotate based on week number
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
 * 3. Fetch public guilds for discovery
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
        (g.description && g.description.toLowerCase().includes(term))
    );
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

    // Sort by role hierarchy: owner -> officer -> member
    const roleWeight: Record<GuildRole, number> = { owner: 3, officer: 2, member: 1 };
    return members.sort((a, b) => (roleWeight[b.role] || 0) - (roleWeight[a.role] || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * 5. Create a new guild
 */
/**
 * 5. Create a new guild
 */
export async function createGuild(
  user: { uid: string; displayName?: string | null; email?: string | null },
  character: Character,
  data: {
    name: string;
    code: string;
    description: string;
    emblem: GuildEmblem;
    color: GuildColor;
    visibility: GuildVisibility;
    joinPolicy: GuildJoinPolicy;
    focus?: GuildFocus;
    weeklyMissionPreference?: 'focus' | 'workout' | 'quests' | 'faith' | 'skills';
    maxMembers?: number;
  }
): Promise<Guild> {
  if (!user || !user.uid) {
    throw new Error('Authentication required. Connect your Hunter Google Identity to establish a faction.');
  }

  const cleanName = data.name.trim();
  if (cleanName.length < 3 || cleanName.length > 30) {
    throw new Error('Guild name must be between 3 and 30 characters.');
  }

  const cleanCode = data.code.toUpperCase().trim().replace(/[^A-Z0-9-]/g, '');
  if (cleanCode.length < 3 || cleanCode.length > 8) {
    throw new Error('Guild short code must be between 3 and 8 alphanumeric characters.');
  }

  const cleanDesc = data.description.trim();
  if (cleanDesc.length < 5) {
    throw new Error('Please provide a brief guild description (at least 5 characters).');
  }

  const normalizedName = toSafeRegistryId('n', cleanName);
  const normalizedCode = toSafeRegistryId('c', cleanCode);

  const guildId = `guild_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();
  const weekId = getCurrentWeekId();
  const initialMissionId = `mission_${guildId}_${weekId}`;

  const newGuild: Guild = {
    id: guildId,
    name: cleanName,
    code: cleanCode,
    codeLower: cleanCode.toLowerCase(),
    description: cleanDesc,
    emblem: data.emblem,
    color: data.color,
    visibility: data.visibility,
    joinPolicy: data.joinPolicy,
    focus: data.focus || 'General Growth',
    weeklyMissionPreference: data.weeklyMissionPreference || 'focus',
    ownerId: user.uid,
    ownerName: character.name || user.displayName || 'Guild Founder',
    memberCount: 1,
    maxMembers: data.maxMembers || 25,
    level: 1,
    xp: 0,
    createdAt: now,
    activeMissionId: initialMissionId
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
    totalContributions: 0
  };

  const userIndex: UserGuildIndex = {
    userId: user.uid,
    guildId,
    guildName: newGuild.name,
    role: 'owner',
    joinedAt: now
  };

  const initialMission: GuildMission = {
    id: initialMissionId,
    ...generateWeeklyMissionTemplate(guildId, weekId, data.weeklyMissionPreference)
  };

  const guildRef = doc(db, 'guilds', guildId);
  const memberRef = doc(db, 'guilds', guildId, 'members', user.uid);
  const userIndexRef = doc(db, 'user_guild_indexes', user.uid);
  const missionRef = doc(db, 'guilds', guildId, 'missions', initialMissionId);
  const nameRef = doc(db, 'guild_names', normalizedName);
  const codeRef = doc(db, 'guild_codes', normalizedCode);

  try {
    return await runTransaction(db, async (tx) => {
      // Phase A: ALL reads must occur before any writes in a Firestore transaction
      const nameSnap = await tx.get(nameRef);
      if (nameSnap.exists()) {
        throw new Error(`A faction named "${cleanName}" already exists. Please choose a unique name.`);
      }

      const codeSnap = await tx.get(codeRef);
      if (codeSnap.exists()) {
        throw new Error(`Faction short code "${cleanCode}" is already registered. Please choose another code.`);
      }

      const existingIndexSnap = await tx.get(userIndexRef);
      let oldGuildToRetire: { id: string; guild: Guild } | null = null;
      let oldGuildToLeaveId: string | null = null;

      if (existingIndexSnap.exists()) {
        const existingIndex = existingIndexSnap.data() as UserGuildIndex;
        if (existingIndex.guildId) {
          const oldGuildRef = doc(db, 'guilds', existingIndex.guildId);
          const oldGuildSnap = await tx.get(oldGuildRef);
          if (oldGuildSnap.exists()) {
            const oldGuild = oldGuildSnap.data() as Guild;
            if (existingIndex.role === 'owner' || oldGuild.ownerId === user.uid) {
              if (oldGuild.memberCount > 1) {
                throw new Error(
                  `You currently lead "${oldGuild.name}" with ${oldGuild.memberCount} members. You must transfer leadership or disband it before founding a new faction.`
                );
              }
              oldGuildToRetire = { id: existingIndex.guildId, guild: oldGuild };
            } else {
              oldGuildToLeaveId = existingIndex.guildId;
            }
          }
        }
      }

      // Phase B: Atomic writes - all or nothing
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

  try {
    return await runTransaction(db, async (tx) => {
      const gSnap = await tx.get(guildRef);
      if (!gSnap.exists()) {
        throw new Error('Guild does not exist.');
      }
      const guild = gSnap.data() as Guild;

      if (guild.memberCount >= guild.maxMembers) {
        throw new Error('This guild has reached its maximum member capacity.');
      }

      const existingMemberSnap = await tx.get(memberRef);
      if (existingMemberSnap.exists()) {
        throw new Error('You are already a member of this guild.');
      }

      if (guild.joinPolicy === 'request') {
        const reqData: GuildJoinRequest = {
          userId: user.uid,
          guildId,
          displayName: character.name || user.displayName || 'Hunter',
          rank: character.rank || 'Rank E',
          level: character.level || 1,
          avatar: character.avatar || '',
          equippedFrame: character.equippedFrame || 'frame_default',
          requestedAt: now,
          status: 'pending'
        };
        tx.set(requestRef, reqData);
        return { status: 'requested', guild };
      }

      // Open policy: Immediate atomic join
      const newMember: GuildMember = {
        userId: user.uid,
        guildId,
        role: 'member',
        displayName: character.name || user.displayName || 'Hunter',
        rank: character.rank || 'Rank E',
        level: character.level || 1,
        avatar: character.avatar || '',
        equippedFrame: character.equippedFrame || 'frame_default',
        joinedAt: now,
        totalContributions: 0
      };

      const userIndex: UserGuildIndex = {
        userId: user.uid,
        guildId,
        guildName: guild.name,
        role: 'member',
        joinedAt: now
      };

      tx.set(memberRef, newMember);
      tx.set(indexRef, userIndex);
      tx.update(guildRef, { memberCount: increment(1) });

      return { status: 'joined', guild: { ...guild, memberCount: guild.memberCount + 1 } };
    });
  } catch (err) {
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
  accept: boolean
): Promise<void> {
  const guildRef = doc(db, 'guilds', guildId);
  const reqRef = doc(db, 'guilds', guildId, 'join_requests', request.userId);
  const memberRef = doc(db, 'guilds', guildId, 'members', request.userId);
  const indexRef = doc(db, 'user_guild_indexes', request.userId);
  const now = new Date().toISOString();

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
          totalContributions: 0
        };

        const indexData: UserGuildIndex = {
          userId: request.userId,
          guildId,
          guildName: guild.name,
          role: 'member',
          joinedAt: now
        };

        tx.set(memberRef, newMember);
        tx.set(indexRef, indexData);
        tx.update(guildRef, { memberCount: increment(1) });
      }

      tx.delete(reqRef);
    });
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
 * 10. Leave a guild (or disband if sole owner)
 */
export async function leaveGuild(guildId: string, userId: string): Promise<void> {
  const guildRef = doc(db, 'guilds', guildId);
  const memberRef = doc(db, 'guilds', guildId, 'members', userId);
  const indexRef = doc(db, 'user_guild_indexes', userId);

  try {
    await runTransaction(db, async (tx) => {
      const gSnap = await tx.get(guildRef);
      if (!gSnap.exists()) return;
      const guild = gSnap.data() as Guild;

      const memSnap = await tx.get(memberRef);
      if (!memSnap.exists()) return;
      const member = memSnap.data() as GuildMember;

      if (member.role === 'owner') {
        if (guild.memberCount > 1) {
          throw new Error('As the Guild Master, you must transfer ownership to an officer before leaving.');
        }
        // Sole member: Disband guild entirely and release name/code reservations
        tx.delete(guildRef);
        tx.delete(doc(db, 'guild_names', toSafeRegistryId('n', guild.name)));
        tx.delete(doc(db, 'guild_codes', toSafeRegistryId('c', guild.code)));
      } else {
        tx.update(guildRef, { memberCount: increment(-1) });
      }

      tx.delete(memberRef);
      tx.delete(indexRef);
    });
  } catch (err) {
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
        tx.delete(doc(db, 'user_guild_indexes', mDoc.id));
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
    description: string;
    emblem: GuildEmblem;
    color: GuildColor;
    visibility: GuildVisibility;
    joinPolicy: GuildJoinPolicy;
    focus: GuildFocus;
    maxMembers: number;
  }
): Promise<Guild> {
  const cleanName = updates.name.trim();
  if (cleanName.length < 3 || cleanName.length > 30) {
    throw new Error('Guild name must be between 3 and 30 characters.');
  }
  const cleanDesc = updates.description.trim();
  if (cleanDesc.length < 5) {
    throw new Error('Description must be at least 5 characters.');
  }
  if (updates.maxMembers < currentGuild.memberCount) {
    throw new Error(`Capacity cannot be reduced below current member count (${currentGuild.memberCount}).`);
  }

  const guildRef = doc(db, 'guilds', currentGuild.id);
  const oldNameKey = toSafeRegistryId('n', currentGuild.name);
  const newNameKey = toSafeRegistryId('n', cleanName);
  const nameChanged = oldNameKey !== newNameKey;
  const now = new Date().toISOString();

  try {
    return await runTransaction(db, async (tx) => {
      if (nameChanged) {
        const newNameSnap = await tx.get(doc(db, 'guild_names', newNameKey));
        if (newNameSnap.exists()) {
          throw new Error(`A faction named "${cleanName}" already exists.`);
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
        description: cleanDesc,
        emblem: updates.emblem,
        color: updates.color,
        visibility: updates.visibility,
        joinPolicy: updates.joinPolicy,
        focus: updates.focus,
        maxMembers: updates.maxMembers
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
  customTarget?: number
): Promise<GuildMission> {
  const weekId = getCurrentWeekId();
  const missionDocId = `mission_${guildId}_${weekId}`;
  const missionRef = doc(db, 'guilds', guildId, 'missions', missionDocId);
  const guildRef = doc(db, 'guilds', guildId);

  const template = generateWeeklyMissionTemplate(guildId, weekId, category);
  const safeTarget =
    typeof customTarget === 'number' && customTarget >= 10 && customTarget <= 1000
      ? Math.round(customTarget)
      : template.target;

  try {
    return await runTransaction(db, async (tx) => {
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
        return updatedMission;
      } else {
        const newMission: GuildMission = {
          id: missionDocId,
          ...template,
          target: safeTarget
        };
        tx.set(missionRef, newMission);
        tx.update(guildRef, { activeMissionId: missionDocId });
        return newMission;
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `guilds/${guildId}/missions/${missionDocId}`);
  }
}

/**
 * 11. Promote, demote, or transfer ownership
 */
export async function updateMemberRole(
  guildId: string,
  targetUserId: string,
  newRole: GuildRole
): Promise<void> {
  const path = `guilds/${guildId}/members/${targetUserId}`;
  try {
    await updateDoc(doc(db, 'guilds', guildId, 'members', targetUserId), {
      role: newRole
    });
    await updateDoc(doc(db, 'user_guild_indexes', targetUserId), {
      role: newRole
    });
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
      tx.update(guildRef, { ownerId: newOwnerId, ownerName: newOwnerName });
      tx.update(currentOwnerMemberRef, { role: 'officer' });
      tx.update(newOwnerMemberRef, { role: 'owner' });
      tx.update(currentOwnerIndexRef, { role: 'officer' });
      tx.update(newOwnerIndexRef, { role: 'owner' });
    });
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

  try {
    await runTransaction(db, async (tx) => {
      tx.delete(memberRef);
      tx.delete(indexRef);
      tx.update(guildRef, { memberCount: increment(-1) });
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
  expiresInDays: number = 7
): Promise<GuildInvitation> {
  const code = `${guildName.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'ARI')}-${Math.random()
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
    maxUses,
    usedCount: 0,
    status: 'active'
  };

  const path = `guilds/${guildId}/invitations/${code}`;
  try {
    await setDoc(doc(db, 'guilds', guildId, 'invitations', code), invite);
    // Write fast global invitation index
    await setDoc(doc(db, 'guild_invites', code), invite);
    return invite;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 15. Fetch active invitations for a guild
 */
export async function getGuildInvitations(guildId: string): Promise<GuildInvitation[]> {
  const path = `guilds/${guildId}/invitations`;
  try {
    const snap = await getDocs(collection(db, 'guilds', guildId, 'invitations'));
    const list: GuildInvitation[] = [];
    snap.forEach((d) => {
      list.push(d.data() as GuildInvitation);
    });
    return list;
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
      // Ignore index sync issue if document was not found
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/**
 * 17. Redeem a private invitation code to join
 */
export async function redeemGuildInvitation(
  inviteCode: string,
  user: { uid: string; displayName?: string | null },
  character: Character
): Promise<Guild> {
  const cleanCode = inviteCode.trim().toUpperCase();
  try {
    // 1. Direct O(1) index lookup
    let foundGuildId: string | null = null;
    let foundInvite: GuildInvitation | null = null;

    const indexSnap = await getDoc(doc(db, 'guild_invites', cleanCode));
    if (indexSnap.exists()) {
      foundInvite = indexSnap.data() as GuildInvitation;
      foundGuildId = foundInvite.guildId;
    } else {
      // Fallback: search public guilds with visibility query (never scan without filter)
      const publicSnap = await getDocs(
        query(collection(db, 'guilds'), where('visibility', '==', 'public'), limit(40))
      );
      for (const gDoc of publicSnap.docs) {
        const invSnap = await getDoc(doc(db, 'guilds', gDoc.id, 'invitations', cleanCode));
        if (invSnap.exists()) {
          foundGuildId = gDoc.id;
          foundInvite = invSnap.data() as GuildInvitation;
          break;
        }
      }
    }

    if (!foundGuildId || !foundInvite) {
      throw new Error('Invalid invitation code. Check spelling or request a new invite.');
    }

    if (foundInvite.status !== 'active') {
      throw new Error('This invitation has been revoked or expired.');
    }

    if (new Date(foundInvite.expiresAt) < new Date()) {
      throw new Error('This invitation has expired.');
    }

    if (foundInvite.usedCount >= foundInvite.maxUses) {
      throw new Error('This invitation has reached its maximum usage limit.');
    }

    const guildRef = doc(db, 'guilds', foundGuildId);
    const inviteRef = doc(db, 'guilds', foundGuildId, 'invitations', cleanCode);
    const inviteIndexRef = doc(db, 'guild_invites', cleanCode);
    const memberRef = doc(db, 'guilds', foundGuildId, 'members', user.uid);
    const indexRef = doc(db, 'user_guild_indexes', user.uid);
    const now = new Date().toISOString();

    return await runTransaction(db, async (tx) => {
      const gSnap = await tx.get(guildRef);
      if (!gSnap.exists()) throw new Error('Guild no longer exists.');
      const guild = gSnap.data() as Guild;

      const invSnap = await tx.get(inviteRef);
      if (!invSnap.exists()) throw new Error('Invitation token no longer exists.');
      const liveInvite = invSnap.data() as GuildInvitation;

      if (liveInvite.status !== 'active') {
        throw new Error('This invitation has been revoked or exhausted.');
      }
      if (new Date(liveInvite.expiresAt) < new Date()) {
        throw new Error('This invitation has expired.');
      }
      if (liveInvite.usedCount >= liveInvite.maxUses) {
        throw new Error('This invitation has reached its maximum usage limit.');
      }

      if (guild.memberCount >= guild.maxMembers) {
        throw new Error('Guild is at maximum capacity.');
      }

      const existingMem = await tx.get(memberRef);
      if (existingMem.exists()) {
        throw new Error('You are already a member of this guild.');
      }

      const invIndexSnap = await tx.get(inviteIndexRef);

      const newMember: GuildMember = {
        userId: user.uid,
        guildId: foundGuildId!,
        role: 'member',
        displayName: character.name || user.displayName || 'Hunter',
        rank: character.rank || 'Rank E',
        level: character.level || 1,
        avatar: character.avatar || '',
        equippedFrame: character.equippedFrame || 'frame_default',
        joinedAt: now,
        totalContributions: 0
      };

      const userIndex: UserGuildIndex = {
        userId: user.uid,
        guildId: foundGuildId!,
        guildName: guild.name,
        role: 'member',
        joinedAt: now
      };

      const nextUsed = liveInvite.usedCount + 1;
      const nextStatus = nextUsed >= liveInvite.maxUses ? 'exhausted' : 'active';

      tx.set(memberRef, newMember);
      tx.set(indexRef, userIndex);
      tx.update(guildRef, { memberCount: increment(1) });
      tx.update(inviteRef, { usedCount: increment(1), status: nextStatus });
      if (invIndexSnap.exists()) {
        tx.update(inviteIndexRef, { usedCount: increment(1), status: nextStatus });
      }

      return { ...guild, memberCount: guild.memberCount + 1 };
    });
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

    // Auto-initialize current week's mission if not present
    const newMissionData: GuildMission = {
      id: missionDocId,
      ...generateWeeklyMissionTemplate(guildId, currentWeekId)
    };
    await setDoc(doc(db, 'guilds', guildId, 'missions', missionDocId), newMissionData);
    await updateDoc(doc(db, 'guilds', guildId), { activeMissionId: missionDocId });

    return newMissionData;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

/**
 * 19. Contribute verified ARISE progress to weekly mission
 * Idempotent, transaction-backed, prevents duplicate submissions
 */
export async function contributeToGuildMission(
  guildId: string,
  missionId: string,
  user: { uid: string; displayName?: string | null },
  character: Character,
  category: GuildMissionCategory,
  amount: number,
  eventId: string
): Promise<{ contributed: boolean; missionCompletedNow: boolean; currentProgress: number }> {
  const cleanAmount = Math.max(1, Math.min(amount, 50)); // Sanitized bound
  const contributionId = `${user.uid}_${eventId}`;
  const contribRef = doc(db, 'guilds', guildId, 'missions', missionId, 'contributions', contributionId);
  const missionRef = doc(db, 'guilds', guildId, 'missions', missionId);
  const memberRef = doc(db, 'guilds', guildId, 'members', user.uid);
  const guildRef = doc(db, 'guilds', guildId);
  const now = new Date().toISOString();

  try {
    return await runTransaction(db, async (tx) => {
      // 1. Idempotency check: Reject if already contributed
      const existingContrib = await tx.get(contribRef);
      if (existingContrib.exists()) {
        return { contributed: false, missionCompletedNow: false, currentProgress: 0 };
      }

      // 2. Fetch current mission state
      const mSnap = await tx.get(missionRef);
      if (!mSnap.exists()) {
        return { contributed: false, missionCompletedNow: false, currentProgress: 0 };
      }
      const mission = mSnap.data() as GuildMission;

      // Ensure mission category matches or is general
      if (mission.status === 'expired') {
        return { contributed: false, missionCompletedNow: false, currentProgress: mission.currentProgress };
      }

      const newProgress = Math.min(mission.target, mission.currentProgress + cleanAmount);
      const isCompletingNow = newProgress >= mission.target && mission.status !== 'completed';

      // 3. Record contribution audit log
      const contribData: GuildContribution = {
        id: contributionId,
        missionId,
        guildId,
        userId: user.uid,
        userName: character.name || user.displayName || 'Hunter',
        userAvatar: character.avatar || '',
        userEquippedFrame: character.equippedFrame || 'frame_default',
        amount: cleanAmount,
        eventId,
        category,
        timestamp: now
      };
      tx.set(contribRef, contribData);

      // 4. Update member contribution count and keep equippedFrame fresh
      tx.update(memberRef, {
        totalContributions: increment(cleanAmount),
        equippedFrame: character.equippedFrame || 'frame_default'
      });

      // 5. Update mission progress and status
      const missionUpdates: any = {
        currentProgress: newProgress
      };
      if (isCompletingNow) {
        missionUpdates.status = 'completed';
        missionUpdates.completedAt = now;
        // Award Guild XP to guild
        tx.update(guildRef, { xp: increment(mission.rewardGuildXp) });
      }
      tx.update(missionRef, missionUpdates);

      return {
        contributed: true,
        missionCompletedNow: isCompletingNow,
        currentProgress: newProgress
      };
    });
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
      // 1. Check if already claimed
      const claimSnap = await tx.get(claimRef);
      if (claimSnap.exists()) {
        throw new Error('Reward has already been claimed for this weekly mission.');
      }

      // 2. Check if mission is completed
      const mSnap = await tx.get(missionRef);
      if (!mSnap.exists()) throw new Error('Mission not found.');
      const mission = mSnap.data() as GuildMission;

      if (mission.status !== 'completed') {
        throw new Error('Mission target has not been reached yet.');
      }

      // 3. Record claim receipt in ledger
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
  } catch (err) {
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
      equippedFrame: equippedFrame || 'frame_default'
    };
    if (avatar) {
      patch.avatar = avatar;
    }

    await updateDoc(doc(db, 'guilds', indexData.guildId, 'members', userId), patch);
  } catch (err) {
    console.warn('[GuildService] Non-fatal guild member frame sync failed:', err);
  }
}
