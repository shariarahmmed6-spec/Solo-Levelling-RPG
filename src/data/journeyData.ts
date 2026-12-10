import {
  AppState,
  DashboardProgressCategory,
  DayContextMode,
  JourneyMemoryCategory,
  PersonalJourneyData,
  Quest
} from '../types';
import { computeJourneyFocusSummary } from './focusCommandData';
import { getEligibleDailyQuests } from './goalManagementData';
import { getSortedActiveDays } from './activeDays';

export const DEFAULT_VISIBLE_CATEGORIES: DashboardProgressCategory[] = [
  'study',
  'fitness',
  'faith',
  'business',
  'discipline',
  'custom'
];

export const MEMORY_CATEGORY_META: Record<
  JourneyMemoryCategory,
  { label: string; description: string }
> = {
  victory: {
    label: 'Important Victory',
    description: 'A breakthrough, goal reached, or quiet triumph worth keeping.'
  },
  proud: {
    label: 'Proud Moment',
    description: 'A moment when you showed up in a way you genuinely respect.'
  },
  perseverance: {
    label: 'Chose Not to Give Up',
    description: 'A moment when it would have been easier to quit, and you stayed.'
  },
  difficulty: {
    label: 'Difficult Experience',
    description: 'An honest record of a hard chapter you lived through.'
  },
  lesson: {
    label: 'Lesson Learned',
    description: 'Wisdom earned directly from your own experience.'
  },
  milestone: {
    label: 'Memorable Milestone',
    description: 'A turning point or marker along your life path.'
  },
  reflection: {
    label: 'Personal Reflection',
    description: 'A quiet thought worth remembering later.'
  }
};

export const DAY_CONTEXT_META: Record<
  DayContextMode,
  {
    label: string;
    shortLabel: string;
    guidance: string;
    affirmation: string;
  }
> = {
  active: {
    label: 'Steady Focus',
    shortLabel: 'Focused',
    guidance: 'Move deliberately through the commitments that matter most today.',
    affirmation: 'Every steady step adds to the life you are building.'
  },
  rest: {
    label: 'Rest & Recovery Day',
    shortLabel: 'Rest Day',
    guidance: 'Rest is part of sustainability, not an interruption to your growth. Everything you have built remains intact.',
    affirmation: 'Resting intentionally protects the longevity of your journey.'
  },
  difficult: {
    label: 'Difficult Day',
    shortLabel: 'Difficult Day',
    guidance: 'Hard days do not erase your past effort. Pick at most one small, manageable step — or simply check in and breathe.',
    affirmation: 'You have carried yourself through difficult days before. Your history still stands.'
  },
  paused_goals: {
    label: 'Goals Paused',
    shortLabel: 'Paused',
    guidance: 'Selected commitments are intentionally paused while you tend to life. Resume whenever you are ready.',
    affirmation: 'Adjusting your pace is wisdom, not failure.'
  }
};

export function createDefaultPersonalJourney(state?: Partial<AppState>): PersonalJourneyData {
  const userGoals = state?.character?.goals || [];
  const seededAmbitions = userGoals.map((g, idx) => ({
    id: `amb_${g.id || idx}`,
    title: g.missionName || g.text,
    whyItMatters: g.text,
    supportingHabits: [],
    status: 'active' as const,
    createdAt: state?.character?.createdAt || new Date().toISOString().slice(0, 10)
  }));

  return {
    identity: {
      futureSelfTitle: '',
      futureSelfVision: '',
      whyIStarted: '',
      personalValues: [],
      longTermAmbitions: seededAmbitions,
      updatedAt: undefined
    },
    memories: [],
    reflections: [],
    dayContexts: {},
    customAccomplishments: [],
    levelHistory: [],
    pausedMissionIds: [],
    dashboardPreferences: {
      visibleCategories: [...DEFAULT_VISIBLE_CATEGORIES],
      highlightedAchievementIds: [],
      showReflectionPrompt: true,
      dismissedReflectionDates: []
    }
  };
}

export function normalizePersonalJourney(
  raw: Partial<PersonalJourneyData> | undefined,
  state?: Partial<AppState>
): PersonalJourneyData {
  const defaults = createDefaultPersonalJourney(state);
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  return {
    identity: {
      futureSelfTitle: typeof raw.identity?.futureSelfTitle === 'string' ? raw.identity.futureSelfTitle : '',
      futureSelfVision: typeof raw.identity?.futureSelfVision === 'string' ? raw.identity.futureSelfVision : '',
      whyIStarted: typeof raw.identity?.whyIStarted === 'string' ? raw.identity.whyIStarted : '',
      personalValues: Array.isArray(raw.identity?.personalValues) ? raw.identity!.personalValues : [],
      longTermAmbitions: Array.isArray(raw.identity?.longTermAmbitions)
        ? raw.identity!.longTermAmbitions
        : defaults.identity.longTermAmbitions,
      updatedAt: raw.identity?.updatedAt
    },
    memories: Array.isArray(raw.memories) ? raw.memories : [],
    reflections: Array.isArray(raw.reflections) ? raw.reflections : [],
    dayContexts: raw.dayContexts && typeof raw.dayContexts === 'object' ? raw.dayContexts : {},
    customAccomplishments: Array.isArray(raw.customAccomplishments) ? raw.customAccomplishments : [],
    levelHistory: Array.isArray(raw.levelHistory) ? raw.levelHistory : [],
    pausedMissionIds: Array.isArray(raw.pausedMissionIds) ? raw.pausedMissionIds : [],
    dashboardPreferences: {
      visibleCategories:
        Array.isArray(raw.dashboardPreferences?.visibleCategories) &&
        raw.dashboardPreferences!.visibleCategories.length > 0
          ? raw.dashboardPreferences!.visibleCategories
          : [...DEFAULT_VISIBLE_CATEGORIES],
      highlightedAchievementIds: Array.isArray(raw.dashboardPreferences?.highlightedAchievementIds)
        ? raw.dashboardPreferences!.highlightedAchievementIds
        : [],
      showReflectionPrompt:
        typeof raw.dashboardPreferences?.showReflectionPrompt === 'boolean'
          ? raw.dashboardPreferences!.showReflectionPrompt
          : true,
      dismissedReflectionDates: Array.isArray(raw.dashboardPreferences?.dismissedReflectionDates)
        ? raw.dashboardPreferences!.dismissedReflectionDates
        : []
    }
  };
}

export interface TimelineAccomplishment {
  id: string;
  date: string; // YYYY-MM-DD or '' if undated
  title: string;
  detail: string;
  category: string;
  source: 'recorded' | 'personal';
  sourceLabel: string;
  highlighted: boolean;
  customId?: string;
}

/**
 * Builds an honest, chronological timeline strictly from the user's real recorded history
 * and their own personal entries. Never fabricates events or dates.
 */
export function buildAccomplishmentsTimeline(state: AppState): TimelineAccomplishment[] {
  const journey = normalizePersonalJourney(state.personalJourney, state);
  const highlightedIds = new Set(journey.dashboardPreferences.highlightedAchievementIds);
  const items: TimelineAccomplishment[] = [];

  // 1. Personal accomplishments added by the user
  journey.customAccomplishments.forEach((acc) => {
    items.push({
      id: `custom_${acc.id}`,
      date: acc.date,
      title: acc.title,
      detail: acc.note || 'Recorded personal accomplishment.',
      category: acc.category || 'Personal',
      source: 'personal',
      sourceLabel: 'Personal Entry',
      highlighted: Boolean(acc.highlighted) || highlightedIds.has(`custom_${acc.id}`),
      customId: acc.id
    });
  });

  // 2. Completed personal ambitions
  journey.identity.longTermAmbitions
    .filter((a) => a.status === 'completed')
    .forEach((amb) => {
      const id = `ambition_${amb.id}`;
      items.push({
        id,
        date: amb.completedAt || amb.createdAt,
        title: amb.title,
        detail: amb.whyItMatters || 'Completed a long-term personal ambition.',
        category: 'Goals',
        source: 'personal',
        sourceLabel: 'Completed Goal',
        highlighted: highlightedIds.has(id)
      });
    });

  // 2.5. Progression level-up milestones automatically recorded in My Journey
  (journey.levelHistory || []).forEach((lvl) => {
    const id = `level_${lvl.levelReached}_${lvl.date}`;
    const rewardsSummary =
      lvl.unlockedRewards && lvl.unlockedRewards.length > 0
        ? ` · ${lvl.unlockedRewards.slice(0, 2).join(' · ')}`
        : '';
    const achSummary =
      lvl.relevantAchievements && lvl.relevantAchievements.length > 0
        ? ` · Achievements: ${lvl.relevantAchievements.join(', ')}`
        : '';

    items.push({
      id,
      date: lvl.date,
      title: lvl.milestoneTitle
        ? `Level ${lvl.levelReached} — ${lvl.milestoneTitle}`
        : `Reached Level ${lvl.levelReached} (${lvl.rank})`,
      detail: `Advanced from Level ${lvl.previousLevel ?? Math.max(1, lvl.levelReached - 1)} after crossing ${Number(lvl.xpMilestone ?? 0).toLocaleString()} XP.${rewardsSummary}${achSummary}`,
      category: 'Progression',
      source: 'recorded',
      sourceLabel: lvl.isMajorMilestone ? 'Major Milestone' : 'Level Milestone',
      highlighted: Boolean(lvl.isMajorMilestone) || highlightedIds.has(id)
    });
  });

  // 3. Unlocked achievements
  (state.achievements || [])
    .filter((a) => a.unlocked)
    .forEach((ach) => {
      const id = `ach_${ach.id}`;
      items.push({
        id,
        date: ach.unlockedAt ? ach.unlockedAt.slice(0, 10) : state.character?.createdAt || '',
        title: ach.name,
        detail: ach.description,
        category: ach.category,
        source: 'recorded',
        sourceLabel: 'Achievement',
        highlighted: highlightedIds.has(id)
      });
    });

  // 4. Legacy Tree grown milestones
  (state.legacyTree?.milestones || [])
    .filter((m) => m.unlocked)
    .forEach((m) => {
      const id = `legacy_${m.id}`;
      items.push({
        id,
        date: m.unlockedAt || '',
        title: m.title,
        detail: m.description,
        category: m.category.charAt(0).toUpperCase() + m.category.slice(1),
        source: 'recorded',
        sourceLabel: 'Legacy Milestone',
        highlighted: highlightedIds.has(id)
      });
    });

  // 5. Completed mission objectives (weekly & monthly)
  (state.missions || []).forEach((mission) => {
    [...(mission.weeklyObjectives || []), ...(mission.monthlyObjectives || [])]
      .filter((o) => o.completed)
      .forEach((obj) => {
        const id = `obj_${mission.id}_${obj.id}`;
        items.push({
          id,
          date: state.streak?.lastActiveDate || '',
          title: `${mission.name}: ${obj.text}`,
          detail: `Completed ${obj.current}/${obj.target} ${obj.unit}.`,
          category: mission.goalCategory || mission.name,
          source: 'recorded',
          sourceLabel: 'Mission Objective',
          highlighted: highlightedIds.has(id)
        });
      });

    if (mission.bossBattle?.completed) {
      const id = `mboss_${mission.id}`;
      items.push({
        id,
        date: state.streak?.lastActiveDate || '',
        title: `Completed Challenge: ${mission.bossBattle.name}`,
        detail: `Finished all tasks in the ${mission.name} milestone challenge.`,
        category: mission.goalCategory || mission.name,
        source: 'recorded',
        sourceLabel: 'Milestone Challenge',
        highlighted: highlightedIds.has(id)
      });
    }
  });

  // 6. Weekly Boss defeat
  if (state.bossBattle?.completed) {
    const id = `wboss_${state.bossBattle.weekStartDate || 'completed'}`;
    items.push({
      id,
      date: state.bossBattle.weekStartDate || '',
      title: `Completed Weekly Sprint: ${state.bossBattle.name}`,
      detail: `Earned "${state.bossBattle.rewardTitle}" through sustained weekly follow-through.`,
      category: 'Discipline',
      source: 'recorded',
      sourceLabel: 'Weekly Sprint',
      highlighted: highlightedIds.has(id)
    });
  }

  // 7. Verified daily archive milestones (days with completed quests or logged sessions)
  Object.values(state.lifeHistoryArchive || {}).forEach((arch) => {
    const qCount = arch.completedQuests?.length || 0;
    const hasStudy = (arch.studyHours || 0) > 0;
    const hasWorkout = Boolean(arch.workout && (arch.workout.pushups > 0 || arch.workout.runKm > 0 || arch.workout.squats > 0));
    if (qCount >= 3 || hasStudy || hasWorkout) {
      const parts: string[] = [];
      if (qCount > 0) parts.push(`${qCount} commitments completed`);
      if (hasStudy) parts.push(`${arch.studyHours}h study logged`);
      if (hasWorkout) parts.push('physical session logged');
      const id = `archive_${arch.date}`;
      items.push({
        id,
        date: arch.date,
        title: `Consistent Day Recorded`,
        detail: parts.join(' · '),
        category: 'Consistency',
        source: 'recorded',
        sourceLabel: 'Recorded Day',
        highlighted: highlightedIds.has(id)
      });
    }
  });

  // 8. Significant learning & fitness first/peak logs (if not already covered)
  if ((state.learningLogs || []).length > 0) {
    const sorted = [...state.learningLogs].sort((a, b) => a.date.localeCompare(b.date));
    const first = sorted[0];
    const totalHrs = (sorted.reduce((s, l) => s + l.durationMinutes, 0) / 60).toFixed(1);
    const id = `learn_first_${first.id}`;
    items.push({
      id,
      date: first.date,
      title: `Began Logged Study: ${first.title}`,
      detail: `${sorted.length} study sessions recorded (${totalHrs} total hours).`,
      category: 'Study',
      source: 'recorded',
      sourceLabel: 'Learning Record',
      highlighted: highlightedIds.has(id)
    });
  }

  if ((state.fitnessLogs || []).length > 0) {
    const sorted = [...state.fitnessLogs].sort((a, b) => a.date.localeCompare(b.date));
    const first = sorted[0];
    const id = `fit_first_${first.date}`;
    items.push({
      id,
      date: first.date,
      title: 'First Recorded Physical Training Session',
      detail: `${sorted.length} training ${sorted.length === 1 ? 'session' : 'sessions'} logged since ${first.date}.`,
      category: 'Fitness',
      source: 'recorded',
      sourceLabel: 'Fitness Record',
      highlighted: highlightedIds.has(id)
    });
  }

  // 9. Achieved Focus Command milestones (only when real focus sessions exist)
  const focusSessions = state.focusCommand?.sessions || [];
  if (focusSessions.length > 0 || state.focusCommand?.aggregates) {
    const focusSummary = computeJourneyFocusSummary(focusSessions, state.focusCommand?.aggregates);
    const latestFocusDate = focusSessions[0]?.date || '';
    focusSummary.milestones
      .filter((m) => m.achieved)
      .forEach((m) => {
        const id = `focus_ms_${m.id}`;
        items.push({
          id,
          date: latestFocusDate,
          title: m.title,
          detail: `${m.detail} (${focusSummary.totalFocusedHours}h total verified focus across ${focusSummary.completedSessions} completed sessions.)`,
          category: 'Focus',
          source: 'recorded',
          sourceLabel: 'Focus Milestone',
          highlighted: highlightedIds.has(id)
        });
      });
  }

  return items.sort((a, b) => {
    if (a.highlighted !== b.highlighted) return a.highlighted ? -1 : 1;
    return (b.date || '').localeCompare(a.date || '');
  });
}

export interface GrowthDimensionSummary {
  id: DashboardProgressCategory;
  title: string;
  hasData: boolean;
  startLabel: string;
  currentLabel: string;
  evidenceSummary: string;
  deltaLabel: string;
  series: { label: string; value: number }[];
  actionTab: string;
  actionLabel: string;
}

/**
 * Computes honest starting-point vs current-state growth trajectories strictly from real user records.
 * Never fabricates historical curves or metrics.
 */
export function computeGrowthComparisons(state: AppState): GrowthDimensionSummary[] {
  const learning = [...(state.learningLogs || [])].sort((a, b) => a.date.localeCompare(b.date));
  const totalStudyMins = learning.reduce((s, l) => s + (l.durationMinutes || 0), 0);
  const totalStudyHrs = Number((totalStudyMins / 60).toFixed(1));
  const studyByDate = new Map<string, number>();
  learning.forEach((l) => {
    studyByDate.set(l.date, (studyByDate.get(l.date) || 0) + l.durationMinutes / 60);
  });
  const studySeries = Array.from(studyByDate.entries())
    .slice(-8)
    .map(([d, hrs]) => ({ label: d.slice(5), value: Number(hrs.toFixed(1)) }));

  const fitness = [...(state.fitnessLogs || [])].sort((a, b) => a.date.localeCompare(b.date));
  const firstFit = fitness[0];
  const latestFit = fitness[fitness.length - 1];
  const totalPushups = fitness.reduce((s, f) => s + (f.pushups || 0), 0);
  const totalRunKm = Number(fitness.reduce((s, f) => s + (f.runKm || 0), 0).toFixed(1));
  const fitSeries = fitness.slice(-8).map((f) => ({
    label: f.date.slice(5),
    value: (f.pushups || 0) + (f.pullups || 0) * 3 + (f.squats || 0) + Math.round((f.runKm || 0) * 10)
  }));

  const faith = [...(state.faithLogs || [])].sort((a, b) => a.date.localeCompare(b.date));
  const totalPrayers = faith.reduce((s, f) => {
    const p = f.prayers;
    return (
      s +
      (p.fajr ? 1 : 0) +
      (p.dhuhr ? 1 : 0) +
      (p.asr ? 1 : 0) +
      (p.maghrib ? 1 : 0) +
      (p.isha ? 1 : 0)
    );
  }, 0);
  const totalQuranPages = faith.reduce((s, f) => s + (f.quranPages || 0), 0);
  const faithSeries = faith.slice(-8).map((f) => {
    const p = f.prayers;
    const count =
      (p.fajr ? 1 : 0) +
      (p.dhuhr ? 1 : 0) +
      (p.asr ? 1 : 0) +
      (p.maghrib ? 1 : 0) +
      (p.isha ? 1 : 0);
    return { label: f.date.slice(5), value: count };
  });

  const business = [...(state.businessLogs || [])].sort((a, b) => a.date.localeCompare(b.date));
  const totalDeepWork = Number(business.reduce((s, b) => s + (b.deepWorkHours || 0), 0).toFixed(1));
  const totalBizTasks = business.reduce((s, b) => s + (b.completedTasksCount || 0), 0);
  const bizSeries = business.slice(-8).map((b) => ({
    label: b.date.slice(5),
    value: Number((b.deepWorkHours || 0).toFixed(1))
  }));

  const activeDaysSorted = getSortedActiveDays(state);
  const xpDates = Object.keys(state.xpHistory || {})
    .filter((d) => Number(state.xpHistory[d]) > 0)
    .sort();
  const completedQuestsCount = (state.quests || []).filter((q) => q.completed && q.status !== 'cancelled').length;
  const activeDaysCount = activeDaysSorted.length;
  const disciplineSeries = xpDates.slice(-8).map((d) => ({
    label: d.slice(5),
    value: state.xpHistory[d] || 0
  }));

  const missions = state.missions || [];
  const totalMissionLevels = missions.reduce((s, m) => s + Math.max(0, m.level - 1), 0);
  const completedObjectives = missions.reduce(
    (s, m) =>
      s +
      (m.weeklyObjectives || []).filter((o) => o.completed).length +
      (m.monthlyObjectives || []).filter((o) => o.completed).length,
    0
  );
  const missionSeries = missions.map((m) => ({
    label: m.name.slice(0, 10),
    value: m.level
  }));

  return [
    {
      id: 'study',
      title: 'Study & Knowledge',
      hasData: learning.length > 0,
      startLabel: learning.length > 0 ? `First session ${learning[0].date}` : 'Not yet recorded',
      currentLabel:
        learning.length > 0
          ? `${totalStudyHrs}h across ${learning.length} ${learning.length === 1 ? 'session' : 'sessions'}`
          : '0h logged',
      evidenceSummary:
        learning.length > 0
          ? `Knowledge Lv.${state.character?.stats.Knowledge.level ?? 1} · Intelligence Lv.${state.character?.stats.Intelligence.level ?? 1}`
          : 'Log your first study or focus session to begin tracking real knowledge growth.',
      deltaLabel:
        learning.length > 0
          ? `+${totalStudyHrs}h accumulated`
          : 'Awaiting first record',
      series: studySeries,
      actionTab: 'trackers',
      actionLabel: 'Log Study Session'
    },
    {
      id: 'fitness',
      title: 'Physical Development',
      hasData: fitness.length > 0,
      startLabel: firstFit ? `Started ${firstFit.date}` : 'Not yet recorded',
      currentLabel: latestFit
        ? `${fitness.length} ${fitness.length === 1 ? 'session' : 'sessions'} · ${totalPushups.toLocaleString()} reps / ${totalRunKm}km`
        : '0 sessions logged',
      evidenceSummary:
        fitness.length > 0
          ? `Strength Lv.${state.character?.stats.Strength.level ?? 1} · Endurance Lv.${state.character?.stats.Endurance.level ?? 1}`
          : 'Log a workout or run in Activity Logs to compare your starting point over time.',
      deltaLabel:
        fitness.length > 0
          ? `${fitness.length} sessions built`
          : 'Awaiting first record',
      series: fitSeries,
      actionTab: 'trackers',
      actionLabel: 'Log Physical Session'
    },
    {
      id: 'discipline',
      title: 'Discipline & Consistency',
      hasData: activeDaysCount > 0 || completedQuestsCount > 0,
      startLabel: xpDates[0] ? `Active since ${xpDates[0]}` : `Joined ${state.character?.createdAt || 'recently'}`,
      currentLabel: `${activeDaysCount} active ${activeDaysCount === 1 ? 'day' : 'days'} · ${completedQuestsCount} tasks completed`,
      evidenceSummary: `Peak streak ${state.streak?.longestStreak ?? 0}d · Operative Level ${state.character?.level ?? 1} (${state.character?.rank ?? 'Rank E'})`,
      deltaLabel:
        (state.character?.level ?? 1) > 1
          ? `Lv.1 → Lv.${state.character?.level}`
          : `${activeDaysCount} active days`,
      series: disciplineSeries,
      actionTab: 'quests',
      actionLabel: 'View Commitments'
    },
    {
      id: 'business',
      title: 'Skills & Deep Work',
      hasData: business.length > 0,
      startLabel: business[0] ? `First log ${business[0].date}` : 'Not yet recorded',
      currentLabel:
        business.length > 0
          ? `${totalDeepWork}h deep work · ${totalBizTasks} completed tasks`
          : '0h logged',
      evidenceSummary:
        business.length > 0
          ? `Business Lv.${state.character?.stats.Business.level ?? 1} · Charisma Lv.${state.character?.stats.Charisma.level ?? 1}`
          : 'Log deep work or creative/business output to track skill growth over time.',
      deltaLabel:
        business.length > 0 ? `+${totalDeepWork}h invested` : 'Awaiting first record',
      series: bizSeries,
      actionTab: 'trackers',
      actionLabel: 'Log Deep Work'
    },
    {
      id: 'faith',
      title: 'Spiritual Commitments',
      hasData: faith.length > 0,
      startLabel: faith[0] ? `First log ${faith[0].date}` : 'Optional personal track',
      currentLabel:
        faith.length > 0
          ? `${totalPrayers} prayers · ${totalQuranPages} Quran pages`
          : 'Not yet recorded',
      evidenceSummary:
        faith.length > 0
          ? `${faith.length} days of recorded devotion · Faith Lv.${state.character?.stats.Faith.level ?? 1}`
          : 'Optional category. Log spiritual commitments if this is part of your personal journey.',
      deltaLabel:
        faith.length > 0 ? `${faith.length} days recorded` : 'Optional',
      series: faithSeries,
      actionTab: 'trackers',
      actionLabel: 'Log Faith'
    },
    {
      id: 'custom',
      title: 'Personal Goal Tracks',
      hasData: totalMissionLevels > 0 || completedObjectives > 0 || missions.some((m) => m.xp > 0),
      startLabel: `${missions.length} active tracks from Lv.1`,
      currentLabel: `+${totalMissionLevels} track levels · ${completedObjectives} objectives cleared`,
      evidenceSummary:
        totalMissionLevels > 0 || completedObjectives > 0 || missions.some((m) => m.xp > 0)
          ? missions.map((m) => `${m.name} (Lv.${m.level})`).slice(0, 3).join(' · ')
          : 'Complete commitments or log progress in your mission tracks to watch real track growth accumulate.',
      deltaLabel:
        totalMissionLevels > 0 ? `+${totalMissionLevels} levels gained` : 'Awaiting first progress',
      series: missionSeries,
      actionTab: 'journey',
      actionLabel: 'Refine Goals'
    }
  ];
}

export interface ReturnAndPaceStatus {
  daysSinceLastActive: number;
  isReturningAfterAbsence: boolean;
  todayMode: DayContextMode;
  todayNote?: string;
  needsGentleSupport: boolean;
  builtProof: {
    activeDays: number;
    completedTasks: number;
    unlockedAchievements: number;
    studyHours: number;
    workouts: number;
    memoriesSaved: number;
    longestStreak: number;
  };
}

export function detectReturnAndDayContext(
  state: AppState,
  todayStr: string
): ReturnAndPaceStatus {
  const journey = normalizePersonalJourney(state.personalJourney, state);
  const todayContext = journey.dayContexts[todayStr];
  const todayMode: DayContextMode = todayContext?.mode || 'active';

  const allActiveDays = getSortedActiveDays(state);
  const historicalActiveDays = allActiveDays.filter((d) => d < todayStr);
  const lastHistoricalDate =
    historicalActiveDays[historicalActiveDays.length - 1] || state.streak?.lastActiveDate;

  let daysSinceLastActive = 0;
  if (lastHistoricalDate && lastHistoricalDate < todayStr) {
    const prevMs = new Date(`${lastHistoricalDate}T00:00:00`).getTime();
    const todayMs = new Date(`${todayStr}T00:00:00`).getTime();
    if (!Number.isNaN(prevMs) && !Number.isNaN(todayMs)) {
      daysSinceLastActive = Math.max(0, Math.round((todayMs - prevMs) / (1000 * 60 * 60 * 24)));
    }
  }

  const isReturningAfterAbsence = daysSinceLastActive >= 2;
  const needsGentleSupport =
    isReturningAfterAbsence ||
    todayMode === 'difficult' ||
    todayMode === 'rest' ||
    todayMode === 'paused_goals';

  const totalStudyHours = Number(
    (
      (state.learningLogs || []).reduce((sum, l) => sum + (l.durationMinutes || 0), 0) / 60
    ).toFixed(1)
  );

  return {
    daysSinceLastActive,
    isReturningAfterAbsence,
    todayMode,
    todayNote: todayContext?.note,
    needsGentleSupport,
    builtProof: {
      activeDays: isReturningAfterAbsence ? historicalActiveDays.length : allActiveDays.length,
      completedTasks: (state.quests || []).filter((q) => q.completed && q.status !== 'cancelled').length,
      unlockedAchievements: (state.achievements || []).filter((a) => a.unlocked).length,
      studyHours: totalStudyHours,
      workouts: (state.fitnessLogs || []).length,
      memoriesSaved: journey.memories.length,
      longestStreak: state.streak?.longestStreak ?? 0
    }
  };
}

export interface MissionPurposeContext {
  direction: string;
  commitment: string;
  whyItMatters: string;
  missionName?: string;
}

function cleanQuestText(text: string): string {
  return text.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '').trim() || text;
}

/**
 * Connects a daily quest/commitment to the user's real goals, active mission track,
 * or chosen future identity — never fabricating artificial clichés.
 */
export function deriveMissionPurpose(quest: Quest, state: AppState): MissionPurposeContext {
  const journey = normalizePersonalJourney(state.personalJourney, state);
  const commitment = cleanQuestText(quest.text);
  const missions = state.missions || [];
  const goals = state.character?.goals || [];
  const activeAmbitions = journey.identity.longTermAmbitions.filter((a) => a.status === 'active');

  // 1. Direct match by missionId
  let matchedMission = quest.missionId
    ? missions.find((m) => m.id === quest.missionId)
    : undefined;

  // 2. Category / ID heuristic match to user's actual missions
  if (!matchedMission) {
    const qid = quest.id.toLowerCase();
    if (qid.includes('hsc') || quest.category === 'Intelligence' || quest.category === 'Knowledge') {
      matchedMission = missions.find((m) => m.id === 'hsc' || m.goalCategory === 'Education' || m.goalCategory === 'Skills');
    } else if (qid.includes('gym') || qid.includes('sleep') || qid.includes('nutrition') || quest.category === 'Strength' || quest.category === 'Endurance' || quest.category === 'Vitality') {
      matchedMission = missions.find((m) => m.id === 'fitness' || m.goalCategory === 'Fitness' || m.goalCategory === 'Health');
    } else if (qid.includes('salah') || qid.includes('quran') || qid.includes('adhkar') || quest.category === 'Faith') {
      matchedMission = missions.find((m) => m.id === 'faith' || m.goalCategory === 'Faith');
    } else if (qid.includes('content') || quest.category === 'Business' || quest.category === 'Charisma') {
      matchedMission = missions.find((m) => m.id === 'creator' || m.goalCategory === 'Business' || m.goalCategory === 'Career');
    }
  }

  // Match user-defined goal or ambition
  const matchedGoal = goals.find((g) => {
    if (matchedMission?.originalGoal && g.text === matchedMission.originalGoal) return true;
    if (matchedMission?.goalCategory && g.category === matchedMission.goalCategory) return true;
    return false;
  });

  const matchedAmbition = activeAmbitions.find((a) => {
    const titleLower = a.title.toLowerCase();
    const catLower = quest.category.toLowerCase();
    return (
      (matchedMission && titleLower.includes(matchedMission.name.toLowerCase())) ||
      titleLower.includes(catLower) ||
      a.supportingHabits.some((h) => commitment.toLowerCase().includes(h.toLowerCase()))
    );
  });

  if (matchedAmbition) {
    return {
      direction: matchedAmbition.title,
      commitment,
      whyItMatters:
        matchedAmbition.whyItMatters ||
        `Directly supports the ambition you chose in Who I'm Becoming.`,
      missionName: matchedMission?.name
    };
  }

  if (matchedGoal) {
    return {
      direction: matchedGoal.missionName || matchedGoal.text,
      commitment,
      whyItMatters: `Connected to your stated goal: "${matchedGoal.text}".`,
      missionName: matchedMission?.name
    };
  }

  if (matchedMission) {
    return {
      direction: matchedMission.name,
      commitment,
      whyItMatters:
        matchedMission.originalGoal ||
        matchedMission.description ||
        `Builds steady progress in ${matchedMission.name} (Level ${matchedMission.level}).`,
      missionName: matchedMission.name
    };
  }

  if (journey.identity.futureSelfTitle) {
    return {
      direction: journey.identity.futureSelfTitle,
      commitment,
      whyItMatters:
        journey.identity.whyIStarted ||
        `Strengthens ${quest.category} in alignment with the person you are becoming.`
    };
  }

  return {
    direction: `${quest.category} Development`,
    commitment,
    whyItMatters: `Contributes real, steady progress to your ${quest.category} foundation.`
  };
}

export function getTimeOfDayGreeting(name: string, now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return `Good morning, ${name}.`;
  if (hour < 17) return `Good afternoon, ${name}.`;
  return `Good evening, ${name}.`;
}

export interface NextMeaningfulStep {
  title: string;
  detail: string;
  actionLabel: string;
  actionType: 'toggle_quest' | 'navigate' | 'open_reflection';
  targetId?: string;
}

export function getNextMeaningfulStep(
  state: AppState,
  todayStr: string
): NextMeaningfulStep {
  const journey = normalizePersonalJourney(state.personalJourney, state);
  const pace = detectReturnAndDayContext(state, todayStr);
  const pending = getEligibleDailyQuests(
    state.quests || [],
    state.character?.goals || [],
    todayStr
  );
  const hasTodayReflection = journey.reflections.some((r) => r.date === todayStr);

  if (pace.todayMode === 'rest') {
    if (!hasTodayReflection) {
      return {
        title: 'Take two quiet minutes to appreciate your progress',
        detail: 'On a rest day, noticing what you have already built is enough. Write an optional note — or simply close and rest.',
        actionLabel: 'Open Optional Reflection',
        actionType: 'open_reflection'
      };
    }
    return {
      title: 'Revisit a moment you are proud of',
      detail: 'Explore your personal timeline in My Journey and remember how far you have come.',
      actionLabel: 'Open My Journey',
      actionType: 'navigate',
      targetId: 'journey'
    };
  }

  if (pace.todayMode === 'difficult' || pace.isReturningAfterAbsence) {
    // Recommend the single easiest pending task so returning feels manageable, not overwhelming
    const easiest =
      pending.find((q) => q.difficulty === 'easy') ||
      pending.find((q) => q.difficulty === 'medium') ||
      pending[0];

    if (easiest) {
      return {
        title: cleanQuestText(easiest.text),
        detail: 'One small, manageable step is enough to reconnect with your direction today.',
        actionLabel: 'Complete This Step',
        actionType: 'toggle_quest',
        targetId: easiest.id
      };
    }

    return {
      title: 'Record an honest note about today',
      detail: 'Difficult days are part of a real life story. Capturing what you are navigating helps you see your resilience later.',
      actionLabel: 'Save a Memory',
      actionType: 'navigate',
      targetId: 'journey'
    };
  }

  if (!journey.identity.futureSelfTitle && journey.identity.personalValues.length === 0) {
    return {
      title: 'Define who you are becoming',
      detail: 'Take a minute in My Journey to name your future identity, core values, and why you started.',
      actionLabel: 'Define My Identity',
      actionType: 'navigate',
      targetId: 'journey'
    };
  }

  if (pending.length > 0) {
    const nextQuest = pending[0];
    const purpose = deriveMissionPurpose(nextQuest, state);
    return {
      title: purpose.commitment,
      detail: `${purpose.direction} — ${purpose.whyItMatters}`,
      actionLabel: 'Mark Completed',
      actionType: 'toggle_quest',
      targetId: nextQuest.id
    };
  }

  if (!hasTodayReflection) {
    return {
      title: 'Capture one quiet reflection from today',
      detail: 'You cleared today’s commitments. Note something you are grateful for or proud of while it is fresh.',
      actionLabel: 'Write Reflection',
      actionType: 'open_reflection'
    };
  }

  return {
    title: 'Review your personal archive',
    detail: 'All commitments for today are complete. Visit My Journey to look back on what you have built.',
    actionLabel: 'Open My Journey',
    actionType: 'navigate',
    targetId: 'journey'
  };
}
