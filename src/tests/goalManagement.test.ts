import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider } from '../context/ThemeContext';
import { ManageGoalsView } from '../components/goals/ManageGoalsView';
import Dashboard from '../components/Dashboard';
import QuestsList from '../components/QuestsList';
import FocusMode from '../components/FocusMode';
import { FocusTaskWorkspace } from '../components/focus/FocusTaskWorkspace';
import { MyJourneyView } from '../components/journey/MyJourneyView';
import SettingsView from '../components/SettingsView';
import {
  addUserGoal,
  archiveUserGoal,
  deleteUserGoal,
  dismissIncompleteGoalQuest,
  editUserGoal,
  getActiveUserGoals,
  getArchivedUserGoals,
  getEligibleDailyQuests,
  getGoalProgressStats,
  getPausedUserGoals,
  getPrimaryUserGoal,
  getVisibleCompletedQuests,
  getWithdrawnGoalQuests,
  isMissionActiveForGoals,
  isQuestEligibleForActiveDisplay,
  mergeDailyQuestsPreservingProgress,
  normalizeUserGoals,
  pauseUserGoal,
  reconcileGoalsAndQuests,
  reorderUserGoalPriority,
  restoreUserGoal,
  resumeUserGoal,
  setPrimaryUserGoal,
  syncTodayActiveGoalQuests,
  validateGoalInput
} from '../data/goalManagementData';
import { normalizeHydratedAppState } from '../App';
import { AppState, Character, Quest, UserGoal } from '../types';
import { generateGoalQuests } from '../utils/aiMissions';
import {
  archiveDay,
  calculateStatXpNeeded,
  calculateXpNeeded,
  completeQuestTransaction,
  generateDailyQuests,
  getInitialState
} from '../utils/state';

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function makeBaseCharacter(userId = 'uid_owner_001'): Character {
  return {
    name: 'Arise Commander',
    avatar: '',
    createdAt: '2026-01-10',
    level: 6,
    rank: 'Rank C',
    xp: 280,
    xpNeeded: calculateXpNeeded(6),
    hp: 100,
    maxHp: 100,
    energy: 50,
    maxEnergy: 50,
    coins: 420,
    activeTitle: 'The Disciplined',
    titles: ['The Disciplined'],
    equippedFrame: 'frame_default',
    unlockedFrames: ['frame_default'],
    unlockedThemes: ['dark-cyber', 'neon-blue', 'monarch-purple', 'white-standard'],
    goals: [
      {
        id: 'goal_legacy_study',
        text: 'Score 95+ in Higher Mathematics Final',
        category: 'Education',
        priority: 1,
        missionName: 'Academic Mastery'
      },
      {
        id: 'goal_legacy_fitness',
        text: 'Run 5km under 24 minutes',
        category: 'Fitness',
        priority: 2,
        missionName: 'Physical Mastery'
      },
      {
        id: 'goal_legacy_faith',
        text: 'Read 15 minutes of reflective scripture daily',
        category: 'Faith',
        priority: 3,
        missionName: 'Spiritual Discipline'
      }
    ],
    stats: {
      Strength: { level: 3, xp: 25, xpNeeded: calculateStatXpNeeded(3) },
      Agility: { level: 2, xp: 10, xpNeeded: calculateStatXpNeeded(2) },
      Endurance: { level: 3, xp: 40, xpNeeded: calculateStatXpNeeded(3) },
      Intelligence: { level: 4, xp: 60, xpNeeded: calculateStatXpNeeded(4) },
      Discipline: { level: 4, xp: 50, xpNeeded: calculateStatXpNeeded(4) },
      Charisma: { level: 2, xp: 0, xpNeeded: calculateStatXpNeeded(2) },
      Knowledge: { level: 4, xp: 15, xpNeeded: calculateStatXpNeeded(4) },
      Faith: { level: 3, xp: 30, xpNeeded: calculateStatXpNeeded(3) },
      Vitality: { level: 3, xp: 20, xpNeeded: calculateStatXpNeeded(3) },
      Business: { level: 2, xp: 5, xpNeeded: calculateStatXpNeeded(2) }
    }
  };
}

function makeInitialTestState(todayStr: string, userId = 'uid_owner_001'): AppState {
  const base = getInitialState();
  const character = makeBaseCharacter(userId);
  character.goals = normalizeUserGoals(character.goals, userId);

  const hydrated: AppState = {
    ...base,
    character,
    missions: [
      {
        id: 'm_goal_goal_legacy_study',
        name: 'Academic Mastery',
        icon: 'BookOpen',
        description: 'Personalized study track',
        goalCategory: 'Education',
        originalGoal: 'Score 95+ in Higher Mathematics Final',
        priority: 1,
        level: 3,
        xp: 140,
        xpNeeded: 250,
        rank: 'D',
        streak: 6,
        stats: { studyHours: 18 },
        weeklyObjectives: [],
        monthlyObjectives: [],
        bossBattle: {
          name: 'Final Exam Trial',
          hp: 4,
          maxHp: 4,
          completed: false,
          rewardCoins: 60,
          rewardXp: 120,
          rewardTitle: 'Mathematician',
          tasks: []
        }
      },
      {
        id: 'm_goal_goal_legacy_fitness',
        name: 'Physical Mastery',
        icon: 'Dumbbell',
        description: 'Running and strength conditioning',
        goalCategory: 'Fitness',
        originalGoal: 'Run 5km under 24 minutes',
        priority: 2,
        level: 2,
        xp: 75,
        xpNeeded: 180,
        rank: 'E',
        streak: 4,
        stats: { runs: 10 },
        weeklyObjectives: [],
        monthlyObjectives: [],
        bossBattle: {
          name: '5K Time Trial',
          hp: 3,
          maxHp: 3,
          completed: false,
          rewardCoins: 50,
          rewardXp: 100,
          rewardTitle: 'Runner',
          tasks: []
        }
      },
      {
        id: 'm_goal_goal_legacy_faith',
        name: 'Spiritual Discipline',
        icon: 'Flame',
        description: 'Daily reflection and grounding',
        goalCategory: 'Faith',
        originalGoal: 'Read 15 minutes of reflective scripture daily',
        priority: 3,
        level: 2,
        xp: 50,
        xpNeeded: 180,
        rank: 'E',
        streak: 3,
        stats: { sessions: 8 },
        weeklyObjectives: [],
        monthlyObjectives: [],
        bossBattle: {
          name: 'Consistency Trial',
          hp: 3,
          maxHp: 3,
          completed: false,
          rewardCoins: 45,
          rewardXp: 90,
          rewardTitle: 'Steadfast',
          tasks: []
        }
      }
    ]
  };

  const quests = generateDailyQuests(hydrated, todayStr);
  // Add an independent standalone manual Focus Task to verify it is NEVER disturbed by goal changes
  const withTask: AppState = {
    ...hydrated,
    quests,
    focusCommand: {
      ...hydrated.focusCommand!,
      tasks: [
        {
          id: 'ft_independent_001',
          title: 'Clean desk and organize weekly notes',
          category: 'Personal Development',
          priority: 'medium',
          estimatedMinutes: 25,
          completed: false,
          totalFocusedMinutes: 0,
          createdAt: `${todayStr}T08:00:00.000Z`,
          updatedAt: `${todayStr}T08:00:00.000Z`
        }
      ]
    }
  };
  return reconcileGoalsAndQuests(withTask, todayStr, userId).newState;
}

function snapshotProgression(state: AppState) {
  return {
    xp: state.character!.xp,
    level: state.character!.level,
    coins: state.character!.coins,
    rank: state.character!.rank,
    statsJson: JSON.stringify(state.character!.stats),
    xpHistoryLen: state.xpHistory.length,
    completedCount: state.quests.filter((q) => q.completed).length,
    archiveKeys: Object.keys(state.lifeHistoryArchive || {}).sort().join(',')
  };
}

export function runGoalManagementTests(): void {
  const userId = 'uid_owner_001';
  const day1 = '2026-06-01';
  const day2 = '2026-06-02';
  const day3 = '2026-06-03';

  let state = makeInitialTestState(day1, userId);

  // Verify legacy goal normalization preserves onboarding goals and sets Primary Goal cleanly
  {
    const active = getActiveUserGoals(state.character!.goals);
    const primary = getPrimaryUserGoal(state.character!.goals);
    assert(active.length === 3, `Expected 3 active legacy goals, got ${active.length}`);
    assert(primary?.id === 'goal_legacy_study', 'Priority 1 legacy goal should become Primary Goal');
    assert(active.filter((g) => g.isPrimary).length === 1, 'Exactly one Primary Goal must exist');
    console.log('PASS [0]: Legacy onboarding goals normalize cleanly into unified Goal Management model');
  }

  // Complete the study goal quest on day1 so we can verify historical immutability throughout ALL subsequent lifecycle mutations!
  const originalStudyQuest = state.quests.find((q) => q.goalId === 'goal_legacy_study');
  assert(originalStudyQuest, 'Expected generated daily quest linked to goal_legacy_study');
  const completionResult = completeQuestTransaction(state, originalStudyQuest!.id, Date.now());
  assert(completionResult.success, 'Completing initial goal quest must succeed');
  state = completionResult.newState;
  const completedStudyQuestSnapshot = state.quests.find((q) => q.id === originalStudyQuest!.id)!;
  assert(completedStudyQuestSnapshot.completed === true, 'Study quest should be marked completed');
  assert(completedStudyQuestSnapshot.status === 'completed', 'Completed quest must stamp status="completed"');
  assert(
    completedStudyQuestSnapshot.goalTitleSnapshot === 'Score 95+ in Higher Mathematics Final',
    'Completed quest must store immutable goalTitleSnapshot'
  );

  // Also archive day1 into lifeHistoryArchive to verify archived completed history persists intact
  const day1Archive = archiveDay(state, day1);
  state = {
    ...state,
    lifeHistoryArchive: {
      ...(state.lifeHistoryArchive || {}),
      [day1]: day1Archive
    }
  };
  assert(
    Boolean(state.lifeHistoryArchive?.[day1]?.completedQuests.some((q) => q.goalId === 'goal_legacy_study')),
    'Archived day must retain goalId and snapshot for completed goal quest'
  );

  const baselineProgression = snapshotProgression(state);

  // =========================================================================
  // TEST B — ADD A GOAL (auto-sync into Daily Quests, Focus Command Center, Dashboard + refresh persistence)
  // =========================================================================
  let addedGoalId = '';
  {
    const emptyCheck = validateGoalInput({ text: ' ' }, state.character!.goals);
    assert(!emptyCheck.valid, 'Empty goal title must be rejected');

    const dupCheck = validateGoalInput(
      { text: 'run 5km under 24 minutes' },
      state.character!.goals
    );
    assert(!dupCheck.valid, 'Duplicate active goal title must be rejected');

    const eligibleCountBefore = getEligibleDailyQuests(state.quests, state.character!.goals, day1).length;

    const addRes = addUserGoal(
      state,
      {
        text: 'Launch Solo SaaS MVP',
        category: 'Business',
        description: 'Ship initial paid beta with clean onboarding and billing.',
        target: '10 paying customers by Q3',
        status: 'active',
        isPrimary: false
      },
      userId,
      day1
    );
    assert(addRes.success && addRes.goal, `Adding new goal must succeed: ${addRes.error}`);
    addedGoalId = addRes.goal!.id;
    state = addRes.newState; // Auto-reconciled — NO separate manual sync required!

    const eligibleAfterAdd = getEligibleDailyQuests(state.quests, state.character!.goals, day1);
    assert(
      eligibleAfterAdd.length === eligibleCountBefore + 1,
      `Expected active eligible quest count to increment automatically on add (${eligibleCountBefore} -> ${eligibleAfterAdd.length})`
    );
    const saasQuestsToday = eligibleAfterAdd.filter((q) => q.goalId === addedGoalId);
    assert(saasQuestsToday.length === 1, `Expected exactly 1 auto-synced active quest for new goal, got ${saasQuestsToday.length}`);
    assert(
      saasQuestsToday[0].text.includes('10 paying customers by Q3'),
      'Generated quest should incorporate optional measurable target'
    );
    assert(
      state.missions.some((m) => m.id === `m_goal_${addedGoalId}`),
      'Adding a goal creates unified linked mission track'
    );

    // Calling sync repeatedly must NEVER duplicate the quest
    state = syncTodayActiveGoalQuests(state, day1, userId);
    assert(
      getEligibleDailyQuests(state.quests, state.character!.goals, day1).filter((q) => q.goalId === addedGoalId).length === 1,
      'Repeated sync after add must never create duplicate quests'
    );

    // Verify refresh persistence immediately after adding goal
    const refreshedAfterAdd = normalizeHydratedAppState(JSON.parse(JSON.stringify(state)));
    assert(
      refreshedAfterAdd.character!.goals!.some((g) => g.id === addedGoalId && g.text === 'Launch Solo SaaS MVP'),
      'Added goal persists across refresh'
    );
    assert(
      getEligibleDailyQuests(refreshedAfterAdd.quests, refreshedAfterAdd.character!.goals, day1).some(
        (q) => q.goalId === addedGoalId
      ),
      'Auto-synced quest for added goal persists across refresh'
    );
    console.log('PASS [TEST B]: Add goal saves, auto-syncs into Daily Quests & Focus Command Center with zero duplicates, and persists across refresh');
  }

  // =========================================================================
  // TEST D — EDIT A GOAL (preserves ID, updates today's active quest + future generation + Focus target, NEVER rewrites completed history)
  // =========================================================================
  {
    const beforeEditCompletedText = state.quests.find((q) => q.id === completedStudyQuestSnapshot.id)!.text;
    const editStudy = editUserGoal(
      state,
      'goal_legacy_study',
      {
        text: 'Master Calculus & Linear Algebra Honors',
        description: 'Daily timed problem sets and theorem proofs.',
        target: '98% average on mock finals'
      },
      userId,
      day1
    );
    assert(editStudy.success && editStudy.goal?.id === 'goal_legacy_study', 'Editing goal must preserve its ID');
    state = editStudy.newState;

    // Completed quest MUST NOT be rewritten!
    const afterEditCompleted = state.quests.find((q) => q.id === completedStudyQuestSnapshot.id)!;
    assert(
      afterEditCompleted.text === beforeEditCompletedText,
      'Editing a goal must NEVER rewrite already completed quests'
    );
    assert(
      afterEditCompleted.goalTitleSnapshot === 'Score 95+ in Higher Mathematics Final',
      'Completed quest snapshot must preserve original historical goal title'
    );

    // Select the SaaS quest in Focus Command Center before editing SaaS goal
    const openSaasBeforeEdit = getEligibleDailyQuests(state.quests, state.character!.goals, day1).find(
      (q) => q.goalId === addedGoalId
    )!;
    state = {
      ...state,
      focusCommand: {
        ...state.focusCommand!,
        selectedTarget: {
          source: 'quest',
          questId: openSaasBeforeEdit.id,
          goalId: addedGoalId,
          title: openSaasBeforeEdit.text,
          category: 'Income',
          connectedGoalTitle: 'Launch Solo SaaS MVP'
        }
      }
    };

    // Edit active SaaS goal -> today's active unfinished quest & Focus target update in place with ZERO duplicates
    const editSaas = editUserGoal(
      state,
      addedGoalId,
      {
        text: 'Ship ARISE-Grade SaaS MVP',
        category: 'Career',
        target: '25 active paying teams'
      },
      userId,
      day1
    );
    assert(editSaas.success && editSaas.goal?.id === addedGoalId, 'Editing newly added goal must preserve stable ID');
    state = editSaas.newState;

    const activeSaasQuestsToday = getEligibleDailyQuests(state.quests, state.character!.goals, day1).filter(
      (q) => q.goalId === addedGoalId
    );
    assert(activeSaasQuestsToday.length === 1, `Editing goal must NOT duplicate today's quest (got ${activeSaasQuestsToday.length})`);
    assert(
      activeSaasQuestsToday[0].id === openSaasBeforeEdit.id,
      'Editing goal refreshes today active quest in place with stable quest ID'
    );
    assert(
      activeSaasQuestsToday[0].text.includes('Ship ARISE-Grade SaaS MVP') &&
        activeSaasQuestsToday[0].text.includes('25 active paying teams'),
      'Today active unfinished quest automatically reflects edited goal title and target'
    );
    assert(
      activeSaasQuestsToday[0].goalCategorySnapshot === 'Career',
      'Today active unfinished quest reflects updated goal category'
    );
    assert(
      state.focusCommand?.selectedTarget?.connectedGoalTitle === 'Ship ARISE-Grade SaaS MVP' &&
        state.focusCommand?.selectedTarget?.title.includes('Ship ARISE-Grade SaaS MVP'),
      'Focus Command Center selected target refreshes to match edited active goal'
    );
    assert(
      state.missions.find((m) => m.id === `m_goal_${addedGoalId}`)?.goalCategory === 'Career',
      'Linked mission track category stays synchronized'
    );

    // Future daily quests reflect the updated goal title, category & target
    const futureQuests = generateGoalQuests(state.character!.goals || [], day2);
    const futureSaas = futureQuests.find((q) => q.goalId === addedGoalId);
    assert(
      Boolean(
        futureSaas &&
          futureSaas.text.includes('Ship ARISE-Grade SaaS MVP') &&
          futureSaas.text.includes('25 active paying teams') &&
          futureSaas.goalCategorySnapshot === 'Career'
      ),
      'Future daily quests must reflect edited goal title, category, and target'
    );
    console.log('PASS [TEST D]: Edit goal preserves ID & completed history, refreshes today active mission + Focus target in place without duplicates, and updates future generation');
  }

  // =========================================================================
  // PRIORITY & PRIMARY GOAL SYNCHRONIZATION
  // =========================================================================
  {
    const reorderRes = reorderUserGoalPriority(state, addedGoalId, 'up', userId, day1);
    assert(reorderRes.success, 'Reordering active goal priority up must succeed');
    state = reorderRes.newState;

    const primaryRes = setPrimaryUserGoal(state, 'goal_legacy_fitness', userId, day1);
    assert(primaryRes.success && primaryRes.goal?.isPrimary === true, 'Setting Primary Goal must succeed');
    state = primaryRes.newState;

    const active = getActiveUserGoals(state.character!.goals);
    assert(active.length === 4, 'Setting Primary Goal must NOT deactivate other active goals');
    assert(active.filter((g) => g.isPrimary).length === 1, 'Exactly one goal may be Primary');
    assert(getPrimaryUserGoal(state.character!.goals)?.id === 'goal_legacy_fitness', 'Selected goal must be Primary Goal');

    const openFitnessQuest = getEligibleDailyQuests(state.quests, state.character!.goals, day1).find(
      (q) => q.goalId === 'goal_legacy_fitness'
    );
    assert(openFitnessQuest?.isPrimaryGoal === true, 'Incomplete quest for new Primary Goal updates isPrimaryGoal');
    const day2GoalQuests = generateGoalQuests(state.character!.goals || [], day2);
    assert(day2GoalQuests[0].goalId === 'goal_legacy_fitness' && day2GoalQuests[0].isPrimaryGoal === true, 'Primary Goal quest generates first');
    console.log('PASS [Priority/Primary]: Priority reorder and Primary Goal stay synchronized across goals and Daily Quests');
  }

  // =========================================================================
  // TEST C — PAUSE AND RESUME (immediate withdrawal from Daily Quests & Focus + safe Focus target clearing + clean return on Resume)
  // =========================================================================
  {
    const fitnessQuestBeforePause = getEligibleDailyQuests(state.quests, state.character!.goals, day1).find(
      (q) => q.goalId === 'goal_legacy_fitness'
    )!;
    assert(Boolean(fitnessQuestBeforePause), 'Active fitness quest must exist prior to pausing');

    // Select fitness quest inside Focus Command Center before pausing!
    state = {
      ...state,
      focusCommand: {
        ...state.focusCommand!,
        selectedTarget: {
          source: 'quest',
          questId: fitnessQuestBeforePause.id,
          goalId: 'goal_legacy_fitness',
          title: fitnessQuestBeforePause.text,
          category: 'Fitness',
          connectedGoalTitle: 'Run 5km under 24 minutes'
        }
      }
    };

    const pauseRes = pauseUserGoal(state, 'goal_legacy_fitness', userId, day1);
    assert(pauseRes.success && pauseRes.goal?.status === 'paused', 'Pausing goal must set status to paused');
    state = pauseRes.newState;

    assert(getPausedUserGoals(state.character!.goals).some((g) => g.id === 'goal_legacy_fitness'), 'Goal appears in paused list');
    assert(pauseRes.goal?.isPrimary === false, 'Paused goal cannot remain Primary Goal');
    assert(
      Boolean(getPrimaryUserGoal(state.character!.goals) && getPrimaryUserGoal(state.character!.goals)?.id !== 'goal_legacy_fitness'),
      'Another active goal automatically becomes Primary'
    );

    // 1. Unfinished quest MUST disappear immediately from active Daily Quests AND Focus Command Center!
    const eligibleAfterPause = getEligibleDailyQuests(state.quests, state.character!.goals, day1);
    assert(
      !eligibleAfterPause.some((q) => q.goalId === 'goal_legacy_fitness'),
      'Paused goal unfinished quest MUST disappear from active Daily Quests & Focus Command Center'
    );

    // 2. Historical withdrawn record retained with cancellationReason='goal_paused' and ZERO stale notice
    const withdrawnFitness = state.quests.find((q) => q.id === fitnessQuestBeforePause.id)!;
    assert(
      withdrawnFitness.status === 'cancelled' && withdrawnFitness.cancellationReason === 'goal_paused',
      'Withdrawn quest must be marked status="cancelled", cancellationReason="goal_paused"'
    );
    assert(!withdrawnFitness.goalSyncNotice, 'Withdrawn quest must never carry stale removable notice');

    // 3. Completing a withdrawn quest MUST BE BLOCKED with zero XP/coin change!
    const attemptCompleteWithdrawn = completeQuestTransaction(state, withdrawnFitness.id, Date.now());
    assert(!attemptCompleteWithdrawn.success, 'Withdrawn/cancelled quest MUST NOT be completable');
    assert(
      !attemptCompleteWithdrawn.receipt &&
        attemptCompleteWithdrawn.newState.character!.xp === state.character!.xp &&
        attemptCompleteWithdrawn.newState.character!.coins === state.character!.coins,
      'Withdrawn quest must NEVER award XP or coins'
    );

    // 4. Selected Focus target pointing to paused goal's quest MUST be cleared cleanly with notification
    assert(
      state.focusCommand?.selectedTarget === null,
      'Focus Command Center selectedTarget must clear safely when linked goal is paused'
    );
    assert(
      Boolean(state.focusCommand?.selectionClearedNotice && state.focusCommand.selectionClearedNotice.includes('no longer active')),
      'Focus Command Center must inform user when selected target is cleared'
    );

    // 5. Linked mission track is excluded from Focus Command Center Goals picker
    const fitnessMission = state.missions.find((m) => m.id === 'm_goal_goal_legacy_fitness')!;
    assert(
      !isMissionActiveForGoals(fitnessMission, state.character!.goals, state.personalJourney?.pausedMissionIds),
      'Paused goal mission track must be excluded from Focus Command Center Goals picker'
    );

    // 6. Independent manual Focus task remains completely intact
    assert(
      state.focusCommand!.tasks.some((t) => t.id === 'ft_independent_001'),
      'Independent manual focus tasks must never be deleted when a goal is paused'
    );

    // 7. Next-day quest generation MUST NOT include paused goal
    const day2GeneratedWhilePaused = generateDailyQuests(state, day2);
    assert(
      !day2GeneratedWhilePaused.some((q) => q.goalId === 'goal_legacy_fitness'),
      'Paused goal MUST NOT generate new daily quests'
    );

    // 8. RESUME GOAL -> eligible mission returns cleanly for today with same stable ID, ZERO duplicates, ZERO backdated quests!
    const resumeRes = resumeUserGoal(state, 'goal_legacy_fitness', userId, day1);
    assert(resumeRes.success && resumeRes.goal?.status === 'active', 'Resuming paused goal returns it to active');
    state = resumeRes.newState;

    const eligibleAfterResume = getEligibleDailyQuests(state.quests, state.character!.goals, day1);
    const resumedFitnessToday = eligibleAfterResume.filter((q) => q.goalId === 'goal_legacy_fitness');
    assert(resumedFitnessToday.length === 1, `Expected exactly 1 resumed quest on ${day1}, got ${resumedFitnessToday.length}`);
    assert(resumedFitnessToday[0].id === fitnessQuestBeforePause.id, 'Resumed same-day quest reactivates cleanly with stable ID');
    assert(resumedFitnessToday[0].status === 'active', 'Resumed quest returns to status="active"');

    // Resume on a future day produces zero duplicates and zero backdated quests
    const day2Fresh = generateDailyQuests(state, day2);
    const mergedDay2 = mergeDailyQuestsPreservingProgress([], day2Fresh, day2, state.character!.goals);
    const mergedDay2Again = mergeDailyQuestsPreservingProgress(mergedDay2, day2Fresh, day2, state.character!.goals);
    const fitnessDay2 = mergedDay2Again.filter((q) => q.goalId === 'goal_legacy_fitness');
    assert(fitnessDay2.length === 1 && fitnessDay2[0].date === day2, 'Future day generation resumes cleanly with zero duplicates or backdating');
    console.log('PASS [TEST C]: Pause immediately withdraws unfinished missions & clears Focus target; Resume returns eligible missions cleanly with zero duplicates');
  }

  // =========================================================================
  // TEST A — REMOVE / ARCHIVE A GOAL (immediate disappearance from Daily Quests & Focus, zero stale banner, completed history & unrelated missions untouched)
  // =========================================================================
  {
    // Count standalone & active quests before removing/archiving
    const faithQuestBeforeArchive = getEligibleDailyQuests(state.quests, state.character!.goals, day1).find(
      (q) => q.goalId === 'goal_legacy_faith'
    )!;
    assert(Boolean(faithQuestBeforeArchive), 'Active faith quest must exist prior to archive');

    // Select faith goal directly as Focus target before archiving
    state = {
      ...state,
      focusCommand: {
        ...state.focusCommand!,
        selectedTarget: {
          source: 'goal',
          goalId: 'goal_legacy_faith',
          title: 'Read 15 minutes of reflective scripture daily',
          category: 'Faith',
          connectedGoalTitle: 'Read 15 minutes of reflective scripture daily'
        },
        selectionClearedNotice: null
      }
    };

    // ARCHIVE goal_legacy_faith
    const archiveRes = archiveUserGoal(state, 'goal_legacy_faith', userId, day1);
    assert(archiveRes.success && archiveRes.goal?.status === 'archived', 'Archiving goal must set status to archived');
    state = archiveRes.newState;

    assert(getArchivedUserGoals(state.character!.goals).some((g) => g.id === 'goal_legacy_faith'), 'Archived goal appears in archived list');
    assert(
      !getEligibleDailyQuests(state.quests, state.character!.goals, day1).some((q) => q.goalId === 'goal_legacy_faith'),
      'Archived goal unfinished mission MUST disappear immediately from active Daily Quests & Focus'
    );
    assert(
      state.quests.find((q) => q.id === faithQuestBeforeArchive.id)?.cancellationReason === 'goal_archived',
      'Archived goal unfinished quest must record cancellationReason="goal_archived"'
    );
    assert(
      state.focusCommand?.selectedTarget === null && Boolean(state.focusCommand?.selectionClearedNotice),
      'Archiving a goal selected in Focus clears target safely with notice'
    );

    // RESTORE goal_legacy_faith -> returns cleanly, then archive it again for final check
    const restoreRes = restoreUserGoal(state, 'goal_legacy_faith', userId, day1);
    assert(restoreRes.success && restoreRes.goal?.status === 'active', 'Restoring archived goal returns it to active');
    state = restoreRes.newState;
    assert(
      getEligibleDailyQuests(state.quests, state.character!.goals, day1).filter((q) => q.goalId === 'goal_legacy_faith').length === 1,
      'Restoring archived goal restores today eligible quest cleanly without duplicates'
    );
    state = archiveUserGoal(state, 'goal_legacy_faith', userId, day1).newState;

    // DELETE goal_legacy_study (has completed quest on day1 & lifeHistoryArchive) AND DELETE goal_legacy_fitness (has unfinished quest on day1)
    const fitnessQuestBeforeDelete = getEligibleDailyQuests(state.quests, state.character!.goals, day1).find(
      (q) => q.goalId === 'goal_legacy_fitness'
    )!;
    assert(Boolean(fitnessQuestBeforeDelete), 'Active fitness quest must exist before deleting fitness goal');

    // Verify dismissIncompleteGoalQuest refuses to dismiss a completed quest
    const refuseCompletedDismiss = dismissIncompleteGoalQuest(state, completedStudyQuestSnapshot.id);
    assert(!refuseCompletedDismiss.success, 'Completed quests must be immutable and never dismissible');

    const delStudy = deleteUserGoal(state, 'goal_legacy_study', userId, day1);
    assert(delStudy.success && delStudy.deletedGoalId === 'goal_legacy_study', 'Deleting study goal must succeed');
    state = delStudy.newState;

    const delFitness = deleteUserGoal(state, 'goal_legacy_fitness', userId, day1);
    assert(delFitness.success && delFitness.deletedGoalId === 'goal_legacy_fitness', 'Deleting fitness goal must succeed');
    state = delFitness.newState;

    // 1. Deleted goals are removed from user goal list
    assert(!state.character!.goals!.some((g) => g.id === 'goal_legacy_study'), 'Deleted study goal removed');
    assert(!state.character!.goals!.some((g) => g.id === 'goal_legacy_fitness'), 'Deleted fitness goal removed');

    // 2. Unfinished quest for deleted fitness goal disappears from active Daily Quests & Focus Command Center
    const activeAfterDelete = getEligibleDailyQuests(state.quests, state.character!.goals, day1);
    assert(
      !activeAfterDelete.some((q) => q.goalId === 'goal_legacy_fitness' || q.goalId === 'goal_legacy_study'),
      'Deleted goals MUST have zero active missions in Daily Quests or Focus Command Center'
    );
    assert(
      state.quests.find((q) => q.id === fitnessQuestBeforeDelete.id)?.cancellationReason === 'goal_deleted',
      'Deleted goal unfinished quest must be withdrawn with cancellationReason="goal_deleted"'
    );

    // 3. Unrelated active goal (SaaS) & standalone daily missions remain intact!
    assert(
      activeAfterDelete.some((q) => q.goalId === addedGoalId),
      'Unrelated active goal mission must remain active'
    );
    assert(
      activeAfterDelete.some((q) => !q.goalId && !q.id.startsWith('q_goal_')),
      'Standalone daily missions must remain untouched'
    );

    // 4. Completed historical study quest, snapshot, archive, XP, coins, level & stats remain 100% UNTOUCHED!
    const visibleCompleted = getVisibleCompletedQuests(state.quests);
    const stillCompleted = visibleCompleted.find((q) => q.id === completedStudyQuestSnapshot.id);
    assert(Boolean(stillCompleted && stillCompleted.completed), 'Completed quest from deleted goal MUST remain visible and completed');
    assert(
      stillCompleted?.goalTitleSnapshot === 'Score 95+ in Higher Mathematics Final',
      'Completed quest preserves historical goalTitleSnapshot after goal deletion'
    );
    assert(
      Boolean(state.lifeHistoryArchive?.[day1]?.completedQuests.some((q) => q.goalId === 'goal_legacy_study')),
      'Archived completed history remains intact after goal deletion'
    );

    const day3AfterDelete = generateDailyQuests(state, day3);
    assert(
      !day3AfterDelete.some((q) => q.goalId === 'goal_legacy_study' || q.goalId === 'goal_legacy_fitness'),
      'Deleted goals must never generate future quests'
    );

    const afterAllMutations = snapshotProgression(state);
    assert(afterAllMutations.xp === baselineProgression.xp, 'XP must never change during goal management');
    assert(afterAllMutations.level === baselineProgression.level, 'Level must never change during goal management');
    assert(afterAllMutations.coins === baselineProgression.coins, 'Coins must never change during goal management');
    assert(afterAllMutations.rank === baselineProgression.rank, 'Rank must never change during goal management');
    assert(afterAllMutations.statsJson === baselineProgression.statsJson, 'Stats must never change during goal management');
    assert(afterAllMutations.completedCount === baselineProgression.completedCount, 'Completed quests count must never drop');
    assert(afterAllMutations.archiveKeys === baselineProgression.archiveKeys, 'Life history archives must never be lost');

    // 5. Render QuestsList & FocusMode to confirm stale banner NEVER appears anywhere!
    const questsHtmlAfterDelete = renderToStaticMarkup(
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
        onDismissQuest: () => {},
        onOpenManageGoals: () => {},
        initialSectionTab: 'quests'
      })
    );
    const activeSaasQuest = activeAfterDelete.find((q) => q.goalId === addedGoalId)!;
    assert(
      !questsHtmlAfterDelete.includes('Goal removed — you may still complete or dismiss this mission.'),
      'Daily Quests MUST NEVER show "Goal removed — you may still complete or dismiss this mission."'
    );
    assert(
      !questsHtmlAfterDelete.includes(fitnessQuestBeforeDelete.id) &&
        !questsHtmlAfterDelete.includes(faithQuestBeforeArchive.id),
      'Deleted and archived goal unfinished missions must NOT appear in rendered Daily Quests'
    );
    assert(
      questsHtmlAfterDelete.includes(activeSaasQuest.id) && questsHtmlAfterDelete.includes('Primary Goal'),
      'Active remaining goal mission still renders cleanly in Daily Quests'
    );

    const focusHtmlAfterDelete = renderToStaticMarkup(
      React.createElement(FocusMode, {
        focusData: state.focusCommand!,
        quests: state.quests,
        goals: state.character!.goals || [],
        ambitions: [],
        missions: state.missions,
        soundEnabled: false,
        onUpdateFocusData: () => {},
        onRecordFocusSession: () => {},
        onNavigateTab: () => {}
      })
    );
    assert(
      !focusHtmlAfterDelete.includes('Run 5km under 24 minutes') &&
        !focusHtmlAfterDelete.includes('Read 15 minutes of reflective scripture daily'),
      'Deleted & archived goals must NOT appear in rendered Focus Command Center'
    );
    assert(
      focusHtmlAfterDelete.includes('focus-sync-status-notice') &&
        focusHtmlAfterDelete.includes('no longer active'),
      'Focus Command Center renders clear notice when selected goal/mission was cleared'
    );
    console.log('PASS [TEST A]: Removing/archiving goals immediately withdraws unfinished missions from Daily Quests & Focus, never shows removed-goal notice, and preserves completed history & rewards');
  }

  // =========================================================================
  // TEST E — MANUAL SYNCHRONIZATION & EXISTING DATA RECONCILIATION (idempotent, cleans legacy stale quests, respects user_dismissed)
  // =========================================================================
  {
    // Inject pre-existing stale/legacy corrupted data:
    // 1. Legacy quest with `q_goal_<deletedId>_...` (no goalId field!) and old stale goalSyncNotice
    // 2. Unfinished quest referencing archived goal `goal_legacy_faith` still marked active
    const legacyOrphanQuest: Quest = {
      id: `q_goal_deleted_old_goal_${day1}`,
      text: 'Execute milestone toward: "Legacy Orphan Goal"',
      difficulty: 'medium',
      category: 'Discipline',
      xpReward: 40,
      coinReward: 15,
      completed: false,
      date: day1,
      goalSyncNotice: 'Goal removed — you may still complete or dismiss this mission.'
    };
    const staleArchivedQuest: Quest = {
      id: `q_goal_goal_legacy_faith_${day1}_stale`,
      text: 'Stale mission for archived faith goal',
      difficulty: 'medium',
      category: 'Faith',
      xpReward: 40,
      coinReward: 15,
      completed: false,
      date: day1,
      goalId: 'goal_legacy_faith',
      status: 'active'
    };

    // Add a second active goal so we can also test `user_dismissed` preservation
    const tempGoalRes = addUserGoal(
      state,
      {
        text: 'Write Technical Architecture Notes',
        category: 'Skills',
        status: 'active'
      },
      userId,
      day1
    );
    assert(tempGoalRes.success && tempGoalRes.goal, 'Adding temporary active goal must succeed');
    const dismissedGoalId = tempGoalRes.goal!.id;
    let dirtyState: AppState = {
      ...tempGoalRes.newState,
      quests: [legacyOrphanQuest, staleArchivedQuest, ...tempGoalRes.newState.quests]
    };

    // User explicitly dismisses the active quest for dismissedGoalId
    const dismissedQuest = getEligibleDailyQuests(dirtyState.quests, dirtyState.character!.goals, day1).find(
      (q) => q.goalId === dismissedGoalId
    )!;
    const dismissRes = dismissIncompleteGoalQuest(dirtyState, dismissedQuest.id);
    assert(dismissRes.success, 'Explicitly dismissing an incomplete quest must succeed');
    dirtyState = dismissRes.newState;

    // Run manual reconciliation (1st pass)
    const syncPass1 = reconcileGoalsAndQuests(dirtyState, day1, userId);
    assert(syncPass1.summary.withdrawnQuestsCount >= 2, 'Manual reconciliation must withdraw both stale legacy & archived quests');
    const eligibleAfterSync1 = getEligibleDailyQuests(syncPass1.newState.quests, syncPass1.newState.character!.goals, day1);
    assert(
      !eligibleAfterSync1.some((q) => q.id === legacyOrphanQuest.id || q.id === staleArchivedQuest.id),
      'Stale legacy and archived quests must be removed from active eligible quests'
    );
    assert(
      !eligibleAfterSync1.some((q) => q.goalId === dismissedGoalId),
      'User-dismissed quest must NOT be recreated by manual sync'
    );
    assert(
      syncPass1.newState.quests.find((q) => q.id === legacyOrphanQuest.id)?.goalSyncNotice === undefined,
      'Legacy stale goalSyncNotice must be stripped during reconciliation'
    );

    // Run manual reconciliation 2nd and 3rd time -> strictly 100% IDEMPOTENT
    const syncPass2 = reconcileGoalsAndQuests(syncPass1.newState, day1, userId);
    const syncPass3 = reconcileGoalsAndQuests(syncPass2.newState, day1, userId);

    assert(
      syncPass2.summary.addedQuestsCount === 0 &&
        syncPass2.summary.updatedQuestsCount === 0 &&
        syncPass2.summary.withdrawnQuestsCount === 0,
      'Second manual sync pass must be a zero-diff no-op'
    );
    assert(
      syncPass3.summary.addedQuestsCount === 0 &&
        syncPass3.summary.updatedQuestsCount === 0 &&
        syncPass3.summary.withdrawnQuestsCount === 0,
      'Third manual sync pass must be a zero-diff no-op'
    );
    assert(
      syncPass3.newState.quests.length === syncPass1.newState.quests.length,
      'Repeated manual sync must NEVER create duplicate quests'
    );
    assert(
      syncPass3.newState.character!.xp === baselineProgression.xp &&
        syncPass3.newState.character!.coins === baselineProgression.coins,
      'Repeated manual sync must NEVER create duplicate rewards'
    );

    // Also verify normalizeHydratedAppState automatically reconciles corrupted existing user data on load/refresh!
    const autoReconciledOnLoad = normalizeHydratedAppState(JSON.parse(JSON.stringify(dirtyState)));
    assert(
      !getEligibleDailyQuests(autoReconciledOnLoad.quests, autoReconciledOnLoad.character!.goals, day1).some(
        (q) => q.id === legacyOrphanQuest.id || q.id === staleArchivedQuest.id
      ),
      'Existing user data with stale orphaned quests must auto-reconcile cleanly on app hydration'
    );
    assert(
      getWithdrawnGoalQuests(autoReconciledOnLoad.quests).length >= 2,
      'Withdrawn quests remain safely auditable as cancelled records without polluting active display'
    );

    // Cleanly keep state with the SaaS primary active goal & archived faith goal for remaining UI checks
    state = syncPass3.newState;
    console.log('PASS [TEST E]: Manual SYNC DAILY QUESTS and on-load hydration reconcile legacy stale quests cleanly and remain 100% idempotent with zero duplicates');
  }

  // =========================================================================
  // LOGOUT & RE-LOGIN PERSISTENCE SIMULATION
  // =========================================================================
  {
    const cloudGameStateBackup = JSON.parse(JSON.stringify(state)) as AppState;
    const cloudGoalsSubcollection: UserGoal[] = JSON.parse(JSON.stringify(state.character!.goals || []));

    const loggedOutState = getInitialState();
    assert(loggedOutState.character === null, 'Logged out state has no character');

    const reLoggedIn = reconcileGoalsAndQuests(
      {
        ...normalizeHydratedAppState(cloudGameStateBackup),
        character: {
          ...normalizeHydratedAppState(cloudGameStateBackup).character!,
          goals: normalizeUserGoals(cloudGoalsSubcollection, userId)
        }
      },
      day1,
      userId
    ).newState;

    assert(
      reLoggedIn.character!.goals!.length === cloudGoalsSubcollection.length,
      'Re-login restores exact goal count from cloud'
    );
    assert(
      getPrimaryUserGoal(reLoggedIn.character!.goals)?.id === addedGoalId,
      'Re-login preserves Primary Goal'
    );
    assert(
      getArchivedUserGoals(reLoggedIn.character!.goals).some((g) => g.id === 'goal_legacy_faith'),
      'Re-login preserves archived goals'
    );
    assert(
      reLoggedIn.character!.coins === baselineProgression.coins &&
        reLoggedIn.character!.xp === baselineProgression.xp,
      'Re-login preserves exact user progression'
    );
    console.log('PASS [Persistence]: Refresh and logout/re-login cloud hydration restore identical goals, statuses, reconciled quests, and progression');
  }

  // =========================================================================
  // TEST F — USER ISOLATION & ATOMIC CLOUD CONSISTENCY
  // =========================================================================
  {
    const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
    const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
    const firebaseSvcPath = path.resolve(process.cwd(), 'src/services/firebase.ts');

    const rulesText = fs.readFileSync(rulesPath, 'utf8');
    const blueprintText = fs.readFileSync(blueprintPath, 'utf8');
    const firebaseSvcText = fs.readFileSync(firebaseSvcPath, 'utf8');

    // 1. Strict owner-only Firestore security rules for /users/{userId} and /users/{userId}/goals/{goalId}
    assert(rulesText.includes('function isValidUserGoal(data, goalId)'), 'firestore.rules must define isValidUserGoal');
    assert(rulesText.includes('match /users/{userId}'), 'firestore.rules must protect /users/{userId}');
    assert(rulesText.includes('match /goals/{goalId}'), 'firestore.rules must protect /users/{userId}/goals/{goalId}');
    assert(
      rulesText.includes('allow get: if isOwner(userId) && isValidId(goalId);'),
      'Goals get rule must enforce isOwner(userId)'
    );
    assert(
      rulesText.includes('allow list: if isOwner(userId) && resource.data.userId == request.auth.uid;'),
      'Goals list rule must enforce owner UID match on resource.data.userId'
    );
    assert(
      rulesText.includes('allow create: if isOwner(userId) && isValidId(goalId) && isValidUserGoal(request.resource.data, goalId);'),
      'Goals create rule must validate owner and schema'
    );
    assert(
      rulesText.includes('request.resource.data.id == resource.data.id') &&
        rulesText.includes('request.resource.data.userId == resource.data.userId') &&
        rulesText.includes('request.resource.data.createdAt == resource.data.createdAt'),
      'Goals update rule must enforce immutable id, userId, and createdAt'
    );
    assert(
      rulesText.includes('allow delete: if isOwner(userId) && isValidId(goalId);'),
      'Goals delete rule must enforce owner-only deletion'
    );
    assert(
      rulesText.includes('data.userId is string && data.userId == request.auth.uid'),
      'Rules must block spoofing another userId in goal document payload'
    );

    // 2. Verify blueprint schema alignment
    const blueprint = JSON.parse(blueprintText);
    assert(Boolean(blueprint.entities?.UserGoal), 'firebase-blueprint.json must include UserGoal entity');
    assert(
      Boolean(blueprint.firestore?.['/users/{userId}/goals/{goalId}']),
      'firebase-blueprint.json must document /users/{userId}/goals/{goalId}'
    );

    // 3. Verify atomic writeBatch cloud sync strictly scoped to authenticated user.uid
    assert(
      firebaseSvcText.includes('export async function commitGoalSyncBatchToCloud(') &&
        firebaseSvcText.includes('const batch = writeBatch(db);') &&
        firebaseSvcText.includes('await batch.commit();'),
      'Firebase service must commit goal & quest updates atomically via Firestore writeBatch'
    );
    assert(
      firebaseSvcText.includes('export async function reconcileUserGoalsAndQuestsInCloud(') &&
        firebaseSvcText.includes("doc(db, 'users', user.uid, 'goals', goal.id)") &&
        firebaseSvcText.includes("where('userId', '==', user.uid)"),
      'Firebase reconciliation & batch writes must strictly scope all reads/writes to authenticated user.uid'
    );

    // 4. Verify logical isolation between User A and User B states
    const userBState = makeInitialTestState(day1, 'uid_other_002');
    const userBDeleted = deleteUserGoal(userBState, 'goal_legacy_study', 'uid_other_002', day1).newState;
    assert(
      state.character!.goals!.every((g) => g.userId === userId),
      'User A goals remain strictly tagged with User A UID'
    );
    assert(
      userBDeleted.character!.goals!.every((g) => g.userId === 'uid_other_002'),
      'User B mutations affect ONLY User B goals and never cross-contaminate User A'
    );
    console.log('PASS [TEST F]: Strict user isolation verified across firestore.rules, atomic writeBatch cloud sync, and state ownership');
  }

  // =========================================================================
  // UI & INTEGRATION VERIFICATION across all entry points & theme compliance
  // =========================================================================
  {
    const saasGoal = state.character!.goals!.find((g) => g.id === addedGoalId)!;
    const stats = getGoalProgressStats(saasGoal, state);
    assert(stats.openQuestsCount >= 1, 'Goal progress stats should reflect open quests');

    const manageGoalsHtml = renderToStaticMarkup(
      React.createElement(ManageGoalsView, {
        state,
        soundEnabled: false,
        onAddGoal: () => ({ success: true }),
        onEditGoal: () => ({ success: true }),
        onPauseGoal: () => ({ success: true }),
        onResumeGoal: () => ({ success: true }),
        onArchiveGoal: () => ({ success: true }),
        onRestoreGoal: () => ({ success: true }),
        onDeleteGoal: () => ({ success: true }),
        onSetPrimaryGoal: () => ({ success: true }),
        onReorderGoal: () => ({ success: true }),
        onSyncQuests: async () => ({ success: true, message: 'Synced.' }),
        onNavigateTab: () => {}
      })
    );
    assert(manageGoalsHtml.includes('Manage Goals'), 'ManageGoalsView renders header');
    assert(manageGoalsHtml.includes('Ship ARISE-Grade SaaS MVP'), 'ManageGoalsView renders active primary goal');
    assert(manageGoalsHtml.includes('Primary Goal'), 'ManageGoalsView highlights Primary Goal');
    assert(manageGoalsHtml.includes('Sync Daily Quests'), 'ManageGoalsView renders manual Sync Daily Quests action');

    const forbiddenOpacityHexBg = /bg-#(?:0B0B0E|121216|19191F|08080A)\/\d+/;
    assert(
      !forbiddenOpacityHexBg.test(manageGoalsHtml),
      'ManageGoalsView must not use unmapped opacity-suffixed dark hex backgrounds'
    );

    const dashboardHtml = renderToStaticMarkup(
      React.createElement(Dashboard, {
        character: state.character!,
        quests: state.quests,
        streak: state.streak,
        achievements: state.achievements,
        inventory: state.inventory,
        missions: state.missions,
        onConsumeItem: () => {},
        onNavigate: () => {},
        soundEnabled: false,
        onUpdateState: () => {},
        onLogLearning: () => {},
        onLogBusiness: () => {},
        onLogFaith: () => {},
        onLogFitness: () => {},
        fullState: state
      })
    );
    assert(dashboardHtml.includes('Primary Goal'), 'Dashboard highlights Primary Goal');
    assert(dashboardHtml.includes('Manage Goals'), 'Dashboard includes Manage Goals entry point');

    const focusWorkspaceHtml = renderToStaticMarkup(
      React.createElement(FocusTaskWorkspace, {
        tasks: state.focusCommand!.tasks,
        selectedTarget: null,
        todayQuests: state.quests,
        userGoals: state.character!.goals || [],
        ambitions: [],
        missions: state.missions,
        timerLocked: false,
        onSelectTarget: () => {},
        onCreateTask: () => {},
        onUpdateTask: () => {},
        onDeleteTask: () => {},
        onToggleTaskComplete: () => {},
        onOpenManageGoals: () => {},
        initialQueueTab: 'goals'
      })
    );
    assert(focusWorkspaceHtml.includes('Manage Goals'), 'FocusTaskWorkspace links to Manage Goals');
    assert(focusWorkspaceHtml.includes('Ship ARISE-Grade SaaS MVP'), 'FocusTaskWorkspace lists active Primary Goal');
    assert(
      !focusWorkspaceHtml.includes('Run 5km under 24 minutes') &&
        !focusWorkspaceHtml.includes('Read 15 minutes of reflective scripture daily'),
      'FocusTaskWorkspace excludes deleted/archived goals AND their m_goal_* mission tracks'
    );

    const journeyHtml = renderToStaticMarkup(
      React.createElement(MyJourneyView, {
        state,
        onUpdateJourney: () => {},
        onNavigateTab: () => {},
        soundEnabled: false,
        initialTab: 'becoming'
      })
    );
    assert(journeyHtml.includes('Manage Goals'), 'MyJourneyView provides Manage Goals entry point');
    assert(journeyHtml.includes('Ship ARISE-Grade SaaS MVP'), 'MyJourneyView surfaces active goals');

    if (typeof (globalThis as Record<string, unknown>).localStorage === 'undefined') {
      const store = new Map<string, string>();
      (globalThis as Record<string, unknown>).localStorage = {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, String(v)),
        removeItem: (k: string) => store.delete(k),
        clear: () => store.clear()
      };
    }
    const settingsHtml = renderToStaticMarkup(
      React.createElement(
        ThemeProvider,
        null,
        React.createElement(SettingsView, {
          settings: state.settings,
          character: state.character,
          onUpdateSettings: () => {},
          onResetProgress: () => {},
          onImportState: () => {},
          fullState: state,
          soundEnabled: false,
          onUpdateLifeCalendarSettings: () => {},
          onOpenManageGoals: () => {}
        })
      )
    );
    assert(settingsHtml.includes('Manage Personal Goals'), 'SettingsView includes Manage Personal Goals section');
    assert(settingsHtml.includes('Ship ARISE-Grade SaaS MVP'), 'SettingsView displays current Primary Goal');
    console.log('PASS [UI]: All views render synchronized Goals, Daily Quests, and Focus Command Center cleanly');
  }
}

runGoalManagementTests();
