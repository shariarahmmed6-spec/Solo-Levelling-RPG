import { AppState, AttributeXpEvent, Character, FocusSessionRecord, Quest, UserGoal } from '../types';
import { addCalendarDays, getTodayCalendarDate, parseCalendarDate } from '../utils/lifeHorizon';
import { parseQuestDisplay } from '../utils/questDisplay';

export type StatKey = keyof Character['stats'];

export const ATTRIBUTE_KEYS: StatKey[] = [
  'Strength',
  'Agility',
  'Endurance',
  'Intelligence',
  'Discipline',
  'Charisma',
  'Knowledge',
  'Faith',
  'Vitality',
  'Business'
];

export interface AttributeMeta {
  key: StatKey;
  label: string;
  shortLabel: string;
  description: string;
  untrainedHint: string;
  habits: string[];
  identityDomain: string;
}

export const ATTRIBUTE_META: Record<StatKey, AttributeMeta> = {
  Strength: {
    key: 'Strength',
    label: 'Strength',
    shortLabel: 'STR',
    description: 'Governs physical force output, resistance progression, and structural power.',
    untrainedHint: 'Log a fitness workout or complete a Strength quest to train.',
    habits: ['Pushups, pullups, squats', 'Structured resistance sessions', 'Strength-linked daily quests'],
    identityDomain: 'physical power'
  },
  Agility: {
    key: 'Agility',
    label: 'Agility',
    shortLabel: 'AGI',
    description: 'Measures aerobic pace, reaction speed, and sustained mobility.',
    untrainedHint: 'Log running distance in Activity Logs or finish an Agility quest.',
    habits: ['Outdoor running & sprints', 'Interval conditioning', 'Mobility & joint work'],
    identityDomain: 'speed and adaptability'
  },
  Endurance: {
    key: 'Endurance',
    label: 'Endurance',
    shortLabel: 'END',
    description: 'Tracks sustained workload tolerance, conditioning, and stamina.',
    untrainedHint: 'Complete Endurance quests or sustained conditioning workouts.',
    habits: ['Core & plank stability', 'High-intensity conditioning', 'Long-duration training'],
    identityDomain: 'stamina under pressure'
  },
  Intelligence: {
    key: 'Intelligence',
    label: 'Intelligence',
    shortLabel: 'INT',
    description: 'Reflects analytical reasoning, quantitative synthesis, and technical fluency.',
    untrainedHint: 'Log a study session, academic Focus block, or Intelligence quest.',
    habits: ['Technical literature & study logs', 'Academic Focus Command blocks', 'Problem-set drilling'],
    identityDomain: 'analytical sharpness'
  },
  Discipline: {
    key: 'Discipline',
    label: 'Discipline',
    shortLabel: 'DSC',
    description: 'Quantifies routine adherence, timed focus intervals, and impulse control.',
    untrainedHint: 'Complete a Focus Command session or Discipline daily quest.',
    habits: ['Timed Focus Command blocks', 'Consistent daily quest completion', 'Distraction elimination'],
    identityDomain: 'self-command'
  },
  Charisma: {
    key: 'Charisma',
    label: 'Charisma',
    shortLabel: 'CHA',
    description: 'Captures articulation, presence, leadership delivery, and interpersonal clarity.',
    untrainedHint: 'Complete communication, leadership, or Charisma quests.',
    habits: ['Public speaking & delivery', 'Collaborative guild leadership', 'Structured communication'],
    identityDomain: 'presence and leadership'
  },
  Knowledge: {
    key: 'Knowledge',
    label: 'Knowledge',
    shortLabel: 'KNW',
    description: 'Represents domain mastery, formal certifications, and applied craft.',
    untrainedHint: 'Complete a coding/skills Focus session or Knowledge quest.',
    habits: ['Skill-building Focus blocks', 'Coursework & reading', 'Reference documentation'],
    identityDomain: 'craft mastery'
  },
  Faith: {
    key: 'Faith',
    label: 'Faith',
    shortLabel: 'FTH',
    description: 'Monitors spiritual alignment, prayer consistency, and ethical grounding.',
    untrainedHint: 'Log daily prayers/Quran in Faith Tracker or complete a Faith quest.',
    habits: ['Five daily prayers on time', 'Quran reading with reflection', 'Morning and evening adhkar'],
    identityDomain: 'spiritual steadiness'
  },
  Vitality: {
    key: 'Vitality',
    label: 'Vitality',
    shortLabel: 'VIT',
    description: 'Governs biological recovery, restorative sleep, and hydration balance.',
    untrainedHint: 'Complete Health, sleep, or hydration quests to build Vitality.',
    habits: ['Consistent 8-hour sleep window', 'Daily hydration targets', 'Whole-food recovery'],
    identityDomain: 'physical resilience'
  },
  Business: {
    key: 'Business',
    label: 'Business',
    shortLabel: 'BUS',
    description: 'Tracks production pipeline delivery, client execution, and revenue creation.',
    untrainedHint: 'Log Business deep work, an Income Focus session, or a Business quest.',
    habits: ['Shipped project deliverables', 'Income & creator Focus blocks', 'Client outreach & execution'],
    identityDomain: 'value creation'
  }
};

export function mapFocusCategoryToStatKey(category?: string): StatKey {
  const lower = (category || '').toLowerCase();
  if (lower.includes('academ') || lower.includes('study') || lower.includes('educat')) return 'Intelligence';
  if (lower.includes('program') || lower.includes('code') || lower.includes('skill')) return 'Knowledge';
  if (lower.includes('income') || lower.includes('busin') || lower.includes('financ')) return 'Business';
  if (lower.includes('fit') || lower.includes('strength')) return 'Strength';
  if (lower.includes('health')) return 'Vitality';
  if (lower.includes('faith') || lower.includes('spirit')) return 'Faith';
  return 'Discipline';
}

export function mapGoalCategoryToStatKeys(category: UserGoal['category']): StatKey[] {
  switch (category) {
    case 'Fitness':
      return ['Strength', 'Agility', 'Endurance'];
    case 'Health':
      return ['Vitality', 'Endurance'];
    case 'Education':
      return ['Intelligence', 'Knowledge'];
    case 'Skills':
      return ['Knowledge', 'Intelligence'];
    case 'Business':
    case 'Finance':
      return ['Business', 'Discipline'];
    case 'Career':
      return ['Business', 'Charisma', 'Knowledge'];
    case 'Faith':
      return ['Faith'];
    case 'Personal Growth':
    default:
      return ['Discipline', 'Charisma'];
  }
}

export function calculateStatXpThreshold(level: number): number {
  const safeLv = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  return Math.floor(150 * Math.pow(1.25, safeLv - 1));
}

export function computeCumulativeStatXp(level: number, currentXp: number): number {
  const safeLv = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  const safeXp = Math.max(0, Math.floor(Number.isFinite(currentXp) ? currentXp : 0));
  let total = safeXp;
  for (let lv = 1; lv < safeLv; lv++) {
    total += calculateStatXpThreshold(lv);
  }
  return total;
}

export type AttributeRankLetter = 'S' | 'A' | 'B' | 'C' | 'D' | 'E' | '—';

export function computeAttributeRankLetter(level: number, totalXp: number): AttributeRankLetter {
  if (level <= 1 && totalXp <= 0) return '—';
  if (level >= 15) return 'S';
  if (level >= 10) return 'A';
  if (level >= 6) return 'B';
  if (level >= 4) return 'C';
  if (level >= 2) return 'D';
  return 'E';
}

const ATTRIBUTE_MILESTONE_LEVELS = [2, 3, 5, 8, 10, 15, 20, 25, 30];

export function getNextAttributeMilestone(level: number): { targetLevel: number; label: string } {
  const nextLv = ATTRIBUTE_MILESTONE_LEVELS.find((lv) => lv > level) || level + 5;
  if (nextLv === 2) return { targetLevel: 2, label: 'Level 2 · First Advancement (Rank D)' };
  if (nextLv === 5) return { targetLevel: 5, label: 'Level 5 · Tempered Foundation Milestone' };
  if (nextLv === 6) return { targetLevel: 6, label: 'Level 6 · Rank B Mastery' };
  if (nextLv === 10) return { targetLevel: 10, label: 'Level 10 · Apex Parameter (Rank A)' };
  if (nextLv === 15) return { targetLevel: 15, label: 'Level 15 · Sovereign Tier (Rank S)' };
  return { targetLevel: nextLv, label: `Level ${nextLv} · Advancement Milestone` };
}

/**
 * Reconstructs real XP-earning events strictly from completed quests, verified focus sessions,
 * tracker logs, and the persisted `attributeXpLog`.
 * Never includes incomplete, undone, or cancelled quests.
 */
export function reconstructAttributeXpEvents(state: AppState): AttributeXpEvent[] {
  const events: AttributeXpEvent[] = [];
  const seenKeys = new Set<string>();

  const activeCancelledOrIncompleteQuestIds = new Set<string>(
    (state.quests || [])
      .filter((q) => !q.completed || q.status === 'cancelled')
      .map((q) => q.id)
  );

  const pushUnique = (event: AttributeXpEvent, dedupeKey: string) => {
    if (!Number.isFinite(event.xp) || event.xp <= 0) return;
    if (!ATTRIBUTE_KEYS.includes(event.stat)) return;
    if (event.sourceType === 'quest' && event.referenceId && activeCancelledOrIncompleteQuestIds.has(event.referenceId)) {
      return;
    }
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);
    events.push(event);
  };

  // 1. Persisted attributeXpLog (most precise source)
  (state.attributeXpLog || []).forEach((ev) => {
    if (!ev || !ev.stat || !ev.date) return;
    const key = ev.referenceId ? `${ev.sourceType}:${ev.referenceId}:${ev.stat}` : `log:${ev.id}`;
    pushUnique(ev, key);
  });

  // 2. Completed quests currently in state.quests
  (state.quests || []).forEach((q) => {
    if (!q.completed || q.status === 'cancelled') return;
    if (q.category === 'General' || !ATTRIBUTE_KEYS.includes(q.category as StatKey)) return;
    const parsed = parseQuestDisplay(q, 0);
    pushUnique(
      {
        id: `qev_${q.id}`,
        date: q.date,
        stat: q.category as StatKey,
        xp: Math.max(0, Math.round(q.xpReward || 0)),
        sourceType: 'quest',
        label: parsed.title || q.text,
        referenceId: q.id
      },
      `quest:${q.id}:${q.category}`
    );
  });

  // 3. Historical completed quests from lifeHistoryArchive
  Object.entries(state.lifeHistoryArchive || {}).forEach(([date, archive]) => {
    (archive?.completedQuests || []).forEach((q) => {
      if (!q || q.category === 'General' || !ATTRIBUTE_KEYS.includes(q.category as StatKey)) return;
      const parsed = parseQuestDisplay(
        {
          id: q.id,
          text: q.text,
          difficulty: (q.difficulty as Quest['difficulty']) || 'medium',
          category: q.category as Quest['category'],
          completed: true,
          date,
          xpReward: q.xpReward,
          coinReward: q.coinReward
        },
        0
      );
      pushUnique(
        {
          id: `arch_q_${date}_${q.id}`,
          date,
          stat: q.category as StatKey,
          xp: Math.max(0, Math.round(q.xpReward || 0)),
          sourceType: 'quest',
          label: parsed.title || q.text,
          referenceId: q.id
        },
        `quest:${q.id}:${q.category}`
      );
    });
  });

  // 4. Verified completed Focus Command sessions
  (state.focusCommand?.sessions || []).forEach((s: FocusSessionRecord) => {
    if (s.phase !== 'focus' || s.status !== 'completed') return;
    const xp = Math.max(0, Math.round(s.xpAwarded || 0));
    if (xp <= 0) return;
    const stat = mapFocusCategoryToStatKey(s.category);
    pushUnique(
      {
        id: `focus_ev_${s.id}`,
        date: s.date,
        stat,
        xp,
        sourceType: 'focus',
        label: `Focus (${Math.round(s.actualFocusedMinutes || 0)}m): ${s.taskTitle}`,
        referenceId: s.id
      },
      `focus:${s.id}:${stat}`
    );
  });

  // 5. Historical Fitness logs (Strength + Agility when runKm > 0)
  (state.fitnessLogs || []).forEach((log) => {
    let strXp = 0;
    if (log.pushups > 0) strXp += Math.min(25, Math.floor(log.pushups / 10));
    if (log.pullups > 0) strXp += Math.min(25, Math.floor(log.pullups / 3) * 2);
    if (log.squats > 0) strXp += Math.min(25, Math.floor(log.squats / 10));
    if (log.runKm > 0) strXp += Math.min(35, Math.floor(log.runKm * 7));
    strXp = Math.min(90, strXp);
    if (strXp > 0) {
      pushUnique(
        {
          id: `fit_str_${log.date}`,
          date: log.date,
          stat: 'Strength',
          xp: strXp,
          sourceType: 'fitness',
          label: `Fitness workout (${log.pushups || 0} pushups${log.runKm ? `, ${log.runKm}km run` : ''})`,
          referenceId: `fit_${log.date}`
        },
        `fitness:fit_${log.date}:Strength`
      );
    }
    if (log.runKm > 0) {
      const agiXp = Math.min(30, Math.floor(log.runKm * 5));
      if (agiXp > 0) {
        pushUnique(
          {
            id: `fit_agi_${log.date}`,
            date: log.date,
            stat: 'Agility',
            xp: agiXp,
            sourceType: 'fitness',
            label: `Running session (${log.runKm} km)`,
            referenceId: `fit_${log.date}`
          },
          `fitness:fit_${log.date}:Agility`
        );
      }
    }
  });

  // 6. Historical Learning logs (Intelligence)
  (state.learningLogs || []).forEach((log) => {
    const durationMin = Math.max(0, Math.min(480, log.durationMinutes || 0));
    let earnedXp = Math.min(140, Math.max(8, Math.round(durationMin * 0.55)));
    if (durationMin >= 90) earnedXp += 25;
    else if (durationMin >= 50) earnedXp += 12;
    else if (durationMin >= 25) earnedXp += 5;

    pushUnique(
      {
        id: `learn_ev_${log.id}`,
        date: log.date,
        stat: 'Intelligence',
        xp: earnedXp,
        sourceType: 'learning',
        label: `Study (${durationMin}m): ${log.title || log.type}`,
        referenceId: log.id
      },
      `learning:${log.id}:Intelligence`
    );
  });

  // 7. Historical Business logs (Business)
  (state.businessLogs || []).forEach((log) => {
    const safeHours = Math.max(0, Math.min(12, log.deepWorkHours || 0));
    const safeTasks = Math.max(0, Math.min(20, log.completedTasksCount || 0));
    const earnedXp = Math.min(110, Math.floor(safeHours * 18) + Math.floor(safeTasks * 8));
    if (earnedXp > 0) {
      pushUnique(
        {
          id: `biz_ev_${log.id}`,
          date: log.date,
          stat: 'Business',
          xp: earnedXp,
          sourceType: 'business',
          label: `Business deep work: ${log.projectName || `${safeHours}h`}`,
          referenceId: log.id
        },
        `business:${log.id}:Business`
      );
    }
  });

  // 8. Historical Faith logs (Faith)
  (state.faithLogs || []).forEach((log) => {
    const prayersDone = Object.values(log.prayers || {}).filter(Boolean).length;
    const earnedXp =
      prayersDone * 10 +
      Math.min(60, Math.max(0, log.quranPages || 0) * 6) +
      Math.min(25, Math.floor(Math.max(0, log.dhikrCount || 0) / 33) * 3);
    if (earnedXp > 0) {
      pushUnique(
        {
          id: `faith_ev_${log.date}`,
          date: log.date,
          stat: 'Faith',
          xp: earnedXp,
          sourceType: 'faith',
          label: `Faith log (${prayersDone}/5 prayers${log.quranPages ? `, ${log.quranPages}p Quran` : ''})`,
          referenceId: `faith_${log.date}`
        },
        `faith:faith_${log.date}:Faith`
      );
    }
  });

  return events.sort((a, b) => b.date.localeCompare(a.date));
}

export interface AttributeSparklinePoint {
  date: string;
  xp: number;
}

export interface AttributeDossierEntry {
  key: StatKey;
  label: string;
  shortLabel: string;
  description: string;
  untrainedHint: string;
  habits: string[];
  level: number;
  xp: number;
  xpNeeded: number;
  xpToNextLevel: number;
  totalXpEarned: number;
  progressPercent: number;
  isUntrained: boolean;
  rankLetter: AttributeRankLetter;
  standingRank: number; // 1..10
  xpThisWeek: number;
  sparkline14d: AttributeSparklinePoint[];
  recentActions: AttributeXpEvent[];
  feedingGoals: UserGoal[];
  feedingQuests: Quest[];
  feedingFocusSessionsCount: number;
  feedingFocusMinutes: number;
  nextMilestone: { targetLevel: number; label: string };
}

export interface AttributeRadarVertex {
  key: StatKey;
  label: string;
  shortLabel: string;
  normalizedValue: number; // 0..100
  level: number;
  isUntrained: boolean;
}

export interface AttributeBalanceReport {
  evennessPercent: number | null; // null when < 2 trained attributes
  statusLabel: 'Baseline' | 'Emerging' | 'Balanced' | 'Focused' | 'Specialized';
  description: string;
  trainedCount: number;
  untrainedCount: number;
  suggestedFocusKey: StatKey;
  suggestedFocusReason: string;
  suggestedFocusHint: string;
}

export interface AttributesDossierData {
  rankedAttributes: AttributeDossierEntry[];
  byKey: Record<StatKey, AttributeDossierEntry>;
  strongestAttribute: AttributeDossierEntry | null;
  radarVertices: AttributeRadarVertex[];
  summaryLine: string;
  identityReflection: string;
  totalWeeklyXp: number;
  trainedCount: number;
  balance: AttributeBalanceReport;
}

export function buildAttributesDossier(
  state: AppState,
  todayStrInput?: string
): AttributesDossierData {
  const todayCal = parseCalendarDate(todayStrInput) || getTodayCalendarDate();
  const last14Dates: string[] = [];
  for (let offset = 13; offset >= 0; offset--) {
    last14Dates.push(addCalendarDays(todayCal, -offset).iso);
  }
  const last7Set = new Set<string>(last14Dates.slice(7));

  const allEvents = reconstructAttributeXpEvents(state);
  const eventsByStat = new Map<StatKey, AttributeXpEvent[]>();
  ATTRIBUTE_KEYS.forEach((k) => eventsByStat.set(k, []));
  allEvents.forEach((ev) => {
    eventsByStat.get(ev.stat)?.push(ev);
  });

  const goals = (state.character?.goals || []).filter((g) => g.status !== 'archived');
  const quests = (state.quests || []).filter((q) => q.status !== 'cancelled');
  const focusSessions = (state.focusCommand?.sessions || []).filter(
    (s) => s.phase === 'focus' && s.status === 'completed'
  );

  const rawEntries: AttributeDossierEntry[] = ATTRIBUTE_KEYS.map((key) => {
    const meta = ATTRIBUTE_META[key];
    const statProg = state.character?.stats?.[key] || { level: 1, xp: 0, xpNeeded: 150 };
    const level = Math.max(1, Math.floor(Number.isFinite(statProg.level) ? statProg.level : 1));
    const xp = Math.max(0, Math.floor(Number.isFinite(statProg.xp) ? statProg.xp : 0));
    const xpNeeded = Math.max(1, Math.floor(Number.isFinite(statProg.xpNeeded) ? statProg.xpNeeded : calculateStatXpThreshold(level)));
    const xpToNextLevel = Math.max(0, xpNeeded - xp);
    const totalXpEarned = computeCumulativeStatXp(level, xp);
    const progressPercent = Math.min(100, Math.round((xp / xpNeeded) * 100));

    const statEvents = eventsByStat.get(key) || [];
    const xpByDate = new Map<string, number>();
    let xpThisWeek = 0;

    statEvents.forEach((ev) => {
      xpByDate.set(ev.date, (xpByDate.get(ev.date) || 0) + ev.xp);
      if (last7Set.has(ev.date)) {
        xpThisWeek += ev.xp;
      }
    });

    const sparkline14d: AttributeSparklinePoint[] = last14Dates.map((date) => ({
      date,
      xp: xpByDate.get(date) || 0
    }));

    const isUntrained = level <= 1 && xp === 0 && totalXpEarned === 0;
    const rankLetter = computeAttributeRankLetter(level, totalXpEarned);

    const feedingGoals = goals.filter((g) => mapGoalCategoryToStatKeys(g.category).includes(key));
    const feedingQuests = quests.filter((q) => q.category === key).slice(0, 6);
    const matchingFocus = focusSessions.filter((s) => mapFocusCategoryToStatKey(s.category) === key);
    const feedingFocusMinutes = matchingFocus.reduce(
      (sum, s) => sum + Math.round(Math.max(0, s.actualFocusedSeconds || 0) / 60),
      0
    );

    return {
      key,
      label: meta.label,
      shortLabel: meta.shortLabel,
      description: meta.description,
      untrainedHint: meta.untrainedHint,
      habits: meta.habits,
      level,
      xp,
      xpNeeded,
      xpToNextLevel,
      totalXpEarned,
      progressPercent,
      isUntrained,
      rankLetter,
      standingRank: 1,
      xpThisWeek,
      sparkline14d,
      recentActions: statEvents.slice(0, 5),
      feedingGoals,
      feedingQuests,
      feedingFocusSessionsCount: matchingFocus.length,
      feedingFocusMinutes,
      nextMilestone: getNextAttributeMilestone(level)
    };
  });

  // Sort by real progression: level desc -> cumulative XP desc -> weekly XP desc -> canonical order
  const rankedAttributes = [...rawEntries].sort((a, b) => {
    if (b.level !== a.level) return b.level - a.level;
    if (b.totalXpEarned !== a.totalXpEarned) return b.totalXpEarned - a.totalXpEarned;
    if (b.xpThisWeek !== a.xpThisWeek) return b.xpThisWeek - a.xpThisWeek;
    return ATTRIBUTE_KEYS.indexOf(a.key) - ATTRIBUTE_KEYS.indexOf(b.key);
  });

  rankedAttributes.forEach((entry, idx) => {
    entry.standingRank = idx + 1;
  });

  const byKey = {} as Record<StatKey, AttributeDossierEntry>;
  rankedAttributes.forEach((entry) => {
    byKey[entry.key] = entry;
  });

  const trainedEntries = rankedAttributes.filter((a) => !a.isUntrained);
  const untrainedEntries = rankedAttributes.filter((a) => a.isUntrained);
  const strongestAttribute = trainedEntries.length > 0 ? trainedEntries[0] : null;
  const totalWeeklyXp = rankedAttributes.reduce((sum, a) => sum + a.xpThisWeek, 0);

  // Normalized radar vertices in fixed canonical order (10-axis decagon)
  const peakTotalXp = Math.max(150, ...rankedAttributes.map((a) => a.totalXpEarned));
  const radarVertices: AttributeRadarVertex[] = ATTRIBUTE_KEYS.map((key) => {
    const entry = byKey[key];
    const normalizedValue = entry.isUntrained
      ? 0
      : Math.max(14, Math.min(100, Math.round((entry.totalXpEarned / peakTotalXp) * 100)));
    return {
      key,
      label: entry.label,
      shortLabel: entry.shortLabel,
      normalizedValue,
      level: entry.level,
      isUntrained: entry.isUntrained
    };
  });

  // Plain-language summary line strictly from real data
  let summaryLine: string;
  if (trainedEntries.length === 0) {
    summaryLine =
      'All ten attributes are at baseline. Complete a daily quest, focus block, or activity log to begin shaping your dossier.';
  } else if (untrainedEntries.length === 1) {
    summaryLine = `${strongestAttribute!.label} is your strongest foundation. ${untrainedEntries[0].label} has not been trained yet.`;
  } else if (untrainedEntries.length > 1) {
    summaryLine = `${strongestAttribute!.label} is your strongest foundation. ${untrainedEntries[0].label} and ${untrainedEntries.length - 1} other ${untrainedEntries.length - 1 === 1 ? 'attribute have' : 'attributes have'} not been trained yet.`;
  } else {
    const weakest = trainedEntries[trainedEntries.length - 1];
    summaryLine = `${strongestAttribute!.label} leads your character dossier at Level ${strongestAttribute!.level}, while ${weakest.label} is your most open area for growth.`;
  }

  // Balance strip calculation
  let balance: AttributeBalanceReport;
  if (trainedEntries.length === 0) {
    balance = {
      evennessPercent: null,
      statusLabel: 'Baseline',
      description: 'No attributes have recorded XP yet. Start with one foundational habit to establish your baseline.',
      trainedCount: 0,
      untrainedCount: ATTRIBUTE_KEYS.length,
      suggestedFocusKey: 'Discipline',
      suggestedFocusReason: 'Discipline anchors daily execution across every other attribute.',
      suggestedFocusHint: ATTRIBUTE_META.Discipline.untrainedHint
    };
  } else if (trainedEntries.length === 1) {
    const nextSuggested = untrainedEntries[0]?.key || 'Discipline';
    balance = {
      evennessPercent: null,
      statusLabel: 'Emerging',
      description: `Only ${trainedEntries[0].label} is active so far. Train a second attribute to begin balancing your profile.`,
      trainedCount: 1,
      untrainedCount: untrainedEntries.length,
      suggestedFocusKey: nextSuggested,
      suggestedFocusReason: `${ATTRIBUTE_META[nextSuggested].label} has not been trained yet.`,
      suggestedFocusHint: ATTRIBUTE_META[nextSuggested].untrainedHint
    };
  } else {
    // Compute dispersion across trained attributes (0..100 evenness)
    const values = trainedEntries.map((a) => a.totalXpEarned);
    const mean = values.reduce((s, v) => s + v, 0) / values.length;
    const variance = values.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / values.length;
    const cv = mean > 0 ? Math.sqrt(variance) / mean : 0;
    // Scale by coverage of all 10 attributes slightly while emphasizing trained evenness
    const rawEvenness = Math.max(0, Math.min(100, Math.round((1 - Math.min(1, cv / 1.4)) * 100)));
    const statusLabel: AttributeBalanceReport['statusLabel'] =
      rawEvenness >= 75 ? 'Balanced' : rawEvenness >= 48 ? 'Focused' : 'Specialized';

    const weakestTrained = trainedEntries[trainedEntries.length - 1];
    const description =
      statusLabel === 'Balanced'
        ? `${trainedEntries.length} of 10 attributes are advancing steadily in step (${rawEvenness}% balance).`
        : statusLabel === 'Focused'
          ? `${strongestAttribute!.label} is pulling ahead across ${trainedEntries.length} trained attributes (${rawEvenness}% balance).`
          : `Growth is heavily concentrated in ${strongestAttribute!.label} (${rawEvenness}% balance across ${trainedEntries.length} trained attributes).`;

    balance = {
      evennessPercent: rawEvenness,
      statusLabel,
      description,
      trainedCount: trainedEntries.length,
      untrainedCount: untrainedEntries.length,
      suggestedFocusKey: weakestTrained.key,
      suggestedFocusReason: `${weakestTrained.label} is your weakest trained area (Lv.${weakestTrained.level}, ${weakestTrained.xp}/${weakestTrained.xpNeeded} XP).`,
      suggestedFocusHint: ATTRIBUTE_META[weakestTrained.key].untrainedHint
    };
  }

  // One line of grounded reflective copy tying progress to identity
  let identityReflection: string;
  if (!strongestAttribute) {
    identityReflection =
      'Who you become is written by repeated action—one completed commitment turns potential into evidence.';
  } else if (trainedEntries.length >= 2) {
    const second = trainedEntries[1];
    identityReflection = `Your recent proof points toward ${ATTRIBUTE_META[strongestAttribute.key].identityDomain} and ${ATTRIBUTE_META[second.key].identityDomain}—every deliberate session reinforces that standard.`;
  } else {
    identityReflection = `Your earliest proof is taking root in ${ATTRIBUTE_META[strongestAttribute.key].identityDomain}—keep showing up and let consistency shape your identity.`;
  }

  return {
    rankedAttributes,
    byKey,
    strongestAttribute,
    radarVertices,
    summaryLine,
    identityReflection,
    totalWeeklyXp,
    trainedCount: trainedEntries.length,
    balance
  };
}
