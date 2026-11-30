import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JourneyProgressSection } from '../components/overview/JourneyProgressSection';
import {
  buildDailyJourneyDetail,
  computeJourneyEvidence,
  formatFullWeekdayDate
} from '../data/overviewJourneyData';
import { shiftDateKey } from '../data/focusCommandData';
import { AppState, Character, ThemeMode } from '../types';
import { calculateStatXpNeeded, calculateXpNeeded, getInitialState } from '../utils/state';
import { ThemeProvider } from '../context/ThemeContext';

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function makeCharacter(): Character {
  return {
    name: 'Tariq',
    avatar: '',
    createdAt: '2026-01-01',
    level: 9,
    rank: 'Rank D',
    xp: 310,
    xpNeeded: calculateXpNeeded(9),
    hp: 100,
    maxHp: 100,
    energy: 50,
    maxEnergy: 50,
    coins: 1850, // Intentionally high current balance to prove Coins Earned never reads total balance
    activeTitle: 'The Practitioner',
    titles: ['The Practitioner'],
    equippedFrame: 'frame_default',
    unlockedFrames: ['frame_default'],
    unlockedThemes: ['dark-cyber', 'neon-blue', 'monarch-purple', 'white-standard'],
    goals: [
      {
        id: 'goal_physics',
        text: 'Master Electromagnetism & Mechanics',
        category: 'Education',
        priority: 1,
        missionName: 'Academic Mastery',
        status: 'active',
        isPrimary: true
      }
    ],
    stats: {
      Strength: { level: 3, xp: 10, xpNeeded: calculateStatXpNeeded(3) },
      Agility: { level: 2, xp: 0, xpNeeded: calculateStatXpNeeded(2) },
      Endurance: { level: 2, xp: 0, xpNeeded: calculateStatXpNeeded(2) },
      Intelligence: { level: 5, xp: 20, xpNeeded: calculateStatXpNeeded(5) },
      Discipline: { level: 4, xp: 15, xpNeeded: calculateStatXpNeeded(4) },
      Charisma: { level: 2, xp: 0, xpNeeded: calculateStatXpNeeded(2) },
      Knowledge: { level: 4, xp: 0, xpNeeded: calculateStatXpNeeded(4) },
      Faith: { level: 3, xp: 0, xpNeeded: calculateStatXpNeeded(3) },
      Vitality: { level: 2, xp: 0, xpNeeded: calculateStatXpNeeded(2) },
      Business: { level: 2, xp: 0, xpNeeded: calculateStatXpNeeded(2) }
    }
  };
}

function makeRichJourneyChartState(todayStr: string): {
  state: AppState;
  yesterdayStr: string;
  restDayStr: string;
  quietDayStr: string;
  archived10DaysAgoStr: string;
} {
  const base = getInitialState();
  const yesterdayStr = shiftDateKey(todayStr, -1);
  const restDayStr = shiftDateKey(todayStr, -2);
  const quietDayStr = shiftDateKey(todayStr, -3);
  const archived10DaysAgoStr = shiftDateKey(todayStr, -10);

  const achievements = base.achievements.map((a) => {
    if (a.id === 'first_workout') {
      return {
        ...a,
        progressCurrent: 1,
        unlocked: true,
        unlockedAt: `${todayStr}T14:20:00`
      };
    }
    if (a.id === 'study_500') {
      // Legacy unlocked achievement with NO unlockedAt date — must NEVER be fabricated onto any day
      return {
        ...a,
        progressCurrent: 500,
        unlocked: true
      };
    }
    return a;
  });

  const state: AppState = {
    ...base,
    character: makeCharacter(),
    achievements,
    quests: [
      {
        id: 'q_today_1',
        text: 'Solve 20 Electrostatics Problems',
        difficulty: 'hard',
        category: 'Intelligence',
        completed: true,
        date: todayStr,
        xpReward: 75,
        coinReward: 40,
        goalId: 'goal_physics'
      },
      {
        id: 'q_today_2',
        text: 'Evening Strength Circuit',
        difficulty: 'medium',
        category: 'Strength',
        completed: false,
        date: todayStr,
        xpReward: 45,
        coinReward: 25
      },
      {
        id: 'q_today_3',
        text: 'Read 15 Pages Before Sleep',
        difficulty: 'easy',
        category: 'Knowledge',
        completed: false,
        date: todayStr,
        xpReward: 25,
        coinReward: 15
      }
    ],
    xpHistory: {
      [todayStr]: 125,
      [yesterdayStr]: 90,
      [archived10DaysAgoStr]: 60
    },
    coinTransactions: [
      {
        id: 'tx_today_mission',
        timestamp: `${todayStr}T09:15:00`,
        type: 'earn',
        amount: 40,
        balanceAfter: 1830,
        source: 'Mission Completed: Intelligence',
        referenceId: 'q_today_1'
      },
      {
        id: 'tx_today_focus',
        timestamp: `${todayStr}T11:30:00`,
        type: 'earn',
        amount: 20,
        balanceAfter: 1850,
        source: 'Focus Session (50m): Wave Optics Derivations',
        referenceId: 'fs_today_1'
      }
    ],
    lifeHistoryArchive: {
      [yesterdayStr]: {
        date: yesterdayStr,
        completedQuests: [
          {
            id: 'q_yest_1',
            text: 'Complete Calculus Integration Set',
            category: 'Intelligence',
            difficulty: 'medium',
            xpReward: 50,
            coinReward: 0 // Zero/untracked coin reward to verify Coins Earned stays "No record available"
          }
        ],
        studyHours: 2,
        workout: null,
        prayerCompleted: null,
        missionProgress: [],
        xpEarned: 90,
        achievementsUnlocked: []
      },
      [archived10DaysAgoStr]: {
        date: archived10DaysAgoStr,
        completedQuests: [
          {
            id: 'q_10d_1',
            text: 'Organize Semester Study Blueprint',
            category: 'Discipline',
            difficulty: 'medium',
            xpReward: 60,
            coinReward: 30
          }
        ],
        studyHours: 1.5,
        workout: null,
        prayerCompleted: null,
        missionProgress: [],
        xpEarned: 60,
        achievementsUnlocked: ['Iron Will']
      }
    },
    focusCommand: {
      ...base.focusCommand!,
      sessions: [
        {
          id: 'fs_today_1',
          date: todayStr,
          taskTitle: 'Wave Optics Derivations',
          category: 'Academic',
          sessionType: 'deep',
          phase: 'focus',
          plannedMinutes: 50,
          actualFocusedSeconds: 3000,
          actualFocusedMinutes: 50,
          startedAt: `${todayStr}T10:40:00`,
          endedAt: `${todayStr}T11:30:00`,
          status: 'completed',
          xpAwarded: 50,
          coinsAwarded: 20
        },
        {
          id: 'fs_today_2',
          date: todayStr,
          taskTitle: 'Problem Sheet Review',
          category: 'Academic',
          sessionType: 'pomodoro',
          phase: 'focus',
          plannedMinutes: 25,
          actualFocusedSeconds: 1500,
          actualFocusedMinutes: 25,
          startedAt: `${todayStr}T15:00:00`,
          endedAt: `${todayStr}T15:25:00`,
          status: 'completed',
          xpAwarded: 25,
          coinsAwarded: 0
        }
      ]
    },
    dailyPlan: {
      tasks: [
        {
          id: 'pt_today_1',
          title: 'Email lab TA about oscilloscope readings',
          category: 'Study',
          priority: 'medium',
          completed: true,
          completedAt: `${todayStr}T13:05:00`,
          scheduledDate: todayStr,
          order: 0,
          createdAt: `${todayStr}T08:00:00`,
          updatedAt: `${todayStr}T13:05:00`
        }
      ],
      customCategories: []
    },
    streak: {
      currentStreak: 2,
      longestStreak: 7,
      lastActiveDate: todayStr,
      weeklyStreak: 1,
      monthlyStreak: 0
    },
    personalJourney: {
      ...base.personalJourney!,
      dayContexts: {
        [restDayStr]: {
          date: restDayStr,
          mode: 'rest',
          note: 'Full recovery Sunday with family',
          updatedAt: `${restDayStr}T10:00:00`
        }
      },
      levelHistory: [
        {
          id: 'lv_today_9',
          levelReached: 9,
          previousLevel: 8,
          date: todayStr,
          recordedAt: `${todayStr}T11:31:00`,
          xpMilestone: 1200,
          rank: 'Rank D',
          milestoneTitle: 'Disciplined Foundation',
          unlockedRewards: [],
          relevantAchievements: []
        }
      ]
    }
  };

  return {
    state,
    yesterdayStr,
    restDayStr,
    quietDayStr,
    archived10DaysAgoStr
  };
}

function renderJourneySection(
  state: AppState,
  todayStr: string,
  periodDays: 7 | 14,
  selectedDate: string | null = null,
  theme: ThemeMode = 'dark-cyber'
): string {
  const evidence = computeJourneyEvidence(state, todayStr, periodDays);
  return renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      { initialTheme: theme },
      React.createElement(JourneyProgressSection, {
        evidence,
        periodDays,
        onChangePeriod: () => {},
        visibleGrowthSummaries: [],
        visibleCategoryIds: ['study', 'fitness'],
        onToggleDashboardCategory: () => {},
        onNavigateAnalytics: () => {},
        onOpenGrowthJourney: () => {},
        onNavigateCategoryTab: () => {},
        soundEnabled: false,
        onPlayClick: () => {},
        initialSelectedDate: selectedDate
      })
    )
  );
}

export function runInteractiveJourneyChartTests(): void {
  const todayStr = '2026-11-26';
  const {
    state,
    yesterdayStr,
    restDayStr,
    quietDayStr,
    archived10DaysAgoStr
  } = makeRichJourneyChartState(todayStr);

  // 1. Every bar in 7 Days and 14 Days selects its exact date, highlights in ARISE red, and matches shared bucket data
  {
    for (const periodDays of [7, 14] as const) {
      const evidence = computeJourneyEvidence(state, todayStr, periodDays);
      assert(evidence.buckets.length === periodDays, `Expected ${periodDays} bars`);

      for (const bucket of evidence.buckets) {
        const detail = evidence.detailsByDate[bucket.date];
        assert(Boolean(detail), `Detail must exist for ${bucket.date} in ${periodDays}d view`);
        assert(detail.date === bucket.date, 'Detail date must match bar date');
        assert(detail.xpEarned === bucket.xp, `XP mismatch between bar and detail on ${bucket.date}`);
        assert(
          detail.missionsCompleted === bucket.missionsCompleted,
          `Missions mismatch between bar and detail on ${bucket.date}`
        );
        assert(
          detail.focusMinutes === bucket.focusMinutes,
          `Focus minutes mismatch between bar and detail on ${bucket.date}`
        );
        assert(
          detail.hasActivity === bucket.hasActivity,
          `hasActivity mismatch between bar and detail on ${bucket.date}`
        );

        const html = renderJourneySection(state, todayStr, periodDays, bucket.date);
        assert(
          html.includes(`id="journey-bar-${bucket.date}"`),
          `Bar button for ${bucket.date} must render in ${periodDays}d view`
        );
        assert(
          html.includes(`data-date="${bucket.date}" data-selected="true"`),
          `Selected bar ${bucket.date} must carry data-selected="true"`
        );
        assert(
          html.includes('DAILY JOURNEY RECORD'),
          `Daily Journey Record heading must appear when ${bucket.date} is selected`
        );
        assert(
          html.includes(formatFullWeekdayDate(bucket.date)),
          `Full weekday date must render for ${bucket.date}`
        );
        assert(
          html.includes('border-[#DC2626]') && html.includes('bg-[#DC2626]'),
          `Selected bar ${bucket.date} must highlight with ARISE red accent`
        );

        // Every other bar in the same render must be unselected
        for (const other of evidence.buckets) {
          if (other.date === bucket.date) continue;
          assert(
            html.includes(`data-date="${other.date}" data-selected="false"`),
            `Non-selected bar ${other.date} must have data-selected="false" when ${bucket.date} is selected`
          );
        }
      }
    }
    console.log('PASS [1]: All 7 bars (7d) and all 14 bars (14d) select their exact date, highlight in ARISE red, and match shared chart data');
  }

  // 2. Active Day (Today) shows exact stats, coins from date-specific transactions (not total balance), milestones, streak, and chronological timeline
  {
    const todayDetail = buildDailyJourneyDetail(state, todayStr, todayStr)!;
    assert(todayDetail.dayType === 'active', 'Today must be Active Day');
    assert(todayDetail.missionsCompleted === 1 && todayDetail.totalMissions === 3, 'Today missions must be 1 / 3');
    assert(todayDetail.focusMinutes === 75 && todayDetail.completedFocusSessions === 2, 'Today focus must be 75m (1h 15m) across 2 completed sessions');
    assert(todayDetail.xpEarned === 125, 'Today XP must be 125');
    assert(todayDetail.coinsEarned === 60, `Today coins must be 60 (40+20 from transactions), NOT total balance 1850; got ${todayDetail.coinsEarned}`);
    assert(todayDetail.milestonesCount === 2, `Expected 2 date-stamped milestones today (level 9 + First Awakening), got ${todayDetail.milestonesCount}`);
    assert(todayDetail.streakDayCount === 2, `Expected 2-day active streak today (yesterday + today), got ${todayDetail.streakDayCount}`);

    // Chronological order check: 9:15 AM mission -> 11:30 AM focus -> 11:31 AM level -> 1:05 PM personal task -> 2:20 PM achievement -> 3:25 PM focus
    const titles = todayDetail.timeline.map((e) => e.title);
    const idxMission = titles.indexOf('Solve 20 Electrostatics Problems');
    const idxFocus1 = titles.indexOf('Wave Optics Derivations');
    const idxLevel = titles.findIndex((t) => t.includes('Level 9'));
    const idxTask = titles.indexOf('Email lab TA about oscilloscope readings');
    const idxAch = titles.indexOf('First Awakening');
    const idxFocus2 = titles.indexOf('Problem Sheet Review');
    assert(
      idxMission >= 0 &&
        idxMission < idxFocus1 &&
        idxFocus1 < idxLevel &&
        idxLevel < idxTask &&
        idxTask < idxAch &&
        idxAch < idxFocus2,
      `Timeline must be chronologically ordered by real timestamps, got: ${titles.join(' -> ')}`
    );
    // Undated legacy achievement MUST NOT be fabricated onto today
    assert(
      !titles.includes('Ruler of Wisdom'),
      'Undated legacy achievement must never be fabricated onto a date record'
    );

    const html = renderJourneySection(state, todayStr, 7, todayStr);
    assert(html.includes('1 / 3'), 'Panel must display 1 / 3 missions');
    assert(html.includes('1h 15m') && html.includes('2 sessions'), 'Panel must display 1h 15m and 2 sessions');
    assert(html.includes('+125 XP'), 'Panel must display +125 XP');
    assert(html.includes('+60 CR') && !html.includes('1,850 CR'), 'Panel must display date-specific +60 CR, never current total balance');
    assert(html.includes('2 achieved'), 'Panel must display 2 achieved milestones');
    assert(html.includes('2-day active streak'), 'Panel must display active streak');
    assert(html.includes('Mission completed') && html.includes('Focus session') && html.includes('Milestone unlocked') && html.includes('Achievement earned'), 'All timeline categories must render cleanly');
    console.log('PASS [2]: Active day renders exact date-specific metrics, milestones, streak, and chronological timeline with zero balance leakage');
  }

  // 3. Historical active day without total mission count or coin ledger displays "No record available" instead of fabricating values
  {
    const yestDetail = buildDailyJourneyDetail(state, yesterdayStr, todayStr)!;
    assert(yestDetail.missionsCompleted === 1 && yestDetail.totalMissions === null, 'Archived past day without live quests must have totalMissions=null');
    assert(yestDetail.coinsEarned === null, 'Archived past day with zero/untracked coins must have coinsEarned=null');
    assert(yestDetail.hasFocusRecord === false, 'Yesterday had no focus sessions');
    assert(yestDetail.streakDayCount === 1, 'Yesterday streak should be Day 1 (since day before was rest day)');

    const html = renderJourneySection(state, todayStr, 7, yesterdayStr);
    assert(html.includes('1 completed') && html.includes('Total: No record available'), 'Missing historical mission total must state No record available');
    assert(html.includes('No record available'), 'Unavailable historical metrics must show No record available');
    assert(html.includes('Complete Calculus Integration Set'), 'Archived completed mission must appear in timeline');
    console.log('PASS [3]: Missing historical denominators & coin records honestly display "No record available"');
  }

  // 4. Quiet day & Rest day handling — zero fabricated activity or achievements
  {
    const quietDetail = buildDailyJourneyDetail(state, quietDayStr, todayStr)!;
    assert(quietDetail.dayType === 'quiet' && !quietDetail.hasActivity, 'Quiet day must be identified as quiet');
    assert(quietDetail.missionsCompleted === 0 && quietDetail.xpEarned === 0 && quietDetail.focusMinutes === 0, 'Quiet day must have zero fabricated stats');
    assert(quietDetail.milestonesCount === 0 && quietDetail.timeline.length === 0, 'Quiet day must have zero fabricated milestones or timeline items');

    const quietHtml = renderJourneySection(state, todayStr, 7, quietDayStr);
    assert(quietHtml.includes('Quiet Day'), 'Quiet day status must display');
    assert(quietHtml.includes('No qualifying activity was recorded on this date.'), 'Quiet day must explain no qualifying activity was recorded');
    assert(!quietHtml.includes('Ruler of Wisdom') && !quietHtml.includes('First Awakening'), 'Quiet day must never fabricate achievements');

    const restDetail = buildDailyJourneyDetail(state, restDayStr, todayStr)!;
    assert(restDetail.dayType === 'rest' && restDetail.statusLabel === 'Rest Day', 'Rest day must be explicitly identified as Rest Day');
    assert(restDetail.dayNote === 'Full recovery Sunday with family', 'Saved rest day note must be preserved');
    const restHtml = renderJourneySection(state, todayStr, 7, restDayStr);
    assert(restHtml.includes('Rest Day'), 'Rest Day label must render');
    assert(restHtml.includes('Full recovery Sunday with family'), 'Rest Day note must render');
    console.log('PASS [4]: Quiet days and Rest days render honestly with zero fabricated data');
  }

  // 5. Future date protection: cannot be built or selected
  {
    const tomorrowStr = shiftDateKey(todayStr, 1);
    const futureDetail = buildDailyJourneyDetail(state, tomorrowStr, todayStr);
    assert(futureDetail === null, 'buildDailyJourneyDetail MUST return null for future dates');

    const htmlWithFutureSelected = renderJourneySection(state, todayStr, 7, tomorrowStr);
    assert(!htmlWithFutureSelected.includes('id="daily-journey-detail-panel"'), 'Future date must NEVER open detail panel');
    console.log('PASS [5]: Future dates are strictly blocked from selection and detail display');
  }

  // 6. Deselection + switching between 7 Days and 14 Days (out-of-range selected date closes cleanly; in-range persists)
  {
    // Unselected state does not render detail panel
    const unselectedHtml = renderJourneySection(state, todayStr, 7, null);
    assert(!unselectedHtml.includes('id="daily-journey-detail-panel"'), 'Deselected chart hides detail panel cleanly');

    // 10-day-old date works in 14 Days view (including archived Iron Will achievement & 60 XP & 30 CR)
    const html14 = renderJourneySection(state, todayStr, 14, archived10DaysAgoStr);
    assert(html14.includes('id="daily-journey-detail-panel"'), '10-day-old date opens detail panel in 14 Days mode');
    assert(html14.includes('Organize Semester Study Blueprint'), '10-day-old mission renders in 14 Days mode');
    assert(html14.includes('Iron Will'), '10-day-old archived achievement renders in 14 Days mode');
    assert(html14.includes('+30 CR'), '10-day-old mission coin reward renders in 14 Days mode');
    assert(html14.includes('min-w-[448px] sm:min-w-0'), '14 Days mode provides mobile tap-safe horizontal layout while staying full-width on desktop');

    // Same 10-day-old date in 7 Days view (outside window) does NOT render an orphaned detail panel
    const html7OutOfRange = renderJourneySection(state, todayStr, 7, archived10DaysAgoStr);
    assert(!html7OutOfRange.includes('id="daily-journey-detail-panel"'), 'Switching 14d -> 7d with an out-of-range selected date hides panel so selected date is always visible');
    console.log('PASS [6]: Deselection, 7d <-> 14d switching, mobile tap safety, and out-of-range selection safety verified');
  }

  // 7. All 4 ARISE themes + zero unmapped opacity-suffixed hex backgrounds
  {
    const themes: ThemeMode[] = ['dark-cyber', 'neon-blue', 'monarch-purple', 'white-standard'];
    for (const theme of themes) {
      const html = renderJourneySection(state, todayStr, 7, todayStr, theme);
      assert(html.includes('id="daily-journey-detail-panel"'), `Detail panel renders cleanly under ${theme}`);
      assert(html.includes('id="daily-journey-detail-close"'), `Close/deselect control renders cleanly under ${theme}`);
      assert(html.includes('min-h-[44px]') && html.includes('touch-manipulation'), `Mobile touch targets preserved under ${theme}`);
    }

    const src = readFileSync(resolve(process.cwd(), 'src/components/overview/JourneyProgressSection.tsx'), 'utf8');
    const unmappedBg = src.match(/bg-\[#(?:08080A|0B0B0E|121216|19191F)\]\/\d+/g);
    assert(!unmappedBg, `Found unmapped opacity-suffixed hex backgrounds: ${unmappedBg?.join(', ')}`);
    console.log('PASS [7]: All 4 ARISE themes, mobile ergonomics, and strict mapped CSS tokens verified');
  }

  console.log('\n✅ All 7 Interactive Daily Journey Chart verification checks passed.\n');
}

runInteractiveJourneyChartTests();
