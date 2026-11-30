import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  AppState,
  Character,
  FocusSessionRecord,
  Quest,
  ThemeMode
} from '../types';
import {
  applyFocusSessionToAppState,
  completeQuestTransaction,
  getInitialState,
  getTodayDateString,
  logBusiness,
  logFaith,
  logFitness,
  logLearning,
  undoQuestCompletionTransaction,
  updateAchievements
} from '../utils/state';
import {
  ACHIEVEMENT_CATALOG,
  MAX_PINNED_ACHIEVEMENTS,
  buildAchievementsCodexSummary,
  computeBackfilledLifetimeCoinsEarned,
  getClampedAchievementProgress,
  hydrateAchievementsAndLifetimeCoins,
  normalizeAchievementsCatalog,
  sanitizePinnedAchievementIds
} from '../data/achievementsData';
import {
  ATTRIBUTE_KEYS,
  buildAttributesDossier
} from '../data/attributesDossierData';
import { computeCapacityAndMilestones } from '../data/overviewJourneyData';
import StatsView from '../components/StatsView';
import AchievementsView from '../components/AchievementsView';
import AchievementUnlockReveal from '../components/AchievementUnlockReveal';
import Dashboard from '../components/Dashboard';
import { EditSystemIdentityModal } from '../components/identity/EditSystemIdentityModal';

function createCharacter(overrides: Partial<Character> = {}): Character {
  return {
    name: 'Kael',
    avatar: 'default_arise_avatar',
    goals: [],
    createdAt: getTodayDateString(),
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

function createFreshState(charOverrides: Partial<Character> = {}): AppState {
  const base = getInitialState();
  return {
    ...base,
    character: createCharacter(charOverrides)
  };
}

function assertNoBadStrings(html: string, label: string) {
  assert.ok(!html.includes('NaN'), `${label} must not contain NaN`);
  assert.ok(!html.includes('undefined'), `${label} must not contain undefined`);
}

async function runTests() {
  const today = getTodayDateString();

  // 1. Brand-new user: zero XP attributes & 0/23 achievements
  {
    const fresh = createFreshState();
    const dossier = buildAttributesDossier(fresh, today);

    assert.equal(dossier.rankedAttributes.length, 10);
    assert.equal(dossier.trainedCount, 0);
    assert.equal(dossier.strongestAttribute, null);
    assert.equal(dossier.balance.statusLabel, 'Baseline');
    assert.equal(dossier.balance.evennessPercent, null);
    assert.ok(dossier.rankedAttributes.every((a) => a.isUntrained && a.untrainedHint.length > 10));

    const codex = buildAchievementsCodexSummary(fresh);
    assert.equal(codex.totalCount, 23);
    assert.equal(codex.unlockedCount, 0);
    assert.equal(codex.totalCoinsFromAchievements, 0);
    assert.equal(codex.rarestUnlocked, null);
    assert.ok(codex.nextUp !== null, 'New user should still see a featured Next Up achievement');
    assert.equal(codex.recentlyUnlocked.length, 0);

    const statsHtml = renderToStaticMarkup(
      React.createElement(StatsView, {
        character: fresh.character!,
        soundEnabled: false,
        state: fresh
      })
    );
    assertNoBadStrings(statsHtml, 'StatsView (fresh)');
    assert.ok(statsHtml.includes('Untrained'), 'Fresh StatsView should render Untrained states');
    assert.ok(statsHtml.includes('Select Attribute to Inspect'));

    const achHtml = renderToStaticMarkup(
      React.createElement(AchievementsView, {
        achievements: fresh.achievements,
        soundEnabled: false,
        state: fresh
      })
    );
    assertNoBadStrings(achHtml, 'AchievementsView (fresh)');
    assert.ok(achHtml.includes('0 ') && achHtml.includes('/ 23'));
    assert.ok(achHtml.includes('Next Up'));
    assert.ok(achHtml.includes('No achievements unlocked yet'));
  }

  // 2. Existing rich user data: Dossier ranking, sparklines, feeding sources, balance, zero NaN
  {
    let rich = createFreshState({
      level: 8,
      rank: 'Rank D',
      coins: 1200,
      lifetimeCoinsEarned: 2400,
      goals: [
        {
          id: 'g_study',
          text: 'Master Systems Architecture',
          category: 'Education',
          priority: 1,
          missionName: 'HSC GPA-5',
          status: 'active',
          isPrimary: true,
          createdAt: today,
          updatedAt: today
        }
      ],
      stats: {
        Strength: { level: 3, xp: 80, xpNeeded: 234 },
        Agility: { level: 2, xp: 40, xpNeeded: 187 },
        Endurance: { level: 1, xp: 0, xpNeeded: 150 },
        Intelligence: { level: 5, xp: 120, xpNeeded: 366 },
        Discipline: { level: 6, xp: 90, xpNeeded: 457 },
        Charisma: { level: 1, xp: 0, xpNeeded: 150 },
        Knowledge: { level: 3, xp: 30, xpNeeded: 234 },
        Faith: { level: 2, xp: 100, xpNeeded: 187 },
        Vitality: { level: 2, xp: 20, xpNeeded: 187 },
        Business: { level: 4, xp: 50, xpNeeded: 292 }
      }
    });

    rich = logFitness(rich, { weight: 72, pushups: 40, pullups: 10, squats: 30, runKm: 3, runMinutes: 18, calories: 250, bodyFat: 14, notes: 'Morning training' });
    rich = logLearning(rich, { type: 'course', title: 'Distributed Systems Ch.4', durationMinutes: 90, progressPercent: 60, notes: 'Consensus notes' });
    rich = logBusiness(rich, { projectName: 'Client Pipeline Sprint', deepWorkHours: 3, completedTasksCount: 2, clientsCount: 1, revenue: 0, income: 0 });
    rich = logFaith(rich, {
      prayers: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
      quranPages: 4,
      dhikrCount: 66,
      lastDhikrPhrase: 'SubhanAllah'
    });

    const focusSession: FocusSessionRecord = {
      id: 'focus_test_1',
      date: today,
      taskTitle: 'Deep Focus Architecture Drill',
      category: 'Academics',
      sessionType: 'deep',
      phase: 'focus',
      plannedMinutes: 50,
      actualFocusedSeconds: 3000,
      actualFocusedMinutes: 50,
      startedAt: `${today}T09:00:00.000Z`,
      endedAt: `${today}T09:50:00.000Z`,
      status: 'completed',
      xpAwarded: 55,
      coinsAwarded: 20
    };
    const appliedFocus = applyFocusSessionToAppState(rich, focusSession);
    rich = appliedFocus.newState;

    const dossier = buildAttributesDossier(rich, today);
    assert.equal(dossier.strongestAttribute?.key, 'Discipline', 'Discipline Lv.6 should be #1 strongest');
    assert.equal(dossier.trainedCount, 8);
    assert.equal(dossier.radarVertices.length, 10);
    assert.ok(dossier.summaryLine.includes('Discipline is your strongest foundation'));
    assert.ok(dossier.summaryLine.includes('Endurance') || dossier.summaryLine.includes('Charisma'));
    assert.ok(dossier.totalWeeklyXp > 0);
    assert.ok(dossier.byKey.Intelligence.feedingGoals.length === 1);
    assert.equal(dossier.byKey.Intelligence.feedingFocusSessionsCount, 1);
    assert.equal(dossier.byKey.Intelligence.feedingFocusMinutes, 50);
    assert.ok(dossier.byKey.Intelligence.recentActions.length >= 2);
    assert.ok(dossier.byKey.Intelligence.sparkline14d.length === 14);
    assert.ok(dossier.byKey.Intelligence.sparkline14d[13].xp > 0);
    assert.ok(dossier.balance.evennessPercent !== null && dossier.balance.evennessPercent >= 0 && dossier.balance.evennessPercent <= 100);

    // Focus achievement should track 1 / 3 after 1 session, then unlock after 3 sessions
    const focusFirstAfterOne = rich.achievements.find((a) => a.id === 'focus_first');
    assert.equal(focusFirstAfterOne?.progressCurrent, 1);
    assert.equal(focusFirstAfterOne?.unlocked, false);

    let afterThreeFocus = rich;
    for (let idx = 2; idx <= 3; idx++) {
      afterThreeFocus = applyFocusSessionToAppState(afterThreeFocus, {
        ...focusSession,
        id: `fs-${idx}`,
        startedAt: `${today}T${10 + idx}:00:00.000Z`,
        endedAt: `${today}T${10 + idx}:50:00.000Z`
      }).newState;
    }
    const focusFirstAfterThree = afterThreeFocus.achievements.find((a) => a.id === 'focus_first');
    assert.equal(focusFirstAfterThree?.progressCurrent, 3);
    assert.equal(focusFirstAfterThree?.unlocked, true);

    // Attribute Lv5 achievement should have unlocked
    const attrLv5 = rich.achievements.find((a) => a.id === 'attribute_lv5');
    assert.equal(attrLv5?.unlocked, true);

    const statsHtml = renderToStaticMarkup(
      React.createElement(StatsView, {
        character: rich.character!,
        soundEnabled: false,
        state: rich
      })
    );
    assertNoBadStrings(statsHtml, 'StatsView (rich)');
    assert.ok(statsHtml.includes('#1 Strongest Attribute'));
    assert.ok(statsHtml.includes('Suggested Focus'));
  }

  // 3. Bug fix (a): Monarch of Wealth tracks persistent LIFETIME coins earned; spending never lowers it
  {
    const state = createFreshState({
      coins: 1200,
      lifetimeCoinsEarned: undefined // simulate pre-fix legacy save
    });
    state.coinTransactions = [
      { id: 'tx1', timestamp: `${today}T08:00:00Z`, type: 'earn', amount: 3000, balanceAfter: 3000, source: 'Quests' },
      { id: 'tx2', timestamp: `${today}T09:00:00Z`, type: 'spend', amount: 2200, balanceAfter: 800, source: 'Theme Purchase' },
      { id: 'tx3', timestamp: `${today}T10:00:00Z`, type: 'earn', amount: 1400, balanceAfter: 2200, source: 'Boss' },
      { id: 'tx4', timestamp: `${today}T11:00:00Z`, type: 'spend', amount: 1000, balanceAfter: 1200, source: 'Frame Purchase' }
    ];

    const backfilled = computeBackfilledLifetimeCoinsEarned(state);
    assert.equal(backfilled, 4400, 'Lifetime coins must backfill to 4,400 (1,200 balance + 3,200 spent)');

    const evaluated = updateAchievements(state).newState;
    const wealthBeforeSpend = evaluated.achievements.find((a) => a.id === 'business_income')!;
    assert.equal(wealthBeforeSpend.progressCurrent, 4400);
    assert.equal(wealthBeforeSpend.unlocked, false);

    // Simulate spending 900 more coins in Vault (current coins drops to 300)
    const afterSpend: AppState = {
      ...evaluated,
      character: {
        ...evaluated.character!,
        coins: 300
      },
      coinTransactions: [
        { id: 'tx5', timestamp: `${today}T12:00:00Z`, type: 'spend', amount: 900, balanceAfter: 300, source: 'Supply Purchase' },
        ...(evaluated.coinTransactions || [])
      ]
    };

    const reEvaluated = updateAchievements(afterSpend).newState;
    const wealthAfterSpend = reEvaluated.achievements.find((a) => a.id === 'business_income')!;
    assert.equal(
      wealthAfterSpend.progressCurrent,
      4400,
      'Spending coins MUST NEVER reduce Monarch of Wealth progress'
    );

    // Now earn 700 more coins (lifetime -> 5100, balance -> 1000) -> must unlock Monarch of Wealth
    const afterEarn: AppState = {
      ...reEvaluated,
      character: {
        ...reEvaluated.character!,
        coins: 1000,
        lifetimeCoinsEarned: 5100
      }
    };
    const unlockedRes = updateAchievements(afterEarn, 'Completed high-impact execution').newState;
    const wealthUnlocked = unlockedRes.achievements.find((a) => a.id === 'business_income')!;
    assert.equal(wealthUnlocked.unlocked, true, 'Monarch of Wealth must unlock at 5,100 lifetime coins even with 1,000 current balance');
  }

  // 4. Bug fix (b): Clamp progress display (559 / 500 -> 500 / 500, 100%) while preserving raw 559
  {
    const rawState = createFreshState();
    rawState.achievements = normalizeAchievementsCatalog(rawState.achievements).map((a) =>
      a.id === 'study_500' ? { ...a, progressCurrent: 559, unlocked: false } : a
    );
    const studyAch = rawState.achievements.find((a) => a.id === 'study_500')!;
    const clamped = getClampedAchievementProgress(studyAch);
    assert.equal(clamped.rawCurrent, 559);
    assert.equal(clamped.displayCurrent, 500);
    assert.equal(clamped.goal, 500);
    assert.equal(clamped.percent, 100);
    assert.equal(clamped.remaining, 0);

    const achHtml = renderToStaticMarkup(
      React.createElement(AchievementsView, {
        achievements: rawState.achievements,
        soundEnabled: false,
        state: rawState
      })
    );
    assert.ok(achHtml.includes('500 / 500'), 'UI must display clamped 500 / 500');
    assert.ok(!achHtml.includes('559 / 500'), 'UI must never display unclamped 559 / 500');
    assertNoBadStrings(achHtml, 'AchievementsView (clamped)');

    const overviewCap = computeCapacityAndMilestones(rawState);
    assert.ok(
      overviewCap.nextMilestoneLabel?.includes('500/500'),
      'Overview nextMilestoneLabel must also clamp 559/500 to 500/500'
    );
  }

  // 5. Bug fix (c): Already-unlocked achievements NEVER re-lock & all 8 originals preserved
  {
    const legacyEight = ACHIEVEMENT_CATALOG.slice(0, 8).map((a) => ({
      ...a,
      unlocked: a.id === 'streak_7' || a.id === 'business_income',
      unlockedAt: a.id === 'streak_7' ? '2026-03-01' : undefined,
      progressCurrent: a.id === 'streak_7' ? 7 : a.id === 'business_income' ? 5000 : 0
    }));

    const hydratedMeta = hydrateAchievementsAndLifetimeCoins({
      character: createCharacter({ coins: 10, lifetimeCoinsEarned: 10 }),
      achievements: legacyEight
    });
    const hydrated: AppState = {
      ...createFreshState({ coins: 10, lifetimeCoinsEarned: hydratedMeta.lifetimeCoinsEarned }),
      achievements: hydratedMeta.achievements,
      pinnedAchievementIds: hydratedMeta.pinnedAchievementIds,
      revealedAchievementIds: hydratedMeta.revealedAchievementIds,
      streak: { currentStreak: 0, longestStreak: 0, weeklyStreak: 0, monthlyStreak: 0 }
    };

    assert.equal(hydrated.achievements.length, 23, 'Catalog should expand cleanly to 23');
    const reEval = updateAchievements(hydrated).newState;
    assert.equal(
      reEval.achievements.find((a) => a.id === 'streak_7')?.unlocked,
      true,
      'streak_7 must never re-lock when streak drops to 0'
    );
    assert.equal(
      reEval.achievements.find((a) => a.id === 'business_income')?.unlocked,
      true,
      'business_income must never re-lock when balance drops'
    );
    // Existing unlocked achievements must be seeded in revealedAchievementIds so they don't re-reveal on load
    assert.ok(hydrated.revealedAchievementIds?.includes('streak_7'));
    assert.ok(hydrated.revealedAchievementIds?.includes('business_income'));
  }

  // 6. Pin up to 3 unlocked achievements as Showcase; persist & render on Overview and Profile
  {
    const state = createFreshState();
    state.achievements = normalizeAchievementsCatalog(state.achievements).map((a) =>
      ['first_workout', 'streak_7', 'boss_defeat_1', 'study_500'].includes(a.id)
        ? { ...a, unlocked: true, unlockedAt: today, progressCurrent: a.progressGoal }
        : a
    );

    const sanitized = sanitizePinnedAchievementIds(
      ['first_workout', 'streak_30', 'streak_7', 'boss_defeat_1', 'study_500', 'first_workout'],
      state.achievements
    );
    assert.deepEqual(
      sanitized,
      ['first_workout', 'streak_7', 'boss_defeat_1'],
      'Must ignore locked streak_30, deduplicate, and enforce max 3 pinned'
    );
    assert.equal(sanitized.length, MAX_PINNED_ACHIEVEMENTS);

    state.pinnedAchievementIds = sanitized;
    const rawRoundTrip = JSON.parse(JSON.stringify(state));
    const roundTrippedMeta = hydrateAchievementsAndLifetimeCoins(rawRoundTrip);
    const roundTripped: AppState = {
      ...rawRoundTrip,
      achievements: roundTrippedMeta.achievements,
      pinnedAchievementIds: roundTrippedMeta.pinnedAchievementIds,
      revealedAchievementIds: roundTrippedMeta.revealedAchievementIds
    };
    assert.deepEqual(roundTripped.pinnedAchievementIds, sanitized);

    const pinnedObjs = sanitized
      .map((id) => roundTripped.achievements.find((a) => a.id === id)!)
      .filter(Boolean);

    const dashHtml = renderToStaticMarkup(
      React.createElement(Dashboard, {
        character: roundTripped.character!,
        quests: roundTripped.quests,
        streak: roundTripped.streak,
        achievements: roundTripped.achievements,
        inventory: roundTripped.inventory,
        missions: roundTripped.missions || [],
        onConsumeItem: () => {},
        onNavigate: () => {},
        soundEnabled: false,
        onUpdateState: () => {},
        onLogLearning: () => {},
        onLogBusiness: () => {},
        onLogFaith: () => {},
        onLogFitness: () => {},
        fullState: roundTripped,
        pinnedAchievements: pinnedObjs
      })
    );
    assertNoBadStrings(dashHtml, 'Dashboard with Showcase');
    assert.ok(dashHtml.includes('Pinned Showcase'));
    assert.ok(dashHtml.includes('First Awakening'));
    assert.ok(dashHtml.includes('Shadow Soldier'));

    const profileHtml = renderToStaticMarkup(
      React.createElement(EditSystemIdentityModal, {
        isOpen: true,
        onClose: () => {},
        character: roundTripped.character!,
        soundEnabled: false,
        pinnedAchievements: pinnedObjs
      })
    );
    assertNoBadStrings(profileHtml, 'EditSystemIdentityModal with Showcase');
    assert.ok(profileHtml.includes('Pinned Showcase'));
    assert.ok(profileHtml.includes('First Awakening'));
    assert.ok(profileHtml.includes('Iron Will'));
  }

  // 7. Quest completion + UNDO safety: undone/accidental quest must NOT count toward attributes or achievements
  {
    const state = createFreshState();
    // Seed 9 completed historical quests so the 10th quest triggers quests_completed_10
    const historicalQuests: Quest[] = Array.from({ length: 9 }).map((_, idx) => ({
      id: `q_done_${idx}`,
      text: `Completed discipline drill #${idx + 1}`,
      difficulty: 'easy',
      category: 'Discipline',
      completed: true,
      status: 'completed',
      date: today,
      xpReward: 20,
      coinReward: 10
    }));
    const tenthQuest: Quest = {
      id: 'q_accidental_10',
      text: 'Complete 45-minute deep focus routine',
      difficulty: 'medium',
      category: 'Charisma',
      completed: false,
      status: 'active',
      date: today,
      xpReward: 40,
      coinReward: 25
    };
    const cancelledQuest: Quest = {
      id: 'q_cancelled_1',
      text: 'Withdrawn goal quest',
      difficulty: 'hard',
      category: 'Endurance',
      completed: true,
      status: 'cancelled',
      date: today,
      xpReward: 70,
      coinReward: 35
    };
    state.quests = [...historicalQuests, tenthQuest, cancelledQuest];

    // Cancelled quest must NEVER count
    const preDossier = buildAttributesDossier(state, today);
    assert.equal(preDossier.byKey.Endurance.isUntrained, true);
    assert.equal(preDossier.byKey.Endurance.recentActions.length, 0);

    const txNow = Date.now();
    const completed = completeQuestTransaction(state, 'q_accidental_10', txNow);
    assert.equal(completed.success, true);
    assert.ok(completed.receipt);

    // After completion: Charisma trained & quests_completed_10 unlocked
    const midDossier = buildAttributesDossier(completed.newState, today);
    assert.equal(midDossier.byKey.Charisma.isUntrained, false);
    assert.equal(midDossier.byKey.Charisma.xp, 40);
    assert.equal(midDossier.byKey.Charisma.recentActions.length, 1);
    assert.equal(
      completed.newState.achievements.find((a) => a.id === 'quests_completed_10')?.unlocked,
      true
    );

    // Now UNDO within 10s
    const undone = undoQuestCompletionTransaction(completed.newState, completed.receipt!, txNow + 1500);
    assert.equal(undone.success, true);
    assert.equal(undone.revertedExactSnapshot, true);

    // After UNDO: Charisma must be back to Untrained (0 XP, 0 recent actions, 0 weekly XP) AND quests_completed_10 back to locked!
    const postDossier = buildAttributesDossier(undone.newState, today);
    assert.equal(postDossier.byKey.Charisma.isUntrained, true, 'Undone quest must not leave attribute trained');
    assert.equal(postDossier.byKey.Charisma.xp, 0);
    assert.equal(postDossier.byKey.Charisma.xpThisWeek, 0);
    assert.equal(postDossier.byKey.Charisma.recentActions.length, 0);
    assert.equal(
      undone.newState.achievements.find((a) => a.id === 'quests_completed_10')?.unlocked,
      false,
      'Achievement unlocked solely by an undone quest must be rolled back'
    );
    assert.equal(undone.newState.character?.lifetimeCoinsEarned, 0);
  }

  // 8. All 4 themes & AchievementUnlockReveal SSR verification
  {
    const themes: ThemeMode[] = ['dark-cyber', 'neon-blue', 'monarch-purple', 'white-standard'];
    for (const theme of themes) {
      const themed = createFreshState();
      themed.settings.themeMode = theme;
      const sHtml = renderToStaticMarkup(
        React.createElement(StatsView, { character: themed.character!, soundEnabled: false, state: themed })
      );
      const aHtml = renderToStaticMarkup(
        React.createElement(AchievementsView, { achievements: themed.achievements, soundEnabled: false, state: themed })
      );
      assertNoBadStrings(sHtml, `StatsView (${theme})`);
      assertNoBadStrings(aHtml, `AchievementsView (${theme})`);
    }

    const revealHtml = renderToStaticMarkup(
      React.createElement(AchievementUnlockReveal, {
        achievements: [
          {
            ...ACHIEVEMENT_CATALOG.find((a) => a.id === 'streak_30')!,
            unlocked: true,
            unlockedAt: today,
            unlockedByAction: 'Completed 30-day quest streak'
          }
        ],
        soundEnabled: false,
        onDismiss: () => {}
      })
    );
    assertNoBadStrings(revealHtml, 'AchievementUnlockReveal');
    assert.ok(revealHtml.includes('Infinite Fortitude'));
    assert.ok(revealHtml.includes('Legendary'));
    assert.ok(revealHtml.includes('Unbroken'));
  }

  console.log('✅ All Attributes Matrix & Achievements Codex tests passed!');
}

runTests().catch((err) => {
  console.error('❌ Attributes & Achievements test failed:', err);
  process.exit(1);
});
