import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AppState, Character, Quest, SeasonMode } from '../types';
import {
  getRealActiveDates,
  getSortedActiveDays,
  getActiveDaysCount,
  getLongestActiveDayStreak,
  getTreeAgeDays
} from '../data/activeDays';
import {
  evaluateLegacyTree,
  getStageProgressInfo,
  computeLegacyMastery,
  getCurrentSeason,
  INITIAL_LEGACY_TREE,
  INITIAL_LEGACY_MILESTONES,
  INITIAL_LEGACY_RELICS
} from '../data/legacyTreeData';
import {
  buildLegacyTreeGeometry,
  computeFittedViewBox
} from '../data/legacyTreeGeometry';
import { collectRealActiveDates, computeJourneyHeroContent } from '../data/overviewJourneyData';
import { computeLivingJourneyHero } from '../data/livingJourneyData';
import {
  getInitialState,
  completeQuestTransaction,
  undoQuestCompletionTransaction
} from '../utils/state';
import { getLocalDateStringFromMs, shiftDateKey } from '../data/focusCommandData';
import { LegacyTreeView } from '../components/legacy/LegacyTreeView';

function createCharacter(overrides: Partial<Character> = {}): Character {
  const todayStr = getLocalDateStringFromMs(Date.now());
  return {
    name: 'Hunter',
    avatar: 'default_arise_avatar',
    birthDate: '2002-01-01',
    age: 24,
    goals: [],
    createdAt: todayStr,
    level: 1,
    rank: 'Rank E',
    xp: 0,
    xpNeeded: 500,
    hp: 100,
    maxHp: 100,
    energy: 50,
    maxEnergy: 50,
    coins: 0,
    lifetimeCoinsEarned: 0,
    activeTitle: 'The Practitioner',
    titles: ['The Practitioner'],
    unlockedFrames: ['frame_default'],
    equippedFrame: 'frame_default',
    stats: {
      Strength: { level: 1, xp: 0, xpNeeded: 150 },
      Agility: { level: 1, xp: 0, xpNeeded: 150 },
      Endurance: { level: 1, xp: 0, xpNeeded: 150 },
      Intelligence: { level: 1, xp: 0, xpNeeded: 150 },
      Discipline: { level: 1, xp: 0, xpNeeded: 150 },
      Charisma: { level: 1, xp: 0, xpNeeded: 150 },
      Knowledge: { level: 1, xp: 0, xpNeeded: 150 },
      Faith: { level: 1, xp: 0, xpNeeded: 150 },
      Vitality: { level: 1, xp: 0, xpNeeded: 150 },
      Business: { level: 1, xp: 0, xpNeeded: 150 }
    },
    ...overrides
  };
}

function makeBaseState(overrides: Partial<AppState> = {}): AppState {
  const base = getInitialState();
  return {
    ...base,
    character: createCharacter(),
    quests: [],
    xpHistory: {},
    lifeHistoryArchive: {},
    learningLogs: [],
    fitnessLogs: [],
    businessLogs: [],
    faithLogs: [],
    lifeReflections: {},
    dailyPlan: {
      tasks: [],
      customCategories: []
    },
    focusCommand: {
      ...base.focusCommand!,
      sessions: []
    },
    personalJourney: {
      ...base.personalJourney!,
      identity: {
        futureSelfTitle: 'Disciplined Builder',
        futureSelfVision: 'Becoming disciplined every day.',
        whyIStarted: 'To build real mastery.',
        personalValues: ['Discipline'],
        longTermAmbitions: []
      },
      memories: [],
      reflections: [],
      customAccomplishments: [],
      dayContexts: {}
    },
    ...overrides
  };
}

function makeQuest(overrides: Partial<Quest> = {}): Quest {
  const todayStr = getLocalDateStringFromMs(Date.now());
  return {
    id: 'quest-1',
    text: 'Deep Work: Complete architecture review',
    category: 'Intelligence',
    xpReward: 100,
    coinReward: 40,
    completed: false,
    difficulty: 'medium',
    date: todayStr,
    ...overrides
  };
}

function runTest(name: string, fn: () => void) {
  try {
    fn();
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    throw err;
  }
}

console.log('=== Legacy Tree Functional Verification Suite ===');

// 1. Single source of truth for Active Days vs Tree Age
runTest('1. Active days single source of truth excludes empty rollovers, zeroed XP, and undone items; matches My Journey & Overview', () => {
  const today = getLocalDateStringFromMs(Date.now());
  const d1 = shiftDateKey(today, -13);
  const d2 = shiftDateKey(today, -11);
  const d3 = shiftDateKey(today, -9);
  const d4 = shiftDateKey(today, -7);
  const d5 = shiftDateKey(today, -5);
  const d6 = shiftDateKey(today, -3);
  const emptyRolloverDay = shiftDateKey(today, -12);
  const zeroXpUndoDay = shiftDateKey(today, -10);
  const cancelledQuestDay = shiftDateKey(today, -8);

  const state = makeBaseState({
    character: createCharacter({ createdAt: shiftDateKey(today, -13) }), // 14 elapsed calendar days (Tree Age = 14)
    xpHistory: {
      [d1]: 120,
      [zeroXpUndoDay]: 0 // reverted after undo -> MUST NOT count
    },
    quests: [
      makeQuest({ id: 'q-done', text: 'Algorithms Practice', completed: true, date: d2 }),
      makeQuest({ id: 'q-undone', text: 'Undone Quest', completed: false, date: shiftDateKey(today, -6) }),
      makeQuest({ id: 'q-cancelled', text: 'Cancelled Quest', completed: true, status: 'cancelled', date: cancelledQuestDay })
    ],
    dailyPlan: {
      tasks: [
        {
          id: 't-done',
          title: 'Ship API PR',
          priority: 'high',
          category: 'Work',
          completed: true,
          completedAt: `${d3}T14:00:00.000Z`,
          scheduledDate: d3,
          order: 0,
          createdAt: `${d3}T09:00:00.000Z`,
          updatedAt: `${d3}T14:00:00.000Z`
        },
        {
          id: 't-open',
          title: 'Not done yet',
          priority: 'low',
          category: 'Personal',
          completed: false,
          scheduledDate: shiftDateKey(today, -4),
          order: 1,
          createdAt: `${d3}T09:00:00.000Z`,
          updatedAt: `${d3}T09:00:00.000Z`
        }
      ],
      customCategories: []
    },
    focusCommand: {
      ...makeBaseState().focusCommand!,
      sessions: [
        {
          id: 'fs-1',
          date: d4,
          taskTitle: 'Deep Systems Study',
          category: 'Programming',
          sessionType: 'pomodoro',
          phase: 'focus',
          plannedMinutes: 25,
          actualFocusedSeconds: 1500,
          actualFocusedMinutes: 25,
          startedAt: `${d4}T10:00:00.000Z`,
          endedAt: `${d4}T10:25:00.000Z`,
          status: 'completed',
          xpAwarded: 25,
          coinsAwarded: 10
        },
        {
          id: 'fs-zero',
          date: shiftDateKey(today, -2),
          taskTitle: 'Interrupted Focus',
          category: 'Programming',
          sessionType: 'pomodoro',
          phase: 'focus',
          plannedMinutes: 25,
          actualFocusedSeconds: 0,
          actualFocusedMinutes: 0,
          startedAt: `${today}T10:00:00.000Z`,
          endedAt: `${today}T10:00:00.000Z`,
          status: 'interrupted',
          xpAwarded: 0,
          coinsAwarded: 0
        }
      ]
    },
    fitnessLogs: [
      {
        id: 'fit-1',
        date: d5,
        type: 'gym',
        durationMinutes: 45,
        pushups: 30,
        pullups: 8,
        squats: 60
      } as any
    ],
    personalJourney: {
      ...makeBaseState().personalJourney!,
      identity: {
        futureSelfTitle: 'Disciplined Builder',
        futureSelfVision: 'Consistent execution every day.',
        whyIStarted: 'Build lasting skills.',
        personalValues: ['Craft'],
        longTermAmbitions: []
      },
      memories: [],
      reflections: [
        {
          id: 'ref-1',
          date: d6,
          gratefulFor: 'Quiet focus morning',
          proudOf: '',
          learned: '',
          whatWasDifficult: '',
          savedAt: `${d6}T21:00:00.000Z`
        },
        {
          id: 'ref-empty',
          date: shiftDateKey(today, -1),
          gratefulFor: '   ',
          proudOf: '',
          learned: '',
          whatWasDifficult: '',
          savedAt: `${shiftDateKey(today, -1)}T21:00:00.000Z`
        }
      ],
      customAccomplishments: [],
      dayContexts: {}
    },
    lifeHistoryArchive: {
      [emptyRolloverDay]: {
        date: emptyRolloverDay,
        completedQuests: [],
        xpEarned: 0,
        studyHours: 0,
        workout: false,
        prayerCompleted: false,
        reflection: ''
      } as any
    }
  });

  const activeSet = getRealActiveDates(state);
  const sortedActive = getSortedActiveDays(state);
  assert.deepEqual(sortedActive, [d1, d2, d3, d4, d5, d6]);
  assert.equal(getActiveDaysCount(state), 6);
  assert.equal(activeSet.has(emptyRolloverDay), false, 'Empty rollover archive must not count');
  assert.equal(activeSet.has(zeroXpUndoDay), false, 'Zeroed xpHistory day must not count');
  assert.equal(activeSet.has(cancelledQuestDay), false, 'Cancelled quest day must not count');

  // Tree Age stays elapsed calendar days (14), NOT active days (6)
  assert.equal(getTreeAgeDays(state), 14);

  // Verify exact parity with Overview & My Journey!
  assert.equal(collectRealActiveDates(state).size, 6);
  const livingHero = computeLivingJourneyHero(state, today);
  const overviewHero = computeJourneyHeroContent(state, today, 12);
  assert.equal(livingHero.activeDaysCount, 6);
  assert.equal(overviewHero.activeDaysCount, 6);
});

// 2. Real User Scenario: 11 active days, 14 Tree Age, 2/28 branches, 83 leaves
runTest('2. Real user profile (11 active days, 2 branches, 83 leaves) renders full Young Tree canopy, exact branches, leaves, roots & relic slots', () => {
  const today = getLocalDateStringFromMs(Date.now());
  const activeDates: string[] = [];
  for (let i = 10; i >= 0; i--) {
    activeDates.push(shiftDateKey(today, -i));
  }

  // Real records yielding:
  // - 11 active days (33 leaves)
  // - 2 unlocked branches: fit_1 (1 workout log) + disc_1 (11-day active streak >= 7) -> 2 * 25 = 50 leaves
  // Total = 83 leaves!
  const xpHistory: Record<string, number> = {};
  activeDates.forEach((d) => {
    xpHistory[d] = 75;
  });

  const state = makeBaseState({
    character: createCharacter({ createdAt: shiftDateKey(today, -13) }), // 14 days elapsed
    xpHistory,
    fitnessLogs: [
      {
        id: 'fit-log-1',
        date: activeDates[0],
        type: 'calisthenics',
        durationMinutes: 40,
        pushups: 30,
        pullups: 8,
        squats: 40
      } as any
    ]
  });

  const evalRes = evaluateLegacyTree(state, { initializeSeen: true });
  const tree = evalRes.updatedTree;
  state.legacyTree = tree;

  assert.equal(evalRes.activeDays.length, 11);
  assert.equal(getTreeAgeDays(state), 14);
  assert.equal(tree.milestones.filter((m) => m.unlocked).length, 2, 'Should unlock exactly fit_1 and disc_1');
  assert.equal(tree.totalLeaves, 83, 'Should earn exactly 83 leaves (11*3 + 2*25)');
  assert.equal(tree.stage, 'growing_tree', '11 active days + 83 leaves should reach Young Tree (growing_tree)');

  const stageInfo = getStageProgressInfo(tree, evalRes.activeDays.length);
  assert.equal(stageInfo.current.label, 'Young Tree');
  assert.equal(stageInfo.next?.label, 'Mature Tree');
  assert.equal(stageInfo.daysRemaining, 10);
  assert.equal(stageInfo.leavesRemaining, 97);
  assert.equal(stageInfo.branchesRemaining, 4);
  assert.ok(stageInfo.requirementSummary.includes('Next stage: Mature Tree'));

  const mastery = computeLegacyMastery(tree, evalRes.activeDays.length);
  assert.equal(mastery.percent, 7);

  // Geometry checks
  const geom = buildLegacyTreeGeometry(tree, evalRes.activeDays);
  assert.equal(geom.isSeed, false);
  assert.ok(geom.trunkHeight >= 220, `Expected substantial trunk height, got ${geom.trunkHeight}`);
  assert.equal(geom.grownBranches.length, 2);
  assert.equal(geom.lockedBranches.length, 26);
  assert.equal(geom.leaves.length, 83);
  assert.equal(geom.totalLeavesRepresented, 83);
  assert.equal(geom.rootNodes.length, 11);
  assert.equal(geom.relicSlots.length, 5);

  // Auto-fit Panoramic framing fills the viewport cleanly (no tiny stub + giant void)
  const panBox = geom.panoramicBounds;
  const canopySpan = geom.groundY - geom.canopyBounds.minY;
  const totalSpan = panBox.maxY - panBox.minY;
  assert.ok(
    canopySpan / totalSpan > 0.35,
    `Canopy should fill a substantial share of Panoramic height (${(canopySpan / totalSpan).toFixed(2)})`
  );

  const desktopFit = computeFittedViewBox({
    box: panBox,
    containerWidth: 1024,
    containerHeight: 620,
    zoom: 1,
    panX: 0,
    panY: 0
  });
  assert.ok(Number.isFinite(desktopFit.x) && Number.isFinite(desktopFit.width));

  // SSR render verification
  const html = renderToStaticMarkup(
    React.createElement(LegacyTreeView, {
      state,
      onUpdateState: () => {},
      soundEnabled: false
    })
  );

  assert.equal(html.includes('NaN'), false, 'SSR must not contain NaN');
  assert.equal(html.includes('undefined'), false, 'SSR must not contain undefined');
  assert.ok(html.includes('Young Tree'), 'Stage label should appear');
  assert.ok(html.includes('2 / 28'), 'Branches grown stat should appear');
  assert.ok(html.includes('83'), 'Leaves earned stat should appear');
  assert.ok(html.includes('0 / 5'), 'Hidden Relics 0/5 stat should appear');
  assert.ok(html.includes('Next stage: Mature Tree'), 'Next stage progress summary should appear');
  assert.ok(html.includes('Reset view'), 'Reset view control should appear');
  assert.ok(
    html.includes('11 days anchored · 83 leaves earned. Every leaf is something you actually did.'),
    'Identity caption should render beneath the tree'
  );
  assert.equal((html.match(/data-branch-status="grown"/g) || []).length, 2);
  assert.equal((html.match(/data-branch-status="locked"/g) || []).length, 26);
  assert.equal((html.match(/data-leaf-index="/g) || []).length, 83);
  assert.equal((html.match(/data-root-date="/g) || []).length, 11);
  assert.equal((html.match(/data-relic-slot="/g) || []).length, 5);
  assert.equal(html.includes('legacy-leaf-grow'), false, 'Reloaded tree must not re-animate already-seen leaves');
  assert.equal(html.includes('legacy-branch-grow'), false, 'Reloaded tree must not re-animate already-seen branches');
});

// 3. Large leaf count clustering (>240 leaves)
runTest('3. Large leaf counts (>240) cluster gracefully at 240 DOM nodes while preserving exact totalLeavesRepresented', () => {
  const tree = {
    ...INITIAL_LEGACY_TREE,
    stage: 'legendary_tree' as const,
    totalLeaves: 600,
    milestones: INITIAL_LEGACY_MILESTONES.map((m, idx) => ({
      ...m,
      unlocked: idx < 15,
      unlockedAt: idx < 15 ? '2026-06-01' : null
    })),
    relics: INITIAL_LEGACY_RELICS.map((r, idx) => ({
      ...r,
      unlocked: idx < 2,
      unlockedAt: idx < 2 ? '2026-06-01' : null
    }))
  };
  const days = Array.from({ length: 65 }, (_, idx) => shiftDateKey('2026-10-01', -idx));
  const geom = buildLegacyTreeGeometry(tree, days);

  assert.equal(geom.leaves.length, 240, 'Should cap DOM leaf nodes at 240');
  assert.equal(geom.totalLeavesRepresented, 600, 'Cluster weights must sum exactly to 600');
  assert.ok(geom.leaves.some((l) => l.representsLeaves >= 2), 'Clustered leaves should represent multiple leaves');
});

// 4. Seasons: auto uses real date, manual overrides apply distinct palettes (Autumn = Crimson Harvest)
runTest('4. Season selector supports auto and distinct manual palettes including Autumn Crimson Harvest', () => {
  const base = makeBaseState();
  const today = getLocalDateStringFromMs(Date.now());
  base.xpHistory = { [today]: 100 };
  const evaluated = evaluateLegacyTree(base, { initializeSeen: true }).updatedTree;

  const modes: SeasonMode[] = ['auto', 'spring', 'summer', 'autumn', 'winter'];
  const outputs: Record<string, string> = {};

  for (const mode of modes) {
    const s = {
      ...base,
      legacyTree: { ...evaluated, seasonMode: mode, seasonalEnabled: true }
    };
    outputs[mode] = renderToStaticMarkup(
      React.createElement(LegacyTreeView, {
        state: s,
        onUpdateState: () => {},
        soundEnabled: false
      })
    );
  }

  assert.ok(outputs.auto.includes(`data-legacy-season="${getCurrentSeason()}"`));
  assert.ok(outputs.autumn.includes('data-legacy-season="autumn"'));
  assert.ok(outputs.autumn.includes('Autumn · Crimson Harvest'));
  assert.ok(outputs.autumn.includes('fill="#DC2626"'), 'Autumn should render crimson harvest leaves');
  assert.ok(outputs.spring.includes('Spring · Renewal Cycle'));
  assert.ok(outputs.summer.includes('Summer · Peak Canopy'));
  assert.ok(outputs.winter.includes('Winter · Frost Structure'));
});

// 5. Complete quest -> Undo quest reverts active days, leaves, xpHistory, and mastery
runTest('5. Completing then undoing a quest on a new date cleanly reverts active days, leaves, xpHistory, and mastery', () => {
  const today = getLocalDateStringFromMs(Date.now());
  const quest = makeQuest({
    id: 'quest-today-1',
    text: 'Architecture Review: Study distributed systems notes for 30 minutes',
    xpReward: 100,
    coinReward: 40,
    date: today
  });

  let state = makeBaseState({
    quests: [quest]
  });
  state.legacyTree = evaluateLegacyTree(state, { initializeSeen: true }).updatedTree;

  assert.equal(getActiveDaysCount(state), 0);
  assert.equal(state.legacyTree.totalLeaves, 0);
  assert.equal(state.legacyTree.stage, 'seed');

  // Complete quest
  const completedTx = completeQuestTransaction(state, quest.id);
  assert.equal(completedTx.success, true, 'Quest completion transaction should succeed');
  assert.ok(completedTx.receipt, 'Receipt should be created');
  state = completedTx.newState;

  assert.equal(getActiveDaysCount(state), 1, 'Completing quest should anchor today as active day');
  assert.equal(state.xpHistory?.[today], 100);
  assert.ok((state.legacyTree?.totalLeaves || 0) >= 8, 'Leaves should increase from completed quest + active day');
  assert.equal(state.legacyTree?.stage, 'sprout', 'Tree should grow from Seed to Sprout');
  const masteryAfterComplete = computeLegacyMastery(state.legacyTree!, getActiveDaysCount(state));
  assert.ok(masteryAfterComplete.percent >= 0);

  // Undo quest immediately
  const undoTx = undoQuestCompletionTransaction(state, completedTx.receipt);
  assert.equal(undoTx.success, true, 'Quest undo transaction should succeed');
  state = undoTx.newState;

  assert.equal(state.xpHistory?.[today], undefined, 'Zeroed xpHistory entry must be removed on undo');
  assert.equal(getActiveDaysCount(state), 0, 'Undone quest day must no longer count as an active day');
  assert.equal(state.legacyTree?.totalLeaves, 0, 'Leaves must revert to 0 on undo');
  assert.equal(state.legacyTree?.stage, 'seed', 'Stage must revert to seed when only action is undone');
  assert.equal(computeLegacyMastery(state.legacyTree!, getActiveDaysCount(state)).percent, 0);
});

// 6. Persistence across refresh: unlocked milestones/relics never re-lock, seen markers prevent repeat animation
runTest('6. Refresh persistence never re-locks earned milestones/relics and only animates newly earned growth once', () => {
  const today = getLocalDateStringFromMs(Date.now());
  const persistedTree = {
    ...INITIAL_LEGACY_TREE,
    milestones: INITIAL_LEGACY_MILESTONES.map((m) =>
      m.id === 'edu_4' || m.id === 'fit_1'
        ? { ...m, unlocked: true, unlockedAt: '2026-08-15' }
        : { ...m }
    ),
    relics: INITIAL_LEGACY_RELICS.map((r) =>
      r.id === 'crystal_fruit'
        ? { ...r, unlocked: true, unlockedAt: '2026-08-15' }
        : { ...r }
    ),
    seenMilestoneIds: ['edu_4', 'fit_1'],
    seenLeafCount: 53
  };

  // Simulate refresh where transient learningLogs/fitnessLogs are empty, only persisted legacyTree + 1 active day exist
  const hydratedState: AppState = JSON.parse(
    JSON.stringify(
      makeBaseState({
        xpHistory: { [today]: 50 },
        legacyTree: persistedTree
      })
    )
  );

  const reEval = evaluateLegacyTree(hydratedState, { initializeSeen: true });
  const edu4 = reEval.updatedTree.milestones.find((m) => m.id === 'edu_4');
  const fit1 = reEval.updatedTree.milestones.find((m) => m.id === 'fit_1');
  const relic = reEval.updatedTree.relics.find((r) => r.id === 'crystal_fruit');

  assert.equal(edu4?.unlocked, true, 'Previously unlocked edu_4 must never re-lock on refresh');
  assert.equal(fit1?.unlocked, true, 'Previously unlocked fit_1 must never re-lock on refresh');
  assert.equal(relic?.unlocked, true, 'Previously unlocked relic must never re-lock on refresh');

  // Now earn a brand-new branch (car_1) and extra leaves after hydration
  const stateWithNewGrowth: AppState = {
    ...hydratedState,
    legacyTree: reEval.updatedTree,
    businessLogs: [
      {
        id: 'biz-1',
        date: today,
        deepWorkHours: 6,
        revenue: 0,
        completedTasksCount: 2
      } as any
    ]
  };
  const afterNewGrowth = evaluateLegacyTree(stateWithNewGrowth);
  stateWithNewGrowth.legacyTree = afterNewGrowth.updatedTree;

  assert.ok(afterNewGrowth.updatedTree.milestones.find((m) => m.id === 'car_1')?.unlocked);
  assert.equal(
    afterNewGrowth.updatedTree.seenMilestoneIds?.includes('car_1'),
    false,
    'New branch should be unseen until animation finishes'
  );
  assert.ok(
    (afterNewGrowth.updatedTree.seenLeafCount || 0) < afterNewGrowth.updatedTree.totalLeaves,
    'Newly earned leaves should be above seenLeafCount so they animate once'
  );

  const htmlBeforeAck = renderToStaticMarkup(
    React.createElement(LegacyTreeView, {
      state: stateWithNewGrowth,
      onUpdateState: () => {},
      soundEnabled: false
    })
  );
  assert.ok(htmlBeforeAck.includes('legacy-branch-grow'), 'Newly earned branch should animate in');
  assert.ok(htmlBeforeAck.includes('legacy-leaf-grow'), 'Newly earned leaves should animate in');
});

// 7. Brand-new user (Seed state) & Mobile width framing
runTest('7. Brand-new Seed user renders 0 active days, 0 root nodes, 5 visible locked relic slots, and valid mobile framing', () => {
  const state = makeBaseState();
  const evalRes = evaluateLegacyTree(state, { initializeSeen: true });
  state.legacyTree = evalRes.updatedTree;

  assert.equal(evalRes.activeDays.length, 0);
  assert.equal(getTreeAgeDays(state), 1);
  assert.equal(evalRes.updatedTree.stage, 'seed');
  assert.equal(evalRes.updatedTree.totalLeaves, 0);
  assert.equal(evalRes.updatedTree.milestones.filter((m) => m.unlocked).length, 0);
  assert.equal(getLongestActiveDayStreak(evalRes.activeDays), 0);

  const geom = buildLegacyTreeGeometry(evalRes.updatedTree, evalRes.activeDays);
  assert.equal(geom.isSeed, true);
  assert.equal(geom.rootNodes.length, 0);
  assert.equal(geom.leaves.length, 0);
  assert.equal(geom.relicSlots.length, 5, 'All 5 locked relic slots must be visible even at Seed stage');

  // Verify mobile viewport auto-fit produces finite, well-proportioned bounds
  const mobileFit = computeFittedViewBox({
    box: geom.panoramicBounds,
    containerWidth: 375,
    containerHeight: 430,
    zoom: 1,
    panX: 0,
    panY: 0,
    paddingRatio: 0.06
  });
  assert.ok(Number.isFinite(mobileFit.x) && Number.isFinite(mobileFit.y));
  assert.ok(mobileFit.width > 0 && mobileFit.height > 0);

  const html = renderToStaticMarkup(
    React.createElement(LegacyTreeView, {
      state,
      onUpdateState: () => {},
      soundEnabled: false
    })
  );
  assert.equal(html.includes('NaN'), false);
  assert.equal(html.includes('undefined'), false);
  assert.ok(html.includes('THE SEED OF AWAKENING'));
  assert.ok(html.includes('0 / 28'));
  assert.ok(html.includes('0 / 5'));
  assert.equal((html.match(/data-relic-slot="/g) || []).length, 5);
  assert.equal((html.match(/data-root-date="/g) || []).length, 0);
  assert.ok(html.includes('Next stage: Sprout'));
});

console.log('ALL LEGACY TREE TESTS PASSED.');
