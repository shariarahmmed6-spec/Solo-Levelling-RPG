import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { AppState, Character, DailyReflection, ThemeMode } from '../types';
import {
  calculateStatXpNeeded,
  calculateXpNeeded,
  getInitialState,
  getTodayDateString
} from '../utils/state';
import { normalizeHydratedAppState } from '../App';
import { normalizePersonalJourney } from '../data/journeyData';
import {
  buildAchievementShowcase,
  buildGrowthPortrait,
  buildIdentityProgressBridge,
  buildVisualJourneyMap,
  computeLivingJourneyHero,
  REFLECTION_PROMPTS
} from '../data/livingJourneyData';
import { createDefaultFocusCommandData, shiftDateKey } from '../data/focusCommandData';
import { ThemeProvider } from '../context/ThemeContext';
import { MyJourneyView, JourneyDimensionTab } from '../components/journey/MyJourneyView';
import { DEFAULT_ARISE_AVATAR } from '../components/ProfileAvatar';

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
  const level = overrides.level ?? 11;
  return {
    name: 'Zayd',
    avatar: DEFAULT_ARISE_AVATAR,
    createdAt: '2026-01-05',
    level,
    rank: 'Rank D',
    xp: 310,
    xpNeeded: calculateXpNeeded(level),
    hp: 100,
    maxHp: 120,
    energy: 65,
    maxEnergy: 80,
    coins: 1420,
    activeTitle: 'The Steadfast',
    titles: ['The Steadfast'],
    equippedFrame: 'frame_default',
    unlockedFrames: ['frame_default'],
    unlockedThemes: ['dark-cyber', 'neon-blue', 'monarch-purple', 'white-standard'],
    goals: [
      {
        id: 'goal_primary_1',
        text: 'Complete my engineering capstone with distinction',
        category: 'Education',
        priority: 1,
        status: 'active',
        isPrimary: true,
        target: 'Defend thesis in May 2026',
        missionName: 'Capstone Mastery'
      },
      {
        id: 'goal_support_2',
        text: 'Train strength 4 times every week',
        category: 'Fitness',
        priority: 2,
        status: 'active',
        isPrimary: false,
        target: '100 workouts this year',
        missionName: 'Physical Resilience'
      }
    ],
    stats: {
      Strength: { level: 4, xp: 60, xpNeeded: calculateStatXpNeeded(4) },
      Agility: { level: 2, xp: 20, xpNeeded: calculateStatXpNeeded(2) },
      Endurance: { level: 3, xp: 30, xpNeeded: calculateStatXpNeeded(3) },
      Intelligence: { level: 6, xp: 140, xpNeeded: calculateStatXpNeeded(6) },
      Discipline: { level: 5, xp: 90, xpNeeded: calculateStatXpNeeded(5) },
      Charisma: { level: 2, xp: 10, xpNeeded: calculateStatXpNeeded(2) },
      Knowledge: { level: 5, xp: 80, xpNeeded: calculateStatXpNeeded(5) },
      Faith: { level: 4, xp: 40, xpNeeded: calculateStatXpNeeded(4) },
      Vitality: { level: 3, xp: 25, xpNeeded: calculateStatXpNeeded(3) },
      Business: { level: 3, xp: 50, xpNeeded: calculateStatXpNeeded(3) }
    },
    ...overrides
  };
}

function makeFreshUserState(todayStr: string): AppState {
  const base = getInitialState();
  const character = makeCharacter({
    name: 'Samira',
    createdAt: todayStr,
    level: 1,
    rank: 'Rank E',
    xp: 0,
    xpNeeded: calculateXpNeeded(1),
    coins: 0,
    goals: []
  });
  const state: AppState = {
    ...base,
    character,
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
    achievements: base.achievements.map((a) => ({
      ...a,
      unlocked: false,
      progressCurrent: 0
    }))
  };
  state.personalJourney = normalizePersonalJourney(undefined, state);
  return state;
}

function makeRichJourneyState(todayStr: string): AppState {
  const base = getInitialState();
  const character = makeCharacter();
  const achievements = base.achievements.map((a, idx) => {
    if (idx === 0) {
      return {
        ...a,
        unlocked: true,
        unlockedAt: '2026-01-12T10:00:00.000Z',
        progressCurrent: a.progressGoal,
        rewardTitle: 'First Dawn'
      };
    }
    if (idx === 1) {
      return {
        ...a,
        unlocked: true,
        unlockedAt: '2026-01-24T16:30:00.000Z',
        progressCurrent: a.progressGoal
      };
    }
    if (idx === 2) {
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
      id: 'fs_j1',
      date: '2026-01-18',
      taskTitle: 'Systems design blueprint',
      category: 'Learning',
      sessionType: 'deep',
      phase: 'focus',
      plannedMinutes: 60,
      actualFocusedSeconds: 3600,
      actualFocusedMinutes: 60,
      startedAt: '2026-01-18T08:00:00.000Z',
      endedAt: '2026-01-18T09:00:00.000Z',
      status: 'completed',
      linkedGoalId: 'goal_primary_1',
      xpAwarded: 50,
      coinsAwarded: 25
    },
    {
      id: 'fs_j2',
      date: todayStr,
      taskTitle: 'Prototype benchmark module',
      category: 'Business',
      sessionType: 'deep',
      phase: 'focus',
      plannedMinutes: 90,
      actualFocusedSeconds: 5400,
      actualFocusedMinutes: 90,
      startedAt: `${todayStr}T09:00:00.000Z`,
      endedAt: `${todayStr}T10:30:00.000Z`,
      status: 'completed',
      linkedGoalId: 'goal_primary_1',
      xpAwarded: 75,
      coinsAwarded: 35
    }
  ];

  const reflection: DailyReflection = {
    id: 'ref_living_1',
    date: '2026-02-02',
    title: 'Holding steady through exam pressure',
    promptUsed: 'What was difficult, but you did it anyway?',
    proudOf: 'Finished the circuit verification without rushing.',
    learned: 'Slowing down for ten minutes prevents two hours of debugging.',
    whatWasDifficult: 'Starting after only five hours of sleep.',
    whyStarted: 'To prove I can rely on my own discipline.',
    wantToRemember: 'Calm focus always outlasts panic.',
    wantToImprove: 'Protect my sleep window before deep technical days.',
    savedAt: '2026-02-02T22:00:00.000Z'
  };

  const state: AppState = {
    ...base,
    character,
    achievements,
    focusCommand: focusData,
    quests: [
      {
        id: 'q_2026-01-06_first',
        text: 'Study control systems for 2 hours',
        difficulty: 'medium',
        category: 'Intelligence',
        completed: true,
        date: '2026-01-06',
        xpReward: 45,
        coinReward: 20,
        goalId: 'goal_primary_1'
      },
      {
        id: `q_${todayStr}_today`,
        text: 'Review capstone benchmark figures',
        difficulty: 'medium',
        category: 'Knowledge',
        completed: true,
        date: todayStr,
        xpReward: 45,
        coinReward: 20,
        goalId: 'goal_primary_1'
      }
    ],
    learningLogs: [
      { id: 'll_1', date: '2026-01-08', type: 'book', title: 'Control Theory Primer', durationMinutes: 90, progressPercent: 100, notes: 'Solid foundation.' },
      { id: 'll_2', date: '2026-02-01', type: 'course', title: 'Embedded Architecture', durationMinutes: 150, progressPercent: 100, notes: 'Completed lab.' }
    ],
    fitnessLogs: [
      { date: '2026-01-09', pushups: 25, pullups: 4, squats: 40, runKm: 3, runMinutes: 20, calories: 260, weight: 71, bodyFat: 15, notes: 'Starting baseline.' },
      { date: '2026-02-03', pushups: 55, pullups: 11, squats: 80, runKm: 5, runMinutes: 27, calories: 480, weight: 70, bodyFat: 14, notes: 'Clear strength jump.' }
    ],
    xpHistory: {
      '2026-01-06': 90,
      '2026-01-12': 120,
      '2026-01-18': 135,
      '2026-02-01': 150,
      [shiftDateKey(todayStr, -1)]: 110,
      [todayStr]: 120
    },
    streak: {
      currentStreak: 5,
      longestStreak: 11,
      lastActiveDate: todayStr,
      weeklyStreak: 1,
      monthlyStreak: 0
    },
    personalJourney: {
      identity: {
        futureSelfTitle: 'A calm engineer who builds lasting work with integrity',
        futureSelfVision: 'Lead meaningful technical projects while staying present for family and faith.',
        whyIStarted: 'I wanted daily evidence that my actions match my word.',
        personalValues: ['Integrity', 'Craftsmanship', 'Steadiness'],
        longTermAmbitions: [
          {
            id: 'amb_capstone',
            title: 'Defend Engineering Capstone with Honors',
            whyItMatters: 'Marks the culmination of four years of effort.',
            supportingHabits: ['Deep work before noon'],
            status: 'active',
            createdAt: '2026-01-05'
          },
          {
            id: 'amb_first_prototype',
            title: 'Ship Working Hardware Prototype v1',
            whyItMatters: 'Turned theory into something tangible.',
            supportingHabits: ['Lab testing twice weekly'],
            status: 'completed',
            createdAt: '2026-01-05',
            completedAt: '2026-01-29'
          }
        ],
        updatedAt: todayStr
      },
      memories: [
        {
          id: 'mem_lab_win',
          date: '2026-01-29',
          title: 'First clean oscilloscope signal after two weeks of failure',
          category: 'victory',
          content: 'Nearly rewrote the whole board from scratch, then isolated a subtle grounding fault.',
          lessonLearned: 'Patient diagnosis beats starting over in frustration.',
          pinnedToLegacy: true,
          createdAt: '2026-01-29T19:00:00.000Z',
          updatedAt: '2026-01-29T19:00:00.000Z'
        }
      ],
      reflections: [reflection],
      dayContexts: {},
      customAccomplishments: [
        {
          id: 'acc_mentor',
          date: '2026-01-20',
          title: 'Mentored two first-year students on lab debugging',
          note: 'Shared what I wish I had known a year ago.',
          category: 'Personal',
          highlighted: true,
          createdAt: '2026-01-20T17:00:00.000Z'
        }
      ],
      levelHistory: [
        {
          id: 'lvl_10_2026-02-01',
          levelReached: 10,
          previousLevel: 9,
          date: '2026-02-01',
          recordedAt: '2026-02-01T20:00:00.000Z',
          xpMilestone: 2600,
          rank: 'Rank D',
          milestoneTitle: 'Established Consistency',
          isMajorMilestone: true,
          unlockedRewards: ['+250 Coins'],
          relevantAchievements: []
        }
      ],
      pausedMissionIds: [],
      dashboardPreferences: {
        visibleCategories: ['study', 'fitness', 'faith', 'discipline'],
        highlightedAchievementIds: [`ach_${achievements[0].id}`],
        showReflectionPrompt: true,
        dismissedReflectionDates: []
      }
    }
  };

  return state;
}

function renderJourneyWithTheme(
  state: AppState,
  tab: JourneyDimensionTab,
  theme: ThemeMode = 'dark-cyber'
): string {
  return renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      { initialTheme: theme },
      React.createElement(MyJourneyView, {
        state,
        onUpdateJourney: () => {},
        onNavigateTab: () => {},
        soundEnabled: false,
        initialTab: tab
      })
    )
  );
}

export async function runLivingJourneyTests() {
  const todayStr = getTodayDateString();
  let passed = 0;

  const runTest = (name: string, fn: () => void) => {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  };

  console.log('\n[My Journey 2.0 — The Living Journey Experience Verification]');

  // 1. Blank account honesty: zero fabricated milestones, honest starting states
  runTest('New user receives honest Chronicle Hero, empty historical map, and clear Growth starting states without fabrication', () => {
    const fresh = makeFreshUserState(todayStr);

    const hero = computeLivingJourneyHero(fresh, todayStr);
    assert(hero.journeyDay === 1, `Expected Day 1 on brand-new account, got Day ${hero.journeyDay}`);
    assert(hero.completedMissionsCount === 0, 'Expected 0 completed missions on blank account');
    assert(hero.unlockedAchievementsCount === 0, 'Expected 0 achievements on blank account');
    assert(hero.futureSelfTitle === null, 'Unconfigured identity must remain null');
    assert(
      hero.personalStatement.includes('things you choose to do repeatedly'),
      'Hero must use grounded personal statement'
    );

    const map = buildVisualJourneyMap(fresh, todayStr);
    assert(map.historicalCount === 0, `Brand-new account must have 0 fabricated historical nodes, got ${map.historicalCount}`);
    assert(map.nodes[0].kind === 'origin', 'First node must be Journey Origin');
    assert(map.nodes.some((n) => n.kind === 'present'), 'Present position anchor must exist');
    assert(map.futureCount >= 1, 'Future unachieved horizon must exist');

    const portrait = buildGrowthPortrait(fresh);
    assert(
      portrait.every((d) => !d.hasHistoricalData && d.progressRatio === 0),
      'Blank account must never fabricate growth percentages'
    );

    const html = renderJourneyWithTheme(fresh, 'grown', 'dark-cyber');
    assert(html.includes('Starting state — awaiting first record'), 'Unpopulated dimensions must show honest starting state');
  });

  // 2. Journey Hero displays personal statement, identity, progression indicator, and Preserve a Moment CTA
  runTest('Journey Hero renders Day X, chapter, personal statement, configured future-self statement, progression bar, and Preserve a Moment', () => {
    const rich = makeRichJourneyState(todayStr);
    const html = renderJourneyWithTheme(rich, 'built', 'dark-cyber');

    assert(html.includes('id="journey-hero"'), 'Journey Hero section must render');
    assert(html.includes('My Journey'), 'Hero title must render');
    assert(html.includes('Private to You'), 'Privacy indicator must remain present');
    assert(html.includes('Preserve a Moment'), 'Preserve a Moment primary action must render');
    assert(
      html.includes('A calm engineer who builds lasting work with integrity'),
      'Configured future-self statement must appear in Hero'
    );
    assert(html.includes('role="progressbar"'), 'Journey progression indicator must render');
    assert(html.includes('Your life is being shaped by the things you choose to do repeatedly.'), 'Contextual personal statement must appear');
  });

  // 3. Visual Journey Map uses genuine dates & records with visual distinction for Origin, Major, Progress, Present, Future
  runTest('Visual Journey Map chronologically links Origin, genuine past records, Present Position, and Future Horizon', () => {
    const rich = makeRichJourneyState(todayStr);
    const map = buildVisualJourneyMap(rich, todayStr);

    assert(map.nodes[0].kind === 'origin' && map.nodes[0].date === '2026-01-05', 'Origin node must use real character.createdAt');
    assert(map.historicalCount >= 5, `Expected >= 5 genuine historical milestones, got ${map.historicalCount}`);
    assert(
      map.nodes.some((n) => n.id === 'map_first_mission' && n.date === '2026-01-06'),
      'First completed mission must use exact earliest completion date'
    );
    assert(
      map.nodes.some((n) => n.id === 'map_streak_record' && n.title.includes('11-Day Consistency Milestone')),
      'Genuine 11-day streak milestone must appear on timeline'
    );
    assert(
      map.nodes.some((n) => n.title.includes('Ship Working Hardware Prototype v1')),
      'Completed ambition must appear on Visual Journey Map'
    );
    assert(
      map.nodes.some((n) => n.title.includes('First clean oscilloscope signal')),
      'Pinned personal memory must appear on Visual Journey Map'
    );

    const presentIdx = map.nodes.findIndex((n) => n.kind === 'present');
    assert(presentIdx > 1, 'Present node must follow past milestones');
    assert(
      map.nodes.slice(presentIdx + 1).every((n) => n.kind === 'future_horizon'),
      'All nodes after Present must be Future Horizon milestones'
    );

    const html = renderJourneyWithTheme(rich, 'built', 'dark-cyber');
    assert(html.includes('data-node-kind="origin"'), 'Origin marker must render');
    assert(html.includes('data-node-kind="major_milestone"'), 'Major milestone distinction must render');
    assert(html.includes('data-node-kind="present"'), 'Present anchor distinction must render');
    assert(html.includes('data-node-kind="future_horizon"'), 'Future horizon distinction must render');
  });

  // 4. Growth Portrait ("How I've Grown") preserves Level History & Focus Archive alongside real growth dimensions
  runTest('Growth Portrait displays real habit/attribute development, Level History, and Verified Deep Work', () => {
    const rich = makeRichJourneyState(todayStr);
    const portrait = buildGrowthPortrait(rich);

    assert(portrait.length === 7, `Expected 7 real ARISE growth dimensions, got ${portrait.length}`);
    const learning = portrait.find((d) => d.id === 'portrait_learning');
    const physical = portrait.find((d) => d.id === 'portrait_physical');
    const focus = portrait.find((d) => d.id === 'portrait_focus');
    assert(learning?.hasHistoricalData && learning.currentState.includes('4h'), 'Learning portrait must reflect 4h logged');
    assert(physical?.hasHistoricalData, 'Physical development portrait must reflect real fitness logs');
    assert(focus?.hasHistoricalData && focus.currentState.includes('2.5h'), 'Deep Focus portrait must reflect 2.5h real focus sessions');

    const html = renderJourneyWithTheme(rich, 'grown', 'dark-cyber');
    assert(html.includes('How I&#x27;ve Grown') || html.includes("How I've Grown"), 'How I’ve Grown heading must render');
    assert(html.includes('Level History'), 'Level History chronicle must remain intact');
    assert(html.includes('Verified Deep Work'), 'Verified Deep Work archive must remain intact');
    assert(html.includes('Hours Studying') && html.includes('Hours Building'), 'Focus breakdown must remain intact');
  });

  // 5. Moments Worth Remembering: Achievement Milestone Showcase + Highlighting + Preserved Memories
  runTest('Moments section renders distinct Achievement Showcase tiers, persisted Highlights, and Private Memories', () => {
    const rich = makeRichJourneyState(todayStr);
    const showcase = buildAchievementShowcase(rich);

    const highlightedItem = showcase.find((s) => s.highlighted);
    assert(Boolean(highlightedItem), 'Persisted highlighted achievement must be marked highlighted');
    assert(
      highlightedItem?.importance === 'signature',
      'Achievement with rewardTitle must classify as Signature Milestone'
    );

    const html = renderJourneyWithTheme(rich, 'moments', 'dark-cyber');
    assert(html.includes('Moments Worth Remembering'), 'Moments heading must render');
    assert(html.includes('Featured &amp; Signature Milestones'), 'Signature achievement showcase must render');
    assert(html.includes('Highlighted'), 'Highlighted achievement state must render');
    assert(html.includes('First clean oscilloscope signal'), 'Preserved private memory must render');
    assert(html.includes('Patient diagnosis beats starting over'), 'Lesson carried forward must render');
  });

  // 6. Personal Reflections experience: optional prompts, extended fields, and refresh persistence
  runTest('Reflections section renders optional prompts, saved reflection details, and persists edits across refresh', () => {
    const rich = makeRichJourneyState(todayStr);
    assert(REFLECTION_PROMPTS.length >= 4, 'Expected at least 4 optional reflection prompts');
    assert(
      REFLECTION_PROMPTS.some((p) => p.question.includes('past self would be proud of')),
      'Core prompt must be available'
    );

    const html = renderJourneyWithTheme(rich, 'reflections', 'dark-cyber');
    assert(html.includes('Personal Reflections'), 'Reflections heading must render');
    assert(html.includes('What is one thing you did today that your past self would be proud of?'), 'Optional prompt must render');
    assert(html.includes('Holding steady through exam pressure'), 'Saved reflection title must render');
    assert(html.includes('Calm focus always outlasts panic.'), 'Want-to-remember field must render');
    assert(html.includes('Protect my sleep window'), 'Want-to-improve field must render');

    // Persistence round-trip with updated reflection
    const edited = JSON.parse(JSON.stringify(rich)) as AppState;
    edited.personalJourney!.reflections[0].wantToRemember = 'Updated reminder after refresh.';
    const hydrated = normalizeHydratedAppState(JSON.parse(JSON.stringify(edited)));
    assert(
      hydrated.personalJourney?.reflections[0].wantToRemember === 'Updated reminder after refresh.',
      'Extended reflection fields must survive JSON serialization & hydration'
    );
    assert(
      hydrated.personalJourney?.dashboardPreferences.highlightedAchievementIds.includes(`ach_${rich.achievements[0].id}`),
      'Highlighted achievements must persist across refresh'
    );
  });

  // 7. Who I'm Becoming ("My Identity"): Manifesto, Values, Synchronized Goals, Progress Bridge
  runTest('My Identity renders future identity, values, synchronized Primary & Supporting goals, ambitions, and progress bridge', () => {
    const rich = makeRichJourneyState(todayStr);
    const bridge = buildIdentityProgressBridge(rich);
    assert(bridge.primaryGoalTitle === 'Complete my engineering capstone with distinction', 'Bridge must read primary goal from unified store');
    assert(bridge.activeGoalsCount === 2, 'Bridge must count active goals accurately');

    const html = renderJourneyWithTheme(rich, 'becoming', 'dark-cyber');
    assert(html.includes('A calm engineer who builds lasting work with integrity'), 'Identity statement must render');
    assert(html.includes('Integrity') && html.includes('Craftsmanship'), 'Personal values must render');
    assert(html.includes('Complete my engineering capstone with distinction'), 'Primary Goal must render');
    assert(html.includes('Train strength 4 times every week'), 'Supporting Goal must render');
    assert(html.includes('Manage Goals'), 'Manage Goals link must appear');
    assert(html.includes('Edit Identity'), 'Edit Identity control must appear');
    assert(html.includes('Evidence You Are Building Today'), 'Progress-to-identity bridge must render');
  });

  // 8. Reorganized 5-section navigation labels present
  runTest('Navigation exposes all 5 reorganized editorial sections', () => {
    const rich = makeRichJourneyState(todayStr);
    const html = renderJourneyWithTheme(rich, 'built', 'dark-cyber');
    assert(html.includes('The Journey'), 'The Journey tab must appear');
    assert(html.includes('My Growth'), 'My Growth tab must appear');
    assert(html.includes('Moments'), 'Moments tab must appear');
    assert(html.includes('Reflections'), 'Reflections tab must appear');
    assert(html.includes('My Identity'), 'My Identity tab must appear');
  });

  // 9. All 4 ARISE themes + zero unmapped opacity-suffixed hex backgrounds
  runTest('All 5 My Journey 2.0 sections render cleanly across all 4 ARISE themes with strictly mapped classes', () => {
    const rich = makeRichJourneyState(todayStr);
    const themes: ThemeMode[] = ['dark-cyber', 'neon-blue', 'monarch-purple', 'white-standard'];
    const tabs: JourneyDimensionTab[] = ['built', 'grown', 'moments', 'reflections', 'becoming'];

    themes.forEach((theme) => {
      tabs.forEach((tab) => {
        const html = renderJourneyWithTheme(rich, tab, theme);
        assert(html.includes('id="journey-hero"'), `Journey Hero missing on tab ${tab} / theme ${theme}`);
        assert(html.length > 1200, `Unexpectedly short render on tab ${tab} / theme ${theme}`);
      });
    });

    const journeyFiles = [
      'src/components/journey/MyJourneyView.tsx',
      'src/components/journey/JourneyHeroSection.tsx',
      'src/components/journey/VisualJourneyMapSection.tsx',
      'src/components/journey/GrowthPortraitSection.tsx',
      'src/components/journey/MomentsShowcaseSection.tsx',
      'src/components/journey/PersonalReflectionsSection.tsx',
      'src/components/journey/IdentityBecomingSection.tsx'
    ];
    journeyFiles.forEach((rel) => {
      const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      const unmappedBg = content.match(/bg-\[#(?:08080A|0B0B0E|121216|19191F)\]\/\d+/g);
      assert(
        !unmappedBg,
        `Found unmapped opacity-suffixed hex background in ${rel}: ${unmappedBg?.join(', ')}`
      );
      const thickLeftAccent = content.match(/border-l-[24]/g);
      assert(
        !thickLeftAccent,
        `Found prohibited thick left accent border in ${rel}: ${thickLeftAccent?.join(', ')}`
      );
    });
  });

  console.log(`\n✅ All ${passed} My Journey 2.0 Living Journey checks passed.\n`);
}
