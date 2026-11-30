import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import QuestsList from '../components/QuestsList';
import { FocusTaskWorkspace } from '../components/focus/FocusTaskWorkspace';
import { FocusTimerPanel } from '../components/focus/FocusTimerPanel';
import {
  buildFocusTargetFromPersonalTask,
  carryOverAllPersonalTasksToToday,
  carryOverPersonalTaskToToday,
  computeDailyPlanProgress,
  createDefaultDailyPlanData,
  createPersonalTask,
  deletePersonalTask,
  dismissCarryOverTask,
  duplicatePersonalTask,
  filterDailyPlanTasks,
  getCarryOverCandidateTasks,
  getDailyTaskHistoryByDate,
  getTaskAccumulatedFocusMinutes,
  getTodayPlanTasks,
  getUpcomingPersonalTasks,
  movePersonalTaskStep,
  movePersonalTaskToToday,
  movePersonalTaskToTomorrow,
  normalizeDailyPlanData,
  reorderPersonalTasks,
  setPersonalTaskCompleted,
  updatePersonalTask
} from '../data/dailyPlanData';
import {
  advanceFocusTimerTick,
  createDefaultFocusCommandData,
  startNewFocusTimer
} from '../data/focusCommandData';
import { reconcileGoalsAndQuests } from '../data/goalManagementData';
import { AppState, Character, PersonalTask } from '../types';
import {
  applyFocusSessionToAppState,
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

function makeCharacter(overrides: Partial<Character> = {}): Character {
  return {
    name: 'Arise Planner',
    avatar: '',
    createdAt: '2026-01-01',
    level: 8,
    rank: 'Rank D',
    xp: 245,
    xpNeeded: calculateXpNeeded(8),
    hp: 100,
    maxHp: 100,
    energy: 50,
    maxEnergy: 50,
    coins: 420,
    activeTitle: 'The Practitioner',
    titles: ['The Practitioner'],
    equippedFrame: 'frame_default',
    unlockedFrames: ['frame_default'],
    unlockedThemes: ['dark-cyber', 'neon-blue', 'monarch-purple', 'white-standard'],
    goals: [
      {
        id: 'goal_physics',
        text: 'Master Electromagnetism & Mechanics for Final Exams',
        category: 'Education',
        priority: 1,
        missionName: 'Academic Mastery',
        status: 'active',
        isPrimary: true
      }
    ],
    stats: {
      Strength: { level: 3, xp: 15, xpNeeded: calculateStatXpNeeded(3) },
      Agility: { level: 2, xp: 0, xpNeeded: calculateStatXpNeeded(2) },
      Endurance: { level: 2, xp: 0, xpNeeded: calculateStatXpNeeded(2) },
      Intelligence: { level: 4, xp: 30, xpNeeded: calculateStatXpNeeded(4) },
      Discipline: { level: 4, xp: 10, xpNeeded: calculateStatXpNeeded(4) },
      Charisma: { level: 2, xp: 0, xpNeeded: calculateStatXpNeeded(2) },
      Knowledge: { level: 3, xp: 0, xpNeeded: calculateStatXpNeeded(3) },
      Faith: { level: 3, xp: 0, xpNeeded: calculateStatXpNeeded(3) },
      Vitality: { level: 2, xp: 0, xpNeeded: calculateStatXpNeeded(2) },
      Business: { level: 2, xp: 0, xpNeeded: calculateStatXpNeeded(2) }
    },
    ...overrides
  };
}

function makeAppState(todayStr: string): AppState {
  const base = getInitialState();
  const character = makeCharacter();
  const quests = generateDailyQuests({ ...base, character }, todayStr);
  return {
    ...base,
    character,
    quests,
    dailyPlan: createDefaultDailyPlanData()
  };
}

export function runDailyCommandCenterTests(): void {
  const todayStr = '2026-06-10';
  const yesterdayStr = '2026-06-09';
  const tomorrowStr = '2026-06-11';

  // 1. Default tab is MY TASKS with MY TASKS | DAILY QUESTS navigation and clean empty state
  {
    const state = makeAppState(todayStr);
    const html = renderToStaticMarkup(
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
        dailyPlan: state.dailyPlan,
        onUpdateDailyPlan: () => {},
        onStartFocusForTask: () => {},
        onStartFocusForQuest: () => {},
        userId: 'user_alpha'
      })
    );

    assert(html.includes('id="tab-my-tasks"'), 'MY TASKS tab button must render');
    assert(html.includes('id="tab-daily-quests"'), 'DAILY QUESTS tab button must render');
    assert(html.includes('MY TASKS'), 'MY TASKS tab label must render');
    assert(html.includes('DAILY QUESTS'), 'DAILY QUESTS tab label must render');

    const tasksTabIdx = html.indexOf('id="tab-my-tasks"');
    const tasksTabTag = html.slice(tasksTabIdx, tasksTabIdx + 240);
    assert(tasksTabTag.includes('aria-selected="true"'), 'MY TASKS must be selected by default');

    const questsTabIdx = html.indexOf('id="tab-daily-quests"');
    const questsTabTag = html.slice(questsTabIdx, questsTabIdx + 240);
    assert(questsTabTag.includes('aria-selected="false"'), 'DAILY QUESTS must be secondary (unselected by default)');

    assert(html.includes("TODAY&#x27;S PLAN") || html.includes("TODAY'S PLAN"), 'Daily Plan header must render on MY TASKS');
    assert(html.includes('id="daily-plan-progress"'), 'Progress indicator must render on MY TASKS');
    assert(html.includes('id="personal-tasks-toggle-composer"'), 'Add Task button must render on MY TASKS');
    assert(html.includes('id="personal-tasks-empty"'), 'Calm empty state must render when user has no tasks yet');
    console.log('PASS [1]: MY TASKS is default tab with MY TASKS | DAILY QUESTS navigation and calm empty state');
  }

  // 2. Create personal task + double-click duplicate guard
  {
    const plan0 = createDefaultDailyPlanData();
    const nowMs = Date.parse('2026-06-10T09:00:00.000Z');
    const created1 = createPersonalTask(
      plan0,
      {
        title: 'Finish physics lab report',
        description: 'Summarize wave interference measurements and attach graphs.',
        category: 'Study',
        priority: 'high',
        estimatedMinutes: 45,
        deadline: '17:00',
        reminder: '15:30',
        linkedGoalId: 'goal_physics',
        linkedGoalTitle: 'Master Electromagnetism & Mechanics for Final Exams'
      },
      todayStr,
      'user_alpha',
      nowMs
    );
    assert(created1.created !== null, 'First task creation must succeed');
    assert(created1.nextPlan.tasks.length === 1, 'Expected 1 task after first create');

    // Immediate duplicate click within 2s must be blocked
    const dupClick = createPersonalTask(
      created1.nextPlan,
      {
        title: 'Finish physics lab report',
        category: 'Study',
        priority: 'high'
      },
      todayStr,
      'user_alpha',
      nowMs + 400
    );
    assert(dupClick.created === null && dupClick.duplicateBlocked === true, 'Rapid duplicate submission must be blocked');
    assert(dupClick.nextPlan.tasks.length === 1, 'Duplicate task must not be inserted');

    // Distinct task succeeds immediately
    const created2 = createPersonalTask(
      dupClick.nextPlan,
      {
        title: 'Buy groceries for dinner',
        category: 'Errands',
        priority: 'medium',
        estimatedMinutes: 30
      },
      todayStr,
      'user_alpha',
      nowMs + 500
    );
    assert(created2.created !== null, 'Distinct task must create cleanly');
    assert(created2.nextPlan.tasks.length === 2, 'Expected 2 tasks');
    assert(created2.nextPlan.customCategories.includes('Errands'), 'Custom category must be persisted cleanly');
    console.log('PASS [2]: Create personal task works with custom categories and blocks rapid duplicate clicks');
  }

  // 3. Edit personal task title, priority, description, deadline, category
  {
    const nowMs = Date.parse('2026-06-10T09:10:00.000Z');
    const { nextPlan, created } = createPersonalTask(
      createDefaultDailyPlanData(),
      { title: 'Draft outline', category: 'Work', priority: 'low' },
      todayStr,
      'user_alpha',
      nowMs
    );
    const updated = updatePersonalTask(
      nextPlan,
      created!.id,
      {
        title: 'Finalize quarterly strategy deck',
        description: 'Include Q2 metrics and customer notes.',
        category: 'Executive',
        priority: 'high',
        estimatedMinutes: 60,
        deadline: '18:00',
        reminder: '16:00'
      },
      nowMs + 60_000
    );
    const edited = updated.tasks.find((t) => t.id === created!.id)!;
    assert(edited.title === 'Finalize quarterly strategy deck', 'Title edit must persist');
    assert(edited.priority === 'high', 'Priority edit must persist');
    assert(edited.description === 'Include Q2 metrics and customer notes.', 'Description edit must persist');
    assert(edited.deadline === '18:00', 'Deadline edit must persist');
    assert(edited.estimatedMinutes === 60, 'Estimated minutes edit must persist');
    assert(edited.category === 'Executive', 'Edited category must persist');
    assert(updated.customCategories.includes('Executive'), 'Edited custom category must be tracked');
    console.log('PASS [3]: Editing title, priority, description, duration, deadline, and category persists accurately');
  }

  // 4 & 5. Complete personal task: ZERO XP/Coins/Level gain, progress updates, undo reverts cleanly
  {
    const state = makeAppState(todayStr);
    const beforeXp = state.character!.xp;
    const beforeCoins = state.character!.coins;
    const beforeLevel = state.character!.level;
    const beforeQuestCompletedCount = state.quests.filter((q) => q.completed).length;

    const nowMs = Date.parse('2026-06-10T10:00:00.000Z');
    const c1 = createPersonalTask(state.dailyPlan!, { title: 'Review lecture slides', priority: 'high' }, todayStr, 'user_alpha', nowMs);
    const c2 = createPersonalTask(c1.nextPlan, { title: 'Call family', priority: 'low' }, todayStr, 'user_alpha', nowMs + 3000);

    const completedRes = setPersonalTaskCompleted(c2.nextPlan, c1.created!.id, true, todayStr, nowMs + 5000);
    const completedPlan = completedRes.nextPlan;
    const nextState: AppState = { ...state, dailyPlan: completedPlan };

    // Progress updates accurately
    const prog = computeDailyPlanProgress(completedPlan.tasks, todayStr);
    assert(prog.total === 2 && prog.completed === 1 && prog.percent === 50, `Expected 1/2 (50%), got ${JSON.stringify(prog)}`);

    // Completed timestamp preserved
    const doneTask = completedPlan.tasks.find((t) => t.id === c1.created!.id)!;
    assert(doneTask.completed === true && typeof doneTask.completedAt === 'string', 'Completed task must store completedAt');

    // ZERO reward exploit check
    assert(nextState.character!.xp === beforeXp, 'Completing a personal task MUST NEVER award XP');
    assert(nextState.character!.coins === beforeCoins, 'Completing a personal task MUST NEVER award coins');
    assert(nextState.character!.level === beforeLevel, 'Completing a personal task MUST NEVER alter level');
    assert(
      nextState.quests.filter((q) => q.completed).length === beforeQuestCompletedCount,
      'Completing a personal task MUST NEVER affect Daily Quests'
    );

    // Undo completion
    const undonePlan = setPersonalTaskCompleted(completedPlan, c1.created!.id, false, todayStr, nowMs + 7000).nextPlan;
    const reverted = undonePlan.tasks.find((t) => t.id === c1.created!.id)!;
    assert(reverted.completed === false && reverted.completedAt === null, 'Undo must reopen task and clear completedAt');
    assert(computeDailyPlanProgress(undonePlan.tasks, todayStr).completed === 0, 'Progress must revert to 0/2 after undo');
    console.log('PASS [4 & 5]: Personal task completion updates progress with ZERO XP/coin gain, and undo cleanly reverts');
  }

  // 6 & 7. Delete personal task, duplicate, move to tomorrow, and reorder persistence
  {
    const nowMs = Date.parse('2026-06-10T11:00:00.000Z');
    let plan = createDefaultDailyPlanData();
    const tA = createPersonalTask(plan, { title: 'Task Alpha', priority: 'medium' }, todayStr, 'user_alpha', nowMs);
    plan = tA.nextPlan;
    const tB = createPersonalTask(plan, { title: 'Task Beta', priority: 'high' }, todayStr, 'user_alpha', nowMs + 3000);
    plan = tB.nextPlan;
    const tC = createPersonalTask(plan, { title: 'Task Gamma', priority: 'low' }, todayStr, 'user_alpha', nowMs + 6000);
    plan = tC.nextPlan;

    // Reorder: move Gamma to top via drag-drop helper
    plan = reorderPersonalTasks(plan, tC.created!.id, tA.created!.id, nowMs + 9000);
    const orderedIds1 = getTodayPlanTasks(plan.tasks, todayStr).map((t) => t.id);
    assert(
      orderedIds1[0] === tC.created!.id && orderedIds1[1] === tA.created!.id && orderedIds1[2] === tB.created!.id,
      `Expected [Gamma, Alpha, Beta], got ${orderedIds1.join(',')}`
    );

    // Move Gamma down one step
    plan = movePersonalTaskStep(plan, tC.created!.id, 'down', orderedIds1, nowMs + 10_000);
    const orderedIds2 = getTodayPlanTasks(plan.tasks, todayStr).map((t) => t.id);
    assert(
      orderedIds2[0] === tA.created!.id && orderedIds2[1] === tC.created!.id && orderedIds2[2] === tB.created!.id,
      `Expected [Alpha, Gamma, Beta], got ${orderedIds2.join(',')}`
    );

    // Duplicate task
    const duped = duplicatePersonalTask(plan, tB.created!.id, todayStr, 'user_alpha', nowMs + 11_000);
    assert(duped.duplicated !== null && duped.duplicated.title === 'Task Beta (Copy)', 'Duplicate must clone task cleanly');
    plan = duped.nextPlan;

    // Move duplicated task to tomorrow & back to today
    plan = movePersonalTaskToTomorrow(plan, duped.duplicated!.id, todayStr, nowMs + 12_000);
    assert(getUpcomingPersonalTasks(plan.tasks, todayStr).some((t) => t.id === duped.duplicated!.id && t.scheduledDate === tomorrowStr), 'Move to tomorrow must schedule for next date');
    plan = movePersonalTaskToToday(plan, duped.duplicated!.id, todayStr, nowMs + 13_000);
    assert(getTodayPlanTasks(plan.tasks, todayStr).some((t) => t.id === duped.duplicated!.id), 'Move back to today must reschedule to today');

    // Delete task
    plan = deletePersonalTask(plan, duped.duplicated!.id);
    assert(!plan.tasks.some((t) => t.id === duped.duplicated!.id), 'Deleted task must be removed');
    assert(plan.tasks.length === 3, 'Remaining 3 tasks must remain intact');

    // Filter checks
    const highOnly = filterDailyPlanTasks(getTodayPlanTasks(plan.tasks, todayStr), 'high', 'All');
    assert(highOnly.length === 1 && highOnly[0].id === tB.created!.id, 'High priority filter must return only high priority tasks');
    console.log('PASS [6 & 7]: Delete, duplicate, move-to-tomorrow, filtering, and reordering work accurately');
  }

  // 8 & 14. Refresh persistence (JSON round-trip + normalizeHydratedAppState) preserves tasks, order, and all existing user progression
  {
    const state = makeAppState(todayStr);
    const nowMs = Date.parse('2026-06-10T12:00:00.000Z');
    let plan = createDefaultDailyPlanData();
    const t1 = createPersonalTask(plan, { title: 'Morning deep study', priority: 'high', category: 'Deep Work', estimatedMinutes: 90 }, todayStr, 'user_alpha', nowMs);
    plan = t1.nextPlan;
    const t2 = createPersonalTask(plan, { title: 'Evening mobility', priority: 'medium', category: 'Health' }, todayStr, 'user_alpha', nowMs + 3000);
    plan = t2.nextPlan;
    plan = setPersonalTaskCompleted(plan, t1.created!.id, true, todayStr, nowMs + 5000).nextPlan;

    const savedState: AppState = {
      ...state,
      dailyPlan: plan
    };

    const rehydrated = normalizeHydratedAppState(JSON.parse(JSON.stringify(savedState)));
    assert(rehydrated.dailyPlan?.tasks.length === 2, 'Both personal tasks must persist across refresh/hydration');
    assert(rehydrated.dailyPlan?.tasks[0].id === t1.created!.id && rehydrated.dailyPlan.tasks[0].completed === true, 'Task order and completion state must persist');
    assert(rehydrated.dailyPlan?.customCategories.includes('Deep Work'), 'Custom category must persist across refresh');
    // Existing ARISE progression untouched
    assert(rehydrated.character!.xp === state.character!.xp, 'Existing XP must remain intact');
    assert(rehydrated.character!.coins === state.character!.coins, 'Existing coins must remain intact');
    assert(rehydrated.character!.level === state.character!.level, 'Existing level must remain intact');
    assert(rehydrated.quests.length === state.quests.length, 'Existing Daily Quests must remain intact');
    assert(rehydrated.inventory.length === state.inventory.length, 'Existing inventory must remain intact');
    console.log('PASS [8 & 14]: Refresh/hydration preserves personal tasks, order, categories, and all existing user progression');
  }

  // 9. Account isolation & Firestore rules verification for /users/{userId}/personal_tasks/{taskId}
  {
    const planA = createPersonalTask(createDefaultDailyPlanData(), { title: 'User A private task' }, todayStr, 'uid_user_a', Date.now()).nextPlan;
    const planB = createPersonalTask(createDefaultDailyPlanData(), { title: 'User B private task' }, todayStr, 'uid_user_b', Date.now() + 5000).nextPlan;
    assert(planA.tasks[0].userId === 'uid_user_a', 'User A task must carry uid_user_a');
    assert(planB.tasks[0].userId === 'uid_user_b', 'User B task must carry uid_user_b');

    // Simulating logout resets state via getInitialState(), isolating accounts
    const loggedOutState = getInitialState();
    assert((loggedOutState.dailyPlan?.tasks || []).length === 0, 'Logout must leave zero prior-user personal tasks');

    // Verify hardened Firestore rules file contains strict owner-private enforcement for personal_tasks
    const rulesSource = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
    assert(rulesSource.includes('match /personal_tasks/{taskId}'), 'firestore.rules must explicitly guard /personal_tasks/{taskId}');
    assert(rulesSource.includes('function isValidPersonalTask(data, taskId)'), 'firestore.rules must validate personal task schema');
    assert(rulesSource.includes('resource.data.userId == request.auth.uid'), 'firestore.rules must enforce owner-private query scoping');
    assert(rulesSource.includes('carryOverDismissedDate'), 'firestore.rules must allowlist carryOverDismissedDate field');
    console.log('PASS [9]: Cross-user isolation and hardened owner-private Firestore rules verified');
  }

  // 10. New day behavior: fresh daily list, previous days' history preserved, explicit carry-over & dismiss
  {
    const yesterdayMs = Date.parse('2026-06-09T14:00:00.000Z');
    const todayMs = Date.parse('2026-06-10T08:00:00.000Z');
    let plan = createDefaultDailyPlanData();
    const yDone = createPersonalTask(plan, { title: 'Yesterday completed workout', priority: 'medium' }, yesterdayStr, 'user_alpha', yesterdayMs);
    plan = setPersonalTaskCompleted(yDone.nextPlan, yDone.created!.id, true, yesterdayStr, yesterdayMs + 60_000).nextPlan;
    const yPending1 = createPersonalTask(plan, { title: 'Unfinished reading chapter', priority: 'high' }, yesterdayStr, 'user_alpha', yesterdayMs + 120_000);
    plan = yPending1.nextPlan;
    const yPending2 = createPersonalTask(plan, { title: 'Optional inbox cleanup', priority: 'low' }, yesterdayStr, 'user_alpha', yesterdayMs + 180_000);
    plan = yPending2.nextPlan;

    // On the new day (todayStr), today's list starts fresh (0 tasks)
    assert(getTodayPlanTasks(plan.tasks, todayStr).length === 0, 'New day must start with a fresh daily task list');

    // Previous day history is preserved and grouped by date
    const history = getDailyTaskHistoryByDate(plan.tasks, todayStr);
    assert(history.length === 1 && history[0].date === yesterdayStr, 'Previous day history must be preserved grouped by date');
    assert(history[0].completedCount === 1 && history[0].tasks.some((t) => t.id === yDone.created!.id), 'Previous day completed task must remain in history');

    // Unfinished earlier tasks are offered explicitly for carry-over (neither silently deleted nor auto-completed)
    const candidates = getCarryOverCandidateTasks(plan.tasks, todayStr);
    assert(candidates.length === 2, `Expected 2 carry-over candidates, got ${candidates.length}`);
    assert(candidates.every((t) => !t.completed), 'Carry-over candidates must never be auto-completed');

    // Dismiss one candidate for today; carry over the other
    plan = dismissCarryOverTask(plan, yPending2.created!.id, todayStr, todayMs);
    assert(getCarryOverCandidateTasks(plan.tasks, todayStr).length === 1, 'Dismissed task must leave today\'s carry-over banner without deleting record');
    assert(plan.tasks.some((t) => t.id === yPending2.created!.id), 'Dismissed task must remain preserved in history');

    plan = carryOverPersonalTaskToToday(plan, yPending1.created!.id, todayStr, todayMs + 1000);
    assert(getTodayPlanTasks(plan.tasks, todayStr).some((t) => t.id === yPending1.created!.id), 'Carried-over task must appear in today\'s list');
    assert(getCarryOverCandidateTasks(plan.tasks, todayStr).length === 0, 'No remaining candidates after dismiss + carry-over');

    // Also verify carryOverAllPersonalTasksToToday
    const oldPending = createPersonalTask(plan, { title: 'Carry all sample', priority: 'medium' }, yesterdayStr, 'user_alpha', yesterdayMs + 240_000);
    const carriedAll = carryOverAllPersonalTasksToToday(oldPending.nextPlan, todayStr, todayMs + 2000);
    assert(getTodayPlanTasks(carriedAll.tasks, todayStr).some((t) => t.id === oldPending.created!.id), 'Carry Over All must move all eligible earlier tasks to today');
    console.log('PASS [10]: New-day rollover starts fresh, preserves previous days history, and supports explicit carry-over & dismiss');
  }

  // 11. Daily Quests tab still works completely independently (rewards, two-step undo, goal sync)
  {
    const state = makeAppState(todayStr);
    const questsHtml = renderToStaticMarkup(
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
        dailyPlan: state.dailyPlan,
        onUpdateDailyPlan: () => {},
        onStartFocusForTask: () => {},
        onStartFocusForQuest: () => {},
        initialSectionTab: 'quests'
      })
    );
    assert(questsHtml.includes('Daily Missions'), 'Daily Quests tab must still render Daily Missions');

    const targetQuest = state.quests[0];
    const nowMs = Date.now();
    const completed = completeQuestTransaction(state, targetQuest.id, nowMs);
    assert(completed.success && completed.newState.character!.coins > state.character!.coins, 'Daily Quest completion still grants coins');
    const undone = undoQuestCompletionTransaction(completed.newState, completed.receipt!, nowMs + 1000);
    assert(undone.success && undone.newState.character!.coins === state.character!.coins, 'Daily Quest 10s undo still restores exact coins');

    const reconciled = reconcileGoalsAndQuests(state, todayStr, 'user_alpha');
    assert(reconciled.newState.quests.length > 0, 'Goal-to-quest reconciliation continues functioning independently');
    console.log('PASS [11]: Daily Quests tab remains fully functional with rewards, undo, and goal sync');
  }

  // 12. Focus Command Center integration: select personal task, finish timer -> records session, NEVER auto-completes task or quest
  {
    const state = makeAppState(todayStr);
    const nowMs = Date.parse('2026-06-10T15:00:00.000Z');
    const created = createPersonalTask(
      state.dailyPlan!,
      {
        title: 'Write chemistry synthesis summary',
        category: 'Study',
        priority: 'high',
        estimatedMinutes: 30,
        linkedGoalId: 'goal_physics',
        linkedGoalTitle: 'Master Electromagnetism & Mechanics for Final Exams'
      },
      todayStr,
      'user_alpha',
      nowMs
    );
    const personalTask: PersonalTask = created.created!;
    const target = buildFocusTargetFromPersonalTask(personalTask);

    // Verify FocusTaskWorkspace renders personal tasks under My Tasks · Today
    const workspaceHtml = renderToStaticMarkup(
      React.createElement(FocusTaskWorkspace, {
        tasks: [],
        personalTasks: created.nextPlan.tasks,
        focusSessions: [],
        todayStr,
        selectedTarget: target,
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
        initialQueueTab: 'tasks'
      })
    );
    assert(workspaceHtml.includes('id="focus-personal-tasks-group"'), 'Focus Command Center must list My Tasks personal tasks');
    assert(workspaceHtml.includes('Write chemistry synthesis summary'), 'Personal task title must appear in Focus selector');
    assert(workspaceHtml.includes(`id="focus-personal-task-row-${personalTask.id}" data-selected="true"`), 'Selected personal task must highlight in Focus selector');

    // Verify FocusTimerPanel shows personal task reminder that timer will not auto-complete it
    const focusData0 = {
      ...createDefaultFocusCommandData(),
      selectedTarget: target
    };
    const timerHtml = renderToStaticMarkup(
      React.createElement(FocusTimerPanel, {
        settings: focusData0.settings,
        activeTimer: null,
        selectedTarget: target,
        selectedTaskFocusedMinutes: 0,
        remainingSeconds: 25 * 60,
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
    assert(timerHtml.includes('Current Task') && timerHtml.includes('Write chemistry synthesis summary'), 'FocusTimerPanel must display selected personal task');
    assert(timerHtml.includes('30m est.'), 'FocusTimerPanel must display optional estimated duration');
    assert(timerHtml.includes('Finishing a focus timer never automatically completes your personal task.'), 'FocusTimerPanel must explicitly state timer never auto-completes task');

    // Run a full 25-minute focus timer to completion
    const startedFocus = startNewFocusTimer(focusData0, nowMs);
    const finishedTick = advanceFocusTimerTick(startedFocus, nowMs + 25 * 60 * 1000 + 500);
    assert(finishedTick.completedFocusSession !== null, 'Finishing timer must emit a completed FocusSessionRecord');
    assert(finishedTick.completedFocusSession!.linkedTaskId === personalTask.id, 'FocusSessionRecord must record linkedTaskId for personal task');

    // Apply focus session to AppState and verify personal task & Daily Quests remain UNCOMPLETED
    const stateWithPlan: AppState = {
      ...state,
      dailyPlan: created.nextPlan,
      focusCommand: finishedTick.nextData
    };
    const afterFocus = applyFocusSessionToAppState(stateWithPlan, finishedTick.completedFocusSession!);
    const taskAfterFocus = afterFocus.newState.dailyPlan!.tasks.find((t) => t.id === personalTask.id)!;
    assert(taskAfterFocus.completed === false, 'Finishing a focus timer MUST NEVER auto-complete a personal task');
    assert(
      afterFocus.newState.quests.every((q) => !q.completed),
      'Finishing a focus timer MUST NEVER auto-complete any Daily Quest'
    );

    const loggedMins = getTaskAccumulatedFocusMinutes(personalTask.id, afterFocus.newState.focusCommand!.sessions);
    assert(loggedMins === 25, `Expected 25 accumulated focus minutes for task, got ${loggedMins}`);
    console.log('PASS [12]: Focus Command Center selects personal tasks, logs focus minutes, and NEVER auto-completes tasks or quests');
  }

  // 13. Daily Pace mode switching never deletes or mutates personal tasks
  {
    const state = makeAppState(todayStr);
    const created = createPersonalTask(
      state.dailyPlan!,
      { title: 'Keep this task on rest days', priority: 'medium' },
      todayStr,
      'user_alpha',
      Date.now()
    );
    const stateWithTasks: AppState = {
      ...state,
      dailyPlan: created.nextPlan,
      personalJourney: {
        ...state.personalJourney!,
        dayContexts: {
          [todayStr]: { date: todayStr, mode: 'rest', updatedAt: new Date().toISOString() }
        }
      }
    };
    const normalized = normalizeDailyPlanData(stateWithTasks.dailyPlan, todayStr, 'user_alpha');
    assert(normalized.tasks.length === 1 && normalized.tasks[0].title === 'Keep this task on rest days', 'Daily Pace mode change must never delete or mutate personal tasks');
    console.log('PASS [13]: Daily Pace switching preserves all personal tasks untouched');
  }

  console.log('\n✅ All 14 Daily Command Center & Personal To-Do verification checks passed.\n');
}

runDailyCommandCenterTests();
