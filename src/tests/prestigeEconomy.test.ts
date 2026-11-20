import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  calculateXpNeeded,
  calculateStatXpNeeded,
  calculateMissionXpNeeded,
  QUEST_REWARD_TIERS,
  FRAME_RARITY_COIN_PRICES,
  PROGRESSION_MILESTONES,
  buildLevelUpCelebrationData,
  getMilestoneForLevel,
  getRankTitleForLevel
} from '../data/progressionData';
import {
  getFrameCatalogItem,
  isFrameCoinPurchasable,
  evaluateFramePurchaseEligibility,
  extractFrameEligibilityContext,
  resolveAuthorizedFrames
} from '../data/profileFramesData';
import {
  getInitialState,
  generateDailyQuests,
  generateWeeklyBossBattle,
  completeQuestTransaction,
  undoQuestCompletionTransaction,
  addXp,
  logBusiness,
  logFitness,
  logLearning,
  logFaith,
  openChest,
  getTodayDateString
} from '../utils/state';
import { generateGoalQuests } from '../utils/aiMissions';
import { buildAccomplishmentsTimeline } from '../data/journeyData';
import { normalizeHydratedAppState } from '../App';
import { MyJourneyView } from '../components/journey/MyJourneyView';
import { ProfileFramesView } from '../components/vault/ProfileFramesView';
import { DEFAULT_ARISE_AVATAR } from '../components/ProfileAvatar';
import { AppState, Character } from '../types';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function makeCharacter(overrides: Partial<Character> = {}): Character {
  const level = overrides.level ?? 1;
  return {
    name: 'Kael Mercer',
    avatar: DEFAULT_ARISE_AVATAR,
    createdAt: '2026-01-01',
    level,
    rank: getRankTitleForLevel(level),
    xp: 0,
    xpNeeded: calculateXpNeeded(level),
    hp: 100,
    maxHp: 100,
    energy: 50,
    maxEnergy: 50,
    coins: 100,
    activeTitle: 'The Practitioner',
    titles: ['The Practitioner'],
    equippedFrame: 'frame_default',
    unlockedFrames: ['frame_default'],
    unlockedThemes: ['dark-cyber', 'neon-blue', 'obsidian-elite'],
    stats: {
      Strength: { level: 1, xp: 0, xpNeeded: calculateStatXpNeeded(1) },
      Agility: { level: 1, xp: 0, xpNeeded: calculateStatXpNeeded(1) },
      Endurance: { level: 1, xp: 0, xpNeeded: calculateStatXpNeeded(1) },
      Intelligence: { level: 1, xp: 0, xpNeeded: calculateStatXpNeeded(1) },
      Discipline: { level: 1, xp: 0, xpNeeded: calculateStatXpNeeded(1) },
      Charisma: { level: 1, xp: 0, xpNeeded: calculateStatXpNeeded(1) },
      Knowledge: { level: 1, xp: 0, xpNeeded: calculateStatXpNeeded(1) },
      Faith: { level: 1, xp: 0, xpNeeded: calculateStatXpNeeded(1) },
      Vitality: { level: 1, xp: 0, xpNeeded: calculateStatXpNeeded(1) },
      Business: { level: 1, xp: 0, xpNeeded: calculateStatXpNeeded(1) }
    },
    ...overrides
  };
}

function makeState(charOverrides: Partial<Character> = {}, stateOverrides: Partial<AppState> = {}): AppState {
  const base = getInitialState();
  return {
    ...base,
    character: makeCharacter(charOverrides),
    settings: {
      ...base.settings,
      soundEnabled: false
    },
    ...stateOverrides
  };
}

export function runPrestigeEconomyTests(): { passed: number; results: string[] } {
  const results: string[] = [];
  const today = getTodayDateString();

  const run = (name: string, fn: () => void) => {
    fn();
    results.push(`PASS: ${name}`);
  };

  // 1. Completing 2-3 ordinary daily missions does NOT cause instant level-up
  run('1. Completing 2–3 ordinary daily missions keeps a new Level 1 operative at Level 1 (no instant level-up)', () => {
    const initial = makeState({ level: 1, xp: 0, coins: 100 });
    const dailyQuests = generateDailyQuests(initial, today);
    let state: AppState = { ...initial, quests: dailyQuests };

    // Complete 3 ordinary missions (easy / medium / hard)
    const threeMissions = dailyQuests.slice(0, 3);
    assert(threeMissions.length === 3, 'Expected at least 3 generated daily missions');

    let now = 1_700_000_000_000;
    for (const q of threeMissions) {
      const tx = completeQuestTransaction(state, q.id, now);
      assert(tx.success, `Completing mission ${q.id} should succeed`);
      state = tx.newState;
      now += 1000;
    }

    assert(state.character!.level === 1, `Expected Level 1 after 3 daily missions, got Level ${state.character!.level}`);
    assert(state.character!.xp < 500, `Expected < 500 XP after 3 missions, got ${state.character!.xp}`);
    assert(state.character!.xp > 0, 'XP must still progress meaningfully');
    assert(state.character!.coins < 300, `Coin gain from 3 daily missions must be restrained (got ${state.character!.coins} from 100 base)`);
  });

  // 2. Hardcore escalating XP curve formula exact checkpoints & monotonicity
  run('2. Hardcore escalating XP curve matches exact formula checkpoints and scales monotonically through Level 100', () => {
    assert(calculateXpNeeded(1) === 500, `Lv1 expected 500, got ${calculateXpNeeded(1)}`);
    assert(calculateXpNeeded(2) === 650, `Lv2 expected 650, got ${calculateXpNeeded(2)}`);
    assert(calculateXpNeeded(3) === 857, `Lv3 expected 857, got ${calculateXpNeeded(3)}`);
    assert(calculateXpNeeded(4) === 1092, `Lv4 expected 1092, got ${calculateXpNeeded(4)}`);
    assert(calculateXpNeeded(5) === 1349, `Lv5 expected 1349, got ${calculateXpNeeded(5)}`);
    assert(calculateXpNeeded(10) === 2838, `Lv10 expected 2838, got ${calculateXpNeeded(10)}`);
    assert(calculateXpNeeded(20) === 6450, `Lv20 expected 6450, got ${calculateXpNeeded(20)}`);
    assert(calculateXpNeeded(30) === 10595, `Lv30 expected 10595, got ${calculateXpNeeded(30)}`);
    assert(calculateXpNeeded(50) === 19946, `Lv50 expected 19946, got ${calculateXpNeeded(50)}`);
    assert(calculateXpNeeded(100) === 47342, `Lv100 expected 47342, got ${calculateXpNeeded(100)}`);

    for (let lv = 1; lv < 100; lv++) {
      assert(calculateXpNeeded(lv + 1) > calculateXpNeeded(lv), `XP curve must strictly increase at Lv ${lv} -> ${lv + 1}`);
      assert(calculateStatXpNeeded(lv + 1) > calculateStatXpNeeded(lv), `Stat XP curve must strictly increase at Lv ${lv}`);
      assert(calculateMissionXpNeeded(lv + 1) > calculateMissionXpNeeded(lv), `Mission XP curve must strictly increase at Lv ${lv}`);
    }
  });

  // 3. Rebalanced coin economy across quests, bosses, goal missions, Supply Caches, and anti-exploit trackers
  run('3. Coin economy is balanced across all sources and business income / win-keyword exploits are eliminated', () => {
    assert(QUEST_REWARD_TIERS.easy.xp === 15 && QUEST_REWARD_TIERS.easy.coins === 8, 'Easy tier must be 15 XP / 8 CR');
    assert(QUEST_REWARD_TIERS.medium.xp === 30 && QUEST_REWARD_TIERS.medium.coins === 18, 'Medium tier must be 30 XP / 18 CR');
    assert(QUEST_REWARD_TIERS.hard.xp === 55 && QUEST_REWARD_TIERS.hard.coins === 35, 'Hard tier must be 55 XP / 35 CR');
    assert(QUEST_REWARD_TIERS.extreme.xp === 90 && QUEST_REWARD_TIERS.extreme.coins === 60, 'Extreme tier must be 90 XP / 60 CR');

    // Weekly Boss reward restrained
    const boss = generateWeeklyBossBattle(today);
    assert(boss.rewardXp === 250 && boss.rewardCoins === 250, `Weekly boss must award 250 XP / 250 CR, got ${boss.rewardXp}/${boss.rewardCoins}`);

    // Goal-generated missions use canonical tiers (Priority #1 = hard, Priority #2 = medium)
    const goalQuests = generateGoalQuests(
      [
        { id: 'g1', text: 'Ship portfolio product', category: 'Business', priority: 1, missionName: 'Venture Architecture' },
        { id: 'g2', text: 'Build daily strength', category: 'Fitness', priority: 2, missionName: 'Apex Fitness Protocol' }
      ],
      today
    );
    assert(goalQuests.length === 2, 'Goal quest generator should produce 2 quests for 2 goals');
    for (const q of goalQuests) {
      const tier = QUEST_REWARD_TIERS[q.difficulty];
      assert(q.xpReward === tier.xp && q.coinReward === tier.coins, `Goal quest ${q.id} must match ${q.difficulty} tier`);
    }

    // Anti-exploit check: logging $99,999 business income with "win" in projectName must NEVER mint 99,999 coins
    const startState = makeState({ coins: 100 });
    const afterBizZero = logBusiness(startState, {
      projectName: 'client sprint',
      deepWorkHours: 4,
      completedTasksCount: 8,
      clientsCount: 1,
      revenue: 0,
      income: 0
    });
    const afterBizHighIncome = logBusiness(startState, {
      projectName: 'win client sprint',
      deepWorkHours: 4,
      completedTasksCount: 8,
      clientsCount: 1,
      revenue: 99999,
      income: 99999
    });
    const bizCoinGain = afterBizHighIncome.character!.coins - 100;
    const baseBizCoinGain = afterBizZero.character!.coins - 100;
    assert(bizCoinGain === baseBizCoinGain, `Business income ($99,999) and 'win' keyword must NOT mint extra coins (${bizCoinGain} vs ${baseBizCoinGain})`);
    assert(bizCoinGain > 0 && bizCoinGain <= 60, `Business log coin gain must be strictly capped (<= 60 CR), got +${bizCoinGain}`);
    assert(afterBizHighIncome.businessLogs[0].income === 99999, 'Real-world income record must still be saved faithfully');

    // Fitness / Learning / Faith trackers stay modest & capped
    const afterFit = logFitness(startState, {
      pushups: 500,
      pullups: 100,
      squats: 500,
      runKm: 20,
      runMinutes: 90,
      calories: 1200,
      weight: 72,
      bodyFat: 14,
      notes: 'heavy day'
    });
    // Note: first_workout achievement unlocks (+50 CR) + capped workout coins (<=40 CR) + Pushups 100 achievement (+100 CR)
    const fitCoinGain = afterFit.character!.coins - 100;
    assert(fitCoinGain <= 200, `Fitness log + one-time achievements must remain restrained (<= 200 CR), got +${fitCoinGain}`);

    const afterLearn = logLearning(startState, {
      type: 'course',
      title: 'Systems Architecture',
      durationMinutes: 600,
      progressPercent: 100,
      notes: 'long session'
    });
    // Capped study coins (<=40) + study_500 achievement (+175) -> <= 215
    const learnCoinGain = afterLearn.character!.coins - 100;
    assert(learnCoinGain <= 220, `Learning log coin gain must stay capped, got +${learnCoinGain}`);

    const afterFaith = logFaith(startState, {
      prayers: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
      quranPages: 20,
      dhikrCount: 300,
      lastDhikrPhrase: 'Alhamdulillah'
    });
    const faithCoinGain = afterFaith.character!.coins - 100;
    assert(afterFaith.character!.xp > 0 && afterFaith.character!.xp <= 135, `Faith log XP must be capped (<= 135 XP), got ${afterFaith.character!.xp}`);
    assert(afterFaith.character!.level === 1, 'Single full faith log must not trigger instant level-up');
    assert(faithCoinGain >= 0 && faithCoinGain <= 45, `Faith log coin gain must stay capped (0..45 CR), got +${faithCoinGain}`);

    // Supply Cache Common yield stays modest
    const crateState = makeState({ coins: 100 });
    const opened = openChest(crateState, 'crate_common');
    assert(opened.success && opened.loot, 'Starter common crate should open');
    assert(opened.loot.coins >= 25 && opened.loot.coins <= 60, `Common crate coins (${opened.loot.coins}) must be 25..60`);
    assert(opened.loot.xp >= 20 && opened.loot.xp <= 45, `Common crate XP (${opened.loot.xp}) must be 20..45`);
  });

  // 4 & 5. Premium Identity Frame prices & dual progression + coin eligibility gates
  run('4-5. Identity Frames enforce exact prestige pricing (1,500 / 3,500 / 7,500 / 15,000) and progression gates', () => {
    assert(FRAME_RARITY_COIN_PRICES.common === 1500, 'Common price 1,500');
    assert(FRAME_RARITY_COIN_PRICES.rare === 3500, 'Rare price 3,500');
    assert(FRAME_RARITY_COIN_PRICES.epic === 7500, 'Epic price 7,500');
    assert(FRAME_RARITY_COIN_PRICES.legendary === 15000, 'Legendary price 15,000');

    const bronze = getFrameCatalogItem('frame_bronze')!;
    const emerald = getFrameCatalogItem('frame_emerald')!;
    const cyber = getFrameCatalogItem('frame_cyber_blue')!;
    const crimson = getFrameCatalogItem('frame_crimson_knight')!;
    const commander = getFrameCatalogItem('frame_commander')!;
    const legendary = getFrameCatalogItem('frame_legendary')!;
    const founder = getFrameCatalogItem('frame_founder')!;
    const origin = getFrameCatalogItem('frame_origin')!;
    const eternal = getFrameCatalogItem('frame_eternal')!;

    assert(bronze.coinCost === 1500 && isFrameCoinPurchasable(bronze), 'Bronze common = 1,500');
    assert(emerald.coinCost === 3500 && emerald.requiredLevel === 5, 'Emerald rare = 3,500 + Lv 5');
    assert(cyber.coinCost === 3500 && cyber.requiredLevel === 5, 'Cyber rare = 3,500 + Lv 5');
    assert(crimson.coinCost === 7500 && crimson.requiredLevel === 15, 'Crimson epic = 7,500 + Lv 15');
    assert(legendary.coinCost === 15000 && legendary.requiredLevel === 30 && legendary.requiredStreak === 30 && legendary.requiredAchievements === 5, 'Legendary = 15,000 + Lv 30 + 30d streak or 5 achievements');
    assert(!isFrameCoinPurchasable(commander) && commander.requiredLevel === 20, 'Commander is Lv 20 progression-only');
    assert(!isFrameCoinPurchasable(founder), 'Founder not coin-purchasable');
    assert(!isFrameCoinPurchasable(origin), 'Origin Mythic not coin-purchasable');
    assert(!isFrameCoinPurchasable(eternal), 'Eternal Mythic not coin-purchasable');

    // Eligibility checks
    const lv4Ctx = extractFrameEligibilityContext(makeState({ level: 4 }));
    assert(evaluateFramePurchaseEligibility(bronze, lv4Ctx).eligible, 'Common frame eligible at Lv 1+');
    assert(!evaluateFramePurchaseEligibility(emerald, lv4Ctx).eligible, 'Rare frame blocked below Lv 5');
    assert(!evaluateFramePurchaseEligibility(crimson, lv4Ctx).eligible, 'Epic frame blocked below Lv 15');

    const lv15Ctx = extractFrameEligibilityContext(makeState({ level: 15 }));
    assert(evaluateFramePurchaseEligibility(emerald, lv15Ctx).eligible, 'Rare frame eligible at Lv 15');
    assert(evaluateFramePurchaseEligibility(crimson, lv15Ctx).eligible, 'Epic frame eligible at Lv 15');
    assert(!evaluateFramePurchaseEligibility(legendary, lv15Ctx).eligible, 'Legendary frame blocked at Lv 15');

    const lv30NoStreak = extractFrameEligibilityContext(makeState({ level: 30 }));
    assert(!evaluateFramePurchaseEligibility(legendary, lv30NoStreak).eligible, 'Legendary requires 30d streak or 5 achievements in addition to Lv 30');

    const lv30With5Ach = makeState({ level: 30 });
    lv30With5Ach.achievements = lv30With5Ach.achievements.map((a, i) => (i < 5 ? { ...a, unlocked: true } : a));
    assert(
      evaluateFramePurchaseEligibility(legendary, extractFrameEligibilityContext(lv30With5Ach)).eligible,
      'Legendary unlocks for purchase at Lv 30 + 5 achievements'
    );

    // SSR check: ProfileFramesView displays Gate Locked for unmet level requirements while allowing free preview
    const lowLevelState = makeState({ level: 2, coins: 20000 });
    const framesHtml = renderToStaticMarkup(
      React.createElement(ProfileFramesView, {
        character: lowLevelState.character!,
        onEquipFrame: () => ({ success: true }),
        onUnlockFrameWithCoins: () => ({ success: false }),
        unlockedFrames: lowLevelState.character!.unlockedFrames!,
        soundEnabled: false,
        totalFragmentsCollected: 0,
        streakDays: 0,
        longestStreakDays: 0,
        unlockedAchievementsCount: 0,
        founderClaimed: false,
        allLegacyRelicsUnlocked: false
      })
    );
    assert(framesHtml.includes('1,500'), 'ProfileFramesView must show 1,500 Coins for Common frame');
    assert(framesHtml.includes('3,500'), 'ProfileFramesView must show 3,500 Coins for Rare frame');
    assert(framesHtml.includes('7,500'), 'ProfileFramesView must show 7,500 Coins for Epic frame');
    assert(framesHtml.includes('15,000'), 'ProfileFramesView must show 15,000 Coins for Legendary frame');
    assert(framesHtml.includes('Gate Locked'), 'ProfileFramesView must indicate Gate Locked when progression gate is unmet');
    assert(framesHtml.includes('Preview'), 'Free previewing must remain available on locked frames');
  });

  // 6. Safe migration for existing accounts (NEVER downgrade levels, reduce coins, or revoke owned frames)
  run('6. Existing user migration preserves earned levels, coins, and previously owned cosmetics while aligning xpNeeded', () => {
    const legacyAccount = {
      character: makeCharacter({
        level: 8,
        rank: 'Rank E', // stale rank
        xp: 120,
        xpNeeded: 800, // old linear curve value
        coins: 4250,
        unlockedFrames: ['frame_default', 'frame_emerald', 'frame_crimson_knight'], // previously purchased under old pricing at Lv 8
        equippedFrame: 'frame_crimson_knight'
      }),
      quests: [],
      achievements: getInitialState().achievements,
      inventory: getInitialState().inventory,
      fitnessLogs: [],
      learningLogs: [],
      businessLogs: [],
      faithLogs: [],
      streak: { currentStreak: 4, longestStreak: 10, weeklyStreak: 1, monthlyStreak: 0 },
      xpHistory: { '2026-02-01': 120 },
      settings: getInitialState().settings
    };

    const migrated = normalizeHydratedAppState(legacyAccount);
    assert(migrated.character!.level === 8, 'Migration must NEVER reduce earned level');
    assert(migrated.character!.coins === 4250, 'Migration must NEVER deduct or retroactively charge coins');
    assert(migrated.character!.xpNeeded === calculateXpNeeded(8), `Migration must update xpNeeded to ${calculateXpNeeded(8)}, got ${migrated.character!.xpNeeded}`);
    assert(migrated.character!.rank === 'Rank D', `Migration must align rank for Lv 8 to Rank D, got ${migrated.character!.rank}`);
    assert(migrated.character!.unlockedFrames!.includes('frame_emerald'), 'Previously owned Rare frame must NEVER be revoked');
    assert(migrated.character!.unlockedFrames!.includes('frame_crimson_knight'), 'Previously owned Epic frame must NEVER be revoked even below Lv 15');
    assert(migrated.character!.equippedFrame === 'frame_crimson_knight', 'Previously equipped owned frame must remain equipped');

    // Also verify resolveAuthorizedFrames preserves pre-owned coin frames directly
    const auth = resolveAuthorizedFrames(
      ['frame_default', 'frame_legendary'],
      extractFrameEligibilityContext(makeState({ level: 3 }))
    );
    assert(auth.normalizedUnlocked.includes('frame_legendary'), 'Owned Legendary frame must never be revoked during authorization sync');
  });

  // 7 & 8. Level-Up celebration, major milestones (Lv5, Lv10, Lv20, Lv30, Lv50, Lv100), and My Journey auto-logging
  run('7-8. Level-ups trigger celebration data, major milestone identity, and auto-record to My Journey & Accomplishments timeline', () => {
    // Verify all 6 milestone definitions exist
    const expectedLevels = [5, 10, 20, 30, 50, 100];
    assert(PROGRESSION_MILESTONES.length === expectedLevels.length, 'Expected 6 canonical progression milestones');
    expectedLevels.forEach((lv) => {
      assert(Boolean(getMilestoneForLevel(lv)), `Milestone must exist for Level ${lv}`);
    });

    // Trigger Level 4 -> Level 5 transition (Early Discipline milestone + Rank E -> Rank D promotion)
    const lv4State = makeState({
      level: 4,
      rank: 'Rank E',
      xp: calculateXpNeeded(4) - 20,
      xpNeeded: calculateXpNeeded(4),
      coins: 500
    });

    const { leveledUp, newState: lv5State } = addXp(lv4State, 50, 'Discipline');
    assert(leveledUp === true, 'Crossing Lv4 threshold must trigger leveledUp=true');
    assert(lv5State.character!.level === 5, `Expected Level 5, got ${lv5State.character!.level}`);
    assert(lv5State.character!.rank === 'Rank D', `Expected Rank D at Lv 5, got ${lv5State.character!.rank}`);
    assert(lv5State.character!.xp === 30, `Expected 30 overflow XP, got ${lv5State.character!.xp}`);
    assert(lv5State.character!.xpNeeded === calculateXpNeeded(5), 'xpNeeded must advance to Lv5 curve (1,339)');
    assert(lv5State.character!.coins === 550, `Lv5 Early Discipline milestone grants +50 CR reserve (500 -> 550), got ${lv5State.character!.coins}`);

    // Celebration payload verification
    const celebration = buildLevelUpCelebrationData(lv4State, lv5State);
    assert(celebration !== null, 'Celebration payload must be generated');
    assert(celebration.oldLevel === 4 && celebration.newLevel === 5, 'Celebration must carry old -> new level');
    assert(celebration.rankPromoted && celebration.newRank === 'Rank D', 'Celebration must capture Rank D promotion');
    assert(celebration.isMajorMilestone && celebration.milestone?.title === 'Early Discipline', 'Lv5 must flag Early Discipline major milestone');
    assert(celebration.xpMilestoneAchieved === calculateXpNeeded(4), 'Celebration must report crossed XP milestone');
    assert(celebration.nextLevelXpRequired === calculateXpNeeded(5), 'Celebration must report next XP target');
    assert(celebration.unlockedRewards.some((r) => r.includes('Rare Identity Frame')), 'Lv5 celebration must highlight Rare Frame eligibility unlock');

    // My Journey levelHistory auto-recording
    const history = lv5State.personalJourney?.levelHistory || [];
    assert(history.length === 1, `Expected 1 recorded levelHistory entry, got ${history.length}`);
    assert(history[0].levelReached === 5 && history[0].previousLevel === 4, 'levelHistory must record 4 -> 5');
    assert(history[0].milestoneTitle === 'Early Discipline', 'levelHistory must store milestone title');
    assert(history[0].rank === 'Rank D', 'levelHistory must store earned rank');

    // Accomplishments timeline includes level-up record
    const timeline = buildAccomplishmentsTimeline(lv5State);
    const levelEntry = timeline.find((e) => e.id.startsWith('level_'));
    assert(Boolean(levelEntry), 'Level-up milestone must appear in What I Have Built timeline');
    assert(levelEntry!.title.includes('Level 5') && levelEntry!.title.includes('Early Discipline'), 'Timeline title must show Level 5 and Early Discipline');

    // SSR check: MyJourneyView Dimension B ("grown") renders Level History & Long-Term Milestones chronicle
    const grownHtml = renderToStaticMarkup(
      React.createElement(MyJourneyView, {
        state: lv5State,
        onUpdateJourney: () => {},
        onNavigateTab: () => {},
        soundEnabled: false,
        initialTab: 'grown'
      })
    );
    assert(grownHtml.includes('Level History'), 'MyJourneyView Grown tab must render Level History chronicle');
    assert(grownHtml.includes('Early Discipline'), 'MyJourneyView must display earned Early Discipline milestone');
    assert(grownHtml.includes('Established Consistency'), 'MyJourneyView must display upcoming Lv 10 milestone');
    assert(grownHtml.includes('Legendary Lifetime Milestone'), 'MyJourneyView must display Lv 100 lifetime summit');
  });

  // 9. Atomic undo of quest that triggered level-up rolls back levelHistory & coinTransactions cleanly
  run('9. Quest undo rolls back level-up, coins, coinTransactions, and personalJourney.levelHistory atomically', () => {
    const nearLevelUp = makeState({
      level: 1,
      xp: 470,
      xpNeeded: 500,
      coins: 150
    });
    nearLevelUp.quests = [
      {
        id: 'q_undo_lvl',
        text: 'Hard sprint',
        difficulty: 'hard',
        category: 'Discipline',
        completed: false,
        date: today,
        xpReward: 55,
        coinReward: 35
      }
    ];

    const now = 1_700_000_000_000;
    const tx = completeQuestTransaction(nearLevelUp, 'q_undo_lvl', now);
    assert(tx.success && tx.leveledUp && tx.receipt, 'Quest should trigger Lv1 -> Lv2');
    assert(tx.newState.character!.level === 2, 'Level should be 2');
    assert((tx.newState.personalJourney?.levelHistory || []).length === 1, 'levelHistory should have 1 entry');
    assert((tx.newState.coinTransactions || []).length >= 2, 'coinTransactions should log quest + level-up bonus');

    const undone = undoQuestCompletionTransaction(tx.newState, tx.receipt, now + 2000);
    assert(undone.success, 'Undo must succeed');
    assert(undone.newState.character!.level === 1, 'Level restored to 1');
    assert(undone.newState.character!.xp === 470, 'XP restored to 470');
    assert(undone.newState.character!.coins === 150, 'Coins restored to 150');
    assert((undone.newState.personalJourney?.levelHistory || []).length === 0, 'levelHistory rolled back');
    assert((undone.newState.coinTransactions || []).length === 0, 'coinTransactions rolled back');
  });

  // 10. Persistence round-trip (JSON serialization + normalizeHydratedAppState) preserves full progression & ledger
  run('10. Persistence round-trip preserves level, xpNeeded, coins, frames, levelHistory, and coinTransactions', () => {
    const start = makeState({
      level: 19,
      xp: calculateXpNeeded(19) - 10,
      xpNeeded: calculateXpNeeded(19),
      coins: 3600
    });
    const { newState: lv20 } = addXp(start, 40, 'Intelligence');
    const serialized = JSON.stringify(lv20);
    const rehydrated = normalizeHydratedAppState(JSON.parse(serialized));

    assert(rehydrated.character!.level === 20, 'Level 20 must persist');
    assert(rehydrated.character!.rank === 'Rank B', 'Rank B must persist at Level 20');
    assert(rehydrated.character!.xpNeeded === calculateXpNeeded(20), 'Lv20 xpNeeded (6,456) must persist');
    assert(rehydrated.character!.unlockedFrames!.includes('frame_commander'), 'Commander Aegis must unlock & persist at Lv 20');
    assert((rehydrated.personalJourney?.levelHistory || []).some((h) => h.levelReached === 20), 'Lv20 history record must persist');
    assert((rehydrated.coinTransactions || []).length >= 1, 'coinTransactions ledger must persist');
  });

  return { passed: results.length, results };
}
