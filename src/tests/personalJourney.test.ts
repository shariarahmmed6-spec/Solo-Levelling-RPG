import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AppState, Character } from '../types';
import { getInitialState } from '../utils/state';
import {
  buildAccomplishmentsTimeline,
  computeGrowthComparisons,
  deriveMissionPurpose,
  detectReturnAndDayContext,
  getNextMeaningfulStep,
  getTimeOfDayGreeting,
  normalizePersonalJourney
} from '../data/journeyData';
import { evaluateLegacyTree } from '../data/legacyTreeData';
import { normalizeHydratedAppState } from '../App';
import Dashboard from '../components/Dashboard';
import QuestsList, { parseQuestDisplay } from '../components/QuestsList';
import { MyJourneyView } from '../components/journey/MyJourneyView';
import { PersonalReflectionModal } from '../components/journey/PersonalReflectionModal';
import { LegacyTreeView } from '../components/legacy/LegacyTreeView';
import { DEFAULT_ARISE_AVATAR } from '../components/ProfileAvatar';

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function makeCharacter(overrides: Partial<Character> = {}): Character {
  return {
    name: 'Tariq',
    avatar: DEFAULT_ARISE_AVATAR,
    createdAt: '2026-01-10',
    level: 12,
    rank: 'Rank D',
    xp: 240,
    xpNeeded: 500,
    hp: 95,
    maxHp: 120,
    energy: 42,
    maxEnergy: 60,
    coins: 1250,
    activeTitle: 'The Practitioner',
    titles: ['The Practitioner'],
    equippedFrame: 'frame_default',
    unlockedFrames: ['frame_default', 'frame_emerald'],
    unlockedThemes: ['dark-cyber', 'neon-blue'],
    goals: [
      {
        id: 'goal_1',
        text: 'Master organic chemistry and earn top exam honors',
        category: 'Education',
        priority: 1,
        missionName: 'Academic Mastery'
      }
    ],
    stats: {
      Strength: { level: 3, xp: 10, xpNeeded: 150 },
      Agility: { level: 2, xp: 0, xpNeeded: 100 },
      Endurance: { level: 2, xp: 0, xpNeeded: 100 },
      Intelligence: { level: 5, xp: 40, xpNeeded: 250 },
      Discipline: { level: 4, xp: 20, xpNeeded: 200 },
      Charisma: { level: 1, xp: 0, xpNeeded: 50 },
      Knowledge: { level: 4, xp: 0, xpNeeded: 200 },
      Faith: { level: 3, xp: 0, xpNeeded: 150 },
      Vitality: { level: 2, xp: 0, xpNeeded: 100 },
      Business: { level: 2, xp: 0, xpNeeded: 100 }
    },
    ...overrides
  };
}

function makeRichState(todayStr: string): AppState {
  const base = getInitialState();
  const character = makeCharacter();
  const state: AppState = {
    ...base,
    character,
    quests: [
      {
        id: `q_${todayStr}_hsc_block`,
        text: '🎓 Study for 3 Hours',
        difficulty: 'medium',
        category: 'Intelligence',
        completed: false,
        date: todayStr,
        xpReward: 45,
        coinReward: 60,
        missionId: 'hsc'
      },
      {
        id: `q_${todayStr}_gym`,
        text: '💪 Complete 30 minutes of strength training',
        difficulty: 'easy',
        category: 'Strength',
        completed: true,
        date: todayStr,
        xpReward: 20,
        coinReward: 25,
        missionId: 'fitness'
      }
    ],
    learningLogs: [
      { id: 'l1', date: '2026-01-12', type: 'course', title: 'Mechanics Basics', durationMinutes: 60, progressPercent: 100, notes: 'Completed kinematics chapter.' },
      { id: 'l2', date: '2026-02-04', type: 'book', title: 'Organic Synthesis', durationMinutes: 180, progressPercent: 100, notes: 'Practiced reaction mechanisms.' }
    ],
    fitnessLogs: [
      { date: '2026-01-15', pushups: 20, pullups: 3, squats: 30, runKm: 2, runMinutes: 14, calories: 220, weight: 70, bodyFat: 16, notes: 'Baseline session.' },
      { date: '2026-02-10', pushups: 55, pullups: 10, squats: 80, runKm: 5, runMinutes: 28, calories: 480, weight: 69, bodyFat: 15, notes: 'Strong progressive overload.' }
    ],
    faithLogs: [
      {
        date: '2026-02-01',
        prayers: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
        quranPages: 4,
        dhikrCount: 100,
        lastDhikrPhrase: 'SubhanAllah'
      }
    ],
    streak: {
      currentStreak: 0,
      longestStreak: 14,
      lastActiveDate: '2026-02-10',
      weeklyStreak: 0,
      monthlyStreak: 1
    },
    xpHistory: {
      '2026-01-12': 80,
      '2026-01-15': 110,
      '2026-02-01': 130,
      '2026-02-04': 150,
      '2026-02-10': 95
    },
    personalJourney: {
      identity: {
        futureSelfTitle: 'A disciplined engineer who keeps quiet promises',
        futureSelfVision: 'Build deep mastery in science and craftsmanship while staying grounded in family and faith.',
        whyIStarted: 'I wanted proof I could trust my own word even on ordinary days.',
        personalValues: ['Integrity', 'Patience', 'Craftsmanship'],
        longTermAmbitions: [
          {
            id: 'amb_chem',
            title: 'Master Organic Chemistry',
            whyItMatters: 'Opens doors to university scholarship and builds real intellectual confidence.',
            supportingHabits: ['Study for 3 Hours'],
            status: 'active',
            createdAt: '2026-01-10'
          },
          {
            id: 'amb_5k',
            title: 'Run a continuous 5km without stopping',
            whyItMatters: 'Proved to myself that consistency beats talent.',
            supportingHabits: ['Strength training'],
            status: 'completed',
            createdAt: '2026-01-10',
            completedAt: '2026-02-10'
          }
        ],
        updatedAt: '2026-02-10'
      },
      memories: [
        {
          id: 'mem_1',
          date: '2026-02-04',
          title: 'Finished my hardest physics chapter after almost quitting',
          category: 'perseverance',
          content: 'I felt exhausted at 9 PM and almost closed the book, then decided to solve just two problems. That turned into two hours of genuine clarity.',
          lessonLearned: 'Starting tiny breaks the paralysis on heavy days.',
          pinnedToLegacy: true,
          createdAt: '2026-02-04T21:30:00.000Z',
          updatedAt: '2026-02-04T21:30:00.000Z'
        }
      ],
      reflections: [
        {
          id: 'ref_1',
          date: '2026-02-10',
          gratefulFor: 'Quiet evening focus and supportive family.',
          proudOf: 'Completed my 5km run even when it rained.',
          learned: 'Pacing matters more than sprinting.',
          savedAt: '2026-02-10T22:00:00.000Z'
        }
      ],
      dayContexts: {},
      customAccomplishments: [
        {
          id: 'acc_1',
          date: '2026-02-08',
          title: 'Helped younger brother prepare for his math test',
          note: 'Spent an evening explaining algebra patiently until it clicked.',
          category: 'Family',
          highlighted: true,
          createdAt: '2026-02-08T19:00:00.000Z'
        }
      ],
      pausedMissionIds: ['creator'],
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

export async function runPersonalJourneyTests() {
  const todayStr = '2026-02-18';
  let passed = 0;

  const runTest = (name: string, fn: () => void) => {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  };

  console.log('\n[Personal Journey & Emotional Connection Verification]');

  // 1. Honest empty-state integrity (zero fabricated data)
  runTest('Empty user state produces zero fabricated accomplishments or growth metrics', () => {
    const empty = getInitialState();
    empty.character = makeCharacter({ goals: [] });
    empty.personalJourney = normalizePersonalJourney(undefined, empty);

    const timeline = buildAccomplishmentsTimeline(empty);
    assert(timeline.length === 0, `Expected 0 accomplishments on blank account, got ${timeline.length}`);

    const growth = computeGrowthComparisons(empty);
    const withData = growth.filter((g) => g.hasData);
    assert(withData.length === 0, `Expected 0 populated growth cards on blank account, got ${withData.length}`);
  });

  // 2. Real accomplishments timeline distinguishes personal vs recorded
  runTest('Accomplishments timeline aggregates real records, completed ambitions, and custom entries honestly', () => {
    const state = makeRichState(todayStr);
    const timeline = buildAccomplishmentsTimeline(state);
    assert(timeline.length >= 4, `Expected >= 4 real entries, got ${timeline.length}`);

    const customEntry = timeline.find((e) => e.id === 'custom_acc_1');
    assert(Boolean(customEntry), 'Custom accomplishment should be present');
    assert(customEntry?.source === 'personal', 'Custom accomplishment must be marked personal');
    assert(customEntry?.highlighted === true, 'Highlighted accomplishment should remain pinned');

    const completedAmb = timeline.find((e) => e.id === 'ambition_amb_5k');
    assert(Boolean(completedAmb), 'Completed ambition should appear in What I Have Built');

    const studyFirst = timeline.find((e) => e.sourceLabel === 'Learning Record');
    assert(Boolean(studyFirst) && studyFirst?.source === 'recorded', 'Real learning log must be marked recorded');
  });

  // 3. Honest growth comparisons from real logs
  runTest('Growth comparisons reflect exact starting point vs current state from real logs', () => {
    const state = makeRichState(todayStr);
    const growth = computeGrowthComparisons(state);

    const study = growth.find((g) => g.id === 'study');
    assert(study && study.hasData, 'Study growth should report hasData=true');
    assert(study?.currentLabel.includes('4h across 2 sessions'), `Expected 4h across 2 sessions in currentLabel, got: ${study?.currentLabel}`);

    const fitness = growth.find((g) => g.id === 'fitness');
    assert(fitness && fitness.hasData, 'Fitness growth should report hasData=true');
    assert(fitness?.currentLabel.includes('75 reps'), `Expected 75 total reps in currentLabel, got: ${fitness?.currentLabel}`);

    const business = growth.find((g) => g.id === 'business');
    assert(business && !business.hasData, 'Unlogged business category must honestly report hasData=false');
  });

  // 4. Returning after absence & difficult/rest day handling without guilt
  runTest('Returning after absence triggers gentle support and preserves full builtProof history', () => {
    const state = makeRichState(todayStr);
    const pace = detectReturnAndDayContext(state, todayStr);

    assert(pace.daysSinceLastActive === 8, `Expected 8 days since last active (2026-02-10 to 2026-02-18), got ${pace.daysSinceLastActive}`);
    assert(pace.isReturningAfterAbsence === true, 'Expected isReturningAfterAbsence=true');
    assert(pace.needsGentleSupport === true, 'Expected needsGentleSupport=true');
    assert(pace.builtProof.activeDays === 5, `Expected 5 active days preserved, got ${pace.builtProof.activeDays}`);
    assert(pace.builtProof.longestStreak === 14, 'Peak streak must never be erased');
    assert(pace.builtProof.memoriesSaved === 1, 'Saved memories must be counted in builtProof');

    // Difficult day next meaningful step recommends manageable action
    state.personalJourney!.dayContexts[todayStr] = { date: todayStr, mode: 'difficult', updatedAt: new Date().toISOString() };
    const step = getNextMeaningfulStep(state, todayStr);
    assert(step.actionType === 'toggle_quest', 'Difficult day with pending quest should offer one manageable step');

    // Rest day recommends optional reflection rather than pushing unfinished tasks
    state.personalJourney!.dayContexts[todayStr] = { date: todayStr, mode: 'rest', updatedAt: new Date().toISOString() };
    const restStep = getNextMeaningfulStep(state, todayStr);
    assert(restStep.actionType === 'open_reflection', 'Rest day should gently suggest optional reflection');
  });

  // 5. Purpose-connected mission derivation
  runTest('Daily commitments connect to real user goals, ambitions, and active mission tracks', () => {
    const state = makeRichState(todayStr);
    const studyQuest = state.quests[0];
    const purpose = deriveMissionPurpose(studyQuest, state);

    assert(
      purpose.direction === 'Master Organic Chemistry',
      `Expected matched ambition direction, got "${purpose.direction}"`
    );
    assert(
      purpose.whyItMatters.includes('university scholarship'),
      `Expected real whyItMatters from ambition, got "${purpose.whyItMatters}"`
    );
    assert(
      !purpose.commitment.includes('🎓'),
      'Leading emoji should be cleanly stripped from commitment label'
    );
  });

  // 6. Legacy Tree integration with real personal memories & completed ambitions
  runTest('Legacy Tree integrates real personal memories, completed ambitions, and custom accomplishments into leaf growth', () => {
    const stateWithoutJourney = makeRichState(todayStr);
    stateWithoutJourney.personalJourney = undefined;
    const baseEval = evaluateLegacyTree(stateWithoutJourney);

    const stateWithJourney = makeRichState(todayStr);
    const richEval = evaluateLegacyTree(stateWithJourney);

    // 1 memory (+15) + 1 completed ambition (+20) + 1 custom accomplishment (+10) = +45 leaves
    const diff = richEval.updatedTree.totalLeaves - baseEval.updatedTree.totalLeaves;
    assert(diff === 45, `Expected +45 leaves from 1 memory, 1 completed ambition, and 1 custom accomplishment; got +${diff}`);
  });

  // 7. Backward-compatible migration via normalizeHydratedAppState preserves all existing ARISE data
  runTest('normalizeHydratedAppState migrates legacy accounts safely without losing coins, frames, XP, or themes', () => {
    const legacyRaw = {
      character: makeCharacter({ coins: 4321, level: 22, equippedFrame: 'frame_emerald', unlockedFrames: ['frame_default', 'frame_emerald'] }),
      quests: [],
      achievements: getInitialState().achievements,
      inventory: getInitialState().inventory,
      fitnessLogs: [],
      learningLogs: [],
      businessLogs: [],
      faithLogs: [],
      streak: { currentStreak: 5, longestStreak: 19, weeklyStreak: 1, monthlyStreak: 0 },
      xpHistory: { '2026-02-17': 120 },
      settings: { pinLock: '', soundEnabled: false, vibrationEnabled: true, notificationsEnabled: true, themeMode: 'neon-blue' }
    };

    const hydrated = normalizeHydratedAppState(legacyRaw);
    assert(hydrated.character?.coins === 4321, 'Coins must be preserved');
    assert(hydrated.character?.level === 22, 'Level must be preserved');
    assert(hydrated.settings.themeMode === 'neon-blue', 'Active theme preset must be preserved');
    assert(Boolean(hydrated.personalJourney), 'personalJourney must be initialized automatically');
    assert(
      hydrated.personalJourney!.identity.longTermAmbitions.length === 1,
      'Existing character goals should seed initial personal ambitions cleanly'
    );
  });

  // 8. Time-of-day greeting helper
  runTest('Time-of-day greeting adapts accurately without cheesy clichés', () => {
    assert(getTimeOfDayGreeting('Tariq', new Date('2026-02-18T08:00:00')) === 'Good morning, Tariq.', 'Morning greeting mismatch');
    assert(getTimeOfDayGreeting('Tariq', new Date('2026-02-18T14:00:00')) === 'Good afternoon, Tariq.', 'Afternoon greeting mismatch');
    assert(getTimeOfDayGreeting('Tariq', new Date('2026-02-18T20:30:00')) === 'Good evening, Tariq.', 'Evening greeting mismatch');
  });

  // 9. SSR render verification for Dashboard, MyJourneyView (all 4 tabs), QuestsList, PersonalReflectionModal, LegacyTreeView
  runTest('Dashboard renders personal hierarchy, gentle welcome-back support, and zero alarmist guilt copy', () => {
    const state = makeRichState(todayStr);
    const html = renderToStaticMarkup(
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
    );

    assert(html.includes('Personal Direction'), 'Dashboard must render Personal Direction');
    assert(html.includes('Next Meaningful Step'), 'Dashboard must render Next Meaningful Step');
    assert(html.includes('Today&#x27;s Commitments') || html.includes("Today's Commitments"), 'Dashboard must render Today’s Commitments');
    assert(html.includes('Journey Progress'), 'Dashboard must render Journey Progress');
    assert(html.includes('Optional Daily Reflection'), 'Dashboard must render Optional Daily Reflection');
    assert(html.includes('Everything you have built is still here.'), 'Returning user must see gentle welcome-back affirmation');
    assert(!html.includes('Burnout Risk'), 'Dashboard must not contain harsh Burnout Risk warning');
    assert(!html.includes('Academic Deficit'), 'Dashboard must not contain harsh Academic Deficit warning');
  });

  runTest('MyJourneyView renders all 4 connected dimensions cleanly in ARISE brutalist aesthetic', () => {
    const state = makeRichState(todayStr);
    const tabs: Array<'built' | 'grown' | 'moments' | 'becoming'> = ['built', 'grown', 'moments', 'becoming'];

    tabs.forEach((tab) => {
      const html = renderToStaticMarkup(
        React.createElement(MyJourneyView, {
          state,
          onUpdateJourney: () => {},
          onNavigateTab: () => {},
          soundEnabled: false,
          initialTab: tab
        })
      );
      assert(html.includes('My Journey'), `My Journey header missing on tab ${tab}`);
      assert(html.includes('Private to You'), `Privacy notice missing on tab ${tab}`);
    });

    const becomingHtml = renderToStaticMarkup(
      React.createElement(MyJourneyView, {
        state,
        onUpdateJourney: () => {},
        onNavigateTab: () => {},
        soundEnabled: false,
        initialTab: 'becoming'
      })
    );
    assert(becomingHtml.includes('A disciplined engineer who keeps quiet promises'), 'Future identity should render on Who I am Becoming tab');
    assert(becomingHtml.includes('Master Organic Chemistry'), 'Active ambition should render on Who I am Becoming tab');
  });

  runTest('QuestsList renders compact mission cards without repetitive labels and reveals goal connection on expand', () => {
    const state = makeRichState(todayStr);
    state.questPlanner = { ...state.questPlanner!, procrastinationModeActive: true };
    const firstQuest = state.quests[0];

    // 1. Verify mission parser extracts clean number, title, duration, and description
    const parsedStudy = parseQuestDisplay(firstQuest, 0);
    assert(parsedStudy.missionNumber === '01', `Expected missionNumber 01, got ${parsedStudy.missionNumber}`);
    assert(parsedStudy.title === 'Study for 3 Hours', `Expected clean title, got "${parsedStudy.title}"`);
    assert(parsedStudy.estimatedDuration === '3h', `Expected duration 3h, got "${parsedStudy.estimatedDuration}"`);

    const parsedSalah = parseQuestDisplay(
      {
        id: `q_${todayStr}_salah`,
        text: '🕋 PRAY ALL 5 OBLIGATORY SALAH ON TIME: Pray Fajr, Dhuhr, Asr, Maghrib, & Isha with focus',
        difficulty: 'hard',
        category: 'Faith',
        completed: false,
        date: todayStr,
        xpReward: 50,
        coinReward: 50
      },
      1
    );
    assert(parsedSalah.missionNumber === '02', 'Expected missionNumber 02');
    assert(parsedSalah.title === 'Pray All 5 Obligatory Salah on Time', `Expected clean Title Case, got "${parsedSalah.title}"`);
    assert(parsedSalah.estimatedDuration === '5 windows', `Expected 5 windows duration, got "${parsedSalah.estimatedDuration}"`);

    // 2. Collapsed default state: compact, zero repetitive labels, details hidden
    const collapsedHtml = renderToStaticMarkup(
      React.createElement(QuestsList, {
        quests: state.quests,
        bossBattle: state.bossBattle,
        character: state.character!,
        onToggleQuest: () => {},
        onAddQuest: () => {},
        onRollQuests: () => {},
        soundEnabled: false,
        questPlanner: state.questPlanner,
        onUpdateQuestPlanner: () => {},
        fullState: state,
        onUpdateJourney: () => {},
        initialSectionTab: 'quests'
      })
    );

    assert(collapsedHtml.includes('Daily Missions'), 'QuestsList must render Daily Missions header');
    assert(collapsedHtml.includes('01'), 'Collapsed card must show mission number');
    assert(collapsedHtml.includes('Study for 3 Hours'), 'Collapsed card must show mission title');
    assert(collapsedHtml.includes('+45 XP'), 'Collapsed card must show compact XP reward');
    assert(collapsedHtml.includes('+60 CR'), 'Collapsed card must show compact Coin reward');
    assert(collapsedHtml.includes('3h'), 'Collapsed card must show estimated duration');
    assert(collapsedHtml.includes('aria-expanded="false"'), 'Mission details must be collapsed by default');
    assert(!collapsedHtml.includes(`id="quest-details-${firstQuest.id}"`), 'Expandable drawer must not render while collapsed');
    assert(!collapsedHtml.includes('Your Direction:'), 'Repetitive "Your Direction:" label must not appear on cards');
    assert(!collapsedHtml.includes("Today's Commitment:") && !collapsedHtml.includes('Today&#x27;s Commitment:'), 'Repetitive "Today\'s Commitment:" label must not appear on cards');
    assert(!collapsedHtml.includes('Why It Matters:'), 'Repetitive "Why It Matters:" label must not appear on cards');
    assert(collapsedHtml.includes('Simplified Focus Mode'), 'QuestsList must keep calm Simplified Focus Mode label');
    assert(!collapsedHtml.includes('Routine Intervention Active'), 'Harsh Routine Intervention Active copy must remain removed');
    assert(
      collapsedHtml.includes('env(safe-area-inset-bottom,0px)') && collapsedHtml.includes('--mobile-nav-height'),
      'Quests scroll container must include responsive bottom padding for mobile nav height and safe-area inset'
    );
    assert(collapsedHtml.includes('id="quests-list-end"'), 'QuestsList must render subtle visual ending after the final mission');
    assert(collapsedHtml.includes('End of daily missions'), 'Subtle visual ending must show calm mission-list end label');

    // 3. Expanded state: progressive disclosure reveals goal connection, why it matters, and track progress
    const expandedHtml = renderToStaticMarkup(
      React.createElement(QuestsList, {
        quests: state.quests,
        bossBattle: state.bossBattle,
        character: state.character!,
        onToggleQuest: () => {},
        onAddQuest: () => {},
        onRollQuests: () => {},
        soundEnabled: false,
        questPlanner: state.questPlanner,
        onUpdateQuestPlanner: () => {},
        fullState: state,
        onUpdateJourney: () => {},
        initialSectionTab: 'quests',
        initialExpandedIds: [firstQuest.id]
      })
    );

    assert(expandedHtml.includes(`quest-details-${firstQuest.id}`), 'Expandable details drawer must render when expanded');
    assert(expandedHtml.includes('Goal Connection'), 'Expanded drawer must show Goal Connection section');
    assert(expandedHtml.includes('Master Organic Chemistry'), 'Expanded drawer must preserve real ambition connection');
    assert(expandedHtml.includes('university scholarship'), 'Expanded drawer must preserve real why-it-matters explanation');
    assert(expandedHtml.includes('Mark Complete'), 'Expanded drawer must include Mark Complete quick action');
  });

  runTest('PersonalReflectionModal renders lightweight optional prompts with zero-penalty skip', () => {
    const html = renderToStaticMarkup(
      React.createElement(PersonalReflectionModal, {
        isOpen: true,
        date: todayStr,
        onSave: () => {},
        onSkipToday: () => {},
        onClose: () => {},
        soundEnabled: false
      })
    );

    assert(html.includes('Skip for Today'), 'Reflection modal must include zero-penalty Skip for Today button');
    assert(html.toLowerCase().includes('private'), 'Reflection modal must communicate privacy');
  });

  runTest('LegacyTreeView renders real personal history bridge alongside tree stats', () => {
    const state = makeRichState(todayStr);
    const html = renderToStaticMarkup(
      React.createElement(LegacyTreeView, {
        state,
        onUpdateState: () => {},
        soundEnabled: false,
        onNavigateTab: () => {}
      })
    );

    assert(html.includes('The Legacy Tree'), 'Legacy Tree header must render');
    assert(html.includes('My Journey'), 'Legacy Tree must include direct bridge to My Journey');
  });

  console.log(`\n✅ All ${passed} Personal Journey & Emotional Connection checks passed.\n`);
}
