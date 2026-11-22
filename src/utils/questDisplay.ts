import { Mission, PersonalAmbition, Quest, UserGoal } from '../types';

export type QuestCategoryGroupKey =
  | 'Devotion & Faith'
  | 'Academic Study'
  | 'Creator & Career'
  | 'Physical Health'
  | 'Personal Routines';

export interface ParsedQuestDisplay {
  missionNumber: string;
  title: string;
  priority: number | null;
  shortDescription: string;
  fullInstructions: string;
  estimatedDuration: string;
}

const ACRONYMS = new Set(['HSC', 'GPA', 'CTR', 'SEO', 'AI', 'HIIT', 'XP', 'PBUH', 'UI', 'API']);
const MINOR_WORDS = new Set([
  'of',
  'and',
  'on',
  'in',
  'to',
  'for',
  'the',
  'a',
  'an',
  'with',
  'at',
  'by',
  'or'
]);

export function stripLeadingEmoji(text: string): string {
  return text.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '').trim() || text;
}

export function toCleanTitleCase(raw: string): string {
  const cleaned = raw.replace(/^=+\s*|\s*=+$/g, '').trim();
  if (!cleaned) return '';

  const lettersOnly = cleaned.replace(/[^A-Za-z]/g, '');
  const isAllCaps = lettersOnly.length > 3 && lettersOnly === lettersOnly.toUpperCase();
  if (!isAllCaps) return cleaned;

  return cleaned
    .toLowerCase()
    .split(/\s+/)
    .map((word, idx) => {
      const upper = word.toUpperCase().replace(/[^A-Z]/g, '');
      if (ACRONYMS.has(upper)) return word.toUpperCase();
      if (idx > 0 && MINOR_WORDS.has(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

export function extractQuestPriority(quest: Quest, cleanText: string): number | null {
  if (
    typeof quest.goalPrioritySnapshot === 'number' &&
    Number.isFinite(quest.goalPrioritySnapshot) &&
    quest.goalPrioritySnapshot > 0
  ) {
    return quest.goalPrioritySnapshot;
  }

  const tagMatch = cleanText.match(/\[PRIORITY\s*#?(\d+)\]/i);
  if (tagMatch) {
    const parsed = parseInt(tagMatch[1], 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }

  if (quest.id.includes('goal_')) {
    const idMatch = quest.id.match(/_(\d+)$/);
    if (idMatch) {
      const idx = parseInt(idMatch[1], 10);
      if (Number.isFinite(idx) && idx >= 0) return idx + 1;
    }
  }

  return null;
}

function stripPriorityTag(text: string): string {
  return text.replace(/\s*\[PRIORITY\s*#?\d+\]\s*/gi, ' ').replace(/\s{2,}/g, ' ').trim();
}

export function extractEstimatedDuration(quest: Quest, cleanText: string): string {
  const lower = cleanText.toLowerCase();

  // Range in minutes, e.g. "45-90 min"
  const minRangeMatch = lower.match(/(\d+)\s*[-–]\s*(\d+)\s*(?:minutes?|mins?)/);
  if (minRangeMatch) {
    return `${minRangeMatch[1]}–${minRangeMatch[2]} min`;
  }

  // Explicit hours/minutes in quest text (e.g. "Study for 3 Hours", "2-hour", "45 minutes", "15 min")
  const hourMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:-\s*)?(?:hours?|hrs?|h\b)/);
  if (hourMatch) {
    return `${hourMatch[1]}h`;
  }

  const minMatch = lower.match(/(\d+)\s*(?:-\s*)?(?:minutes?|mins?)/);
  if (minMatch) {
    return `${minMatch[1]} min`;
  }

  // Contextual defaults by known daily mission type
  const qid = quest.id.toLowerCase();
  if (qid.includes('salah')) return '5 windows';
  if (qid.includes('quran')) return '20 min';
  if (qid.includes('adhkar') || qid.includes('worship')) return '10 min';
  if (qid.includes('friday')) return '25 min';
  if (qid.includes('gym')) return quest.difficulty === 'easy' ? '20 min' : '45 min';
  if (qid.includes('nutrition')) return 'All day';
  if (qid.includes('sleep')) return '8h rest';
  if (qid.includes('char_dev')) return 'All day';
  if (qid.includes('creator')) return quest.difficulty === 'hard' ? '90 min' : '45 min';

  switch (quest.difficulty) {
    case 'easy':
      return '15 min';
    case 'medium':
      return '30 min';
    case 'hard':
      return '60 min';
    case 'extreme':
      return '90+ min';
  }
}

export function parseQuestDisplay(quest: Quest, orderIndex: number = 0): ParsedQuestDisplay {
  const cleanRaw = stripLeadingEmoji(quest.text);
  const priority = extractQuestPriority(quest, cleanRaw);
  const clean = stripPriorityTag(cleanRaw);
  const missionNumber = String(orderIndex + 1).padStart(2, '0');
  const estimatedDuration = extractEstimatedDuration(quest, clean);

  // Pattern 1: "=== FRIDAY SUNNAH === Recite Surah..."
  const bannerMatch = clean.match(/^=+\s*(.+?)\s*=+\s*(.+)$/);
  if (bannerMatch) {
    const title = toCleanTitleCase(bannerMatch[1]);
    const body = bannerMatch[2].trim();
    return {
      missionNumber,
      title,
      priority,
      shortDescription: body,
      fullInstructions: body,
      estimatedDuration
    };
  }

  // Pattern 2: "LABEL: Detailed instructions..." (supports concise and long titles separated by ": ")
  const colonSpaceMatch = clean.match(/^([^:]{3,160}):\s+(.+)$/);
  if (colonSpaceMatch) {
    const rawTitle = colonSpaceMatch[1].trim();
    const rawBody = colonSpaceMatch[2].trim();
    const title = toCleanTitleCase(rawTitle);
    if (rawBody.length > 0) {
      return {
        missionNumber,
        title,
        priority,
        shortDescription: rawBody,
        fullInstructions: rawBody,
        estimatedDuration
      };
    }
  }

  // Pattern 3: Concise single-line mission (e.g. "Study for 3 Hours" or custom user task)
  const fallbackDesc = quest.id.includes('hsc_block')
    ? 'Focused deep study block logged toward your academic target.'
    : `${quest.category} commitment · ${quest.difficulty} tier.`;

  return {
    missionNumber,
    title: toCleanTitleCase(clean),
    priority,
    shortDescription: fallbackDesc,
    fullInstructions: clean,
    estimatedDuration
  };
}

/**
 * Consistent category grouping used across Daily Quests and Focus Command Center.
 */
export function getQuestCategoryGroup(quest: Quest): QuestCategoryGroupKey {
  const qid = quest.id.toLowerCase();

  if (
    qid.includes('salah') ||
    qid.includes('quran') ||
    qid.includes('adhkar') ||
    qid.includes('friday') ||
    qid.includes('worship')
  ) {
    return 'Devotion & Faith';
  }

  if (qid.includes('hsc_block') || qid.includes('hsc_practice') || qid.includes('hsc_revision')) {
    return 'Academic Study';
  }

  if (qid.includes('content') || qid.includes('creator') || qid.includes('recovery_creator')) {
    return 'Creator & Career';
  }

  if (qid.includes('gym') || qid.includes('nutrition') || qid.includes('sleep')) {
    return 'Physical Health';
  }

  if (qid.includes('char_dev')) {
    return 'Personal Routines';
  }

  // Category fallback for user-created and goal-generated quests
  switch (quest.category) {
    case 'Faith':
      return 'Devotion & Faith';
    case 'Intelligence':
    case 'Knowledge':
      return 'Academic Study';
    case 'Strength':
    case 'Agility':
    case 'Endurance':
    case 'Vitality':
      return 'Physical Health';
    case 'Business':
    case 'Charisma':
      return 'Creator & Career';
    default:
      return 'Personal Routines';
  }
}

export function groupQuestsByCategory(
  quests: Quest[]
): { category: QuestCategoryGroupKey; quests: Quest[] }[] {
  const map = new Map<QuestCategoryGroupKey, Quest[]>();
  quests.forEach((quest) => {
    const group = getQuestCategoryGroup(quest);
    const existing = map.get(group);
    if (existing) {
      existing.push(quest);
    } else {
      map.set(group, [quest]);
    }
  });
  return Array.from(map.entries()).map(([category, items]) => ({ category, quests: items }));
}

export function getMatchedMission(quest: Quest, missions: Mission[]): Mission | undefined {
  if (quest.missionId) {
    const direct = missions.find((m) => m.id === quest.missionId);
    if (direct) return direct;
  }
  const qid = quest.id.toLowerCase();
  if (qid.includes('hsc') || quest.category === 'Intelligence' || quest.category === 'Knowledge') {
    return missions.find(
      (m) => m.id === 'hsc' || m.goalCategory === 'Education' || m.goalCategory === 'Skills'
    );
  }
  if (
    qid.includes('gym') ||
    qid.includes('sleep') ||
    qid.includes('nutrition') ||
    quest.category === 'Strength' ||
    quest.category === 'Vitality'
  ) {
    return missions.find(
      (m) => m.id === 'fitness' || m.goalCategory === 'Fitness' || m.goalCategory === 'Health'
    );
  }
  if (qid.includes('salah') || qid.includes('quran') || qid.includes('adhkar') || quest.category === 'Faith') {
    return missions.find((m) => m.id === 'faith' || m.goalCategory === 'Faith');
  }
  if (qid.includes('creator') || qid.includes('content') || quest.category === 'Business') {
    return missions.find(
      (m) => m.id === 'creator' || m.goalCategory === 'Business' || m.goalCategory === 'Career'
    );
  }
  return undefined;
}

export function getConnectedGoalLabel(
  quest: Quest,
  missions: Mission[],
  userGoals: UserGoal[] = [],
  ambitions: PersonalAmbition[] = []
): string | undefined {
  // 1. Direct goalId lookup (exact current title if present, or immutable snapshot if deleted)
  if (quest.goalId) {
    const directGoal = userGoals.find((g) => g.id === quest.goalId);
    if (directGoal) return directGoal.text;
    if (quest.goalTitleSnapshot) return quest.goalTitleSnapshot;
  }
  if (quest.goalTitleSnapshot) {
    return quest.goalTitleSnapshot;
  }

  const matchedMission = getMatchedMission(quest, missions);

  const matchedAmbition = ambitions.find((a) => {
    if (a.status !== 'active') return false;
    const titleLower = a.title.toLowerCase();
    return (
      (matchedMission && titleLower.includes(matchedMission.name.toLowerCase())) ||
      titleLower.includes(quest.category.toLowerCase())
    );
  });
  if (matchedAmbition) return matchedAmbition.title;

  const matchedGoal = userGoals.find((g) => {
    if ((g.status ?? 'active') !== 'active') return false;
    if (matchedMission?.originalGoal && g.text === matchedMission.originalGoal) return true;
    if (matchedMission?.goalCategory && g.category === matchedMission.goalCategory) return true;
    return false;
  });
  if (matchedGoal) return matchedGoal.text || matchedGoal.missionName;

  return matchedMission?.name;
}
