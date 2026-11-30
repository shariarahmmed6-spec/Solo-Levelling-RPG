import { AppState, LifeCalendarSettings } from '../types';

export const DEFAULT_LIFESPAN_YEARS = 60;
export const MIN_LIFESPAN_YEARS = 1;
export const MAX_LIFESPAN_YEARS = 150;

const MS_PER_DAY = 86_400_000;

const SHORT_MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
] as const;

const LONG_MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
] as const;

export interface CalendarDate {
  year: number;
  month: number; // 1..12
  day: number;   // 1..31
  iso: string;   // YYYY-MM-DD
}

export type BirthDateResolution =
  | { status: 'valid'; date: CalendarDate; rawValue: string; source: 'lifeCalendarSettings' | 'character' }
  | { status: 'missing'; date: null; rawValue: string }
  | { status: 'invalid'; date: null; rawValue: string };

export interface InvalidLifetimeHorizonMetrics {
  valid: false;
  reason: 'missing' | 'invalid' | 'future';
  rawBirthDate: string;
  lifespanYears: number;
  today: CalendarDate;
}

export interface ValidLifetimeHorizonMetrics {
  valid: true;
  birthDate: CalendarDate;
  today: CalendarDate;
  projectedEndDate: CalendarDate;
  lifespanYears: number;
  hasEnded: boolean;
  currentAgeYears: number;
  totalLifespanDays: number;
  daysElapsed: number;
  daysRemaining: number;
  pctElapsed: number;
  pctRemaining: number;
  weeksElapsed: number;
  weeksRemaining: number;
  totalMonths: number;
  monthsElapsed: number;
  monthsRemaining: number;
  yearsElapsed: number;
  yearsRemaining: number;
}

export type LifetimeHorizonMetrics = ValidLifetimeHorizonMetrics | InvalidLifetimeHorizonMetrics;

export type HorizonCellState = 'past' | 'today' | 'future';

export interface DailySliceDay {
  dateStr: string;
  label: string;
  state: HorizonCellState;
  year: number;
  month: number;
  day: number;
}

export interface DailySliceMonthGroup {
  key: string;
  label: string;
  days: DailySliceDay[];
}

export interface DailyYearSlice {
  selectedYear: number;
  startYear: number;
  endYear: number;
  isCurrentYear: boolean;
  days: DailySliceDay[];
  monthGroups: DailySliceMonthGroup[];
}

export interface MonthlyHorizonCell {
  index: number;
  ageYears: number;
  monthIndex: number; // 0..11 within age year
  state: HorizonCellState;
  dateStr: string;
  calendarYear: number;
  calendarMonth: number;
}

export interface YearlyHorizonCell {
  ageYears: number;
  calendarYear: number;
  state: HorizonCellState;
}

export interface LifetimeWeekCell {
  index: number;
  ageYears: number;
  weekIndex: number; // 0..51
  state: HorizonCellState;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return 0;
  }
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

export function formatIsoCalendarDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function makeCalendarDate(year: number, month: number, day: number): CalendarDate | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  if (year < 1900 || year > 9999) {
    return null;
  }
  if (month < 1 || month > 12) {
    return null;
  }
  const maxDay = daysInMonth(year, month);
  if (day < 1 || day > maxDay) {
    return null;
  }
  return {
    year,
    month,
    day,
    iso: formatIsoCalendarDate(year, month, day)
  };
}

/**
 * Strictly parses a calendar date without UTC/local timezone shifts.
 * Supports YYYY-MM-DD (primary app format), ISO date prefixes (YYYY-MM-DDTHH:mm...),
 * YYYY/MM/DD, or valid Date instances.
 * Rejects impossible calendar dates such as 2023-02-29 or 2026-02-31.
 */
export function parseCalendarDate(input: unknown): CalendarDate | null {
  if (input instanceof Date) {
    if (!Number.isFinite(input.getTime())) return null;
    return makeCalendarDate(input.getFullYear(), input.getMonth() + 1, input.getDate());
  }

  if (typeof input !== 'string') {
    return null;
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  // Primary format: YYYY-MM-DD (with optional ISO timestamp suffix)
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    return makeCalendarDate(year, month, day);
  }

  // Slash format: YYYY/MM/DD
  const slashMatch = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(trimmed);
  if (slashMatch) {
    const year = Number(slashMatch[1]);
    const month = Number(slashMatch[2]);
    const day = Number(slashMatch[3]);
    return makeCalendarDate(year, month, day);
  }

  return null;
}

export function getTodayCalendarDate(now: Date = new Date()): CalendarDate {
  const safeNow = Number.isFinite(now.getTime()) ? now : new Date();
  return {
    year: safeNow.getFullYear(),
    month: safeNow.getMonth() + 1,
    day: safeNow.getDate(),
    iso: formatIsoCalendarDate(safeNow.getFullYear(), safeNow.getMonth() + 1, safeNow.getDate())
  };
}

export function toUtcEpochDay(date: CalendarDate): number {
  return Math.floor(Date.UTC(date.year, date.month - 1, date.day) / MS_PER_DAY);
}

export function fromUtcEpochDay(epochDay: number): CalendarDate {
  const d = new Date(epochDay * MS_PER_DAY);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  return {
    year,
    month,
    day,
    iso: formatIsoCalendarDate(year, month, day)
  };
}

export function diffCalendarDays(start: CalendarDate, end: CalendarDate): number {
  return toUtcEpochDay(end) - toUtcEpochDay(start);
}

export function addCalendarDays(date: CalendarDate, days: number): CalendarDate {
  return fromUtcEpochDay(toUtcEpochDay(date) + days);
}

/**
 * Adds whole calendar years while clamping leap-day birthdays (Feb 29 -> Feb 28 in non-leap years).
 */
export function addCalendarYears(date: CalendarDate, years: number): CalendarDate {
  const targetYear = date.year + years;
  const clampedDay = Math.min(date.day, daysInMonth(targetYear, date.month));
  return {
    year: targetYear,
    month: date.month,
    day: clampedDay,
    iso: formatIsoCalendarDate(targetYear, date.month, clampedDay)
  };
}

/**
 * Adds whole calendar months while clamping end-of-month days cleanly (e.g., Jan 31 + 1 mo -> Feb 28/29).
 */
export function addCalendarMonths(date: CalendarDate, months: number): CalendarDate {
  const zeroBasedMonth = date.year * 12 + (date.month - 1) + months;
  const targetYear = Math.floor(zeroBasedMonth / 12);
  const targetMonth = ((zeroBasedMonth % 12) + 12) % 12 + 1;
  const clampedDay = Math.min(date.day, daysInMonth(targetYear, targetMonth));
  return {
    year: targetYear,
    month: targetMonth,
    day: clampedDay,
    iso: formatIsoCalendarDate(targetYear, targetMonth, clampedDay)
  };
}

export function formatCalendarDateShort(date: CalendarDate): string {
  return `${date.day} ${SHORT_MONTH_NAMES[date.month - 1]}`;
}

export function formatCalendarDateLong(date: CalendarDate): string {
  return `${date.day} ${LONG_MONTH_NAMES[date.month - 1]} ${date.year}`;
}

export function computeAgeYears(birthDate: CalendarDate, referenceDate: CalendarDate): number {
  if (diffCalendarDays(birthDate, referenceDate) < 0) {
    return 0;
  }
  let age = referenceDate.year - birthDate.year;
  const birthdayThisYear = addCalendarYears(birthDate, age);
  if (diffCalendarDays(birthdayThisYear, referenceDate) < 0) {
    age -= 1;
  }
  return Math.max(0, age);
}

export function sanitizeLifespanYears(
  raw: unknown,
  fallback: number = DEFAULT_LIFESPAN_YEARS
): number {
  const numeric = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN;
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return fallback;
  }
  return Math.min(MAX_LIFESPAN_YEARS, Math.max(MIN_LIFESPAN_YEARS, Math.round(numeric)));
}

/**
 * Resolves the authenticated user's saved date of birth without fabricating defaults
 * or mutating persisted profile records.
 *
 * Priority:
 * 1. Explicit non-empty `lifeCalendarSettings.birthDate` (when user configured/updated it in Settings)
 * 2. Saved profile `character.birthDate` when `lifeCalendarSettings.birthDate` is empty/unset
 */
export function resolveEffectiveBirthDate(
  state: Pick<AppState, 'character' | 'lifeCalendarSettings'>
): BirthDateResolution {
  const settingsRaw = typeof state.lifeCalendarSettings?.birthDate === 'string'
    ? state.lifeCalendarSettings.birthDate.trim()
    : '';
  const characterRaw = typeof state.character?.birthDate === 'string'
    ? state.character.birthDate.trim()
    : '';

  if (settingsRaw.length > 0) {
    const parsedSettings = parseCalendarDate(settingsRaw);
    if (parsedSettings) {
      return {
        status: 'valid',
        date: parsedSettings,
        rawValue: settingsRaw,
        source: 'lifeCalendarSettings'
      };
    }
    return {
      status: 'invalid',
      date: null,
      rawValue: settingsRaw
    };
  }

  if (characterRaw.length > 0) {
    const parsedCharacter = parseCalendarDate(characterRaw);
    if (parsedCharacter) {
      return {
        status: 'valid',
        date: parsedCharacter,
        rawValue: characterRaw,
        source: 'character'
      };
    }
    return {
      status: 'invalid',
      date: null,
      rawValue: characterRaw
    };
  }

  return {
    status: 'missing',
    date: null,
    rawValue: ''
  };
}

export function resolveEffectiveLifeCalendarSettings(
  state: Pick<AppState, 'character' | 'lifeCalendarSettings'>
): LifeCalendarSettings {
  const existing = state.lifeCalendarSettings;
  const resolvedBirth = resolveEffectiveBirthDate(state);

  return {
    expectedLifespanYears: sanitizeLifespanYears(existing?.expectedLifespanYears, DEFAULT_LIFESPAN_YEARS),
    birthDate:
      resolvedBirth.status === 'valid'
        ? resolvedBirth.date.iso
        : resolvedBirth.rawValue,
    themeColor: existing?.themeColor || 'cyan',
    showStats: existing?.showStats !== false,
    showMotivations: existing?.showMotivations !== false,
    customMilestones: Array.isArray(existing?.customMilestones) ? existing.customMilestones : []
  };
}

function clampNonNegativeFinite(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function computeLifetimeHorizonMetrics(
  birthDateInput: unknown,
  lifespanInput: unknown,
  todayInput?: string | CalendarDate | Date
): LifetimeHorizonMetrics {
  const today =
    todayInput && typeof todayInput === 'object' && 'iso' in todayInput
      ? todayInput
      : todayInput !== undefined
        ? parseCalendarDate(todayInput) || getTodayCalendarDate()
        : getTodayCalendarDate();

  const lifespanYears = sanitizeLifespanYears(lifespanInput, DEFAULT_LIFESPAN_YEARS);
  const rawBirthDate = typeof birthDateInput === 'string' ? birthDateInput.trim() : '';

  if (birthDateInput === null || birthDateInput === undefined || (typeof birthDateInput === 'string' && rawBirthDate === '')) {
    return {
      valid: false,
      reason: 'missing',
      rawBirthDate: '',
      lifespanYears,
      today
    };
  }

  const birthDate =
    typeof birthDateInput === 'object' && birthDateInput !== null && 'iso' in birthDateInput
      ? (birthDateInput as CalendarDate)
      : parseCalendarDate(birthDateInput);

  if (!birthDate) {
    return {
      valid: false,
      reason: 'invalid',
      rawBirthDate,
      lifespanYears,
      today
    };
  }

  const rawDaysElapsed = diffCalendarDays(birthDate, today);
  if (rawDaysElapsed < 0) {
    return {
      valid: false,
      reason: 'future',
      rawBirthDate: birthDate.iso,
      lifespanYears,
      today
    };
  }

  const projectedEndDate = addCalendarYears(birthDate, lifespanYears);
  const totalLifespanDays = Math.max(1, diffCalendarDays(birthDate, projectedEndDate));

  const daysElapsed = clampNonNegativeFinite(rawDaysElapsed);
  const daysRemaining = clampNonNegativeFinite(totalLifespanDays - daysElapsed);
  const hasEnded = daysElapsed >= totalLifespanDays;

  const currentAgeYears = computeAgeYears(birthDate, today);

  const rawPctElapsed = hasEnded
    ? 100
    : Math.min(100, Math.max(0, (daysElapsed / totalLifespanDays) * 100));
  const pctElapsed = Number(rawPctElapsed.toFixed(2));
  const pctRemaining = Number(Math.max(0, 100 - pctElapsed).toFixed(2));

  const weeksElapsed = clampNonNegativeFinite(Math.floor(daysElapsed / 7));
  const weeksRemaining = daysRemaining === 0 ? 0 : clampNonNegativeFinite(Math.ceil(daysRemaining / 7));

  const totalMonths = lifespanYears * 12;
  let completedMonths = (today.year - birthDate.year) * 12 + (today.month - birthDate.month);
  const monthlyAnniversaryDay = Math.min(birthDate.day, daysInMonth(today.year, today.month));
  if (today.day < monthlyAnniversaryDay) {
    completedMonths -= 1;
  }
  const monthsElapsed = clampNonNegativeFinite(completedMonths);
  const monthsRemaining = hasEnded ? 0 : clampNonNegativeFinite(totalMonths - monthsElapsed);

  const yearsElapsed = currentAgeYears;
  const yearsRemaining = hasEnded ? 0 : clampNonNegativeFinite(lifespanYears - currentAgeYears);

  return {
    valid: true,
    birthDate,
    today,
    projectedEndDate,
    lifespanYears,
    hasEnded,
    currentAgeYears,
    totalLifespanDays,
    daysElapsed,
    daysRemaining,
    pctElapsed,
    pctRemaining,
    weeksElapsed,
    weeksRemaining,
    totalMonths,
    monthsElapsed,
    monthsRemaining,
    yearsElapsed,
    yearsRemaining
  };
}

export function clampSelectedAgeYear(selectedYear: number, lifespanYears: number): number {
  const maxYear = Math.max(0, lifespanYears - 1);
  if (!Number.isFinite(selectedYear)) {
    return 0;
  }
  return Math.min(maxYear, Math.max(0, Math.floor(selectedYear)));
}

export function buildDailyYearSlice(
  metrics: ValidLifetimeHorizonMetrics,
  requestedYear: number
): DailyYearSlice {
  const selectedYear = clampSelectedAgeYear(requestedYear, metrics.lifespanYears);
  const yearStart = addCalendarYears(metrics.birthDate, selectedYear);
  const yearEnd = addCalendarYears(metrics.birthDate, selectedYear + 1);

  const startEpoch = toUtcEpochDay(yearStart);
  const endEpoch = toUtcEpochDay(yearEnd);
  const todayEpoch = toUtcEpochDay(metrics.today);

  const days: DailySliceDay[] = [];
  const monthBuckets = new Map<string, { year: number; month: number; days: DailySliceDay[] }>();

  for (let epoch = startEpoch; epoch < endEpoch; epoch++) {
    const cal = fromUtcEpochDay(epoch);
    const state: HorizonCellState =
      epoch === todayEpoch ? 'today' : epoch < todayEpoch ? 'past' : 'future';

    const dayEntry: DailySliceDay = {
      dateStr: cal.iso,
      label: formatCalendarDateShort(cal),
      state,
      year: cal.year,
      month: cal.month,
      day: cal.day
    };
    days.push(dayEntry);

    const bucketKey = `${cal.year}-${String(cal.month).padStart(2, '0')}`;
    let bucket = monthBuckets.get(bucketKey);
    if (!bucket) {
      bucket = { year: cal.year, month: cal.month, days: [] };
      monthBuckets.set(bucketKey, bucket);
    }
    bucket.days.push(dayEntry);
  }

  // Disambiguate repeated month names within the same age-year (e.g., Apr 2026 & Apr 2027)
  const monthNameCounts = new Map<number, number>();
  for (const bucket of monthBuckets.values()) {
    monthNameCounts.set(bucket.month, (monthNameCounts.get(bucket.month) || 0) + 1);
  }

  const monthGroups: DailySliceMonthGroup[] = [];
  for (const [key, bucket] of monthBuckets.entries()) {
    const baseName = LONG_MONTH_NAMES[bucket.month - 1];
    const hasDuplicate = (monthNameCounts.get(bucket.month) || 0) > 1;
    monthGroups.push({
      key,
      label: hasDuplicate ? `${baseName} ${bucket.year}` : baseName,
      days: bucket.days
    });
  }

  return {
    selectedYear,
    startYear: yearStart.year,
    endYear: yearEnd.year,
    isCurrentYear: !metrics.hasEnded && selectedYear === metrics.currentAgeYears,
    days,
    monthGroups
  };
}

export function buildMonthlyHorizonCells(metrics: ValidLifetimeHorizonMetrics): MonthlyHorizonCell[] {
  const cells: MonthlyHorizonCell[] = [];
  const activeMonthIndex = metrics.hasEnded ? metrics.totalMonths : metrics.monthsElapsed;

  for (let i = 0; i < metrics.totalMonths; i++) {
    const ageYears = Math.floor(i / 12);
    const monthIndex = i % 12;
    const target = addCalendarMonths(metrics.birthDate, i);

    let state: HorizonCellState = 'past';
    if (i === activeMonthIndex) state = 'today';
    else if (i > activeMonthIndex) state = 'future';

    cells.push({
      index: i,
      ageYears,
      monthIndex,
      state,
      dateStr: formatIsoCalendarDate(target.year, target.month, 1),
      calendarYear: target.year,
      calendarMonth: target.month
    });
  }

  return cells;
}

export function buildYearlyHorizonCells(metrics: ValidLifetimeHorizonMetrics): YearlyHorizonCell[] {
  const cells: YearlyHorizonCell[] = [];
  const activeAgeYear = metrics.hasEnded ? metrics.lifespanYears : metrics.currentAgeYears;

  for (let i = 0; i < metrics.lifespanYears; i++) {
    let state: HorizonCellState = 'past';
    if (i === activeAgeYear) state = 'today';
    else if (i > activeAgeYear) state = 'future';

    cells.push({
      ageYears: i,
      calendarYear: metrics.birthDate.year + i,
      state
    });
  }

  return cells;
}

export function buildLifetimeWeekCells(metrics: ValidLifetimeHorizonMetrics): {
  totalYears: number;
  totalWeeks: number;
  activeWeekIndex: number;
  weeks: LifetimeWeekCell[];
} {
  const totalYears = metrics.lifespanYears;
  const totalWeeks = totalYears * 52;

  let activeWeekIndex: number;
  if (metrics.hasEnded) {
    activeWeekIndex = totalWeeks;
  } else {
    const currentAgeStart = addCalendarYears(metrics.birthDate, metrics.currentAgeYears);
    const daysIntoCurrentAge = Math.max(0, diffCalendarDays(currentAgeStart, metrics.today));
    const weekInYear = Math.min(51, Math.floor(daysIntoCurrentAge / 7));
    activeWeekIndex = metrics.currentAgeYears * 52 + weekInYear;
  }

  const weeks: LifetimeWeekCell[] = [];
  for (let i = 0; i < totalWeeks; i++) {
    const ageYears = Math.floor(i / 52);
    const weekIndex = i % 52;
    let state: HorizonCellState = 'past';
    if (i === activeWeekIndex) state = 'today';
    else if (i > activeWeekIndex) state = 'future';
    weeks.push({ index: i, ageYears, weekIndex, state });
  }

  return {
    totalYears,
    totalWeeks,
    activeWeekIndex,
    weeks
  };
}
