import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AppState } from '../types';
import { getInitialState } from '../utils/state';
import {
  addCalendarYears,
  buildDailyYearSlice,
  buildLifetimeWeekCells,
  buildMonthlyHorizonCells,
  buildYearlyHorizonCells,
  computeAgeYears,
  computeLifetimeHorizonMetrics,
  diffCalendarDays,
  formatCalendarDateLong,
  parseCalendarDate,
  resolveEffectiveBirthDate,
  resolveEffectiveLifeCalendarSettings,
  sanitizeLifespanYears
} from '../utils/lifeHorizon';
import LifeCalendar, { HorizonZoomLevel } from '../components/LifeCalendar';

function assertNoInvalidTokens(html: string, context: string) {
  assert.equal(/\bNaN\b/.test(html), false, `${context}: rendered output must not contain NaN`);
  assert.equal(/\bInfinity\b/.test(html), false, `${context}: rendered output must not contain Infinity`);
  assert.equal(/\bundefined\b/.test(html), false, `${context}: rendered output must not contain undefined`);
}

function assertAllMetricsFinite(metrics: ReturnType<typeof computeLifetimeHorizonMetrics>, context: string) {
  assert.equal(metrics.valid, true, `${context}: expected valid metrics`);
  if (!metrics.valid) return;

  const numericFields: Array<[string, number]> = [
    ['lifespanYears', metrics.lifespanYears],
    ['currentAgeYears', metrics.currentAgeYears],
    ['totalLifespanDays', metrics.totalLifespanDays],
    ['daysElapsed', metrics.daysElapsed],
    ['daysRemaining', metrics.daysRemaining],
    ['pctElapsed', metrics.pctElapsed],
    ['pctRemaining', metrics.pctRemaining],
    ['weeksElapsed', metrics.weeksElapsed],
    ['weeksRemaining', metrics.weeksRemaining],
    ['totalMonths', metrics.totalMonths],
    ['monthsElapsed', metrics.monthsElapsed],
    ['monthsRemaining', metrics.monthsRemaining],
    ['yearsElapsed', metrics.yearsElapsed],
    ['yearsRemaining', metrics.yearsRemaining]
  ];

  for (const [name, value] of numericFields) {
    assert.equal(Number.isFinite(value), true, `${context}: ${name} must be finite, got ${value}`);
    assert.equal(value >= 0, true, `${context}: ${name} must be non-negative, got ${value}`);
  }

  assert.equal(metrics.pctElapsed >= 0 && metrics.pctElapsed <= 100, true, `${context}: pctElapsed in [0, 100]`);
  assert.equal(metrics.pctRemaining >= 0 && metrics.pctRemaining <= 100, true, `${context}: pctRemaining in [0, 100]`);
  assert.equal(
    Math.abs(metrics.pctElapsed + metrics.pctRemaining - 100) < 0.011,
    true,
    `${context}: pctElapsed + pctRemaining should equal 100`
  );
}

function makeTestState(overrides: {
  characterBirthDate?: string;
  settingsBirthDate?: string;
  expectedLifespanYears?: number;
}): AppState {
  const base = getInitialState();
  return {
    ...base,
    character: {
      name: 'Alex',
      avatar: 'warrior',
      age: 30,
      birthDate: overrides.characterBirthDate,
      level: 5,
      xp: 120,
      xpNeeded: 500,
      hp: 100,
      maxHp: 100,
      energy: 100,
      maxEnergy: 100,
      rank: 'D',
      activeTitle: 'Seeker',
      titles: ['Seeker'],
      coins: 50,
      stats: {
        Strength: { level: 1, xp: 0, xpNeeded: 100 },
        Agility: { level: 1, xp: 0, xpNeeded: 100 },
        Endurance: { level: 1, xp: 0, xpNeeded: 100 },
        Intelligence: { level: 1, xp: 0, xpNeeded: 100 },
        Discipline: { level: 1, xp: 0, xpNeeded: 100 },
        Charisma: { level: 1, xp: 0, xpNeeded: 100 },
        Knowledge: { level: 1, xp: 0, xpNeeded: 100 },
        Faith: { level: 1, xp: 0, xpNeeded: 100 },
        Vitality: { level: 1, xp: 0, xpNeeded: 100 },
        Business: { level: 1, xp: 0, xpNeeded: 100 }
      }
    },
    lifeCalendarSettings: {
      expectedLifespanYears: overrides.expectedLifespanYears ?? 80,
      birthDate: overrides.settingsBirthDate ?? '',
      themeColor: 'cyan',
      showStats: true,
      showMotivations: true,
      customMilestones: []
    }
  };
}

function runTests() {
  // 1. Valid saved date of birth & timezone-independent calendar parsing
  {
    const parsed = parseCalendarDate('1996-05-14');
    assert.ok(parsed, 'Valid YYYY-MM-DD must parse');
    assert.equal(parsed.year, 1996);
    assert.equal(parsed.month, 5);
    assert.equal(parsed.day, 14);
    assert.equal(parsed.iso, '1996-05-14');
    assert.equal(formatCalendarDateLong(parsed), '14 May 1996');

    const parsedIso = parseCalendarDate('1996-05-14T23:59:59.000Z');
    assert.ok(parsedIso, 'ISO timestamp should preserve calendar date without UTC shift');
    assert.equal(parsedIso.iso, '1996-05-14');

    const metrics = computeLifetimeHorizonMetrics('1996-05-14', 80, '2026-11-27');
    assertAllMetricsFinite(metrics, 'valid DOB');
    assert.equal(metrics.valid, true);
    if (metrics.valid) {
      assert.equal(metrics.currentAgeYears, 30);
      assert.equal(metrics.yearsElapsed, 30);
      assert.equal(metrics.yearsRemaining, 50);
      assert.equal(metrics.monthsElapsed, 366);
      assert.equal(metrics.monthsRemaining, 80 * 12 - 366);
      assert.equal(metrics.daysElapsed, diffCalendarDays(parseCalendarDate('1996-05-14')!, parseCalendarDate('2026-11-27')!));
      assert.equal(metrics.daysElapsed + metrics.daysRemaining, metrics.totalLifespanDays);
      assert.equal(metrics.weeksElapsed, Math.floor(metrics.daysElapsed / 7));
      assert.equal(metrics.weeksRemaining, Math.ceil(metrics.daysRemaining / 7));
      assert.equal(metrics.hasEnded, false);
    }

    // Falls back to character.birthDate when lifeCalendarSettings.birthDate is empty
    const profileOnlyState = makeTestState({
      characterBirthDate: '1996-05-14',
      settingsBirthDate: '',
      expectedLifespanYears: 80
    });
    const resolved = resolveEffectiveBirthDate(profileOnlyState);
    assert.equal(resolved.status, 'valid');
    if (resolved.status === 'valid') {
      assert.equal(resolved.date.iso, '1996-05-14');
      assert.equal(resolved.source, 'character');
    }
    const effectiveSettings = resolveEffectiveLifeCalendarSettings(profileOnlyState);
    assert.equal(effectiveSettings.birthDate, '1996-05-14');
    assert.equal(effectiveSettings.expectedLifespanYears, 80);
  }

  // 2. Missing date of birth (must NOT fabricate 2007-04-17 or produce NaN)
  {
    const missingMetrics = computeLifetimeHorizonMetrics('', 60, '2026-11-27');
    assert.equal(missingMetrics.valid, false);
    if (!missingMetrics.valid) {
      assert.equal(missingMetrics.reason, 'missing');
      assert.equal(missingMetrics.lifespanYears, 60);
    }

    const undefinedMetrics = computeLifetimeHorizonMetrics(undefined, 75, '2026-11-27');
    assert.equal(undefinedMetrics.valid, false);
    if (!undefinedMetrics.valid) {
      assert.equal(undefinedMetrics.reason, 'missing');
      assert.equal(undefinedMetrics.lifespanYears, 75);
    }

    const missingState = makeTestState({
      characterBirthDate: '',
      settingsBirthDate: '',
      expectedLifespanYears: 75
    });
    const html = renderToStaticMarkup(
      React.createElement(LifeCalendar, {
        state: missingState,
        onUpdateState: () => {},
        onOpenSettings: () => {},
        referenceDate: '2026-11-27'
      })
    );
    assertNoInvalidTokens(html, 'missing DOB SSR');
    assert.equal(html.includes('Date of birth required'), true, 'Missing DOB should show profile completion message');
    assert.equal(html.includes('2007-04-17'), false, 'Missing DOB must never fabricate legacy default date');
    assert.equal(html.includes('75 Years'), true, 'Missing DOB prompt should still preserve configured lifespan');
  }

  // 3. Invalid date of birth & invalid lifespan values
  {
    assert.equal(parseCalendarDate('not-a-date'), null);
    assert.equal(parseCalendarDate('2023-02-29'), null, 'Non-leap year Feb 29 must be rejected');
    assert.equal(parseCalendarDate('2026-02-31'), null, 'Impossible calendar date must be rejected');
    assert.equal(parseCalendarDate('2026-13-01'), null, 'Month 13 must be rejected');

    assert.equal(sanitizeLifespanYears(NaN), 60);
    assert.equal(sanitizeLifespanYears(-10), 60);
    assert.equal(sanitizeLifespanYears(''), 60);
    assert.equal(sanitizeLifespanYears(90), 90);

    const invalidMetrics = computeLifetimeHorizonMetrics('2023-02-29', NaN, '2026-11-27');
    assert.equal(invalidMetrics.valid, false);
    if (!invalidMetrics.valid) {
      assert.equal(invalidMetrics.reason, 'invalid');
      assert.equal(invalidMetrics.lifespanYears, 60);
    }

    const futureMetrics = computeLifetimeHorizonMetrics('2099-01-01', 80, '2026-11-27');
    assert.equal(futureMetrics.valid, false);
    if (!futureMetrics.valid) {
      assert.equal(futureMetrics.reason, 'future');
    }

    const invalidState = makeTestState({
      characterBirthDate: '',
      settingsBirthDate: 'not-a-date',
      expectedLifespanYears: Number.NaN
    });
    const html = renderToStaticMarkup(
      React.createElement(LifeCalendar, {
        state: invalidState,
        onUpdateState: () => {},
        onOpenSettings: () => {},
        referenceDate: '2026-11-27'
      })
    );
    assertNoInvalidTokens(html, 'invalid DOB SSR');
    assert.equal(html.includes('Saved date of birth is invalid'), true, 'Invalid DOB should show clear guidance');
  }

  // 4. Leap-year birth date (Feb 29)
  {
    const leapDob = parseCalendarDate('2000-02-29');
    assert.ok(leapDob, '2000-02-29 must parse as a valid leap day');
    assert.equal(addCalendarYears(leapDob, 1).iso, '2001-02-28', 'Non-leap anniversary clamps Feb 29 -> Feb 28');
    assert.equal(addCalendarYears(leapDob, 4).iso, '2004-02-29', 'Leap anniversary stays Feb 29');

    assert.equal(computeAgeYears(leapDob, parseCalendarDate('2025-02-27')!), 24);
    assert.equal(computeAgeYears(leapDob, parseCalendarDate('2025-02-28')!), 25);
    assert.equal(computeAgeYears(leapDob, parseCalendarDate('2024-02-28')!), 23);
    assert.equal(computeAgeYears(leapDob, parseCalendarDate('2024-02-29')!), 24);

    const leapMetrics = computeLifetimeHorizonMetrics('2000-02-29', 61, '2026-11-27');
    assertAllMetricsFinite(leapMetrics, 'leap-year DOB');
    assert.equal(leapMetrics.valid, true);
    if (leapMetrics.valid) {
      assert.equal(leapMetrics.projectedEndDate.iso, '2061-02-28');
      assert.equal(leapMetrics.currentAgeYears, 26);

      // Daily view across leap birthday year (age 24: 2024-02-29 -> 2025-02-28 = 365 days)
      const slice24 = buildDailyYearSlice(leapMetrics, 24);
      assert.equal(slice24.days.length, 365);
      assert.equal(slice24.days[0].dateStr, '2024-02-29');

      // Daily view across year containing Feb 29 (age 23: 2023-02-28 -> 2024-02-29 = 366 days)
      const slice23 = buildDailyYearSlice(leapMetrics, 23);
      assert.equal(slice23.days.length, 366);
      assert.equal(slice23.days[0].dateStr, '2023-02-28');
      assert.equal(slice23.days[slice23.days.length - 1].dateStr, '2024-02-28');
    }
  }

  // 5. User whose projected lifespan has already ended
  {
    const endedMetrics = computeLifetimeHorizonMetrics('1950-01-01', 60, '2026-11-27');
    assertAllMetricsFinite(endedMetrics, 'ended lifespan');
    assert.equal(endedMetrics.valid, true);
    if (endedMetrics.valid) {
      assert.equal(endedMetrics.hasEnded, true);
      assert.equal(endedMetrics.currentAgeYears, 76);
      assert.equal(endedMetrics.daysRemaining, 0);
      assert.equal(endedMetrics.weeksRemaining, 0);
      assert.equal(endedMetrics.monthsRemaining, 0);
      assert.equal(endedMetrics.yearsRemaining, 0);
      assert.equal(endedMetrics.pctElapsed, 100);
      assert.equal(endedMetrics.pctRemaining, 0);
      assert.equal(endedMetrics.daysElapsed > endedMetrics.totalLifespanDays, true);

      const daily = buildDailyYearSlice(endedMetrics, endedMetrics.currentAgeYears);
      assert.equal(daily.selectedYear, 59, 'Daily selected year must clamp to last configured age year');
      assert.equal(daily.days.every(d => d.state === 'past'), true);

      const monthly = buildMonthlyHorizonCells(endedMetrics);
      assert.equal(monthly.length, 60 * 12);
      assert.equal(monthly.every(m => m.state === 'past'), true);

      const yearly = buildYearlyHorizonCells(endedMetrics);
      assert.equal(yearly.length, 60);
      assert.equal(yearly.every(y => y.state === 'past'), true);

      const lifetime = buildLifetimeWeekCells(endedMetrics);
      assert.equal(lifetime.totalWeeks, 60 * 52);
      assert.equal(lifetime.weeks.every(w => w.state === 'past'), true);
    }
  }

  // 6. All four views (DAILY, MONTHLY, YEARLY, LIFETIME) render cleanly across all scenarios
  {
    const views: HorizonZoomLevel[] = ['daily', 'monthly', 'yearly', 'lifetime'];
    const scenarios: Array<{ name: string; state: AppState }> = [
      {
        name: 'valid-dob',
        state: makeTestState({
          characterBirthDate: '1996-05-14',
          settingsBirthDate: '1996-05-14',
          expectedLifespanYears: 80
        })
      },
      {
        name: 'leap-dob',
        state: makeTestState({
          characterBirthDate: '2000-02-29',
          settingsBirthDate: '2000-02-29',
          expectedLifespanYears: 70
        })
      },
      {
        name: 'ended-lifespan',
        state: makeTestState({
          characterBirthDate: '1950-01-01',
          settingsBirthDate: '1950-01-01',
          expectedLifespanYears: 60
        })
      }
    ];

    for (const scenario of scenarios) {
      const originalBirthDate = scenario.state.character?.birthDate;
      const originalLifespan = scenario.state.lifeCalendarSettings?.expectedLifespanYears;

      for (const view of views) {
        let mutatedState = false;
        const html = renderToStaticMarkup(
          React.createElement(LifeCalendar, {
            state: scenario.state,
            onUpdateState: () => {
              mutatedState = true;
            },
            initialZoomLevel: view,
            referenceDate: '2026-11-27'
          })
        );

        assertNoInvalidTokens(html, `${scenario.name} [${view}]`);
        assert.equal(mutatedState, false, `${scenario.name} [${view}]: rendering must not overwrite state`);
        assert.equal(html.includes('Lifetime Deep Horizon'), true, `${scenario.name} [${view}]: header present`);
        assert.equal(html.includes('Weeks left'), true, `${scenario.name} [${view}]: elapsed & remaining weeks present`);
        assert.equal(html.includes('Months left'), true, `${scenario.name} [${view}]: elapsed & remaining months present`);
        assert.equal(html.includes('Years left'), true, `${scenario.name} [${view}]: elapsed & remaining years present`);
      }

      assert.equal(scenario.state.character?.birthDate, originalBirthDate, `${scenario.name}: DOB preserved`);
      assert.equal(
        scenario.state.lifeCalendarSettings?.expectedLifespanYears,
        originalLifespan,
        `${scenario.name}: lifespan preserved`
      );
    }
  }

  console.log('ALL LIFE HORIZON TESTS PASSED');
}

runTests();
