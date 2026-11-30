import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { AppState, Character, ThemeMode } from '../types';
import {
  calculateStatXpNeeded,
  calculateXpNeeded,
  getInitialState,
  getTodayDateString
} from '../utils/state';
import { normalizeHydratedAppState } from '../App';
import { normalizePersonalJourney } from '../data/journeyData';
import {
  buildJourneyMoments,
  collectRealActiveDates,
  computeCapacityAndMilestones,
  computeJourneyEvidence,
  computeJourneyHeroContent,
  countUniqueCompletedMissions,
  getPrioritizedTodayCommitments
} from '../data/overviewJourneyData';
import { ThemeProvider } from '../context/ThemeContext';
import Dashboard from '../components/Dashboard';
import { DEFAULT_ARISE_AVATAR } from '../components/ProfileAvatar';
import { createDefaultFocusCommandData } from '../data/focusCommandData';

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
      setItem: (key: string, val: string) => {
        store.set(key, String(val));
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
      clear: () => {
        store.clear();
      }
    },
    configurable: true
  });
}

function makeCharacter(overrides: Partial<Character> = {}): Character {
  const level = overrides.level ?? 6;
  return {
    name: 'Amina',
    avatar: DEFAULT_ARISE_AVATAR,
    createdAt: '2026-01-10',
    level,
    rank: 'Rank E',
    xp: 240,
    xpNeeded: calculateXpNeeded(level),
    hp: 88,
    maxHp: 120,
    energy: 44,
    maxEnergy: 80,
    coins: 940,
    activeTitle: 'The Steadfast',
    titles: ['The Steadfast'],
    equippedFrame: 'frame_founder',
    unlockedFrames: ['frame_default', 'frame_founder'],
    unlockedThemes: ['dark-cyber', 'neon-blue', 'monarch-purple', 'white-standard'],
    goals: [
      {
        id: 'goal_primary',
        text: 'Publish my first systems engineering paper',
        category: 'Education',
        priority: 1,
        status: 'active',
        isPrimary: true,
        missionName: 'Research Mastery'
      },
      {
        id: 'goal_paused',
        text: 'Run a half marathon',
        category: 'Fitness',
        priority: 2,
        status: 'paused',
        isPrimary: false,
        missionName: 'Endurance'
      }
    ],
    stats: {
      Strength: { level: 3, xp: 40, xpNeeded: calculateStatXpNeeded(3) },
      Agility: { level: 2, xp: 20, xpNeeded: calculateStatXpNeeded(2) },
      Endurance: { level: 3, xp: 10, xpNeeded: calculateStatXpNeeded(3) },
      Intelligence: { level: 5, xp: 110, xpNeeded: calculateStatXpNeeded(5) },
      Discipline: { level: 4, xp: 85, xpNeeded: calculateStatXpNeeded(4) },
      Charisma: { level: 2, xp: 0, xpNeeded: calculateStatXpNeeded(2) },
      Knowledge: { level: 4, xp: 60, xpNeeded: calculateStatXpNeeded(4) },
      Faith: { level: 3, xp: 50, xpNeeded: calculateStatXpNeeded(3) },
      Vitality: { level: 2, xp: 15, xpNeeded: calculateStatXpNeeded(2) },
      Business: { level: 2, xp: 5, xpNeeded: calculateStatXpNeeded(2) }
    },
    ...overrides
  };
}

function makeBrandNewState(todayStr: string): AppState {
  const base = getInitialState();
  const character = makeCharacter({
    name: 'Nadia',
    createdAt: todayStr,
    level: 1,
    rank: 'Rank E',
    xp: 0,
    xpNeeded: calculateXpNeeded(1),
    coins: 0,
    equippedFrame: 'frame_default',
    unlockedFrames: ['frame_default'],
    goals: []
  });
  const state: AppState = {
    ...base,
    character,
    founderClaimed: false,
    quests: [],
    learningLogs: [],
    fitnessLogs: [],
    businessLogs: [],
    faithLogs: [],
    lifeHistoryArchive: {},
    xpHistory: {},
    streak: {
      currentStreak: 0,
      longestStreak: 0,
      lastActiveDate: '',
      weeklyStreak: 0,
      monthlyStreak: 0
    },
    focusCommand: createDefaultFocusCommandData(),
    achievements: base.achievements.map((a) => ({ ...a, unlocked: false, progressCurrent: 0 }))
  };
  state.personalJourney = normalizePersonalJourney(undefined, state);
  return state;
}

function makeRichUserState(todayStr: string): AppState {
  const base = getInitialState();
  const character = makeCharacter();
  const achievements = base.achievements.map((a, idx) => {
    if (idx === 0) {
      return { ...a, unlocked: true, progressCurrent: a.progressGoal };
    }
    if (idx === 1) {
      return {
        ...a,
        unlocked: false,
        progressCurrent: Math.max(1, Math.floor(a.progressGoal / 2))
      };
    }
    return { ...a, unlocked: false, progressCurrent: 0 };
  });

  const focusData = createDefaultFocusCommandData();
  focusData.sessions = [
    {
      id: 'fs_1',
      date: todayStr,
      taskTitle: 'Draft methodology section',
      category: 'Intelligence',
      sessionType: 'deep',
      phase: 'focus',
      plannedMinutes: 50,
      actualFocusedSeconds: 3000,
      actualFocusedMinutes: 50,
      startedAt: `${todayStr}T09:00:00.000Z`,
      endedAt: `${todayStr}T09:50:00.000Z`,
      status: 'completed',
      linkedQuestId: `q_${todayStr}_paper`,
      linkedGoalId: 'goal_primary',
      xpAwarded: 40,
      coinsAwarded: 20
    },
    {
      id: 'fs_2',
      date: '2026-02-15',
      taskTitle: 'Literature review synthesis',
      category: 'Intelligence',
      sessionType: 'deep',
      phase: 'focus',
      plannedMinutes: 90,
      actualFocusedSeconds: 5400,
      actualFocusedMinutes: 90,
      startedAt: '2026-02-15T14:00:00.000Z',
      endedAt: '2026-02-15T15:30:00.000Z',
      status: 'completed',
      linkedGoalId: 'goal_primary',
      xpAwarded: 65,
      coinsAwarded: 35
    }
  ];

  const state: AppState = {
    ...base,
    character,
    founderClaimed: true,
    achievements,
    focusCommand: focusData,
    inventory: [
      { id: 'potion_hp', name: 'Health Potion', description: 'Restores 35 HP', type: 'potion', quantity: 3, rarity: 'common', icon: 'HeartPulse', effectValue: 35 },
      { id: 'energy_drink', name: 'Energy Elixir', description: 'Restores 30 EP', type: 'energy', quantity: 2, rarity: 'common', icon: 'Zap', effectValue: 30 }
    ],
    quests: [
      {
        id: `q_${todayStr}_paper`,
        text: 'Draft two pages of methodology section (45m)',
        difficulty: 'hard',
        category: 'Intelligence',
        completed: false,
        date: todayStr,
        xpReward: 70,
        coinReward: 35,
        goalId: 'goal_primary',
        isPrimaryGoal: true,
        goalPrioritySnapshot: 1
      },
      {
        id: `q_${todayStr}_paused_goal_quest`,
        text: 'Run 8km tempo intervals',
        difficulty: 'medium',
        category: 'Endurance',
        completed: false,
        date: todayStr,
        xpReward: 40,
        coinReward: 20,
        goalId: 'goal_paused',
        goalPrioritySnapshot: 2
      },
      {
        id: `q_${todayStr}_done`,
        text: 'Review 15 annotated citations (30m)',
        difficulty: 'easy',
        category: 'Knowledge',
        completed: true,
        date: todayStr,
        xpReward: 25,
        coinReward: 12,
        goalId: 'goal_primary',
        isPrimaryGoal: true,
        goalPrioritySnapshot: 1
      }
    ],
    lifeHistoryArchive: {
      '2026-02-15': {
        date: '2026-02-15',
        completedQuests: [
          {
            id: 'q_2026-02-15_hist1',
            text: 'Outline thesis structure',
            difficulty: 'medium',
            category: 'Intelligence',
            xpReward: 45,
            coinReward: 20
          },
          // Duplicate of live completed quest ID to verify deduplication
          {
            id: `q_${todayStr}_done`,
            text: 'Review 15 annotated citations (30m)',
            difficulty: 'easy',
            category: 'Knowledge',
            xpReward: 25,
            coinReward: 12
          }
        ],
        xpEarned: 145,
        studyHours: 2.5,
        workout: null,
        prayerCompleted: null,
        missionProgress: [],
        achievementsUnlocked: []
      }
    },
    xpHistory: {
      '2026-02-15': 145,
      [todayStr]: 95
    },
    streak: {
      currentStreak: 4,
      longestStreak: 9,
      lastActiveDate: todayStr,
      weeklyStreak: 1,
      monthlyStreak: 0
    },
    personalJourney: {
      identity: {
        futureSelfTitle: 'A patient researcher who finishes what she starts',
        futureSelfVision: 'Contribute rigorous, lasting work while protecting deep focus and calm.',
        whyIStarted: 'I wanted daily proof that quiet consistency builds extraordinary results.',
        personalValues: ['Clarity', 'Patience', 'Rigor'],
        longTermAmbitions: [
          {
            id: 'amb_paper',
            title: 'Publish first systems engineering paper',
            whyItMatters: 'Establishes my independent voice in the field.',
            supportingHabits: ['Draft methodology daily'],
            status: 'active',
            createdAt: '2026-01-10'
          }
        ],
        updatedAt: todayStr
      },
      memories: [
        {
          id: 'mem_breakthrough',
          date: '2026-02-15',
          title: 'Untangled the core simulation bottleneck after 3 failed attempts',
          category: 'victory',
          content: 'Stepping back for a walk unlocked the invariant I had missed all week.',
          lessonLearned: 'Calm clarity beats brute force.',
          pinnedToLegacy: true,
          createdAt: '2026-02-15T18:00:00.000Z',
          updatedAt: '2026-02-15T18:00:00.000Z'
        }
      ],
      levelHistory: [
        {
          id: 'lvl_6_2026-02-15',
          levelReached: 6,
          previousLevel: 5,
          rank: 'Rank E',
          date: '2026-02-15',
          recordedAt: '2026-02-15T18:00:00.000Z',
          xpMilestone: 1200,
          isMajorMilestone: false,
          unlockedRewards: [],
          relevantAchievements: []
        }
      ],
      reflections: [],
      dayContexts: {},
      customAccomplishments: [],
      pausedMissionIds: [],
      dashboardPreferences: {
        visibleCategories: ['study', 'fitness', 'faith', 'discipline'],
        highlightedAchievementIds: [],
        showReflectionPrompt: true,
        dismissedReflectionDates: []
      }
    }
  };

  return state;
}

function renderDashboardWithTheme(state: AppState, theme: ThemeMode): string {
  return renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      { initialTheme: theme },
      React.createElement(Dashboard, {
        character: state.character!,
        quests: state.quests,
        streak: state.streak,
        achievements: state.achievements,
        inventory: state.inventory,
        missions: state.missions || [],
        onConsumeItem: () => {},
        onNavigate: () => {},
        soundEnabled: false,
        onUpdateState: () => {},
        onLogLearning: () => {},
        onLogBusiness: () => {},
        onLogFaith: () => {},
        onLogFitness: () => {},
        learningLogs: state.learningLogs,
        fullState: state,
        onToggleQuest: () => {},
        onUpdateJourney: () => {},
        onOpenJourneyTab: () => {}
      })
    )
  );
}

export async function runOverviewJourneyTests() {
  const todayStr = getTodayDateString();
  let passed = 0;

  const runTest = (name: string, fn: () => void) => {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  };

  console.log('\n[Overview Redesign — The Journey Experience Verification]');

  // 1. Blank/new user state: zero fabricated data, honest empty states
  runTest('New user receives honest hero copy, hidden focus hours, "Who are you building?" prompt, and warm empty Moments state', () => {
    const fresh = makeBrandNewState(todayStr);

    const hero = computeJourneyHeroContent(fresh, todayStr, 1);
    assert(hero.totalCompletedMissions === 0, 'Expected 0 completed missions on brand new account');
    assert(hero.focusHoursLabel === null, 'Unavailable focus hours must be hidden (null), never fabricated');
    assert(hero.founderLabel === null, 'Non-founder must not receive Founder badge');
    assert(
      hero.headline.includes('begins'),
      `Expected grounded starting headline for new user, got "${hero.headline}"`
    );

    const evidence = computeJourneyEvidence(fresh, todayStr, 7);
    assert(evidence.hasAnyHistory === false, 'Brand new user must report hasAnyHistory=false');
    assert(evidence.buckets.length === 7, 'Expected 7 buckets for 7-day view');
    assert(
      evidence.buckets.every((b) => !b.hasActivity && b.intensityPercent === 0),
      'No day in a brand new account may have fabricated activity or bar height'
    );

    const moments = buildJourneyMoments(fresh);
    assert(moments.length === 0, `Expected 0 fabricated moments for new user, got ${moments.length}`);

    const html = renderDashboardWithTheme(fresh, 'dark-cyber');
    assert(html.includes('Who are you building?'), 'Unconfigured Your Becoming must show onboarding prompt');
    assert(
      html.includes('Every meaningful journey starts somewhere. Your first milestone is waiting.'),
      'New user must see warm empty state in Moments That Matter'
    );
    assert(
      html.includes('Your progress record starts here.'),
      'New user must see honest empty state in Your Journey So Far'
    );
  });

  // 2. Existing user Journey Hero + deduplicated real data
  runTest('Journey Hero reflects real deduplicated missions, real verified focus time, Founder badge, Coins, and My Journey shortcut', () => {
    const rich = makeRichUserState(todayStr);

    const deduped = countUniqueCompletedMissions(rich);
    assert(deduped.total === 2, `Expected 2 unique completed missions after deduplication, got ${deduped.total}`);

    const activeDates = collectRealActiveDates(rich);
    assert(activeDates.size >= 2, `Expected >= 2 real active dates, got ${activeDates.size}`);

    const hero = computeJourneyHeroContent(rich, todayStr, 35);
    assert(hero.founderLabel === 'Founder · Cohort 001', 'Founder designation should be preserved');
    assert(hero.focusHoursLabel === '2.3h', `Expected 2.3h verified focus time (140m), got ${hero.focusHoursLabel}`);
    assert(hero.totalCompletedMissions === 2, 'Hero completed count must match deduplicated reality');

    const html = renderDashboardWithTheme(rich, 'dark-cyber');
    assert(html.includes('overview-journey-hero'), 'Journey Hero container must render');
    assert(html.includes('Founder · Cohort 001'), 'Founder badge must render in Journey Hero');
    assert(html.includes('940'), 'Coins balance must remain visible in Hero');
    assert(html.includes('My Journey'), 'My Journey shortcut must appear in Hero');
    assert(html.includes('2.3h'), 'Verified focus hours must appear when real sessions exist');
  });

  // 3. Your Becoming + Goal Management synchronization
  runTest('Your Becoming displays identity statement, values, Primary Goal, Edit Identity, and Manage Goals', () => {
    const rich = makeRichUserState(todayStr);
    const html = renderDashboardWithTheme(rich, 'dark-cyber');

    assert(html.includes('overview-your-becoming'), 'Your Becoming section must render');
    assert(html.includes('Your Becoming'), 'Your Becoming heading must appear');
    assert(html.includes('Personal Direction'), 'Personal Direction continuity label preserved');
    assert(html.includes('A patient researcher who finishes what she starts'), 'Identity statement must render');
    assert(html.includes('Clarity') && html.includes('Rigor'), 'Personal values must render');
    assert(html.includes('Publish my first systems engineering paper'), 'Primary Goal must render from source of truth');
    assert(html.includes('Edit Identity'), 'Edit Identity action must appear');
    assert(html.includes('Manage Goals'), 'Manage Goals action must appear');
  });

  // 4. Today's Commitments: single source of truth + accidental completion safety
  runTest('Today’s Commitments filters paused-goal quests and separates expandable row click from completion checkbox', () => {
    const rich = makeRichUserState(todayStr);
    const prioritized = getPrioritizedTodayCommitments(rich.quests, rich.character!, todayStr, 5);

    assert(prioritized.activeCount === 1, `Paused-goal quest must be excluded; expected 1 active quest, got ${prioritized.activeCount}`);
    assert(prioritized.completedCount === 1, 'Completed quest must remain visible');
    assert(prioritized.totalCount === 2, 'Total today count must reflect 1 active + 1 completed');

    const html = renderDashboardWithTheme(rich, 'dark-cyber');
    assert(html.includes('overview-todays-commitments'), 'Today’s Commitments section must render');
    assert(html.includes('Draft two pages of methodology section'), 'Active primary-goal commitment must appear');
    assert(!html.includes('Run 8km tempo intervals'), 'Paused-goal quest must NOT appear in Today’s Commitments');
    assert(html.includes('View All Commitments'), 'View All Commitments link must appear');
    assert(
      html.includes('aria-label="Mark &quot;Draft two pages of methodology section') &&
        html.includes('as completed"'),
      'Dedicated explicit completion checkbox button must exist separately from row expand button'
    );
    assert(
      html.includes('aria-expanded="false"'),
      'Row body must act as expandable details toggle rather than accidental completion trigger'
    );

    // Static guard: verify row container in TodaysCommitmentsSection does not call onToggleQuest
    const commitmentSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/overview/TodaysCommitmentsSection.tsx'),
      'utf8'
    );
    const toggleCalls = commitmentSrc.match(/onToggleQuest\(/g) || [];
    assert(
      toggleCalls.length === 1,
      `Expected exactly 1 onToggleQuest call (inside dedicated checkbox button), found ${toggleCalls.length}`
    );
  });

  // 5. Your Journey So Far: 7-day & 14-day real activity visualization + Analytics/Chronicle links
  runTest('Your Journey So Far builds real 7-day and 14-day buckets with zero fabricated quiet days', () => {
    const rich = makeRichUserState(todayStr);
    const ev7 = computeJourneyEvidence(rich, todayStr, 7);
    const ev14 = computeJourneyEvidence(rich, todayStr, 14);

    assert(ev7.buckets.length === 7, '7-day view must return 7 buckets');
    assert(ev14.buckets.length === 14, '14-day view must return 14 buckets');

    const todayBucket = ev7.buckets[ev7.buckets.length - 1];
    assert(todayBucket.isToday && todayBucket.hasActivity, 'Today bucket must reflect real recorded activity');
    assert(todayBucket.missionsCompleted === 1, 'Today bucket must count 1 completed mission');
    assert(todayBucket.focusMinutes === 50, `Expected 50 focus minutes today, got ${todayBucket.focusMinutes}`);

    const quietBuckets = ev7.buckets.filter((b) => !b.hasActivity);
    assert(quietBuckets.length >= 5, 'Days without records must stay genuinely quiet');
    assert(
      quietBuckets.every((b) => b.intensityPercent === 0 && b.xp === 0 && b.missionsCompleted === 0),
      'Quiet days must have zero fabricated XP, missions, or bar intensity'
    );

    const html = renderDashboardWithTheme(rich, 'dark-cyber');
    assert(html.includes('Your Journey So Far'), 'Your Journey So Far heading must render');
    assert(html.includes('Explore Analytics'), 'Analytics link must appear');
    assert(html.includes('Full Growth Chronicle'), 'Full Growth Chronicle link must appear');
  });

  // 6. Capacity & Growth + exact XP math + compact Recovery Supplies
  runTest('Capacity & Growth preserves exact XP/level economy and renders compact Recovery Supplies with real inventory', () => {
    const rich = makeRichUserState(todayStr);
    const expectedNeeded = calculateXpNeeded(rich.character!.level);
    const expectedRemaining = expectedNeeded - rich.character!.xp;
    const capacity = computeCapacityAndMilestones(rich);

    assert(capacity.xpNeeded === expectedNeeded, 'XP threshold must remain untouched');
    assert(capacity.xpRemaining === expectedRemaining, `Expected ${expectedRemaining} XP remaining, got ${capacity.xpRemaining}`);
    assert(
      capacity.nextLevelLabel.includes(`Lv. ${rich.character!.level + 1}`) &&
        capacity.nextLevelLabel.includes(expectedRemaining.toLocaleString()),
      `Next level indicator must show exact remaining XP, got "${capacity.nextLevelLabel}"`
    );
    assert(capacity.attributes.length === 10, 'All 10 attributes must remain intact');
    assert(capacity.topAttributes.length === 6, 'Top 6 attributes preview must be available');

    const html = renderDashboardWithTheme(rich, 'dark-cyber');
    assert(html.includes('overview-capacity-growth'), 'Capacity & Growth section must render');
    assert(html.includes('Recovery Supplies'), 'Compact Recovery Supplies must render');
    assert(html.includes('Restore HP'), 'Restore HP action must remain accessible');
    assert(html.includes('Recharge EP'), 'Recharge EP action must remain accessible');
    assert(html.includes('(3)') && html.includes('(2)'), 'Exact inventory quantities must be shown');
  });

  // 7. Moments That Matter: genuine milestones only, zero economy mutation
  runTest('Moments That Matter surfaces genuine historical milestones without mutating XP or coins', () => {
    const rich = makeRichUserState(todayStr);
    const coinsBefore = rich.character!.coins;
    const xpBefore = rich.character!.xp;

    const moments = buildJourneyMoments(rich);
    assert(moments.length >= 3, `Expected >= 3 genuine moments, got ${moments.length}`);
    assert(
      moments.some((m) => m.title.includes('Untangled the core simulation bottleneck')),
      'Saved meaningful memory must surface in Moments That Matter'
    );
    assert(
      moments.some((m) => m.title === 'First Completed Mission'),
      'First Completed Mission milestone must appear when missions have been completed'
    );
    assert(
      moments.some((m) => m.title.includes('9-Day Consistency Record')),
      'Genuine 9-day longest streak record must appear'
    );
    assert(rich.character!.coins === coinsBefore && rich.character!.xp === xpBefore, 'Moments computation must never award or alter rewards');

    const html = renderDashboardWithTheme(rich, 'dark-cyber');
    assert(html.includes('overview-moments-that-matter'), 'Moments That Matter section must render');
    assert(html.includes('All Achievements'), 'Achievements link must appear');
    assert(html.includes('Legacy Tree'), 'Legacy Tree link must appear');
  });

  // 8. Daily Pace modes (Focused, Rest Day, Difficult Day, Paused) without guilt
  runTest('Daily Pace adapts Hero messaging and shows empathetic Gentle Support on Difficult and Rest days', () => {
    const difficultState = makeRichUserState(todayStr);
    difficultState.personalJourney!.dayContexts[todayStr] = {
      date: todayStr,
      mode: 'difficult',
      updatedAt: new Date().toISOString()
    };

    const difficultHero = computeJourneyHeroContent(difficultState, todayStr, 35);
    assert(
      difficultHero.headline === 'Showing up on a hard day already counts.',
      `Unexpected difficult-day headline: ${difficultHero.headline}`
    );

    const difficultHtml = renderDashboardWithTheme(difficultState, 'dark-cyber');
    assert(difficultHtml.includes('Focused') && difficultHtml.includes('Rest Day') && difficultHtml.includes('Difficult Day') && difficultHtml.includes('Paused'), 'All 4 Daily Pace controls must render');
    assert(
      difficultHtml.includes('id="gentle-support-panel"') &&
        difficultHtml.includes('A hard day is not a setback to who you are becoming.'),
      'Difficult day must show gentle support panel'
    );

    const restState = makeRichUserState(todayStr);
    restState.personalJourney!.dayContexts[todayStr] = {
      date: todayStr,
      mode: 'rest',
      updatedAt: new Date().toISOString()
    };
    const restHero = computeJourneyHeroContent(restState, todayStr, 35);
    assert(restHero.headline === 'Rest is part of a lasting journey.', `Unexpected rest-day headline: ${restHero.headline}`);
  });

  // 9. All 4 ARISE themes + ARISE Core lock + mapped CSS class discipline
  runTest('Overview renders cleanly across all 4 ARISE themes and uses strictly mapped surface/border/text classes', () => {
    const rich = makeRichUserState(todayStr);
    const themes: ThemeMode[] = ['dark-cyber', 'neon-blue', 'monarch-purple', 'white-standard'];

    themes.forEach((theme) => {
      const html = renderDashboardWithTheme(rich, theme);
      assert(html.includes('overview-journey-hero'), `Hero missing in theme ${theme}`);
      assert(html.includes('overview-your-becoming'), `Your Becoming missing in theme ${theme}`);
      assert(html.includes('overview-journey-progress'), `Journey Progress missing in theme ${theme}`);
      assert(html.includes('overview-todays-commitments'), `Today's Commitments missing in theme ${theme}`);
      assert(html.includes('overview-capacity-growth'), `Capacity & Growth missing in theme ${theme}`);
      assert(html.includes('overview-moments-that-matter'), `Moments That Matter missing in theme ${theme}`);
    });

    // Verify zero unmapped opacity-suffixed dark hex backgrounds in overview files
    const overviewFiles = [
      'src/components/Dashboard.tsx',
      'src/components/overview/JourneyProgressSection.tsx',
      'src/components/overview/CapacityGrowthPanel.tsx',
      'src/components/overview/MomentsThatMatterSection.tsx',
      'src/components/overview/TodaysCommitmentsSection.tsx'
    ];
    overviewFiles.forEach((rel) => {
      const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      const unmappedBg = content.match(/bg-\[#(?:08080A|0B0B0E|121216|19191F)\]\/\d+/g);
      assert(
        !unmappedBg,
        `Found unmapped opacity-suffixed hex background in ${rel}: ${unmappedBg?.join(', ')}`
      );
    });
  });

  // 10. Desktop 12-column grid + intentional Mobile vertical journey flow
  runTest('Dashboard enforces responsive desktop 12-col layout and purposeful mobile section ordering', () => {
    const rich = makeRichUserState(todayStr);
    const html = renderDashboardWithTheme(rich, 'dark-cyber');

    assert(html.includes('lg:grid-cols-12'), 'Desktop 12-column balanced layout must be active');
    for (let i = 1; i <= 9; i++) {
      assert(html.includes(`order-${i}`), `Mobile flow ordering class order-${i} missing`);
      assert(html.includes(`lg:order-${i}`), `Desktop flow ordering class lg:order-${i} missing`);
    }
  });

  // 11. Refresh persistence round-trip via normalizeHydratedAppState
  runTest('Overview journey data, day contexts, goals, and progression survive JSON serialization and hydration', () => {
    const rich = makeRichUserState(todayStr);
    rich.personalJourney!.dayContexts[todayStr] = {
      date: todayStr,
      mode: 'rest',
      updatedAt: new Date().toISOString()
    };

    const roundTripped = normalizeHydratedAppState(JSON.parse(JSON.stringify(rich)));
    assert(roundTripped.character?.coins === 940, 'Coins must persist across refresh');
    assert(roundTripped.character?.level === 6, 'Level must persist across refresh');
    assert(roundTripped.founderClaimed === true, 'Founder status must persist across refresh');
    assert(
      roundTripped.personalJourney?.dayContexts?.[todayStr]?.mode === 'rest',
      'Daily Pace selection must persist across refresh'
    );
    assert(
      roundTripped.personalJourney?.identity.futureSelfTitle === 'A patient researcher who finishes what she starts',
      'Identity statement must persist across refresh'
    );
    assert(
      roundTripped.character?.goals.find((g) => g.id === 'goal_primary')?.isPrimary === true,
      'Primary Goal flag must persist across refresh'
    );
  });

  console.log(`\n✅ All ${passed} Overview Journey Experience checks passed.\n`);
}
