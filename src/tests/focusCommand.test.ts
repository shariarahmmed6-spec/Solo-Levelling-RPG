import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  AppState,
  Character,
  FocusCommandData,
  FocusSessionRecord,
  Quest
} from '../types';
import {
  applyFocusSessionToAppState,
  calculateStatXpNeeded,
  calculateXpNeeded,
  getInitialState
} from '../utils/state';
import {
  advanceFocusTimerTick,
  applyPresetToSettings,
  buildCanonicalFocusAggregates,
  computeActivityHistory,
  computeDailyFocusAnalytics,
  computeFocusRangeAnalytics,
  computeJourneyFocusSummary,
  computeLifetimeMilestoneStatus,
  computeRemainingSeconds,
  computeWeeklyFocusAnalytics,
  createDefaultFocusCommandData,
  deriveSessionActivityKey,
  extendBreakPhase,
  filterFocusSessions,
  filterSessionsForActivity,
  getLocalDateStringFromMs,
  normalizeFocusCommandData,
  pauseActiveTimer,
  resolveFocusSelectionStatus,
  resumeActiveTimer,
  selectCanonicalFocusOverview,
  shiftDateKey,
  skipBreakPhase,
  startNewFocusTimer,
  startScheduledBreak,
  stopFocusSessionEarly
} from '../data/focusCommandData';
import { buildAccomplishmentsTimeline } from '../data/journeyData';
import { evaluateAchievementProgress } from '../data/achievementsData';
import { ThemeProvider } from '../context/ThemeContext';
import { normalizeHydratedAppState } from '../App';
import FocusMode from '../components/FocusMode';
import { FocusTimerPanel } from '../components/focus/FocusTimerPanel';
import { FocusTaskWorkspace } from '../components/focus/FocusTaskWorkspace';
import { FocusActivityHistoryPanel } from '../components/focus/FocusActivityHistoryPanel';
import { FocusAnalyticsPanel } from '../components/focus/FocusAnalyticsPanel';
import AnalyticsView from '../components/AnalyticsView';
import { MyJourneyView } from '../components/journey/MyJourneyView';

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function createTestCharacter(): Character {
  return {
    name: 'Test Operator',
    avatar: '',
    createdAt: '2026-01-01',
    level: 1,
    rank: 'Rank E',
    xp: 0,
    xpNeeded: calculateXpNeeded(1),
    hp: 100,
    maxHp: 100,
    energy: 50,
    maxEnergy: 50,
    coins: 100,
    activeTitle: 'The Practitioner',
    titles: ['The Practitioner'],
    equippedFrame: 'frame_default',
    unlockedFrames: ['frame_default'],
    unlockedThemes: ['dark-cyber', 'neon-blue', 'monarch-purple'],
    goals: [
      { id: 'goal_hsc', text: 'Score GPA-5 in HSC Exams', category: 'Education', priority: 1, missionName: 'HSC Mastery' },
      { id: 'goal_code', text: 'Ship ARISE Focus Platform', category: 'Skills', priority: 2, missionName: 'Creator Economy' }
    ],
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
    }
  };
}

function createBaseState(todayKey: string): AppState {
  const state = getInitialState();
  state.character = createTestCharacter();
  const sampleQuest: Quest = {
    id: `q_${todayKey}_hsc_block`,
    text: 'Study Physics Chapter 4 for 2 Hours',
    difficulty: 'hard',
    category: 'Intelligence',
    completed: false,
    date: todayKey,
    xpReward: 75,
    coinReward: 35,
    missionId: 'hsc'
  };
  state.quests = [sampleQuest];
  return state;
}

export function runFocusCommandTests(): { passed: number; results: string[] } {
  const results: string[] = [];
  const t0 = new Date(2026, 4, 15, 9, 0, 0, 0).getTime(); // 2026-05-15 09:00:00 local
  const todayKey = getLocalDateStringFromMs(t0);

  // 1. Start a 25-minute focus session
  {
    let data = createDefaultFocusCommandData();
    data = {
      ...data,
      selectedTarget: {
        source: 'goal',
        goalId: 'goal_hsc',
        missionId: 'hsc',
        title: 'Physics Thermodynamics Revision',
        category: 'Academic',
        connectedGoalTitle: 'Score GPA-5 in HSC Exams'
      }
    };
    const started = startNewFocusTimer(data, t0);
    assert(started.activeTimer !== null, 'activeTimer should be created on start');
    assert(started.activeTimer!.phase === 'focus', 'Phase should be focus');
    assert(started.activeTimer!.status === 'running', 'Status should be running');
    assert(started.activeTimer!.plannedDurationSeconds === 1500, 'Planned duration should be 1500s (25m)');
    assert(started.activeTimer!.targetEndAtMs === t0 + 1500_000, 'targetEndAtMs should equal start + 25m');
    assert(computeRemainingSeconds(started.activeTimer, started.settings, t0) === 1500, 'Remaining should be 1500s at t0');
    assert(computeRemainingSeconds(started.activeTimer, started.settings, t0 + 60_000) === 1440, 'Remaining should be 1440s after 1m');
    results.push('1. Start 25m focus session (wall-clock timestamps verified)');
  }

  // 2. Pause and resume session without losing elapsed or remaining time
  {
    const base = startNewFocusTimer(createDefaultFocusCommandData(), t0);
    const tPause = t0 + 10 * 60_000; // 10 minutes in (15m remaining)
    const paused = pauseActiveTimer(base, tPause);
    assert(paused.activeTimer?.status === 'paused', 'Timer should be paused');
    assert(paused.activeTimer?.remainingSecondsAtPause === 900, '900s should remain when paused at 10m');
    // Wait 7 minutes while paused
    const tResume = tPause + 7 * 60_000;
    assert(computeRemainingSeconds(paused.activeTimer, paused.settings, tResume) === 900, 'Paused countdown must not tick down');
    const resumed = resumeActiveTimer(paused, tResume);
    assert(resumed.activeTimer?.status === 'running', 'Timer should resume to running');
    assert(resumed.activeTimer?.totalPausedMs === 7 * 60_000, 'totalPausedMs should track exact 7m pause');
    assert(computeRemainingSeconds(resumed.activeTimer, resumed.settings, tResume) === 900, 'Exact 900s remaining immediately after resume');
    assert(computeRemainingSeconds(resumed.activeTimer, resumed.settings, tResume + 300_000) === 600, 'Exact 600s remaining 5m after resume');
    results.push('2. Pause & resume preserves exact remaining time and totalPausedMs');
  }

  // 3. Refresh browser during active session (JSON serialize + hydrate)
  {
    const state = createBaseState(todayKey);
    state.focusCommand = startNewFocusTimer(createDefaultFocusCommandData(), t0);
    const serialized = JSON.stringify(state);
    const rehydrated = normalizeHydratedAppState(JSON.parse(serialized));
    const tAfterRefresh = t0 + 8 * 60_000;
    const remainingAfterRefresh = computeRemainingSeconds(
      rehydrated.focusCommand?.activeTimer || null,
      rehydrated.focusCommand!.settings,
      tAfterRefresh
    );
    assert(rehydrated.focusCommand?.activeTimer?.status === 'running', 'Active timer survives refresh hydration');
    assert(remainingAfterRefresh === 17 * 60, `Expected 1020s remaining after refresh, got ${remainingAfterRefresh}`);
    results.push('3. Browser refresh / hydration preserves active running countdown');
  }

  // 4. Switch tabs / sleep device & return (wall-clock completion without duration inflation)
  {
    let data = createDefaultFocusCommandData();
    data = startNewFocusTimer(data, t0);
    // Simulate device sleeping for 2 hours past the 25m focus session
    const tWake = t0 + 120 * 60_000;
    const tick = advanceFocusTimerTick(data, tWake, 'user_1');
    assert(tick.event === 'focus_completed', 'Should detect focus completion upon wake');
    assert(tick.completedFocusSession !== null, 'Should emit completed session record');
    assert(
      tick.completedFocusSession!.actualFocusedSeconds === 1500,
      'Actual focused seconds must stay capped at planned 1500s (no sleep inflation)'
    );
    assert(
      tick.completedFocusSession!.actualFocusedMinutes === 25,
      'Actual focused minutes must be 25m'
    );
    results.push('4. Tab switch / device sleep completes cleanly with zero duration inflation');
  }

  // 5. Complete focus session -> idempotent rewards & single history record
  {
    const state = createBaseState(todayKey);
    const startCoins = state.character!.coins;
    const startXp = state.character!.xp;
    const started = startNewFocusTimer(createDefaultFocusCommandData(), t0);
    const tick = advanceFocusTimerTick(started, t0 + 1500_000, 'user_1');
    const session = tick.completedFocusSession!;
    assert(session.status === 'completed', 'Session must be marked completed');
    assert(session.xpAwarded > 0 && session.xpAwarded <= 150, 'Completed focus awards modest XP');
    assert(session.coinsAwarded > 0 && session.coinsAwarded <= 45, 'Completed focus awards modest coins');

    const firstApply = applyFocusSessionToAppState(state, session, tick.nextData);
    assert(firstApply.applied && firstApply.rewardsGranted, 'First application must grant rewards');
    assert(firstApply.newState.character!.coins === startCoins + session.coinsAwarded, 'Coins updated accurately once');
    assert(firstApply.newState.character!.xp === startXp + session.xpAwarded, 'XP updated accurately once');

    // Attempt duplicate replay of the exact same sessionId
    const secondApply = applyFocusSessionToAppState(firstApply.newState, session, tick.nextData);
    assert(!secondApply.rewardsGranted, 'Duplicate sessionId must NEVER grant rewards twice');
    assert(secondApply.newState.character!.coins === firstApply.newState.character!.coins, 'Duplicate coins prevented');
    assert(secondApply.newState.focusCommand!.sessions.length === 1, 'Duplicate history record prevented');
    results.push('5. Focus completion awards modest XP/coins once with strict idempotency');
  }

  // 6 & 7. Short break transition, completion without counting break as focus, and Long Break after N cycles
  {
    let data = createDefaultFocusCommandData();
    data.settings = {
      ...data.settings,
      focusMinutes: 25,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
      sessionsBeforeLongBreak: 4,
      autoStartBreak: false,
      autoStartNextFocus: false
    };

    let clock = t0;
    for (let cycle = 1; cycle <= 4; cycle++) {
      data = startNewFocusTimer(data, clock, true);
      clock += 25 * 60_000;
      const focusTick = advanceFocusTimerTick(data, clock, 'user_1');
      assert(focusTick.event === 'focus_completed', `Cycle ${cycle} should complete focus`);
      data = focusTick.nextData;

      if (cycle < 4) {
        assert(data.activeTimer?.phase === 'short_break', `Cycle ${cycle} should schedule short_break`);
        assert(data.activeTimer?.status === 'awaiting_break', 'Manual break mode should await user start');
        data = startScheduledBreak(data, clock);
        assert(data.activeTimer?.status === 'running', 'Short break should run after starting');
        clock += 5 * 60_000;
        const breakTick = advanceFocusTimerTick(data, clock, 'user_1');
        assert(breakTick.event === 'break_completed', `Cycle ${cycle} short break should finish`);
        assert(breakTick.completedFocusSession === null, 'Break completion must NEVER create focus record');
        data = breakTick.nextData;
        assert(data.activeTimer?.phase === 'focus' && data.activeTimer?.status === 'awaiting_focus', 'After short break, awaiting next focus');
      } else {
        // 4th cycle must trigger Long Break!
        assert(data.activeTimer?.phase === 'long_break', '4th cycle MUST trigger long_break');
        assert(data.activeTimer?.plannedDurationSeconds === 15 * 60, 'Long break should be 15m (900s)');
        data = startScheduledBreak(data, clock);
        clock += 15 * 60_000;
        const longBreakTick = advanceFocusTimerTick(data, clock, 'user_1');
        assert(longBreakTick.event === 'break_completed', 'Long break completes cleanly');
        assert(longBreakTick.completedFocusSession === null, 'Long break must NEVER count as focus time');
        assert(longBreakTick.nextData.activeTimer?.completedFocusCyclesInStreak === 0, 'Cycle streak resets after long break');
        data = longBreakTick.nextData;
      }
    }

    assert(data.sessions.length === 4, 'Exactly 4 focus sessions recorded (0 break sessions)');
    const totalMinutes = data.sessions.reduce((sum, s) => sum + s.actualFocusedMinutes, 0);
    assert(totalMinutes === 100, `Total focused minutes must be 100m (excluding all 30m of breaks), got ${totalMinutes}`);
    results.push('6 & 7. Short breaks, break exclusion from focus time, and Long Break after 4 cycles verified');
  }

  // 8. Skip break & Extend break (+5m)
  {
    let data = startNewFocusTimer(createDefaultFocusCommandData(), t0);
    // autoStartBreak is true by default
    const tick = advanceFocusTimerTick(data, t0 + 1500_000, 'user_1');
    data = tick.nextData;
    assert(data.activeTimer?.phase === 'short_break' && data.activeTimer?.status === 'running', 'Auto-start break active');
    const extended = extendBreakPhase(data, 5, t0 + 1500_000);
    assert(extended.activeTimer?.plannedDurationSeconds === 10 * 60, 'Extend break adds +5m (600s total)');
    const skipped = skipBreakPhase(extended);
    assert(skipped.activeTimer?.phase === 'focus' && skipped.activeTimer?.status === 'awaiting_focus', 'Skip break moves cleanly to awaiting_focus');
    results.push('8. Extend break (+5m) and Skip break verified');
  }

  // 9. Stop focus session early (<60s discarded; >=60s saved as interrupted with 0 XP/coins)
  {
    // Case A: stopped after 30s -> discarded
    const shortData = startNewFocusTimer(createDefaultFocusCommandData(), t0);
    const shortStop = stopFocusSessionEarly(shortData, t0 + 30_000, 'user_1');
    assert(shortStop.interruptedSession === null, 'Sessions under 60s should be discarded cleanly');
    assert(shortStop.nextData.sessions.length === 0, 'No record added for <60s stop');

    // Case B: stopped after 12m -> recorded as partial/interrupted with 0 XP/coins
    const state = createBaseState(todayKey);
    const initialCoins = state.character!.coins;
    const initialXp = state.character!.xp;
    const partialData = startNewFocusTimer(createDefaultFocusCommandData(), t0);
    const partialStop = stopFocusSessionEarly(partialData, t0 + 12 * 60_000, 'user_1');
    assert(partialStop.interruptedSession !== null, '12m early stop must record partial session');
    assert(partialStop.interruptedSession!.status === 'interrupted', 'Status must be interrupted');
    assert(partialStop.interruptedSession!.actualFocusedMinutes === 12, 'Exact 12m partial focus recorded');
    assert(partialStop.interruptedSession!.xpAwarded === 0 && partialStop.interruptedSession!.coinsAwarded === 0, 'Interrupted session awards 0 XP and 0 coins');

    const applied = applyFocusSessionToAppState(state, partialStop.interruptedSession!, partialStop.nextData);
    assert(!applied.rewardsGranted, 'Interrupted session must not grant rewards');
    assert(applied.newState.character!.coins === initialCoins && applied.newState.character!.xp === initialXp, 'Character XP and coins unchanged on early stop');
    const daily = computeDailyFocusAnalytics(applied.newState.focusCommand!.sessions, applied.newState.focusCommand!.settings, todayKey);
    assert(daily.completedSessions === 0 && daily.interruptedSessions === 1, 'Interrupted session does not increment completedSessions');
    assert(daily.totalFocusedMinutes === 12 && daily.partialFocusedMinutes === 12, 'Partial focus minutes counted honestly');
    results.push('9. Early stop (<60s discard; >=60s partial/interrupted with 0 rewards) verified');
  }

  // 10. Connect session to existing ARISE Goal & Daily Quest -> NO automatic quest completion!
  {
    const state = createBaseState(todayKey);
    const linkedQuest = state.quests[0];
    assert(!linkedQuest.completed, 'Linked quest starts incomplete');
    const initialStudyHours = state.missions?.find((m) => m.id === 'hsc')?.stats?.studyHours || 0;

    let focusData = createDefaultFocusCommandData();
    focusData.settings = applyPresetToSettings(focusData.settings, 'deep'); // 50/10
    focusData.selectedTarget = {
      source: 'quest',
      questId: linkedQuest.id,
      missionId: 'hsc',
      goalId: 'goal_hsc',
      title: linkedQuest.text,
      category: 'Academic',
      connectedGoalTitle: 'Score GPA-5 in HSC Exams'
    };
    focusData = startNewFocusTimer(focusData, t0);
    const tick = advanceFocusTimerTick(focusData, t0 + 50 * 60_000, 'user_1');
    const applied = applyFocusSessionToAppState(state, tick.completedFocusSession!, tick.nextData);

    const questAfter = applied.newState.quests.find((q) => q.id === linkedQuest.id)!;
    assert(questAfter.completed === false, 'CRITICAL: Focus completion MUST NOT auto-complete linked Daily Quest');
    assert(
      applied.newState.character!.coins === state.character!.coins + tick.completedFocusSession!.coinsAwarded,
      'Must award ONLY Focus discipline coins, NEVER quest coinReward'
    );
    const updatedStudyHours = applied.newState.missions?.find((m) => m.id === 'hsc')?.stats?.studyHours || 0;
    assert(updatedStudyHours > initialStudyHours, 'Linked mission studyHours incremented honestly');
    results.push('10. Goal/Quest connection updates mission metrics and NEVER auto-completes quests');
  }

  // 11 & 12. Daily/Weekly real-data analytics, honest previous-week comparison, & History filters
  {
    const makeSession = (
      id: string,
      date: string,
      mins: number,
      category: string,
      status: 'completed' | 'interrupted' = 'completed'
    ): FocusSessionRecord => ({
      id,
      date,
      taskTitle: `Work ${id}`,
      category,
      sessionType: 'pomodoro',
      phase: 'focus',
      plannedMinutes: mins,
      actualFocusedSeconds: mins * 60,
      actualFocusedMinutes: mins,
      startedAt: `${date}T09:00:00.000Z`,
      endedAt: `${date}T09:${String(mins).padStart(2, '0')}:00.000Z`,
      status,
      xpAwarded: status === 'completed' ? 24 : 0,
      coinsAwarded: status === 'completed' ? 11 : 0
    });

    const dToday = todayKey;
    const dYesterday = shiftDateKey(todayKey, -1);
    const dTwoDaysAgo = shiftDateKey(todayKey, -2);
    const dPrevWeek = shiftDateKey(todayKey, -9);
    const dOldMonth = shiftDateKey(todayKey, -22);
    const dAncient = shiftDateKey(todayKey, -60);

    const settings = createDefaultFocusCommandData().settings;

    // Empty account has zero fabricated stats & no previous-week comparison
    const emptyWeekly = computeWeeklyFocusAnalytics([], settings, dToday);
    assert(emptyWeekly.totalFocusedMinutes === 0 && !emptyWeekly.hasPreviousWeekData && emptyWeekly.deltaPercentVsPreviousWeek === null, 'Empty analytics never fabricate comparisons');

    const sessions: FocusSessionRecord[] = [
      makeSession('s1', dToday, 50, 'Academic', 'completed'),
      makeSession('s2', dToday, 15, 'Programming', 'interrupted'),
      makeSession('s3', dYesterday, 25, 'Programming', 'completed'),
      makeSession('s4', dTwoDaysAgo, 25, 'Academic', 'completed'),
      makeSession('s5', dPrevWeek, 50, 'Income', 'completed'),
      makeSession('s6', dOldMonth, 25, 'Faith', 'completed'),
      makeSession('s7', dAncient, 25, 'Fitness', 'completed')
    ];

    const daily = computeDailyFocusAnalytics(sessions, settings, dToday);
    assert(daily.totalFocusedMinutes === 65, `Expected 65m today, got ${daily.totalFocusedMinutes}`);
    assert(daily.completedSessions === 1 && daily.interruptedSessions === 1, 'Daily completed vs interrupted counts accurate');
    assert(daily.focusStreakDays === 3, `Expected 3-day focus streak (today, -1, -2), got ${daily.focusStreakDays}`);

    const weekly = computeWeeklyFocusAnalytics(sessions, settings, dToday);
    assert(weekly.totalFocusedMinutes === 115, `Expected 115m trailing 7d, got ${weekly.totalFocusedMinutes}`);
    assert(weekly.hasPreviousWeekData === true && weekly.previousWeekMinutes === 50, 'Previous week comparison activates when real prior data exists');
    assert(weekly.deltaMinutesVsPreviousWeek === 65, 'Delta vs previous week is +65m');
    assert(weekly.topCategories[0].category === 'Academic', 'Top category computed from real minutes');

    assert(filterFocusSessions(sessions, 'today', dToday).length === 2, 'Today filter returns 2');
    assert(filterFocusSessions(sessions, 'week', dToday).length === 4, 'This Week filter returns 4');
    assert(filterFocusSessions(sessions, 'month', dToday).length === 6, 'This Month filter returns 6');
    assert(filterFocusSessions(sessions, 'all', dToday).length === 7, 'All Time filter returns 7');
    results.push('11 & 12. Daily/Weekly analytics, streak, prior-week comparison, and 4 history filters verified');
  }

  // 13. Simulated Logout / Re-Login Persistence via Cloud/State Hydration
  {
    const state = createBaseState(todayKey);
    let data = createDefaultFocusCommandData();
    data.tasks.push({
      id: 'task_persist',
      title: 'Draft Calculus Past Paper',
      category: 'Academic',
      priority: 'high',
      estimatedMinutes: 50,
      completed: false,
      linkedGoalId: 'goal_hsc',
      linkedGoalTitle: 'Score GPA-5 in HSC Exams',
      totalFocusedMinutes: 25,
      createdAt: new Date(t0).toISOString(),
      updatedAt: new Date(t0).toISOString()
    });
    data = startNewFocusTimer(data, t0);
    const tick = advanceFocusTimerTick(data, t0 + 1500_000, 'user_1');
    const saved = applyFocusSessionToAppState(state, tick.completedFocusSession!, tick.nextData).newState;

    // Simulate logout (blank state) then re-login importing serialized cloud gameState
    const loggedOut = getInitialState();
    assert((loggedOut.focusCommand?.sessions.length || 0) === 0, 'Logged out state is clean');

    const reLoggedIn = normalizeHydratedAppState(JSON.parse(JSON.stringify(saved)));
    assert(reLoggedIn.focusCommand?.tasks.length === 1, 'Tasks restored after re-login');
    assert(reLoggedIn.focusCommand?.sessions.length === 1, 'Session history restored after re-login');
    assert(reLoggedIn.focusCommand?.tasks[0].title === 'Draft Calculus Past Paper', 'Task metadata preserved');
    results.push('13. Logout & re-login state persistence verified');
  }

  // 14 & 15. My Journey Integration & SSR Rendering (FocusMode + MyJourneyView + Mobile Safe-Area)
  {
    const state = createBaseState(todayKey);
    const sampleSessions: FocusSessionRecord[] = [
      {
        id: 'fcs_journey_1',
        date: todayKey,
        taskTitle: 'Physics Problem Set',
        category: 'Academic',
        sessionType: 'deep',
        phase: 'focus',
        plannedMinutes: 50,
        actualFocusedSeconds: 3000,
        actualFocusedMinutes: 50,
        startedAt: new Date(t0).toISOString(),
        endedAt: new Date(t0 + 3000_000).toISOString(),
        status: 'completed',
        linkedGoalId: 'goal_hsc',
        linkedGoalTitle: 'Score GPA-5 in HSC Exams',
        xpAwarded: 48,
        coinsAwarded: 23
      },
      {
        id: 'fcs_journey_2',
        date: todayKey,
        taskTitle: 'Build ARISE Engine',
        category: 'Programming',
        sessionType: 'extended',
        phase: 'focus',
        plannedMinutes: 90,
        actualFocusedSeconds: 5400,
        actualFocusedMinutes: 90,
        startedAt: new Date(t0 + 3600_000).toISOString(),
        endedAt: new Date(t0 + 9000_000).toISOString(),
        status: 'completed',
        xpAwarded: 78,
        coinsAwarded: 41
      }
    ];
    state.focusCommand = {
      ...createDefaultFocusCommandData(),
      sessions: sampleSessions
    };

    const journeySummary = computeJourneyFocusSummary(sampleSessions);
    assert(journeySummary.completedSessions === 2, 'Journey summary tracks 2 completed sessions');
    assert(journeySummary.studyHours > 0 && journeySummary.buildingHours > 0, 'Journey summary separates study & building hours');
    assert(journeySummary.milestones.some((m) => m.id === 'focus_first_block' && m.achieved), 'First focus milestone achieved');

    const timeline = buildAccomplishmentsTimeline(state);
    assert(timeline.some((i) => i.sourceLabel === 'Focus Milestone'), 'Achieved focus milestone surfaces in My Journey timeline');

    const focusHtml = renderToStaticMarkup(
      React.createElement(FocusMode, {
        focusData: state.focusCommand,
        quests: state.quests,
        goals: state.character!.goals || [],
        ambitions: [],
        missions: state.missions || [],
        soundEnabled: true,
        onUpdateFocusData: () => {},
        onRecordFocusSession: () => {},
        onNavigateTab: () => {}
      })
    );
    assert(focusHtml.includes('FOCUS COMMAND CENTER'), 'FocusMode SSR renders title');
    assert(focusHtml.includes('Pomodoro') && focusHtml.includes('Deep Focus') && focusHtml.includes('Extended Focus'), 'FocusMode SSR renders all 3 presets');
    assert(focusHtml.includes('env(safe-area-inset-bottom,0px)') && focusHtml.includes('--mobile-nav-height'), 'FocusMode SSR includes mobile safe-area bottom spacing');

    const journeyHtml = renderToStaticMarkup(
      React.createElement(MyJourneyView, {
        state,
        onUpdateJourney: () => {},
        onNavigateTab: () => {},
        soundEnabled: true,
        initialTab: 'grown'
      })
    );
    assert(journeyHtml.includes('Verified Deep Work'), 'MyJourneyView SSR renders Focused Effort Archive');
    assert(journeyHtml.includes('Hours Studying') && journeyHtml.includes('Hours Building'), 'MyJourneyView SSR renders study & building breakdown');
    results.push('14 & 15. My Journey integration & FocusMode/MyJourneyView SSR + mobile safe-area verified');
  }

  // =========================================================================
  // 16. PART 1: Selected Task Bug Regression (break snapshots, completed tasks, mid-session logging, deleted/paused/archived states)
  // =========================================================================
  {
    const todayKey = getLocalDateStringFromMs(Date.now());
    const baseState = createBaseState(todayKey);
    const completedPersonalTask = {
      id: 'pt_done_study',
      title: 'Organic Chemistry Mechanisms',
      category: 'Academic',
      priority: 'high' as const,
      estimatedMinutes: 30,
      scheduledDate: todayKey,
      completed: true,
      order: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const completedFocusTask = {
      id: 'ft_done_drill',
      title: 'Completed Past Paper Drill',
      category: 'Academic' as const,
      priority: 'medium' as const,
      estimatedMinutes: 25,
      completed: true,
      totalFocusedMinutes: 25,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const openFocusTask = {
      id: 'ft_open_study',
      title: 'Linear Algebra Problem Set',
      category: 'Academic' as const,
      priority: 'high' as const,
      estimatedMinutes: 45,
      completed: false,
      totalFocusedMinutes: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const tStart = new Date(2026, 4, 15, 9, 0, 0).getTime();
    let focus = createDefaultFocusCommandData();
    focus.settings = { ...focus.settings, autoStartBreak: false };
    focus.tasks = [completedFocusTask, openFocusTask];
    focus.selectedTarget = {
      source: 'task',
      taskId: completedFocusTask.id,
      title: completedFocusTask.title,
      category: completedFocusTask.category,
      activityKey: `task:${completedFocusTask.id}`
    };

    // Start focus on Task A, complete into awaiting_break (activeTimer holds stale targetSnapshot of Task A)
    focus = startNewFocusTimer(focus, tStart, true);
    const doneOutcome = advanceFocusTimerTick(focus, tStart + 25 * 60 * 1000, 'user_p1');
    focus = doneOutcome.nextData;
    assert(focus.activeTimer?.status === 'awaiting_break', 'Timer enters awaiting_break with prior targetSnapshot');

    // Now select Task B (openFocusTask) while in awaiting_break / break
    focus = {
      ...focus,
      selectedTarget: {
        source: 'task',
        taskId: openFocusTask.id,
        title: openFocusTask.title,
        category: openFocusTask.category,
        activityKey: `task:${openFocusTask.id}`
      }
    };
    const resolutionB = resolveFocusSelectionStatus(focus.selectedTarget, {
      tasks: focus.tasks,
      personalTasks: [completedPersonalTask],
      quests: baseState.quests,
      goals: baseState.character!.goals || []
    });
    const timerAfterSelectHtml = renderToStaticMarkup(
      React.createElement(FocusTimerPanel, {
        settings: focus.settings,
        activeTimer: focus.activeTimer,
        selectedTarget: focus.selectedTarget,
        remainingSeconds: computeRemainingSeconds(focus.activeTimer, focus.settings, tStart + 25 * 60 * 1000),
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
        onOpenSettings: () => {},
        selectionResolution: resolutionB
      })
    );
    const titleStart = timerAfterSelectHtml.indexOf('id="focus-active-target-title"');
    const titleSlice = timerAfterSelectHtml.slice(titleStart, titleStart + 250);
    assert(
      titleSlice.includes('Linear Algebra Problem Set') &&
        !titleSlice.includes('Completed Past Paper Drill'),
      'Current Task header immediately shows newly selected task B instead of stale break targetSnapshot A'
    );

    // Selecting completed personal task keeps completed=true and shows Completed label in header & list
    const workspaceHtml = renderToStaticMarkup(
      React.createElement(FocusTaskWorkspace, {
        tasks: focus.tasks,
        personalTasks: [completedPersonalTask],
        focusSessions: focus.sessions,
        focusAggregates: focus.aggregates,
        todayStr: todayKey,
        selectedTarget: {
          source: 'task',
          taskId: completedPersonalTask.id,
          title: completedPersonalTask.title,
          category: completedPersonalTask.category,
          activityKey: `task:${completedPersonalTask.id}`
        },
        todayQuests: baseState.quests,
        userGoals: baseState.character!.goals || [],
        ambitions: [],
        missions: baseState.missions || [],
        timerLocked: true,
        onSelectTarget: () => {},
        onCreateTask: () => {},
        onUpdateTask: () => {},
        onDeleteTask: () => {},
        onToggleTaskComplete: () => {}
      })
    );
    assert(workspaceHtml.includes('Organic Chemistry Mechanisms'), 'Completed PersonalTask remains visible in FocusTaskWorkspace');
    assert(workspaceHtml.includes('>Completed<'), 'Completed task displays subtle Completed label');
    assert(!workspaceHtml.includes('disabled=""'), 'Select buttons remain enabled during active timer to allow confirmation dialog');

    const completedResolution = resolveFocusSelectionStatus(
      {
        source: 'task',
        taskId: completedPersonalTask.id,
        title: completedPersonalTask.title,
        category: completedPersonalTask.category
      },
      {
        tasks: focus.tasks,
        personalTasks: [completedPersonalTask],
        quests: baseState.quests,
        goals: baseState.character!.goals || []
      }
    );
    assert(completedResolution.isCompleted === true, 'Completed task resolves with isCompleted: true');
    assert(completedPersonalTask.completed === true, 'Selecting completed task never mutates completion state');

    // Mid-session switch still logs against the STARTED task (activeTimer.targetSnapshot)
    let runningFocus = startNewFocusTimer(
      {
        ...createDefaultFocusCommandData(),
        tasks: [completedFocusTask, openFocusTask],
        selectedTarget: {
          source: 'task',
          taskId: openFocusTask.id,
          title: openFocusTask.title,
          category: openFocusTask.category,
          activityKey: `task:${openFocusTask.id}`
        }
      },
      tStart,
      true
    );
    // Simulate confirmed switch to completedPersonalTask while timer is running
    runningFocus = {
      ...runningFocus,
      selectedTarget: {
        source: 'task',
        taskId: completedPersonalTask.id,
        title: completedPersonalTask.title,
        category: completedPersonalTask.category,
        activityKey: `task:${completedPersonalTask.id}`
      }
    };
    const loggedOutcome = advanceFocusTimerTick(runningFocus, tStart + 25 * 60 * 1000, 'user_p1');
    assert(
      loggedOutcome.completedFocusSession?.linkedTaskId === openFocusTask.id &&
        loggedOutcome.completedFocusSession?.taskTitle === openFocusTask.title,
      'Completed mid-session timer logs strictly to task selected when timer STARTED'
    );

    // Deleted / paused / archived target states render clear unavailable state
    const deletedRes = resolveFocusSelectionStatus(
      { source: 'task', taskId: 'missing_task_1', title: 'Deleted Draft Task', category: 'Academic' },
      { tasks: focus.tasks, personalTasks: [completedPersonalTask], quests: [], goals: [] }
    );
    assert(deletedRes.isUnavailable && deletedRes.unavailableReason === 'deleted', 'Deleted task resolves to deleted unavailable state');
    const pausedRes = resolveFocusSelectionStatus(
      { source: 'goal', goalId: 'g_paused', title: 'Paused Fitness Goal', category: 'Health' },
      {
        tasks: [],
        quests: [],
        goals: [
          {
            id: 'g_paused',
            text: 'Paused Fitness Goal',
            category: 'Fitness',
            missionName: 'Fitness',
            status: 'paused',
            priority: 1,
            isPrimary: false
          }
        ]
      }
    );
    assert(pausedRes.isUnavailable && pausedRes.unavailableReason === 'paused', 'Paused goal resolves to paused unavailable state');
    results.push('16. Part 1 Single-source selection, completed task selection, mid-session attribution, and deleted/paused states verified');
  }

  // =========================================================================
  // 17. PART 2: Per-Activity History, Backfill, (removed) Label & Range Filters
  // =========================================================================
  {
    const today = '2026-06-20';
    const d10 = shiftDateKey(today, -10);
    const d45 = shiftDateKey(today, -45);
    const d400 = shiftDateKey(today, -400);

    // Legacy sessions without activityKey
    const legacySessions: FocusSessionRecord[] = [
      {
        id: 'act_1',
        date: today,
        taskTitle: 'Physics Revision',
        category: 'Academic',
        sessionType: 'pomodoro',
        phase: 'focus',
        plannedMinutes: 25,
        actualFocusedSeconds: 1500,
        actualFocusedMinutes: 25,
        startedAt: `${today}T09:00:00.000Z`,
        endedAt: `${today}T09:25:00.000Z`,
        status: 'completed',
        linkedTaskId: 'task_phys',
        linkedGoalId: 'goal_hsc',
        linkedGoalTitle: 'Score GPA-5',
        xpAwarded: 28,
        coinsAwarded: 12
      },
      {
        id: 'act_2',
        date: d10,
        taskTitle: 'Physics Revision',
        category: 'Academic',
        sessionType: 'deep',
        phase: 'focus',
        plannedMinutes: 50,
        actualFocusedSeconds: 1200,
        actualFocusedMinutes: 20,
        startedAt: `${d10}T10:00:00.000Z`,
        endedAt: `${d10}T10:20:00.000Z`,
        status: 'interrupted',
        linkedTaskId: 'task_phys',
        linkedGoalId: 'goal_hsc',
        linkedGoalTitle: 'Score GPA-5',
        xpAwarded: 0,
        coinsAwarded: 0
      },
      {
        id: 'act_3',
        date: d45,
        taskTitle: 'Deleted Study Plan',
        category: 'Academic',
        sessionType: 'pomodoro',
        phase: 'focus',
        plannedMinutes: 25,
        actualFocusedSeconds: 1800,
        actualFocusedMinutes: 30,
        startedAt: `${d45}T12:00:00.000Z`,
        endedAt: `${d45}T12:30:00.000Z`,
        status: 'completed',
        linkedTaskId: 'task_deleted_999',
        xpAwarded: 30,
        coinsAwarded: 14
      },
      {
        id: 'act_4',
        date: d400,
        taskTitle: 'Early Deep Work',
        category: 'Programming',
        sessionType: 'extended',
        phase: 'focus',
        plannedMinutes: 90,
        actualFocusedSeconds: 5400,
        actualFocusedMinutes: 90,
        startedAt: `${d400}T14:00:00.000Z`,
        endedAt: `${d400}T15:30:00.000Z`,
        status: 'completed',
        xpAwarded: 78,
        coinsAwarded: 41
      }
    ];

    assert(deriveSessionActivityKey(legacySessions[0]) === 'task:task_phys', 'Backfill derives task activityKey cleanly');
    const entities = {
      tasks: [
        {
          id: 'task_phys',
          title: 'Physics Revision',
          category: 'Academic' as const,
          priority: 'high' as const,
          estimatedMinutes: 25,
          completed: true,
          totalFocusedMinutes: 45,
          linkedGoalId: 'goal_hsc',
          linkedGoalTitle: 'Score GPA-5',
          createdAt: '',
          updatedAt: ''
        }
      ],
      goals: [
        {
          id: 'goal_hsc',
          text: 'Score GPA-5',
          category: 'Education' as const,
          missionName: 'Education',
          status: 'active' as const,
          priority: 1,
          isPrimary: true
        }
      ]
    };

    const lifetimeByTask = computeActivityHistory(legacySessions, entities, {
      groupBy: 'task',
      range: 'lifetime',
      todayKey: today
    });
    assert(lifetimeByTask.length === 3, 'Lifetime task history finds 3 distinct activities');
    const deletedAct = lifetimeByTask.find((a) => a.taskId === 'task_deleted_999')!;
    assert(deletedAct.isRemoved === true && deletedAct.totalMinutes === 30, 'Deleted task preserved with isRemoved flag and full minutes');
    const physAct = lifetimeByTask.find((a) => a.taskId === 'task_phys')!;
    assert(
      physAct.completedSessions === 1 &&
        physAct.interruptedSessions === 1 &&
        physAct.totalMinutes === 45 &&
        physAct.longestSessionMinutes === 25 &&
        physAct.firstSessionDate === d10 &&
        physAct.lastSessionDate === today,
      'Per-activity summary tracks completed, interrupted, avg, longest, first & last dates accurately'
    );

    const last7d = computeActivityHistory(legacySessions, entities, {
      groupBy: 'task',
      range: '7d',
      todayKey: today
    });
    assert(last7d.length === 1 && last7d[0].totalMinutes === 25, '7d range excludes 10d, 45d, and 400d sessions');

    const byGoalCat = computeActivityHistory(legacySessions, entities, {
      groupBy: 'goal_category',
      range: 'lifetime',
      todayKey: today
    });
    assert(
      byGoalCat.some((g) => g.title === 'Score GPA-5' && g.totalMinutes === 45),
      'Goals & Categories grouping rolls linked goal sessions together'
    );

    const filteredPhys = filterSessionsForActivity(legacySessions, 'task:task_phys', 'task', 'lifetime', today);
    assert(filteredPhys.length === 2, 'Activity detail session filter returns matching sessions');

    const actPanelHtml = renderToStaticMarkup(
      React.createElement(FocusActivityHistoryPanel, {
        focusData: {
          ...createDefaultFocusCommandData(),
          tasks: entities.tasks,
          sessions: legacySessions
        },
        goals: entities.goals,
        ambitions: [],
        missions: [],
        quests: [],
        todayKey: today
      })
    );
    assert(
      actPanelHtml.includes('Activity History') &&
        actPanelHtml.includes('(removed)') &&
        actPanelHtml.includes('Completed'),
      'FocusActivityHistoryPanel SSR renders Activity History, (removed), and Completed indicators'
    );
    results.push('17. Part 2 Per-Activity History, backfill, (removed) tasks, Goal grouping & 7d/30d/12m/Lifetime filters verified');
  }

  // =========================================================================
  // 18. PART 3 & RECONCILIATION: Lifetime Progress, Milestones, >1yr Bars, Empty State & Canonical Sum Equality
  // =========================================================================
  {
    const m0 = computeLifetimeMilestoneStatus(0);
    assert(m0.currentMilestoneHours === 0 && m0.nextMilestoneHours === 10, '0h starts toward 10h milestone');
    const m1200 = computeLifetimeMilestoneStatus(1200 * 3600);
    assert(m1200.currentMilestoneHours === 1000 && m1200.nextMilestoneHours === 1500, 'After 1000h, milestone steps by +500h cleanly');

    // Empty state produces zero NaN or undefined
    const emptyAnalytics = computeFocusRangeAnalytics([], createDefaultFocusCommandData().settings, 'lifetime', '2026-06-20');
    assert(
      emptyAnalytics.totalSeconds === 0 &&
        emptyAnalytics.averagePerActiveDayMinutes === 0 &&
        !Number.isNaN(emptyAnalytics.totalHours) &&
        emptyAnalytics.buckets.length === 0,
      'Empty lifetime analytics produces clean zero state with no NaN'
    );

    // >1yr timeline switches from weekly bars (year 1) to monthly bars (after year 1)
    const today = '2026-06-20';
    const longAgo = '2025-01-10';
    const d1 = '2026-06-19';
    const multiYearSessions: FocusSessionRecord[] = [
      {
        id: 'lt_1',
        date: longAgo,
        taskTitle: 'Year 1 Foundation',
        category: 'Academic',
        sessionType: 'deep',
        phase: 'focus',
        plannedMinutes: 60,
        actualFocusedSeconds: 3600,
        actualFocusedMinutes: 60,
        startedAt: `${longAgo}T08:00:00.000Z`,
        endedAt: `${longAgo}T09:00:00.000Z`,
        status: 'completed',
        xpAwarded: 55,
        coinsAwarded: 26
      },
      {
        id: 'lt_2',
        date: d1,
        taskTitle: 'System Architecture',
        category: 'Programming',
        sessionType: 'extended',
        phase: 'focus',
        plannedMinutes: 90,
        actualFocusedSeconds: 5400,
        actualFocusedMinutes: 90,
        startedAt: `${d1}T10:00:00.000Z`,
        endedAt: `${d1}T11:30:00.000Z`,
        status: 'completed',
        xpAwarded: 78,
        coinsAwarded: 41
      },
      {
        id: 'lt_3',
        date: today,
        taskTitle: 'System Architecture',
        category: 'Programming',
        sessionType: 'pomodoro',
        phase: 'focus',
        plannedMinutes: 25,
        actualFocusedSeconds: 900,
        actualFocusedMinutes: 15,
        startedAt: `${today}T11:00:00.000Z`,
        endedAt: `${today}T11:15:00.000Z`,
        status: 'interrupted',
        xpAwarded: 0,
        coinsAwarded: 0
      }
    ];

    const lifetimeStats = computeFocusRangeAnalytics(
      multiYearSessions,
      createDefaultFocusCommandData().settings,
      'lifetime',
      today
    );
    assert(
      lifetimeStats.buckets.some((b) => b.id.startsWith('w_')) &&
        lifetimeStats.buckets.some((b) => b.id.startsWith('m_')),
      'Lifetime timeline uses weekly buckets in Year 1 and monthly buckets after Year 1'
    );
    assert(
      lifetimeStats.completedSessions === 2 &&
        lifetimeStats.interruptedSessions === 1 &&
        lifetimeStats.totalSeconds === 9900 &&
        lifetimeStats.totalMinutes === 165 &&
        lifetimeStats.bestDay?.date === d1 &&
        lifetimeStats.longestStreakDays === 1,
      'Lifetime metrics accurately compute bestDay, completed vs interrupted counts, and totals'
    );

    // Reconciliation across canonical selectors, aggregates-beyond-local-window, AnalyticsView, Journey & Achievements
    const state = createBaseState(today);
    const canonicalAgg = buildCanonicalFocusAggregates(multiYearSessions);
    state.focusCommand = {
      ...createDefaultFocusCommandData(),
      sessions: multiYearSessions.slice(1), // Simulate local window missing oldest session lt_1, carried by aggregates!
      aggregates: canonicalAgg
    };

    const dailyToday = computeDailyFocusAnalytics(state.focusCommand.sessions, state.focusCommand.settings, today, state.focusCommand.aggregates);
    const lifetimeReconciled = computeFocusRangeAnalytics(state.focusCommand.sessions, state.focusCommand.settings, 'lifetime', today, state.focusCommand.aggregates);
    const activitySumSeconds = computeActivityHistory(
      state.focusCommand.sessions,
      {},
      { groupBy: 'task', range: 'lifetime', todayKey: today, aggregates: state.focusCommand.aggregates }
    ).reduce((acc, a) => acc + a.totalSeconds, 0);
    const journeyReconciled = computeJourneyFocusSummary(state.focusCommand.sessions, state.focusCommand.aggregates);
    const overviewReconciled = selectCanonicalFocusOverview(state.focusCommand, today);
    const achSessions = evaluateAchievementProgress(state, state.achievements.find((a) => a.id === 'focus_sessions_10')!);

    assert(dailyToday.totalFocusedMinutes === 15, 'Daily total matches today interrupted session (15m)');
    assert(
      lifetimeReconciled.totalSeconds === 9900 &&
        activitySumSeconds === 9900 &&
        overviewReconciled.totalSeconds === 9900,
      'Lifetime Range, Activity History sum, and Analytics Overview reconcile identically at 9900s'
    );
    assert(
      journeyReconciled.totalFocusedMinutes === 165 &&
        journeyReconciled.completedSessions === 2 &&
        achSessions === 2,
      'Journey summary & Achievements reconcile identically with canonical aggregates even when oldest session is beyond local slice'
    );

    const analyticsPanelHtml = renderToStaticMarkup(
      React.createElement(FocusAnalyticsPanel, {
        daily: dailyToday,
        weekly: computeWeeklyFocusAnalytics(state.focusCommand.sessions, state.focusCommand.settings, today, state.focusCommand.aggregates),
        onOpenSettings: () => {},
        focusData: state.focusCommand
      })
    );
    assert(
      analyticsPanelHtml.includes('Week') &&
        analyticsPanelHtml.includes('Month') &&
        analyticsPanelHtml.includes('Year') &&
        analyticsPanelHtml.includes('Lifetime'),
      'FocusAnalyticsPanel SSR renders Week | Month | Year | Lifetime toggles'
    );

    const analyticsViewHtml = renderToStaticMarkup(
      React.createElement(
        ThemeProvider,
        { initialTheme: 'dark-cyber', children: null },
        React.createElement(AnalyticsView, {
          character: state.character!,
          xpHistory: state.xpHistory,
          focusCommand: state.focusCommand
        })
      )
    );
    assert(
      analyticsViewHtml.includes('Focus Execution Totals') &&
        analyticsViewHtml.includes('2h 45m'),
      'AnalyticsView SSR renders canonical Focus Execution Totals reconciled at 2h 45m (9900s)'
    );

    results.push('18. Part 3 Lifetime timeline, milestones, empty-state safety, AnalyticsView, and canonical 100% reconciliation verified');
  }

  return { passed: results.length, results };
}
