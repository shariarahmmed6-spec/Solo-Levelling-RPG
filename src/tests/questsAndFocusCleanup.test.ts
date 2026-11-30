import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import QuestsList, {
  getQuestCategoryGroup,
  groupQuestsByCategory,
  parseQuestDisplay
} from '../components/QuestsList';
import { FocusTaskWorkspace } from '../components/focus/FocusTaskWorkspace';
import { FocusTimerPanel } from '../components/focus/FocusTimerPanel';
import { QuestCompletionConfirmModal } from '../components/QuestCompletionGuard';
import { createDefaultFocusCommandData } from '../data/focusCommandData';
import { AppState, Character, Quest } from '../types';
import {
  calculateStatXpNeeded,
  calculateXpNeeded,
  completeQuestTransaction,
  generateDailyQuests,
  getInitialState,
  undoQuestCompletionTransaction
} from '../utils/state';
import { normalizeHydratedAppState } from '../App';

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function makeCharacter(): Character {
  return {
    name: 'Arise Operator',
    avatar: '',
    createdAt: '2026-01-01',
    level: 4,
    rank: 'Rank D',
    xp: 120,
    xpNeeded: calculateXpNeeded(4),
    hp: 100,
    maxHp: 100,
    energy: 50,
    maxEnergy: 50,
    coins: 150,
    activeTitle: 'The Practitioner',
    titles: ['The Practitioner'],
    equippedFrame: 'frame_default',
    unlockedFrames: ['frame_default'],
    unlockedThemes: ['dark-cyber', 'neon-blue', 'monarch-purple', 'white-standard'],
    goals: [
      {
        id: 'goal_hsc',
        text: 'Master Advanced Organic Chemistry & Earn Top HSC Exam Honors',
        category: 'Education',
        priority: 1,
        missionName: 'Academic Mastery'
      }
    ],
    stats: {
      Strength: { level: 2, xp: 10, xpNeeded: calculateStatXpNeeded(2) },
      Agility: { level: 2, xp: 0, xpNeeded: calculateStatXpNeeded(2) },
      Endurance: { level: 2, xp: 0, xpNeeded: calculateStatXpNeeded(2) },
      Intelligence: { level: 3, xp: 40, xpNeeded: calculateStatXpNeeded(3) },
      Discipline: { level: 3, xp: 20, xpNeeded: calculateStatXpNeeded(3) },
      Charisma: { level: 1, xp: 0, xpNeeded: calculateStatXpNeeded(1) },
      Knowledge: { level: 3, xp: 0, xpNeeded: calculateStatXpNeeded(3) },
      Faith: { level: 3, xp: 0, xpNeeded: calculateStatXpNeeded(3) },
      Vitality: { level: 2, xp: 0, xpNeeded: calculateStatXpNeeded(2) },
      Business: { level: 2, xp: 0, xpNeeded: calculateStatXpNeeded(2) }
    }
  };
}

function makeTestState(todayStr: string): AppState {
  const base = getInitialState();
  const character = makeCharacter();
  const generated = generateDailyQuests({ ...base, character }, todayStr);

  // Add a quest with an intentionally long title to verify unclipped selected rendering
  const longTitleQuest: Quest = {
    id: `q_${todayStr}_long_custom`,
    text: 'Complete Comprehensive End-to-End Thermodynamics & Electrochemistry Past Paper Review With Full Mistake Analysis: Solve every derivation without notes and document weak formulas in the revision ledger',
    difficulty: 'extreme',
    category: 'Intelligence',
    completed: false,
    date: todayStr,
    xpReward: 90,
    coinReward: 60,
    missionId: 'hsc'
  };

  return {
    ...base,
    character,
    quests: [...generated, longTitleQuest],
    missions: [
      {
        id: 'hsc',
        name: 'HSC Mastery',
        icon: 'BookOpen',
        description: 'Academic focus toward HSC GPA-5',
        goalCategory: 'Education',
        originalGoal: 'Master Advanced Organic Chemistry & Earn Top HSC Exam Honors',
        level: 3,
        xp: 110,
        xpNeeded: 200,
        rank: 'D',
        streak: 5,
        stats: { studyHours: 14 },
        weeklyObjectives: [],
        monthlyObjectives: [],
        bossBattle: {
          name: 'Midterm Review',
          hp: 3,
          maxHp: 3,
          completed: false,
          rewardCoins: 50,
          rewardXp: 100,
          rewardTitle: 'Scholar',
          tasks: []
        }
      },
      {
        id: 'faith',
        name: 'Devotion Path',
        icon: 'Compass',
        description: 'Daily prayers and Quran reflection',
        goalCategory: 'Faith',
        level: 4,
        xp: 80,
        xpNeeded: 200,
        rank: 'C',
        streak: 9,
        stats: {},
        weeklyObjectives: [],
        monthlyObjectives: [],
        bossBattle: {
          name: 'Steadfast Week',
          hp: 5,
          maxHp: 5,
          completed: false,
          rewardCoins: 50,
          rewardXp: 100,
          rewardTitle: 'Steadfast',
          tasks: []
        }
      },
      {
        id: 'fitness',
        name: 'Physical Conditioning',
        icon: 'Dumbbell',
        description: 'Strength and recovery',
        goalCategory: 'Fitness',
        level: 2,
        xp: 45,
        xpNeeded: 150,
        rank: 'E',
        streak: 3,
        stats: {},
        weeklyObjectives: [],
        monthlyObjectives: [],
        bossBattle: {
          name: 'Strength Milestone',
          hp: 4,
          maxHp: 4,
          completed: false,
          rewardCoins: 50,
          rewardXp: 100,
          rewardTitle: 'Ironclad',
          tasks: []
        }
      }
    ]
  };
}

export function runQuestsAndFocusCleanupTests(): void {
  const todayStr = '2026-05-15';
  const state = makeTestState(todayStr);

  // 1. Parser extracts clean title, priority, duration, and hides raw descriptions cleanly
  {
    const goalQuest = state.quests.find((q) => q.id.includes('goal_'))!;
    assert(goalQuest, 'Expected generated priority goal quest');
    const parsedGoal = parseQuestDisplay(goalQuest, 0);
    assert(!parsedGoal.title.includes('[PRIORITY'), `Priority tag should be stripped from title, got "${parsedGoal.title}"`);
    assert(parsedGoal.priority === 1, `Expected priority 1, got ${parsedGoal.priority}`);
    assert(parsedGoal.estimatedDuration === '45–90 min', `Expected duration 45–90 min, got "${parsedGoal.estimatedDuration}"`);

    const salahQuest = state.quests.find((q) => q.id.includes('salah'))!;
    const parsedSalah = parseQuestDisplay(salahQuest, 1);
    assert(parsedSalah.title === 'Pray All 5 Obligatory Salah on Time', `Unexpected Salah title: "${parsedSalah.title}"`);
    assert(parsedSalah.fullInstructions.includes('Fajr'), 'Full instructions must remain preserved for expanded view');
    console.log('PASS: Quest parser strips priority tags/emojis and preserves full descriptions for progressive disclosure');
  }

  // 2. Daily Quests default collapsed view hides long descriptions & displays compact metadata + aligned rewards + collapsible categories
  {
    const collapsedHtml = renderToStaticMarkup(
      React.createElement(QuestsList, {
        quests: state.quests,
        bossBattle: null,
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

    // Categories exist with open counts & collapse buttons
    const groups = groupQuestsByCategory(state.quests.filter((q) => !q.completed));
    assert(groups.some((g) => g.category === 'Devotion & Faith'), 'Devotion & Faith category must exist');
    assert(groups.some((g) => g.category === 'Academic Study'), 'Academic Study category must exist');
    assert(groups.some((g) => g.category === 'Physical Health'), 'Physical Health category must exist');
    assert(groups.some((g) => g.category === 'Personal Routines'), 'Personal Routines category must exist');
    assert(collapsedHtml.includes('Devotion &amp; Faith'), 'Devotion & Faith label renders');
    assert(collapsedHtml.includes('Academic Study'), 'Academic Study label renders');
    assert(collapsedHtml.includes('Physical Health'), 'Physical Health label renders');
    assert(collapsedHtml.includes('Personal Routines'), 'Personal Routines label renders');
    assert(collapsedHtml.includes('open</span>'), 'Open quest count renders beside categories');
    assert(collapsedHtml.includes('id="quest-category-toggle-devotion-faith"'), 'Category header is interactive collapse/expand button');

    // Collapsed view shows essential fields (title, difficulty, category, duration, priority, XP, CR)
    assert(collapsedHtml.includes('Pray All 5 Obligatory Salah on Time'), 'Collapsed row renders clean quest title');
    assert(collapsedHtml.includes('Priority #1'), 'Collapsed row shows Priority #1 where relevant');
    assert(collapsedHtml.includes('5 windows'), 'Collapsed row shows estimated duration');
    assert(collapsedHtml.includes('+55 XP'), 'Collapsed row shows XP reward');
    assert(collapsedHtml.includes('+35 CR'), 'Collapsed row shows Coin reward');

    // Longer descriptions MUST be hidden by default
    assert(
      !collapsedHtml.includes('Pray Fajr, Dhuhr, Asr, Maghrib'),
      'Long Salah description must be hidden while collapsed'
    );
    assert(
      !collapsedHtml.includes('Execute dedicated action towards'),
      'Long goal quest description must be hidden while collapsed'
    );
    assert(
      !collapsedHtml.includes('Consume 80g+ clean protein'),
      'Long nutrition description must be hidden while collapsed'
    );
    assert(
      !collapsedHtml.includes('Solve every derivation without notes'),
      'Long custom quest description must be hidden while collapsed'
    );

    // Responsive separation & safe-area protection
    assert(collapsedHtml.includes('hidden sm:grid'), 'Desktop right-aligned reward columns present');
    assert(collapsedHtml.includes('flex sm:hidden'), 'Mobile non-colliding reward block present');
    assert(collapsedHtml.includes('overflow-x-clip'), 'Horizontal overflow prevented on mobile');
    console.log('PASS: Daily Quests default collapsed view hides descriptions and shows minimal structured rows');
  }

  // 3. Expanding a quest reveals full description, Today's Commitment, Why It Matters, Connected Goal, and track progress
  {
    const salahQuest = state.quests.find((q) => q.id.includes('salah'))!;
    const expandedHtml = renderToStaticMarkup(
      React.createElement(QuestsList, {
        quests: state.quests,
        bossBattle: null,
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
        initialExpandedIds: [salahQuest.id]
      })
    );

    assert(expandedHtml.includes(`id="quest-details-${salahQuest.id}"`), 'Expanded quest details drawer renders');
    assert(expandedHtml.includes('Quest Description'), 'Expanded drawer includes Quest Description section');
    assert(expandedHtml.includes('Pray Fajr, Dhuhr, Asr, Maghrib'), 'Expanded drawer reveals full quest description');
    assert(expandedHtml.includes("Today&#x27;s Commitment") || expandedHtml.includes("Today's Commitment"), 'Expanded drawer reveals Today\'s Commitment');
    assert(expandedHtml.includes('Why It Matters'), 'Expanded drawer reveals Why It Matters');
    assert(expandedHtml.includes('Goal Connection'), 'Expanded drawer reveals Connected Goal');
    assert(expandedHtml.includes('Devotion Path'), 'Expanded drawer shows matched mission track progress');
    assert(expandedHtml.includes('Mark Complete'), 'Expanded drawer preserves Mark Complete trigger');
    console.log('PASS: Expanding a quest reveals full description, Today\'s Commitment, Why It Matters, and Goal Connection');
  }

  // 4. Collapsing a category hides its quests cleanly while preserving header and count
  {
    const collapsedCatHtml = renderToStaticMarkup(
      React.createElement(QuestsList, {
        quests: state.quests,
        bossBattle: null,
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
        initialCollapsedCategories: ['Devotion & Faith']
      })
    );

    assert(collapsedCatHtml.includes('id="quest-category-toggle-devotion-faith"'), 'Collapsed category header remains visible');
    assert(!collapsedCatHtml.includes('id="quest-group-list-devotion-faith"'), 'Collapsed category hides its mission rows');
    assert(!collapsedCatHtml.includes('Pray All 5 Obligatory Salah on Time'), 'Quests inside collapsed category are hidden');
    assert(collapsedCatHtml.includes('id="quest-group-list-academic-study"'), 'Other open categories remain expanded');
    console.log('PASS: Collapsing and expanding quest categories works cleanly');
  }

  // 5. Existing two-step completion confirmation & undo protection remain intact
  {
    const targetQuest = state.quests.find((q) => q.id.includes('salah'))!;
    const modalHtml = renderToStaticMarkup(
      React.createElement(QuestCompletionConfirmModal, {
        quest: targetQuest,
        onCancel: () => {},
        onConfirm: () => {}
      })
    );
    assert(modalHtml.includes('MARK MISSION AS COMPLETED?'), 'Confirmation modal title preserved');
    assert(modalHtml.includes('YES, COMPLETE MISSION'), 'Explicit confirm button preserved');

    const nowMs = Date.now();
    const completion = completeQuestTransaction(state, targetQuest.id, nowMs);
    assert(completion.success && completion.receipt !== null, 'Guarded completion applies once');
    assert(
      completion.newState.character!.coins === state.character!.coins + targetQuest.coinReward,
      'Coin reward formula unchanged'
    );
    const undone = undoQuestCompletionTransaction(completion.newState, completion.receipt!, nowMs + 2000);
    assert(undone.success, 'Undo window cleanly reverts quest completion');
    assert(undone.newState.character!.coins === state.character!.coins, 'Undo restores exact coins');
    console.log('PASS: Existing confirmation modal, reward economy, and undo protection verified intact');
  }

  // 6. Focus Command Center Quest Selector: compact rows, no long descriptions, no reward clutter, consistent categories, full title on select
  {
    const longQuest = state.quests.find((q) => q.id.includes('long_custom'))!;
    const parsedLong = parseQuestDisplay(longQuest, 0);
    const focusData = createDefaultFocusCommandData();
    const selectedTarget = {
      source: 'quest' as const,
      questId: longQuest.id,
      title: parsedLong.title,
      category: 'Academic',
      missionId: longQuest.missionId,
      connectedGoalTitle: 'HSC Mastery'
    };

    const selectorHtml = renderToStaticMarkup(
      React.createElement(FocusTaskWorkspace, {
        tasks: [],
        selectedTarget,
        todayQuests: state.quests,
        userGoals: state.character!.goals || [],
        ambitions: [],
        missions: state.missions || [],
        timerLocked: false,
        onSelectTarget: () => {},
        onCreateTask: () => {},
        onUpdateTask: () => {},
        onDeleteTask: () => {},
        onToggleTaskComplete: () => {},
        initialQueueTab: 'quests'
      })
    );

    // Consistent categories match Daily Quests
    assert(selectorHtml.includes('id="focus-quest-group-devotion-faith"'), 'Focus selector uses Devotion & Faith category');
    assert(selectorHtml.includes('id="focus-quest-group-academic-study"'), 'Focus selector uses Academic Study category');
    assert(selectorHtml.includes('id="focus-quest-group-physical-health"'), 'Focus selector uses Physical Health category');

    // Long raw descriptions and unnecessary rewards are removed from selection list
    assert(!selectorHtml.includes('Pray Fajr, Dhuhr, Asr, Maghrib'), 'Focus selector hides long Salah description');
    assert(!selectorHtml.includes('Solve every derivation without notes'), 'Focus selector hides long custom quest description');
    assert(!selectorHtml.includes('+55 XP') && !selectorHtml.includes('+90 XP'), 'Focus selector omits unnecessary XP rewards');
    assert(!selectorHtml.includes('+35 CR') && !selectorHtml.includes('+60 CR'), 'Focus selector omits unnecessary Coin rewards');

    // SELECT / SELECTED interaction and full unclipped title when selected
    assert(selectorHtml.includes('>SELECTED<'), 'Selected quest row displays SELECTED state');
    assert(selectorHtml.includes('>SELECT<'), 'Unselected quest rows display SELECT control');
    assert(selectorHtml.includes(`id="focus-quest-row-${longQuest.id}" data-selected="true"`), 'Selected quest row carries selected highlight state');

    const selectedRowStart = selectorHtml.indexOf(`id="focus-quest-row-${longQuest.id}"`);
    const selectedRowSnippet = selectorHtml.slice(selectedRowStart, selectedRowStart + 900);
    assert(selectedRowSnippet.includes('whitespace-normal'), 'Selected long quest title renders without truncation');
    assert(!selectedRowSnippet.includes('line-clamp-2'), 'Selected long quest title does not clamp lines');
    assert(
      selectedRowSnippet.includes('Complete Comprehensive End-to-End Thermodynamics &amp; Electrochemistry Past Paper Review With Full Mistake Analysis'),
      'Full long quest title renders inside selected row'
    );

    // Active FocusTimerPanel displays the selected long quest title without truncation
    const timerHtml = renderToStaticMarkup(
      React.createElement(FocusTimerPanel, {
        settings: focusData.settings,
        activeTimer: null,
        selectedTarget,
        remainingSeconds: focusData.settings.focusMinutes * 60,
        onSelectPreset: () => {},
        onStartFocus: () => {},
        onPause: () => {},
        onResume: () => {},
        onEndSession: () => {},
        onStartBreak: () => {},
        onSkipBreak: () => {},
        onExtendBreak: () => {},
        onStartNextFocus: () => {},
        onDismissNotification: () => {},
        onOpenSettings: () => {}
      })
    );

    const activeTitleIdx = timerHtml.indexOf('id="focus-active-target-title"');
    assert(activeTitleIdx !== -1, 'Active focus panel renders target title element');
    const activeTitleTag = timerHtml.slice(activeTitleIdx - 20, activeTitleIdx + 240);
    assert(!activeTitleTag.includes('truncate'), 'Active focus panel title must not truncate long selected quest titles');
    assert(
      timerHtml.includes('Complete Comprehensive End-to-End Thermodynamics &amp; Electrochemistry Past Paper Review With Full Mistake Analysis'),
      'Active focus panel displays full selected long quest title'
    );
    assert(timerHtml.includes('Selected Quest'), 'Active focus panel labels selected quest clearly');
    console.log('PASS: Focus Command Center Quest Selector and Active Panel handle clean titles, selection state, and long titles without truncation');
  }

  // 7. Persistence of existing quest states & selected focus target through serialization/hydration
  {
    const longQuest = state.quests.find((q) => q.id.includes('long_custom'))!;
    const completedQuest = state.quests.find((q) => q.id.includes('salah'))!;
    const persistedState: AppState = {
      ...state,
      quests: state.quests.map((q) =>
        q.id === completedQuest.id ? { ...q, completed: true } : q
      ),
      focusCommand: {
        ...createDefaultFocusCommandData(),
        selectedTarget: {
          source: 'quest',
          questId: longQuest.id,
          title: parseQuestDisplay(longQuest, 0).title,
          category: 'Academic',
          missionId: longQuest.missionId,
          connectedGoalTitle: 'HSC Mastery'
        }
      }
    };

    const rehydrated = normalizeHydratedAppState(JSON.parse(JSON.stringify(persistedState)));
    assert(
      rehydrated.quests.find((q) => q.id === completedQuest.id)?.completed === true,
      'Completed quest state persists across hydration'
    );
    assert(
      rehydrated.quests.length === persistedState.quests.length,
      'All quest entries persist across hydration'
    );
    assert(
      rehydrated.focusCommand?.selectedTarget?.questId === longQuest.id,
      'Selected quest target in Focus Command Center persists across hydration'
    );
    assert(
      getQuestCategoryGroup(longQuest) === 'Academic Study',
      'Category classification remains consistent after hydration'
    );
    console.log('PASS: Quest states and Focus Command Center selected quest persist cleanly');
  }
}

runQuestsAndFocusCleanupTests();
