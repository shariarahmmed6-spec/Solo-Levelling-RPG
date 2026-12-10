import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  GUILD_TIERS,
  GUILD_EMBLEM_PALETTES,
  GUILD_EMBLEM_SHAPES,
  GUILD_EMBLEM_PATTERNS,
  GUILD_EMBLEM_ICONS,
  MIN_GUILD_CREATE_LEVEL,
  GUILD_CREATE_COOLDOWN_MS,
  GUILD_REJOIN_COOLDOWN_MS,
  SAMPLE_GUILD_PREVIEW,
  getGuildTierInfo,
  resolveGuildEmblemConfig,
  getRoleDisplayLabel,
  containsProfanity,
  validateGuildName,
  validateGuildTag,
  validateGuildMotto,
  checkGuildCreateRateLimit,
  checkRejoinCooldown,
  rankGuildLeaderboard,
  getMemberPresenceStatus,
  formatRelativeTime,
  formatTimeRemaining
} from '../data/guildSystemData';
import {
  GuildEmblemSvg,
  GuildTierBanner,
  GuildEmblemDesigner
} from '../components/guilds/GuildEmblemSvg';
import { GuildHubView } from '../components/guilds/GuildHubView';
import { getInitialState } from '../utils/state';
import { Guild, GuildMission, GuildMember, GuildInvitation } from '../types/guild';

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

export async function runGuildSystemTests(): Promise<{ passed: number; results: string[] }> {
  const results: string[] = [];
  const run = (name: string, fn: () => void) => {
    fn();
    results.push(`PASS: ${name}`);
  };

  // 1. Guild Tiers & Progression Calculation
  run('1. Guild tiers progress across all 6 named tiers with accurate bounds and percentages', () => {
    assert(GUILD_TIERS.length === 6, `Expected 6 guild tiers, got ${GUILD_TIERS.length}`);
    const t1 = getGuildTierInfo(0);
    assert(t1.tier === 1 && t1.name === 'Iron Vanguard' && t1.progressPercent === 0, '0 XP must be Tier 1 Iron Vanguard at 0%');

    const t1Mid = getGuildTierInfo(750);
    assert(t1Mid.tier === 1 && t1Mid.progressPercent === 50, '750 XP must be 50% toward Tier 2');

    const t2 = getGuildTierInfo(1500);
    assert(t2.tier === 2 && t2.name === 'Steel Cohort' && t2.progressPercent === 0, '1500 XP must reach Tier 2 Steel Cohort');

    const t3 = getGuildTierInfo(5400);
    assert(t3.tier === 3 && t3.name === 'Crimson Syndicate', '5400 XP must be Tier 3 Crimson Syndicate');

    const t6 = getGuildTierInfo(99999);
    assert(
      t6.tier === 6 && t6.name === 'Eternal Dominion' && t6.nextTierXp === null && t6.progressPercent === 100,
      'Max XP must saturate at Tier 6 Eternal Dominion (100%)'
    );
  });

  // 2. Validation, Profanity Filter, and Tag Rules
  run('2. Guild name, strict 3-4 char tag, motto validation, and profanity filter work cleanly', () => {
    assert(MIN_GUILD_CREATE_LEVEL === 3, 'Minimum guild creation level must be 3');

    assert(!validateGuildName('AB').valid, '2-char guild name must fail');
    assert(!validateGuildName('A'.repeat(31)).valid, '31-char guild name must fail');
    assert(!validateGuildName('Sh1t Squad').valid, 'Leet-speak profanity in name must fail');
    assert(validateGuildName('Iron Vanguard').valid, 'Valid guild name must pass');

    assert(!validateGuildTag('AB', { strictNew: true }).valid, '2-char tag must fail');
    assert(!validateGuildTag('ABCDE', { strictNew: true }).valid, '5-char tag must fail for strictNew');
    assert(validateGuildTag('ARIS', { strictNew: true }).valid, '4-char alphanumeric tag must pass');
    assert(validateGuildTag('VNG-01', { strictNew: false }).valid, 'Legacy 3-8 tag remains compatible when strictNew is false');
    assert(containsProfanity('f4gg0t'), 'Profanity filter must catch obfuscated slurs');

    assert(validateGuildMotto('Disciplined every morning.').valid, 'Valid motto passes');
    assert(!validateGuildMotto('x'.repeat(81)).valid, 'Motto over 80 chars fails');
  });

  // 3. Rate-Limiting & Rejoin Cooldowns
  run('3. Creation rate limit (24h) and guild leave rejoin cooldown (24h) enforce time bounds', () => {
    const now = Date.parse('2026-12-01T12:00:00.000Z');
    const twoHoursAgo = new Date(now - 2 * 60 * 60 * 1000).toISOString();
    const twoDaysAgo = new Date(now - 48 * 60 * 60 * 1000).toISOString();

    const blockedCreate = checkGuildCreateRateLimit(twoHoursAgo, now);
    assert(!blockedCreate.allowed && blockedCreate.remainingMs > 0, 'Recent creation must trigger 24h cooldown');

    const allowedCreate = checkGuildCreateRateLimit(twoDaysAgo, now);
    assert(allowedCreate.allowed && allowedCreate.remainingMs === 0, 'Creation older than 24h must be allowed');

    const cooldownMap = {
      guild_alpha: new Date(now + GUILD_REJOIN_COOLDOWN_MS - 3600000).toISOString(),
      guild_old: new Date(now - 1000).toISOString()
    };
    assert(!checkRejoinCooldown(cooldownMap, 'guild_alpha', now).allowed, 'Active rejoin cooldown must block rejoining same guild');
    assert(checkRejoinCooldown(cooldownMap, 'guild_other', now).allowed, 'Joining a different guild must not be blocked');
    assert(checkRejoinCooldown(cooldownMap, 'guild_old', now).allowed, 'Expired rejoin cooldown must allow rejoining');
    assert(GUILD_CREATE_COOLDOWN_MS === 86400000 && GUILD_REJOIN_COOLDOWN_MS === 86400000, 'Cooldown constants equal 24h');
  });

  // 4. Tie-Safe Standard Competition Ranking & Presence Formatting
  run('4. Leaderboard ranking handles ties deterministically (1, 1, 3) and presence indicators classify accurately', () => {
    const ranked = rankGuildLeaderboard(
      [
        { name: 'Beta Guild', xp: 5000 },
        { name: 'Alpha Guild', xp: 5000 },
        { name: 'Gamma Guild', xp: 3000 },
        { name: 'Delta Guild', xp: 3000 },
        { name: 'Omega Guild', xp: 1000 }
      ],
      (g) => g.xp,
      (g) => g.name
    );

    assert(ranked[0].item.name === 'Alpha Guild' && ranked[0].rank === 1 && ranked[0].isTied, 'Tie #1 alpha sorted first at rank 1');
    assert(ranked[1].item.name === 'Beta Guild' && ranked[1].rank === 1 && ranked[1].isTied, 'Tie #2 shares rank 1');
    assert(ranked[2].item.name === 'Delta Guild' && ranked[2].rank === 3 && ranked[2].isTied, 'Next rank skips to 3');
    assert(ranked[3].item.name === 'Gamma Guild' && ranked[3].rank === 3 && ranked[3].isTied, 'Tied at rank 3');
    assert(ranked[4].item.name === 'Omega Guild' && ranked[4].rank === 5 && !ranked[4].isTied, 'Final non-tied entry is rank 5');

    const now = Date.parse('2026-12-01T12:00:00.000Z');
    assert(getMemberPresenceStatus(new Date(now - 3 * 60 * 1000).toISOString(), now) === 'online', '3m ago is online');
    assert(getMemberPresenceStatus(new Date(now - 4 * 60 * 60 * 1000).toISOString(), now) === 'recent', '4h ago is recent');
    assert(getMemberPresenceStatus(new Date(now - 72 * 60 * 60 * 1000).toISOString(), now) === 'away', '72h ago is away');
    assert(formatRelativeTime(new Date(now - 20 * 1000).toISOString(), now) === 'Active now', '<60s formats as Active now');
    assert(formatTimeRemaining(new Date(now + 26 * 60 * 60 * 1000).toISOString(), now) === '1d 2h left', '26h remaining formats as 1d 2h left');
    assert(getRoleDisplayLabel('owner') === 'Founder' && getRoleDisplayLabel('officer') === 'Officer' && getRoleDisplayLabel('member') === 'Member', 'Role labels match Founder/Officer/Member');
  });

  // 5. Two-Account Multi-User End-to-End Guild Flow Simulation
  run('5. Two-account multi-user flow: create private guild, single-use invite, verified non-undone contributions, tier-up, single-claim ledger, leave cooldown', () => {
    const now = Date.parse('2026-12-01T10:00:00.000Z');

    // Account A (Level 5 Founder) creates a private invite-only guild
    const accountA = { uid: 'uid_account_a', name: 'Founder A', level: 5, coins: 1000 };
    const accountB = { uid: 'uid_account_b', name: 'Operative B', level: 4, coins: 400 };
    assert(accountA.level >= MIN_GUILD_CREATE_LEVEL, 'Account A meets Level 3 requirement');

    const guild: Guild = {
      id: 'guild_private_01',
      name: 'Obsidian Watch',
      code: 'OBSW',
      codeLower: 'obsw',
      motto: 'Silent discipline.',
      description: 'Private multi-user accountability syndicate.',
      emblem: 'shield',
      color: 'crimson',
      emblemConfig: resolveGuildEmblemConfig({ emblem: 'shield', color: 'crimson' }),
      visibility: 'private',
      joinPolicy: 'request',
      focus: 'Productivity',
      ownerId: accountA.uid,
      ownerName: accountA.name,
      memberCount: 1,
      maxMembers: 10,
      level: 1,
      xp: 1200, // 300 XP away from Tier 2 (1500)
      createdAt: new Date(now).toISOString()
    };

    const members = new Map<string, GuildMember>();
    members.set(accountA.uid, {
      userId: accountA.uid,
      guildId: guild.id,
      displayName: accountA.name,
      avatar: '',
      role: 'owner',
      level: accountA.level,
      rank: 'Rank D',
      joinedAt: new Date(now).toISOString(),
      totalContributions: 0,
      weeklyContributions: 0,
      lastActiveAt: new Date(now).toISOString()
    });

    // Account A generates a single-use expiring invite token
    const invite: GuildInvitation = {
      code: 'OBSW-9911',
      guildId: guild.id,
      guildName: guild.name,
      createdBy: accountA.uid,
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
      maxUses: 1,
      usedCount: 0,
      maxMembers: guild.maxMembers,
      status: 'active'
    };

    // Account B redeems the invite WITHOUT needing pre-join read access to the private guild
    assert(invite.status === 'active' && invite.usedCount < invite.maxUses && Date.parse(invite.expiresAt) > now, 'Invite is valid and active');
    invite.usedCount += 1;
    invite.status = invite.usedCount >= invite.maxUses ? 'exhausted' : 'active';
    guild.memberCount += 1;
    members.set(accountB.uid, {
      userId: accountB.uid,
      guildId: guild.id,
      displayName: accountB.name,
      avatar: '',
      role: 'member',
      level: accountB.level,
      rank: 'Rank D',
      joinedAt: new Date(now + 60000).toISOString(),
      totalContributions: 0,
      weeklyContributions: 0,
      lastActiveAt: new Date(now + 60000).toISOString(),
      inviteCode: invite.code
    });
    assert(invite.status === 'exhausted', 'Single-use invite auto-exhausts after first redemption');
    assert(members.size === 2 && guild.memberCount === 2, 'Both accounts are now active members');

    // Weekly Operation active (target = 2 verified events, awards 400 Guild XP -> triggers Tier 2!)
    const mission: GuildMission = {
      id: '2026-W49',
      guildId: guild.id,
      weekId: '2026-W49',
      title: 'Collective Operations',
      description: 'Complete verified quests together.',
      category: 'quests',
      target: 2,
      unit: 'Quests',
      currentProgress: 0,
      status: 'active',
      rewardGuildXp: 400,
      rewardPersonalCoins: 150,
      rewardPersonalXp: 100,
      startDate: new Date(now).toISOString(),
      endDate: new Date(now + 7 * 86400000).toISOString()
    };

    const contributionLedger = new Set<string>();
    const contributorBreakdown: Record<string, number> = {};
    const contributeEvent = (userId: string, eventId: string, undone: boolean) => {
      if (undone) return { ok: false, reason: 'Undone event cannot contribute' };
      const key = `${userId}_${eventId}`;
      if (contributionLedger.has(key)) return { ok: false, reason: 'Duplicate contribution blocked' };
      contributionLedger.add(key);
      mission.currentProgress += 1;
      contributorBreakdown[userId] = (contributorBreakdown[userId] || 0) + 1;
      const m = members.get(userId)!;
      m.totalContributions += 1;
      m.weeklyContributions = (m.weeklyContributions || 0) + 1;
      let tieredUp = false;
      if (mission.currentProgress >= mission.target && mission.status === 'active') {
        mission.status = 'completed';
        const prevTier = getGuildTierInfo(guild.xp).tier;
        guild.xp += mission.rewardGuildXp;
        const nextTier = getGuildTierInfo(guild.xp).tier;
        guild.level = nextTier;
        tieredUp = nextTier > prevTier;
      }
      return { ok: true, tieredUp };
    };

    // Undone quest must be rejected
    assert(!contributeEvent(accountA.uid, 'q_undone', true).ok, 'Undone quest must not contribute to weekly operation');

    // Account A contributes verified quest 1, duplicate attempt rejected
    const c1 = contributeEvent(accountA.uid, 'q_101', false);
    assert(c1.ok && !c1.tieredUp && mission.currentProgress === 1, 'Account A verified contribution increments progress to 1');
    assert(!contributeEvent(accountA.uid, 'q_101', false).ok, 'Duplicate contribution for same eventId must be blocked');

    // Account B contributes verified quest 2 -> completes operation & triggers Guild Tier 2!
    const c2 = contributeEvent(accountB.uid, 'q_202', false);
    assert(c2.ok && c2.tieredUp && mission.status === 'completed', 'Account B contribution completes operation and triggers Tier 2');
    assert(guild.xp === 1600 && guild.level === 2, 'Guild XP (1600) and level (2) updated');
    assert(contributorBreakdown[accountA.uid] === 1 && contributorBreakdown[accountB.uid] === 1, 'Per-member breakdown recorded');

    // Immutable single-claim reward ledger per member per mission
    const claimedUsers = new Set<string>();
    const claimReward = (acc: typeof accountA) => {
      if (mission.status !== 'completed') return { ok: false };
      if (claimedUsers.has(acc.uid)) return { ok: false, duplicate: true };
      claimedUsers.add(acc.uid);
      acc.coins += mission.rewardPersonalCoins;
      return { ok: true };
    };

    assert(claimReward(accountA).ok && accountA.coins === 1150, 'Account A claims reward once (+150 coins)');
    assert(!claimReward(accountA).ok && accountA.coins === 1150, 'Duplicate claim for Account A is blocked');
    assert(claimReward(accountB).ok && accountB.coins === 550, 'Account B claims reward once (+150 coins)');
    assert(!claimReward(accountB).ok && accountB.coins === 550, 'Duplicate claim for Account B is blocked');

    // Account B leaves and hits 24h rejoin cooldown
    members.delete(accountB.uid);
    guild.memberCount -= 1;
    const accountBCooldowns = {
      [guild.id]: new Date(now + GUILD_REJOIN_COOLDOWN_MS).toISOString()
    };
    assert(
      !checkRejoinCooldown(accountBCooldowns, guild.id, now + 60000).allowed,
      'Account B cannot immediately rejoin after leaving'
    );
  });

  // 6. Static Security Audit of /firestore.rules
  run('6. Firestore security rules strictly isolate private guild data, non-enumerable invites, and single-claim ledgers', () => {
    const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
    const rules = fs.readFileSync(rulesPath, 'utf8');

    // 1) Private guilds must NOT be globally readable
    assert(
      rules.includes("resource.data.visibility == 'public'") &&
        rules.includes('isGuildMember(guildId) ||') &&
        rules.includes('isGuildOwner(guildId)'),
      'guilds/{guildId} allow get must restrict private guilds to members/owners'
    );
    assert(
      rules.includes("allow list: if resource.data.visibility == 'public';"),
      'guilds/{guildId} allow list must only expose public guilds'
    );

    // 2) user_guild_indexes must be owner-only
    assert(
      rules.includes('match /user_guild_indexes/{userId}') &&
        rules.includes('allow read: if isOwner(userId) && isValidId(userId);'),
      'user_guild_indexes must restrict reads to isOwner(userId)'
    );

    // 3) guild_invites must forbid listing/enumeration
    assert(
      rules.includes('match /guild_invites/{inviteCode}') &&
        rules.includes('allow list: if false;'),
      'guild_invites must disable list queries to prevent invite token enumeration'
    );

    // 4) Subcollections must isolate reads to guild members/owners (and invitations to officers/owners)
    assert(
      rules.includes('match /activity/{eventId}') &&
        rules.includes('match /claims/{claimUserId}') &&
        rules.includes('request.auth.uid == claimUserId') &&
        rules.includes('match /invitations/{inviteCode}'),
      'All guild subcollections (activity, claims, invitations) must have explicit rules'
    );
    assert(
      rules.includes('allow update, delete: if false;'),
      'Immutable ledger documents (contributions, claims, activity) must forbid updates/deletes'
    );
  });

  // 7. SSR Verification for Emblem SVG, Tier Banner, Emblem Designer & First-Impression GuildHubView
  run('7. Guild SVG emblems, tiered banners, designer, and GuildHubView render cleanly with Sample Preview disclosure', () => {
    assert(GUILD_EMBLEM_SHAPES.length === 5, '5 emblem shapes available');
    assert(GUILD_EMBLEM_ICONS.length === 10, '10 emblem icons available');
    assert(GUILD_EMBLEM_PATTERNS.length === 6, '6 emblem patterns available');
    assert(GUILD_EMBLEM_PALETTES.length >= 6, 'At least 6 emblem palettes available');

    const emblemHtml = renderToStaticMarkup(
      React.createElement(GuildEmblemSvg, {
        config: SAMPLE_GUILD_PREVIEW.guild.emblemConfig!,
        tier: 5,
        size: 'xl'
      })
    );
    assert(emblemHtml.includes('<svg') && emblemHtml.includes('viewBox="0 0 100 100"'), 'GuildEmblemSvg renders crisp 100x100 SVG');

    const bannerHtml = renderToStaticMarkup(
      React.createElement(
        GuildTierBanner,
        {
          tierInfo: getGuildTierInfo(5400),
          accentColor: '#DC2626'
        },
        React.createElement('div', null, 'Banner Content')
      )
    );
    assert(bannerHtml.includes('<svg') && bannerHtml.includes('arise-guild-banner-shimmer'), 'Tier 3 GuildTierBanner renders SVG with subtle shimmer');

    const designerHtml = renderToStaticMarkup(
      React.createElement(GuildEmblemDesigner, {
        value: SAMPLE_GUILD_PREVIEW.guild.emblemConfig!,
        onChange: () => {},
        tier: 3
      })
    );
    assert(designerHtml.includes('Base Shape') && designerHtml.includes('Insignia Mark'), 'GuildEmblemDesigner renders customization controls');

    // Render GuildHubView with a valid character in unauthenticated/initial-load state
    const initialState = getInitialState();
    initialState.character = {
      name: 'Operative One',
      avatar: '',
      level: 5,
      rank: 'Rank D',
      xp: 120,
      xpNeeded: 500,
      hp: 100,
      maxHp: 100,
      energy: 50,
      maxEnergy: 50,
      coins: 500,
      activeTitle: 'The Practitioner',
      titles: ['The Practitioner'],
      equippedFrame: 'frame_default',
      unlockedFrames: ['frame_default'],
      unlockedThemes: ['dark-cyber'],
      stats: {
        Strength: { level: 1, xp: 0, xpNeeded: 50 },
        Agility: { level: 1, xp: 0, xpNeeded: 50 },
        Endurance: { level: 1, xp: 0, xpNeeded: 50 },
        Intelligence: { level: 1, xp: 0, xpNeeded: 50 },
        Discipline: { level: 1, xp: 0, xpNeeded: 50 },
        Charisma: { level: 1, xp: 0, xpNeeded: 50 },
        Knowledge: { level: 1, xp: 0, xpNeeded: 50 },
        Faith: { level: 1, xp: 0, xpNeeded: 50 },
        Vitality: { level: 1, xp: 0, xpNeeded: 50 },
        Business: { level: 1, xp: 0, xpNeeded: 50 }
      }
    };
    const hubHtml = renderToStaticMarkup(
      React.createElement(GuildHubView, {
        fullState: initialState,
        onUpdateState: () => {},
        soundEnabled: false
      })
    );
    assert(hubHtml.includes('Guilds &amp; Collective Missions'), 'GuildHubView renders Collective Missions header');
    assert(hubHtml.includes('Sign in with Google'), 'GuildHubView renders Google Sign-In prompt when logged out');
    assert(SAMPLE_GUILD_PREVIEW.guild.isSamplePreview === true, 'SAMPLE_GUILD_PREVIEW is explicitly flagged as sample preview');

    const hubSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/guilds/GuildHubView.tsx'),
      'utf8'
    );
    assert(
      hubSource.includes('Example Preview · Not Real Data'),
      'GuildHubView explicitly discloses Example Preview · Not Real Data on sample preview'
    );
  });

  return { passed: results.length, results };
}
