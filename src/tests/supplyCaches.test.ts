import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  SUPPLY_CRATE_CATALOG,
  claimEarnedCrateInState,
  evaluateCrateProgression,
  getCrateOwnedCount,
  selectContextualFeaturedCrateId
} from '../data/supplyCachesData';
import { getInitialState, openChest, updateBossTaskProgress } from '../utils/state';
import { MysteryCratesView } from '../components/vault/MysteryCratesView';
import { CrateOpeningModal } from '../components/vault/CrateOpeningModal';
import { DEFAULT_ARISE_AVATAR } from '../components/ProfileAvatar';
import { AppState, Character } from '../types';

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function makeCharacter(overrides: Partial<Character> = {}): Character {
  return {
    name: 'Test Operative',
    avatar: DEFAULT_ARISE_AVATAR,
    level: 1,
    rank: 'Rank E',
    xp: 0,
    xpNeeded: 100,
    hp: 100,
    maxHp: 100,
    energy: 50,
    maxEnergy: 50,
    coins: 500,
    activeTitle: 'The Practitioner',
    titles: ['The Practitioner'],
    equippedFrame: 'frame_default',
    unlockedFrames: ['frame_default'],
    unlockedThemes: ['dark-cyber', 'neon-blue', 'obsidian-elite'],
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
    },
    ...overrides
  };
}

function makeCleanState(overrides: Partial<AppState> = {}): AppState {
  const base = getInitialState();
  // Zero out starter crates so earning & unowned tests start from an exact 0 baseline
  const zeroCrateInventory = base.inventory.map((item) =>
    item.type.startsWith('crate') || item.type.startsWith('chest')
      ? { ...item, quantity: 0 }
      : { ...item }
  );

  return {
    ...base,
    character: makeCharacter(),
    inventory: zeroCrateInventory,
    crateHistory: [],
    crateClaims: [],
    ...overrides
  };
}

export function runSupplyCacheTests(): { passed: number; results: string[] } {
  const results: string[] = [];
  const todayKey = '2026-11-19';

  const runTest = (name: string, fn: () => void) => {
    fn();
    results.push(`PASS: ${name}`);
  };

  // TEST 1: Earning a Common crate (3-day streak & daily task clear)
  runTest('1. Earning a Common crate (3-day streak + daily task sweep)', () => {
    const base = makeCleanState({
      streak: { currentStreak: 2, longestStreak: 2, weeklyStreak: 0, monthlyStreak: 0 }
    });

    // Should reject before reaching 3 days
    const premature = claimEarnedCrateInState(base, 'common_streak_3', todayKey);
    assert(!premature.success, 'Must reject Common 3-day streak claim when streak is only 2 days');
    assert(getCrateOwnedCount(premature.newState, 'crate_common') === 0, 'Crate count must remain 0');

    // Reach 3-day streak + complete today's tasks
    const eligible: AppState = {
      ...base,
      streak: { currentStreak: 3, longestStreak: 3, weeklyStreak: 0, monthlyStreak: 0 },
      quests: [
        {
          id: 'q1',
          text: 'Daily task 1',
          difficulty: 'easy',
          category: 'Discipline',
          completed: true,
          date: todayKey,
          xpReward: 20,
          coinReward: 10
        }
      ]
    };

    const claimStreak = claimEarnedCrateInState(eligible, 'common_streak_3', todayKey);
    assert(claimStreak.success && claimStreak.crateId === 'crate_common', 'Must grant Common crate on 3-day streak');
    assert(getCrateOwnedCount(claimStreak.newState, 'crate_common') === 1, 'Common crate count must be 1');

    const claimDaily = claimEarnedCrateInState(claimStreak.newState, `common_daily_clear_${todayKey}`, todayKey);
    assert(claimDaily.success && claimDaily.crateId === 'crate_common', 'Must grant Common crate on Daily Task Sweep');
    assert(getCrateOwnedCount(claimDaily.newState, 'crate_common') === 2, 'Common crate count must be 2');
  });

  // TEST 2: Earning a Rare crate (7-day streak & weekly sprint)
  runTest('2. Earning a Rare crate (7-day streak + weekly sprint)', () => {
    const base = makeCleanState();
    const blocked = claimEarnedCrateInState(base, 'rare_streak_7', todayKey);
    assert(!blocked.success, 'Must reject Rare 7-day streak claim at 0 streak');

    const missions = (base.missions || []).map((m, i) =>
      i === 0
        ? {
            ...m,
            weeklyObjectives: m.weeklyObjectives.map((obj, oi) =>
              oi === 0 ? { ...obj, current: obj.target, completed: true } : obj
            )
          }
        : m
    );

    const eligible: AppState = {
      ...base,
      streak: { currentStreak: 7, longestStreak: 7, weeklyStreak: 1, monthlyStreak: 0 },
      missions
    };

    const resStreak = claimEarnedCrateInState(eligible, 'rare_streak_7', todayKey);
    assert(resStreak.success && resStreak.crateId === 'chest_rare', 'Must grant Rare crate on 7-day streak');
    assert(getCrateOwnedCount(resStreak.newState, 'chest_rare') === 1, 'Rare crate count must be 1');

    const resSprint = claimEarnedCrateInState(resStreak.newState, 'rare_weekly_sprint_1', todayKey);
    assert(resSprint.success && resSprint.crateId === 'chest_rare', 'Must grant Rare crate on Weekly Mission Sprint');
    assert(getCrateOwnedCount(resSprint.newState, 'chest_rare') === 2, 'Rare crate count must be 2');
  });

  // TEST 3: Earning an Epic crate (30-day streak & major milestone clears)
  runTest('3. Earning an Epic crate (30-day streak + 3 achievements)', () => {
    const base = makeCleanState();
    const blocked = claimEarnedCrateInState(base, 'epic_streak_30', todayKey);
    assert(!blocked.success, 'Must reject Epic 30-day streak claim below 30 days');

    const achievements = base.achievements.map((a, idx) =>
      idx < 3 ? { ...a, unlocked: true, progressCurrent: a.progressGoal } : a
    );
    const eligible: AppState = {
      ...base,
      streak: { currentStreak: 30, longestStreak: 30, weeklyStreak: 4, monthlyStreak: 1 },
      achievements
    };

    const res30 = claimEarnedCrateInState(eligible, 'epic_streak_30', todayKey);
    assert(res30.success && res30.crateId === 'chest_epic', 'Must grant Epic crate on 30-day streak');
    assert(getCrateOwnedCount(res30.newState, 'chest_epic') === 1, 'Epic crate count must be 1');

    const resAch = claimEarnedCrateInState(res30.newState, 'epic_achievements_3', todayKey);
    assert(resAch.success && resAch.crateId === 'chest_epic', 'Must grant Epic crate on 3 achievements');
    assert(getCrateOwnedCount(resAch.newState, 'chest_epic') === 2, 'Epic crate count must be 2');
  });

  // TEST 4: Earning a Legendary crate (60-day streak, 6 peak achievements, weekly boss deduplication)
  runTest('4. Earning a Legendary crate (60-day streak + 6 achievements + boss claimKey deduplication)', () => {
    const base = makeCleanState();
    const blocked = claimEarnedCrateInState(base, 'legendary_streak_60', todayKey);
    assert(!blocked.success, 'Must reject Legendary 60-day streak claim below 60 days');

    const achievements = base.achievements.map((a, idx) =>
      idx < 6 ? { ...a, unlocked: true, progressCurrent: a.progressGoal } : a
    );

    const eligible: AppState = {
      ...base,
      streak: { currentStreak: 60, longestStreak: 60, weeklyStreak: 8, monthlyStreak: 2 },
      achievements,
      bossBattle: {
        name: 'Iron Sovereign',
        hp: 1,
        maxHp: 1,
        tasks: [
          {
            id: 't1',
            text: 'Finish sprint',
            current: 0,
            target: 1,
            completed: false,
            unit: 'sprint',
            category: 'Discipline'
          }
        ],
        rewardXp: 500,
        rewardCoins: 500,
        rewardTitle: 'Boss Conqueror',
        rewardBadge: 'Boss Conqueror',
        active: true,
        completed: false,
        weekStartDate: '2026-11-16'
      }
    };

    const res60 = claimEarnedCrateInState(eligible, 'legendary_streak_60', todayKey);
    assert(res60.success && res60.crateId === 'chest_legendary', 'Must grant Legendary crate on 60-day streak');
    assert(getCrateOwnedCount(res60.newState, 'chest_legendary') === 1, 'Legendary crate count must be 1');

    const resPeak = claimEarnedCrateInState(res60.newState, 'legendary_achievements_6', todayKey);
    assert(resPeak.success && resPeak.crateId === 'chest_legendary', 'Must grant Legendary crate on 6 peak achievements');
    assert(getCrateOwnedCount(resPeak.newState, 'chest_legendary') === 2, 'Legendary crate count must be 2');

    // Defeating weekly boss directly grants 1 Legendary crate AND records its claimKey to block double-claim
    const bossRes = updateBossTaskProgress(resPeak.newState, 't1', 1);
    assert(getCrateOwnedCount(bossRes.newState, 'chest_legendary') === 3, 'Boss defeat must grant +1 Legendary crate');
    const doubleBossClaim = claimEarnedCrateInState(bossRes.newState, 'legendary_boss_2026-11-16', todayKey);
    assert(!doubleBossClaim.success && doubleBossClaim.alreadyClaimed, 'Weekly boss Legendary crate must not be double-claimable');
  });

  // TEST 5 & 6 & 7: Opening available crates, receiving truthful non-duplicate rewards, consuming exactly once
  runTest('5, 6 & 7. Opening available crates (all 4 tiers), truthful rewards, exact 1x consumption', () => {
    let state = makeCleanState();
    state = {
      ...state,
      inventory: state.inventory.map((i) =>
        i.id === 'crate_common' || i.id === 'chest_rare' || i.id === 'chest_epic' || i.id === 'chest_legendary'
          ? { ...i, quantity: 2 }
          : i
      )
    };

    // Common: must grant 25..60 coins, 20..45 XP, +1 real potion_hp OR energy_drink, Fragment #24
    const beforeCommonCoins = state.character!.coins;
    const beforeHp = state.inventory.find((i) => i.id === 'potion_hp')!.quantity;
    const beforeEnergy = state.inventory.find((i) => i.id === 'energy_drink')!.quantity;

    const openCommon = openChest(state, 'crate_common');
    assert(openCommon.success && openCommon.loot, 'Opening owned Common crate must succeed');
    assert(getCrateOwnedCount(openCommon.newState, 'crate_common') === 1, 'Common crate must be consumed exactly once (2 -> 1)');
    assert(
      openCommon.loot.coins >= 25 && openCommon.loot.coins <= 60,
      `Common coins (${openCommon.loot.coins}) must match truthful preview range 25..60`
    );
    assert(
      openCommon.loot.xp >= 20 && openCommon.loot.xp <= 45,
      `Common XP (${openCommon.loot.xp}) must match truthful preview range 20..45`
    );
    assert(
      openCommon.newState.character!.coins === beforeCommonCoins + openCommon.loot.coins,
      'Character coin balance must increase by exact granted coins'
    );
    const afterHp = openCommon.newState.inventory.find((i) => i.id === 'potion_hp')!.quantity;
    const afterEnergy = openCommon.newState.inventory.find((i) => i.id === 'energy_drink')!.quantity;
    assert(
      afterHp + afterEnergy === beforeHp + beforeEnergy + 1,
      'Common crate must genuinely add +1 HP Potion or +1 Energy Surge to inventory'
    );
    assert(
      openCommon.loot.fragment?.number === 24,
      'First opened crate must discover Fragment #24'
    );
    assert(
      (openCommon.newState.crateHistory || []).length === 1 &&
        openCommon.newState.crateHistory![0].crateId === 'crate_common',
      'Opening must append a structured record to crateHistory'
    );

    // Rare: 75..160 base (+40 bonus if all rare frames owned -> max 200)
    const openRare = openChest(openCommon.newState, 'chest_rare');
    assert(openRare.success && openRare.loot, 'Opening owned Rare crate must succeed');
    assert(getCrateOwnedCount(openRare.newState, 'chest_rare') === 1, 'Rare crate must be consumed exactly once (2 -> 1)');
    assert(
      openRare.loot.coins >= 75 && openRare.loot.coins <= 200,
      `Rare coins (${openRare.loot.coins}) must be within truthful range 75..200`
    );

    // Epic: must discover Fragment #57 on first Epic/Legendary
    const openEpic = openChest(openRare.newState, 'chest_epic');
    assert(openEpic.success && openEpic.loot, 'Opening owned Epic crate must succeed');
    assert(getCrateOwnedCount(openEpic.newState, 'chest_epic') === 1, 'Epic crate must be consumed exactly once (2 -> 1)');
    assert(
      openEpic.loot.fragment?.number === 57,
      'First Epic/Legendary crate must discover Fragment #57'
    );

    // Legendary (open 1st -> unlocks Sovereign Noir + Shadow Monarch Legacy; open 2nd -> zero duplicates, +250 bonus reserve)
    const openLeg1 = openChest(openEpic.newState, 'chest_legendary');
    assert(openLeg1.success && openLeg1.loot, 'Opening 1st Legendary crate must succeed');
    assert(getCrateOwnedCount(openLeg1.newState, 'chest_legendary') === 1, 'Legendary crate consumed 2 -> 1');
    assert(
      openLeg1.newState.character!.unlockedFrames?.includes('frame_legendary'),
      '1st Legendary must unlock Sovereign Noir frame'
    );
    assert(
      openLeg1.newState.character!.titles.includes('Shadow Monarch Legacy'),
      '1st Legendary must unlock Shadow Monarch Legacy title'
    );

    const openLeg2 = openChest(openLeg1.newState, 'chest_legendary');
    assert(openLeg2.success && openLeg2.loot, 'Opening 2nd Legendary crate must succeed');
    assert(getCrateOwnedCount(openLeg2.newState, 'chest_legendary') === 0, 'Legendary crate consumed 1 -> 0');
    assert(!openLeg2.loot.frameId, '2nd Legendary must not duplicate Sovereign Noir frame');
    assert(
      openLeg2.loot.coins >= 700,
      `2nd Legendary must include +250 bonus coin reserve (got ${openLeg2.loot.coins})`
    );
    const titleCount = openLeg2.newState.character!.titles.filter((t) => t === 'Shadow Monarch Legacy').length;
    assert(titleCount === 1, 'Titles must never duplicate');
  });

  // TEST 8: Verifying reward & history persistence after refresh (JSON round-trip hydration)
  runTest('8. Verifying reward, inventory, crateClaims & crateHistory persistence after refresh', () => {
    let state = makeCleanState({
      streak: { currentStreak: 3, longestStreak: 3, weeklyStreak: 0, monthlyStreak: 0 }
    });
    const claimed = claimEarnedCrateInState(state, 'common_streak_3', todayKey);
    assert(claimed.success, 'Claim must succeed before open');
    const opened = openChest(claimed.newState, 'crate_common');
    assert(opened.success && opened.loot, 'Open must succeed before refresh');

    // Simulate localStorage / Firestore JSON serialization & reload
    const serialized = JSON.stringify(opened.newState);
    const rehydrated = JSON.parse(serialized) as AppState;

    assert(
      rehydrated.character!.coins === opened.newState.character!.coins,
      'Coins must persist accurately after refresh'
    );
    assert(
      getCrateOwnedCount(rehydrated, 'crate_common') === 0,
      'Consumed crate quantity (0) must persist after refresh'
    );
    assert(
      Array.isArray(rehydrated.crateClaims) && rehydrated.crateClaims.length === 1 && rehydrated.crateClaims[0].claimKey === 'common_streak_3',
      'crateClaims must persist after refresh'
    );
    assert(
      Array.isArray(rehydrated.crateHistory) && rehydrated.crateHistory.length === 1 && rehydrated.crateHistory[0].id === opened.loot.record.id,
      'crateHistory must persist after refresh'
    );
  });

  // TEST 9: Preventing duplicate claims
  runTest('9. Preventing duplicate milestone claims (idempotency)', () => {
    const eligible = makeCleanState({
      streak: { currentStreak: 7, longestStreak: 7, weeklyStreak: 1, monthlyStreak: 0 }
    });

    const first = claimEarnedCrateInState(eligible, 'rare_streak_7', todayKey);
    assert(first.success && getCrateOwnedCount(first.newState, 'chest_rare') === 1, 'First claim must grant +1 Rare crate');

    const second = claimEarnedCrateInState(first.newState, 'rare_streak_7', todayKey);
    assert(!second.success && second.alreadyClaimed, 'Duplicate claim with same claimKey must be rejected');
    assert(
      getCrateOwnedCount(second.newState, 'chest_rare') === 1,
      'Duplicate claim attempt must NOT increment crate quantity'
    );
    assert(
      (second.newState.crateClaims || []).length === 1,
      'Duplicate claim attempt must NOT append duplicate claim record'
    );
  });

  // TEST 10: Confirming users cannot open crates they do not own
  runTest('10. Confirming users cannot open crates they do not own', () => {
    const emptyState = makeCleanState();
    const initialCoins = emptyState.character!.coins;

    for (const crate of SUPPLY_CRATE_CATALOG) {
      const attempt = openChest(emptyState, crate.id);
      assert(!attempt.success && attempt.loot === null, `Opening unowned ${crate.id} must be rejected`);
      assert(attempt.newState.character!.coins === initialCoins, 'Unowned open attempt must not alter coins');
      assert((attempt.newState.crateHistory || []).length === 0, 'Unowned open attempt must not write history');
      assert(getCrateOwnedCount(attempt.newState, crate.id) === 0, 'Unowned crate count must stay 0 (never negative)');
    }
  });

  // UI SSR RENDER CHECK: Featured Cache, 4 Redesigned Tiers, Opening Modal & Reduced Motion
  runTest('11. UI SSR check: MysteryCratesView & CrateOpeningModal render brutalist Supply Cache Experience cleanly', () => {
    const state = makeCleanState({
      streak: { currentStreak: 7, longestStreak: 7, weeklyStreak: 1, monthlyStreak: 0 }
    });
    const evalRes = evaluateCrateProgression(state, todayKey);
    const featuredId = selectContextualFeaturedCrateId(evalRes.tiers);
    assert(featuredId === 'chest_rare', `Contextual featured cache should select highest claimable tier (chest_rare), got ${featuredId}`);

    const viewHtml = renderToStaticMarkup(
      React.createElement(MysteryCratesView, {
        character: state.character!,
        inventory: state.inventory,
        fullState: state,
        onOpenCrate: () => ({ success: false, loot: null }),
        onClaimEarnedCrate: () => ({ success: false }),
        soundEnabled: false,
        streakDays: 7,
        hasDefeatedBoss: false
      })
    );

    assert(viewHtml.includes('Standard Supply Crate'), 'Must render COMMON Standard Supply Crate');
    assert(viewHtml.includes('Reinforced Cache'), 'Must render RARE Reinforced Cache');
    assert(viewHtml.includes('Senior Command Cache'), 'Must render EPIC Senior Command Cache');
    assert(viewHtml.includes('Sovereign Reliquary'), 'Must render LEGENDARY Sovereign Reliquary');
    assert(viewHtml.includes('Claim Earned Cache (+1)'), 'Featured cache must surface Claim Earned Cache (+1) when milestone is verified');
    assert(viewHtml.includes('Opening History'), 'Must render Opening History archive tab');

    const modalHtml = renderToStaticMarkup(
      React.createElement(CrateOpeningModal, {
        crate: SUPPLY_CRATE_CATALOG[3],
        stage: 'locking',
        loot: null,
        reducedMotion: false,
        onSkip: () => {},
        onCollect: () => {}
      })
    );
    assert(modalHtml.includes('Skip Animation'), 'Opening modal must expose Skip Animation control');
    assert(modalHtml.includes('Sovereign Reliquary'), 'Opening modal must show selected crate title');
  });

  return { passed: results.length, results };
}
