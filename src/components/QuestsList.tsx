import React, { useMemo, useState } from 'react';
import {
  AppState,
  Quest,
  BossBattle,
  Character,
  QuestPlanner,
  PersonalJourneyData,
  DayContextMode,
  Mission
} from '../types';
import {
  Plus,
  Trophy,
  Flame,
  RefreshCw,
  Hourglass,
  Activity,
  Dumbbell,
  BookOpen,
  Compass,
  CheckCircle2,
  Moon,
  Check,
  ChevronDown,
  Clock,
  SlidersHorizontal,
  Target
} from 'lucide-react';
import { playSound } from '../utils/sound';
import { getTodayDateString } from '../utils/state';
import {
  DAY_CONTEXT_META,
  deriveMissionPurpose,
  detectReturnAndDayContext,
  normalizePersonalJourney
} from '../data/journeyData';

interface QuestsListProps {
  quests: Quest[];
  bossBattle: BossBattle | null;
  character: Character;
  onToggleQuest: (id: string) => void;
  onAddQuest: (text: string, difficulty: 'easy' | 'medium' | 'hard' | 'extreme', category: keyof Character['stats']) => void;
  onRollQuests: () => void;
  soundEnabled: boolean;
  questPlanner?: QuestPlanner;
  onUpdateQuestPlanner?: (updates: Partial<QuestPlanner>) => void;
  fullState?: AppState;
  onUpdateJourney?: (updater: (prev: PersonalJourneyData) => PersonalJourneyData) => void;
  /** Optional initial expanded quest IDs (useful for testing and deep links) */
  initialExpandedIds?: string[];
}

export interface ParsedQuestDisplay {
  missionNumber: string;
  title: string;
  shortDescription: string;
  fullInstructions: string;
  estimatedDuration: string;
}

const QUEST_PACE_OPTIONS: { mode: DayContextMode; label: string; shortLabel: string }[] = [
  { mode: 'active', label: 'Focused', shortLabel: 'Focus' },
  { mode: 'rest', label: 'Rest Day', shortLabel: 'Rest' },
  { mode: 'difficult', label: 'Difficult Day', shortLabel: 'Hard Day' },
  { mode: 'paused_goals', label: 'Paused', shortLabel: 'Paused' }
];

function stripLeadingEmoji(text: string): string {
  return text.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '').trim() || text;
}

function toCleanTitleCase(raw: string): string {
  const cleaned = raw.replace(/^=+\s*|\s*=+$/g, '').trim();
  if (!cleaned) return '';
  // Only re-case shouting ALL-CAPS headers; preserve normal mixed-case strings
  const lettersOnly = cleaned.replace(/[^A-Za-z]/g, '');
  const isAllCaps = lettersOnly.length > 3 && lettersOnly === lettersOnly.toUpperCase();
  if (!isAllCaps) return cleaned;

  const acronyms = new Set(['HSC', 'GPA', 'CTR', 'SEO', 'AI', 'HIIT', 'XP', 'PBUH']);
  const minorWords = new Set(['of', 'and', 'on', 'in', 'to', 'for', 'the', 'a', 'an', 'with', 'at', 'by', 'or']);

  return cleaned
    .toLowerCase()
    .split(/\s+/)
    .map((word, idx) => {
      const upper = word.toUpperCase().replace(/[^A-Z]/g, '');
      if (acronyms.has(upper)) return word.toUpperCase();
      if (idx > 0 && minorWords.has(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

export function extractEstimatedDuration(quest: Quest, cleanText: string): string {
  const lower = cleanText.toLowerCase();

  // Explicit hours/minutes in quest text (e.g. "Study for 3 Hours", "2-hour", "45 minutes", "15 min")
  const hourMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:-\s*)?(?:hours?|hrs?|h\b)/);
  if (hourMatch) {
    const val = hourMatch[1];
    return `${val}h`;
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

export function parseQuestDisplay(quest: Quest, orderIndex: number): ParsedQuestDisplay {
  const clean = stripLeadingEmoji(quest.text);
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
      shortDescription: body,
      fullInstructions: body,
      estimatedDuration
    };
  }

  // Pattern 2: "LABEL: Detailed instructions..."
  const colonIdx = clean.indexOf(':');
  if (colonIdx > 2 && colonIdx < 56) {
    const rawTitle = clean.slice(0, colonIdx).trim();
    const rawBody = clean.slice(colonIdx + 1).trim();
    const title = toCleanTitleCase(rawTitle);
    if (rawBody.length > 0) {
      return {
        missionNumber,
        title,
        shortDescription: rawBody,
        fullInstructions: rawBody,
        estimatedDuration
      };
    }
  }

  // Pattern 3: Concise single-line mission (e.g. "Study for 3 Hours" or custom user task)
  const fallbackDesc =
    quest.id.includes('hsc_block')
      ? 'Focused deep study block logged toward your academic target.'
      : `${quest.category} commitment · ${quest.difficulty} tier.`;

  return {
    missionNumber,
    title: toCleanTitleCase(clean),
    shortDescription: fallbackDesc,
    fullInstructions: clean,
    estimatedDuration
  };
}

function getMatchedMission(quest: Quest, missions: Mission[]): Mission | undefined {
  if (quest.missionId) {
    const direct = missions.find((m) => m.id === quest.missionId);
    if (direct) return direct;
  }
  const qid = quest.id.toLowerCase();
  if (qid.includes('hsc') || quest.category === 'Intelligence' || quest.category === 'Knowledge') {
    return missions.find((m) => m.id === 'hsc' || m.goalCategory === 'Education' || m.goalCategory === 'Skills');
  }
  if (qid.includes('gym') || qid.includes('sleep') || qid.includes('nutrition') || quest.category === 'Strength' || quest.category === 'Vitality') {
    return missions.find((m) => m.id === 'fitness' || m.goalCategory === 'Fitness' || m.goalCategory === 'Health');
  }
  if (qid.includes('salah') || qid.includes('quran') || qid.includes('adhkar') || quest.category === 'Faith') {
    return missions.find((m) => m.id === 'faith' || m.goalCategory === 'Faith');
  }
  if (qid.includes('creator') || qid.includes('content') || quest.category === 'Business') {
    return missions.find((m) => m.id === 'creator' || m.goalCategory === 'Business' || m.goalCategory === 'Career');
  }
  return undefined;
}

export default function QuestsList({
  quests,
  bossBattle,
  character,
  onToggleQuest,
  onAddQuest,
  onRollQuests,
  soundEnabled,
  questPlanner,
  onUpdateQuestPlanner,
  fullState,
  onUpdateJourney,
  initialExpandedIds = []
}: QuestsListProps) {
  const todayStr = getTodayDateString();
  const effectiveState: AppState = useMemo(() => {
    if (fullState) return fullState;
    return {
      character,
      quests,
      bossBattle,
      achievements: [],
      inventory: [],
      fitnessLogs: [],
      learningLogs: [],
      businessLogs: [],
      faithLogs: [],
      streak: { currentStreak: 0, longestStreak: 0, weeklyStreak: 0, monthlyStreak: 0 },
      xpHistory: {},
      settings: {
        pinLock: '',
        soundEnabled,
        vibrationEnabled: true,
        notificationsEnabled: true,
        themeMode: 'dark-cyber'
      },
      questPlanner
    };
  }, [fullState, character, quests, bossBattle, soundEnabled, questPlanner]);

  const pace = useMemo(
    () => detectReturnAndDayContext(effectiveState, todayStr),
    [effectiveState, todayStr]
  );

  const [newQuestText, setNewQuestText] = useState('');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard' | 'extreme'>('easy');
  const [category, setCategory] = useState<keyof Character['stats']>('Discipline');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showPlannerConsole, setShowPlannerConsole] = useState(false);
  const [showBossMilestones, setShowBossMilestones] = useState(false);
  const [showDevotionDetails, setShowDevotionDetails] = useState(false);
  const [showScheduleBlocks, setShowScheduleBlocks] = useState(false);
  const [expandedQuestIds, setExpandedQuestIds] = useState<Set<string>>(
    () => new Set(initialExpandedIds)
  );

  const toggleExpandQuest = (questId: string) => {
    setExpandedQuestIds((prev) => {
      const next = new Set(prev);
      if (next.has(questId)) {
        next.delete(questId);
      } else {
        next.add(questId);
      }
      return next;
    });
    playSound('click', soundEnabled);
  };

  const handleSetDayMode = (mode: DayContextMode) => {
    if (!onUpdateJourney) return;
    playSound('click', soundEnabled);
    onUpdateJourney((prev) => {
      const normalized = normalizePersonalJourney(prev, effectiveState);
      return {
        ...normalized,
        dayContexts: {
          ...normalized.dayContexts,
          [todayStr]: {
            date: todayStr,
            mode,
            updatedAt: new Date().toISOString()
          }
        }
      };
    });
  };

  const planner: QuestPlanner = questPlanner || {
    hscCountdownDays: 210,
    hscWeakerSubjects: ['Physics', 'Chemistry', 'Math'],
    gymSchedule: 'push',
    contentSchedule: 'scripting',
    availableTimeHours: 8,
    energyLevel: 'medium',
    worshipStreaks: { Salah: 0, Quran: 0, Adhkar: 0 },
    missedObligatoryCount: 0,
    procrastinationModeActive: false,
    completedActsToday: []
  };

  const handleUpdatePlanner = (updates: Partial<QuestPlanner>) => {
    if (onUpdateQuestPlanner) {
      onUpdateQuestPlanner(updates);
      playSound('click', soundEnabled);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestText.trim()) return;
    onAddQuest(newQuestText.trim(), difficulty, category);
    setNewQuestText('');
    setShowAddForm(false);
    playSound('click', soundEnabled);
  };

  const getDifficultyTextClass = (diff: Quest['difficulty']) => {
    switch (diff) {
      case 'easy':
        return 'text-[#A1A1AA]';
      case 'medium':
        return 'text-[#FAFAFA]';
      case 'hard':
        return 'text-[#DC2626]';
      case 'extreme':
        return 'text-[#EF4444] font-bold';
    }
  };

  const activeQuests = quests.filter((q) => !q.completed);
  const completedQuests = quests.filter((q) => q.completed);
  const totalCount = quests.length;
  const completedCount = completedQuests.length;
  const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Deterministic global mission number per active quest so numbering reads 01, 02, 03...
  const activeQuestOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    activeQuests.forEach((q, idx) => map.set(q.id, idx));
    return map;
  }, [activeQuests]);

  const getGroupTitle = (quest: Quest) => {
    if (
      quest.id.includes('salah') ||
      quest.id.includes('quran') ||
      quest.id.includes('adhkar') ||
      quest.id.includes('friday') ||
      quest.id.includes('worship')
    ) {
      return 'Devotion & Faith';
    }
    if (quest.id.includes('hsc_block') || quest.id.includes('hsc_practice') || quest.id.includes('hsc_revision')) {
      return `Academic Study · ${planner.hscCountdownDays}d Left`;
    }
    if (quest.id.includes('content') || quest.id.includes('creator') || quest.id.includes('recovery_creator')) {
      return 'Creator & Career';
    }
    if (quest.id.includes('gym') || quest.id.includes('nutrition') || quest.id.includes('sleep')) {
      return 'Physical & Health';
    }
    return 'Personal Routines';
  };

  const groupedActiveQuests: Record<string, Quest[]> = {};
  activeQuests.forEach((q) => {
    const title = getGroupTitle(q);
    if (!groupedActiveQuests[title]) groupedActiveQuests[title] = [];
    groupedActiveQuests[title].push(q);
  });

  const missions = effectiveState.missions || [];

  return (
    <div
      id="quests-system-root"
      className="space-y-4 sm:space-y-6 overflow-x-clip pb-[calc(var(--mobile-nav-height,3.5rem)+env(safe-area-inset-bottom,0px)+1.75rem)] scroll-pb-[calc(var(--mobile-nav-height,3.5rem)+env(safe-area-inset-bottom,0px)+1.75rem)] md:pb-0 md:scroll-pb-6"
    >
      {/* Calm Simplified Focus Mode Banner (Compact) */}
      {planner.procrastinationModeActive && (
        <div
          id="simplified-focus-banner"
          className="px-3.5 py-3 rounded-[2px] bg-[#121216] border border-[#383844] flex gap-3 items-start"
        >
          <Compass className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
          <div className="space-y-0.5 min-w-0">
            <h3 className="text-[11px] font-bold font-mono text-[#FAFAFA] tracking-[0.12em] uppercase">
              Simplified Focus Mode
            </h3>
            <p className="text-xs text-[#A1A1AA] leading-snug">
              Secondary work is set aside so you can focus calmly on one or two foundational commitments.
            </p>
          </div>
        </div>
      )}

      {/* 1. PRIMARY SECTION: Compact Daily Missions */}
      <section
        id="quests-list-container"
        className="bg-[#121216] border border-[#24242C] rounded-[2px] p-3.5 sm:p-5 space-y-3.5 sm:space-y-5"
      >
        {/* Compact Header Row */}
        <div className="flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-baseline gap-2.5">
              <h2 className="font-display text-base sm:text-lg text-[#FAFAFA] tracking-tight truncate">
                Daily Missions
              </h2>
              <span className="text-[11px] font-mono text-[#A1A1AA] tabular-nums shrink-0">
                {completedCount}/{totalCount}
              </span>
            </div>
            <div className="mt-1.5 w-32 sm:w-44 h-1 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
              <div
                className="h-full bg-[#DC2626] transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowPlannerConsole((prev) => !prev);
                playSound('click', soundEnabled);
              }}
              title="Calibrate Schedule"
              aria-label="Calibrate Schedule"
              className={`min-h-[40px] min-w-[40px] sm:px-3 border rounded-[2px] cursor-pointer transition-colors flex items-center justify-center gap-1.5 text-xs font-mono uppercase tracking-wider ${
                showPlannerConsole
                  ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA]'
                  : 'border-[#24242C] hover:border-[#383844] bg-[#0B0B0E] hover:bg-[#19191F] text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Calibrate</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onRollQuests();
                playSound('click', soundEnabled);
              }}
              title="Refresh Daily Tasks"
              aria-label="Refresh Daily Tasks"
              className="min-h-[40px] min-w-[40px] border border-[#24242C] hover:border-[#383844] bg-[#0B0B0E] hover:bg-[#19191F] rounded-[2px] text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer transition-colors flex items-center justify-center"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAddForm((prev) => !prev);
                playSound('click', soundEnabled);
              }}
              className="min-h-[40px] flex items-center justify-center gap-1.5 px-3 sm:px-4 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] rounded-[2px] text-[11px] sm:text-xs font-mono font-semibold cursor-pointer transition-colors uppercase tracking-wider whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>

        {/* Compact Today's Pace Selector (Single Slim Row on Mobile) */}
        {onUpdateJourney && (
          <div className="space-y-1.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-[0.12em]">
                Pace · <span className="text-[#FAFAFA]">{DAY_CONTEXT_META[pace.todayMode].label}</span>
              </span>
              <div
                role="group"
                aria-label="Today's Pace"
                className="grid grid-cols-4 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-0.5 gap-0.5 w-full sm:w-auto"
              >
                {QUEST_PACE_OPTIONS.map((opt) => {
                  const isSelected = pace.todayMode === opt.mode;
                  return (
                    <button
                      key={opt.mode}
                      type="button"
                      onClick={() => handleSetDayMode(opt.mode)}
                      className={`min-h-[34px] px-2 text-[10px] font-mono uppercase tracking-wider rounded-[2px] cursor-pointer transition-colors whitespace-nowrap truncate ${
                        isSelected
                          ? 'bg-[#DC2626] text-[#FAFAFA] font-semibold'
                          : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                      }`}
                    >
                      <span className="sm:hidden">{opt.shortLabel}</span>
                      <span className="hidden sm:inline">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            {pace.todayMode !== 'active' && (
              <p className="text-[11px] text-[#A1A1AA] bg-[#0B0B0E] border border-[#24242C] rounded-[2px] px-3 py-2 leading-snug">
                {DAY_CONTEXT_META[pace.todayMode].guidance}
              </p>
            )}
          </div>
        )}

        {/* Inline Calibration Drawer (Opens When Triggered) */}
        {showPlannerConsole && (
          <div id="planner-console-card" className="grid grid-cols-1 lg:grid-cols-3 gap-3 pt-3 border-t border-[#24242C]">
            <div className="space-y-3 bg-[#0B0B0E] p-3.5 border border-[#24242C] rounded-[2px]">
              <h3 className="text-[11px] font-semibold font-mono text-[#FAFAFA] uppercase tracking-wider flex items-center gap-2 border-b border-[#24242C] pb-2">
                <BookOpen className="w-3.5 h-3.5 text-[#DC2626]" />
                <span>Exam Matrix</span>
              </h3>
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-mono text-[#A1A1AA] tabular-nums">
                  <span>Days Remaining</span>
                  <span className="text-[#FAFAFA] font-semibold">{planner.hscCountdownDays}d</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="1"
                    max="210"
                    value={planner.hscCountdownDays}
                    onChange={(e) => handleUpdatePlanner({ hscCountdownDays: parseInt(e.target.value, 10) })}
                    className="w-full h-1.5 bg-[#08080A] accent-[#DC2626] cursor-pointer"
                  />
                  <input
                    type="number"
                    value={planner.hscCountdownDays}
                    onChange={(e) =>
                      handleUpdatePlanner({ hscCountdownDays: Math.max(0, parseInt(e.target.value, 10) || 0) })
                    }
                    className="w-16 bg-[#08080A] border border-[#24242C] rounded-[2px] px-2 py-1 text-xs font-mono text-[#FAFAFA] text-center tabular-nums focus:outline-none focus:border-[#DC2626]"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 bg-[#0B0B0E] p-3.5 border border-[#24242C] rounded-[2px]">
              <h3 className="text-[11px] font-semibold font-mono text-[#FAFAFA] uppercase tracking-wider flex items-center gap-2 border-b border-[#24242C] pb-2">
                <Dumbbell className="w-3.5 h-3.5 text-[#DC2626]" />
                <span>Physical &amp; Media Split</span>
              </h3>
              <div className="grid grid-cols-5 gap-1">
                {[
                  { id: 'push', label: 'Push' },
                  { id: 'pull', label: 'Pull' },
                  { id: 'legs', label: 'Legs' },
                  { id: 'cardio', label: 'HIIT' },
                  { id: 'rest', label: 'Rest' }
                ].map((split) => {
                  const active = planner.gymSchedule === split.id;
                  return (
                    <button
                      type="button"
                      key={split.id}
                      onClick={() => handleUpdatePlanner({ gymSchedule: split.id as any })}
                      className={`text-[10px] font-mono py-2 rounded-[2px] border text-center font-semibold transition-colors cursor-pointer uppercase ${
                        active
                          ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA]'
                          : 'bg-[#08080A] border-[#24242C] text-[#71717A] hover:text-[#FAFAFA]'
                      }`}
                    >
                      {split.label}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-5 gap-1">
                {[
                  { id: 'scripting', label: 'Script' },
                  { id: 'recording', label: 'Shoot' },
                  { id: 'editing', label: 'Edit' },
                  { id: 'uploading', label: 'Post' },
                  { id: 'analyzing', label: 'Audit' }
                ].map((phase) => {
                  const active = planner.contentSchedule === phase.id;
                  return (
                    <button
                      type="button"
                      key={phase.id}
                      disabled={planner.procrastinationModeActive}
                      onClick={() => handleUpdatePlanner({ contentSchedule: phase.id as any })}
                      className={`text-[10px] font-mono py-2 rounded-[2px] border text-center font-semibold transition-colors cursor-pointer uppercase ${
                        planner.procrastinationModeActive ? 'opacity-30 cursor-not-allowed' : ''
                      } ${
                        active
                          ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA]'
                          : 'bg-[#08080A] border-[#24242C] text-[#71717A] hover:text-[#FAFAFA]'
                      }`}
                    >
                      {phase.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 bg-[#0B0B0E] p-3.5 border border-[#24242C] rounded-[2px]">
              <h3 className="text-[11px] font-semibold font-mono text-[#FAFAFA] uppercase tracking-wider flex items-center gap-2 border-b border-[#24242C] pb-2">
                <Hourglass className="w-3.5 h-3.5 text-[#DC2626]" />
                <span>Capacity &amp; Readiness</span>
              </h3>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="1"
                  max="16"
                  value={planner.availableTimeHours}
                  onChange={(e) => handleUpdatePlanner({ availableTimeHours: parseInt(e.target.value, 10) })}
                  className="w-full h-1.5 bg-[#08080A] accent-[#DC2626] cursor-pointer"
                />
                <span className="text-xs font-mono text-[#FAFAFA] w-8 text-right tabular-nums">
                  {planner.availableTimeHours}h
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'low', label: 'Low' },
                  { id: 'medium', label: 'Moderate' },
                  { id: 'high', label: 'High' }
                ].map((lvl) => {
                  const active = planner.energyLevel === lvl.id;
                  return (
                    <button
                      type="button"
                      key={lvl.id}
                      onClick={() => handleUpdatePlanner({ energyLevel: lvl.id as any })}
                      className={`text-[10px] font-mono py-2 rounded-[2px] border text-center uppercase font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA]'
                          : 'bg-[#08080A] border-[#24242C] text-[#71717A] hover:text-[#FAFAFA]'
                      }`}
                    >
                      {lvl.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Custom Task Form */}
        {showAddForm && (
          <form onSubmit={handleSubmit} className="p-3.5 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2 space-y-1">
                <label className="block text-[10px] font-mono text-[#71717A] uppercase tracking-wider">
                  Mission Description
                </label>
                <input
                  type="text"
                  required
                  value={newQuestText}
                  onChange={(e) => setNewQuestText(e.target.value)}
                  placeholder="Solve 10 advanced integration problems"
                  className="w-full min-h-[42px] bg-[#08080A] border border-[#24242C] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#DC2626]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-mono text-[#71717A] uppercase tracking-wider">
                  Difficulty
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as any)}
                  className="w-full min-h-[42px] bg-[#08080A] border border-[#24242C] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#DC2626]"
                >
                  <option value="easy">Easy (+15 XP / 8 CR)</option>
                  <option value="medium">Medium (+30 XP / 18 CR)</option>
                  <option value="hard">Hard (+55 XP / 35 CR)</option>
                  <option value="extreme">Extreme (+90 XP / 60 CR)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-mono text-[#71717A] uppercase tracking-wider">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as any)}
                  className="w-full min-h-[42px] bg-[#08080A] border border-[#24242C] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#DC2626]"
                >
                  <option value="Strength">Strength</option>
                  <option value="Agility">Agility</option>
                  <option value="Endurance">Endurance</option>
                  <option value="Intelligence">Intelligence</option>
                  <option value="Discipline">Discipline</option>
                  <option value="Charisma">Charisma</option>
                  <option value="Knowledge">Knowledge</option>
                  <option value="Faith">Faith</option>
                  <option value="Vitality">Vitality</option>
                  <option value="Business">Business</option>
                </select>
              </div>

              <div className="md:col-span-2 flex items-end justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="min-h-[40px] px-3.5 text-xs font-mono uppercase tracking-wider text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono rounded-[2px] cursor-pointer font-semibold uppercase tracking-wider"
                >
                  Create Mission
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Grouped Compact Mission Cards (Flat Hierarchy — No Triple Nesting) */}
        <div className="space-y-4">
          {activeQuests.length === 0 && completedQuests.length === 0 ? (
            <div className="text-center py-8 text-[#71717A] text-xs border border-dashed border-[#24242C] rounded-[2px]">
              No missions scheduled today. Tap Calibrate or Add to create one.
            </div>
          ) : (
            <>
              {Object.entries(groupedActiveQuests).map(([groupTitle, list]) => (
                <div
                  key={groupTitle}
                  id={`quest-group-${groupTitle.replace(/\s+/g, '-')}`}
                  className="space-y-1.5"
                >
                  <div className="flex items-center justify-between px-0.5 pt-1">
                    <h3 className="text-[10px] font-mono font-semibold tracking-[0.14em] uppercase text-[#71717A]">
                      {groupTitle}
                    </h3>
                    <span className="text-[10px] font-mono text-[#71717A] tabular-nums">
                      {list.length} open
                    </span>
                  </div>

                  <div className="divide-y divide-[#24242C] border border-[#24242C] bg-[#0B0B0E] rounded-[2px]">
                    {list.map((quest) => {
                      const orderIdx = activeQuestOrderMap.get(quest.id) ?? 0;
                      const parsed = parseQuestDisplay(quest, orderIdx);
                      const purpose = deriveMissionPurpose(quest, effectiveState);
                      const matchedMission = getMatchedMission(quest, missions);
                      const isExpanded = expandedQuestIds.has(quest.id);
                      const detailsId = `quest-details-${quest.id}`;

                      const missionProgressPct = matchedMission
                        ? Math.min(100, Math.round((matchedMission.xp / Math.max(1, matchedMission.xpNeeded)) * 100))
                        : null;

                      return (
                        <div
                          key={quest.id}
                          id={`quest-item-${quest.id}`}
                          className="transition-colors hover:bg-[#15151B]"
                        >
                          {/* Compact Card Surface */}
                          <div className="flex items-stretch">
                            {/* Dedicated 44x44+ Completion Action */}
                            <button
                              type="button"
                              aria-label={`Complete mission ${parsed.title}`}
                              onClick={() => onToggleQuest(quest.id)}
                              className="w-11 sm:w-12 shrink-0 flex items-center justify-center border-r border-[#24242C]/60 hover:bg-[#19191F] cursor-pointer transition-colors group"
                            >
                              <span className="w-5 h-5 rounded-[2px] border border-[#383844] group-hover:border-[#DC2626] bg-[#08080A] flex items-center justify-center transition-colors">
                                <span className="w-2.5 h-2.5 bg-[#DC2626] scale-0 group-hover:scale-100 transition-transform" />
                              </span>
                            </button>

                            {/* Structured Mission Body (Tapping expands/collapses details) */}
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              aria-controls={detailsId}
                              onClick={() => toggleExpandQuest(quest.id)}
                              className="flex-1 min-w-0 text-left px-3 py-2.5 sm:px-3.5 sm:py-3 cursor-pointer flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                {/* Row 1: Number, Difficulty, Category, Duration + Compact Rewards */}
                                <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
                                  <div className="flex items-center gap-1.5 min-w-0 truncate">
                                    <span className="text-[#71717A] font-semibold">{parsed.missionNumber}</span>
                                    <span className="text-[#383844]" aria-hidden="true">·</span>
                                    <span className={`uppercase ${getDifficultyTextClass(quest.difficulty)}`}>
                                      {quest.difficulty}
                                    </span>
                                    <span className="text-[#383844]" aria-hidden="true">·</span>
                                    <span className="text-[#A1A1AA] truncate">{quest.category}</span>
                                    <span className="text-[#383844]" aria-hidden="true">·</span>
                                    <span className="text-[#71717A] inline-flex items-center gap-1 shrink-0">
                                      <Clock className="w-2.5 h-2.5" />
                                      {parsed.estimatedDuration}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                                    <span className="text-[#DC2626] font-semibold">+{quest.xpReward} XP</span>
                                    <span className="text-[#383844]" aria-hidden="true">/</span>
                                    <span className="text-[#FAFAFA] font-semibold">+{quest.coinReward} CR</span>
                                  </div>
                                </div>

                                {/* Row 2: Mission Title + Concise 1-line Description */}
                                <h4 className="text-[13px] sm:text-sm font-semibold text-[#FAFAFA] leading-snug line-clamp-1">
                                  {parsed.title}
                                </h4>
                                <p className="text-xs text-[#A1A1AA] leading-snug line-clamp-1 sm:line-clamp-2">
                                  {parsed.shortDescription}
                                </p>
                              </div>

                              <span
                                aria-hidden="true"
                                className="w-7 h-7 shrink-0 flex items-center justify-center text-[#71717A] hover:text-[#FAFAFA]"
                              >
                                <ChevronDown
                                  className={`w-4 h-4 transition-transform duration-150 ${
                                    isExpanded ? 'rotate-180 text-[#FAFAFA]' : ''
                                  }`}
                                />
                              </span>
                            </button>
                          </div>

                          {/* Progressive Disclosure Drawer (Collapsed by Default) */}
                          {isExpanded && (
                            <div
                              id={detailsId}
                              className="bg-[#08080A] border-t border-[#24242C] px-3.5 py-3 sm:px-4 space-y-2.5 text-xs"
                            >
                              {/* Personal Goal Connection */}
                              <div className="flex items-start gap-2">
                                <Target className="w-3.5 h-3.5 text-[#DC2626] shrink-0 mt-0.5" />
                                <div className="min-w-0 space-y-0.5">
                                  <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                                    Goal Connection
                                  </span>
                                  <p className="text-xs font-semibold text-[#FAFAFA] leading-snug">
                                    {purpose.direction}
                                  </p>
                                  <p className="text-xs text-[#A1A1AA] leading-relaxed">
                                    {purpose.whyItMatters}
                                  </p>
                                </div>
                              </div>

                              {/* Full Unclipped Instructions */}
                              {parsed.fullInstructions && parsed.fullInstructions !== parsed.title && (
                                <div className="pt-2 border-t border-[#24242C]/80 space-y-0.5">
                                  <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                                    Mission Brief
                                  </span>
                                  <p className="text-xs text-[#D4D4D8] leading-relaxed">
                                    {parsed.fullInstructions}
                                  </p>
                                </div>
                              )}

                              {/* Linked Track Progress (When Available) */}
                              {matchedMission && missionProgressPct !== null && (
                                <div className="pt-2 border-t border-[#24242C]/80 space-y-1.5">
                                  <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                                    <span className="text-[#71717A] uppercase tracking-wider">
                                      {matchedMission.name} · Level {matchedMission.level}
                                    </span>
                                    <span className="text-[#FAFAFA]">
                                      {matchedMission.xp} / {matchedMission.xpNeeded} XP ({missionProgressPct}%)
                                    </span>
                                  </div>
                                  <div className="w-full h-1 bg-[#121216] border border-[#24242C] rounded-[1px] overflow-hidden">
                                    <div
                                      className="h-full bg-[#DC2626]"
                                      style={{ width: `${missionProgressPct}%` }}
                                    />
                                  </div>
                                </div>
                              )}

                              {/* Drawer Quick Action */}
                              <div className="pt-2 border-t border-[#24242C]/80 flex items-center justify-between gap-2">
                                <span className="text-[10px] font-mono text-[#71717A] tabular-nums">
                                  Est. {parsed.estimatedDuration} · +{quest.xpReward} XP · +{quest.coinReward} Coins
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onToggleQuest(quest.id)}
                                  className="min-h-[36px] px-3.5 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] font-mono text-[10px] font-semibold uppercase tracking-wider rounded-[2px] cursor-pointer transition-colors"
                                >
                                  Mark Complete
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Completed Missions (Compact Grid — Locked Logged State) */}
              {completedQuests.length > 0 && (
                <div id="completed-quests-container" className="pt-3 border-t border-[#24242C] space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-mono text-[#71717A] uppercase tracking-[0.14em]">
                    <span>Completed ({completedQuests.length})</span>
                    <span>Recorded</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    {completedQuests.map((quest, idx) => {
                      const parsed = parseQuestDisplay(quest, idx);
                      return (
                        <div
                          key={quest.id}
                          id={`quest-item-completed-${quest.id}`}
                          className="w-full min-h-[44px] text-left flex items-center justify-between px-3 py-2 bg-[#08080A] border border-[#24242C] rounded-[2px]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-4 h-4 rounded-[2px] border border-[#DC2626] bg-[#DC2626]/20 text-[#DC2626] flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs text-[#71717A] line-through truncate">
                                {parsed.title}
                              </p>
                              <span className="text-[10px] font-mono text-[#71717A]">
                                {quest.category} · +{quest.xpReward} XP
                              </span>
                            </div>
                          </div>

                          <span className="text-[10px] font-mono text-[#71717A] shrink-0 ml-2 tabular-nums">
                            +{quest.coinReward} CR
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {/* Subtle Visual Ending After Final Mission */}
              <div
                id="quests-list-end"
                className="pt-2.5 border-t border-[#24242C]/70 flex items-center justify-between gap-2 text-[10px] font-mono text-[#71717A] tabular-nums"
              >
                <span className="uppercase tracking-[0.12em]">
                  {activeQuests.length === 0 ? 'All daily missions complete' : 'End of daily missions'}
                </span>
                <span>
                  {completedCount}/{totalCount} logged
                </span>
              </div>
            </>
          )}
        </div>
      </section>

      {/* 2. Weekly Focus Sprint (Compact Bar + Expandable Milestones) */}
      {bossBattle && bossBattle.active && (
        <section
          id="boss-raid-panel"
          className="rounded-[2px] bg-[#121216] border border-[#24242C] p-3.5 sm:p-5 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1.5 flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.14em]">
                <span className="text-[#DC2626] flex items-center gap-1.5 font-semibold">
                  <Activity className="w-3.5 h-3.5" />
                  Weekly Sprint
                </span>
                <span className="text-[#A1A1AA] tabular-nums">
                  +{bossBattle.rewardXp} XP · +{bossBattle.rewardCoins} CR
                </span>
              </div>
              <h2 className="font-display text-sm sm:text-base text-[#FAFAFA] tracking-tight truncate">
                {bossBattle.name}
              </h2>
              <div className="flex items-center gap-2.5">
                <div className="flex-1 h-1.5 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
                  <div
                    className="h-full bg-[#DC2626] transition-all duration-300"
                    style={{ width: `${Math.min(100, (bossBattle.hp / Math.max(1, bossBattle.maxHp)) * 100)}%` }}
                  />
                </div>
                <span className="text-[11px] font-mono text-[#FAFAFA] font-semibold tabular-nums shrink-0">
                  {bossBattle.hp}/{bossBattle.maxHp}
                </span>
              </div>
            </div>

            <button
              type="button"
              aria-expanded={showBossMilestones}
              onClick={() => {
                setShowBossMilestones((prev) => !prev);
                playSound('click', soundEnabled);
              }}
              className="min-h-[40px] px-3 py-1.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] rounded-[2px] text-[11px] font-mono text-[#FAFAFA] uppercase tracking-wider flex items-center justify-between sm:justify-center gap-2 cursor-pointer transition-colors shrink-0"
            >
              <span>Milestones ({bossBattle.tasks.length})</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#A1A1AA] transition-transform duration-150 ${
                  showBossMilestones ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>

          {showBossMilestones && (
            <div className="space-y-2.5 pt-3 border-t border-[#24242C]">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#A1A1AA]">
                <Trophy className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                <span className="truncate">Sprint Reward Title: {bossBattle.rewardTitle}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {bossBattle.tasks.map((task) => (
                  <div
                    key={task.id}
                    id={`boss-task-${task.id}`}
                    className={`flex items-center justify-between p-3 rounded-[2px] border ${
                      task.completed
                        ? 'bg-[#08080A] border-[#24242C] text-[#71717A]'
                        : 'bg-[#0B0B0E] border-[#24242C] text-[#FAFAFA]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${task.completed ? 'text-[#DC2626]' : 'text-[#383844]'}`}
                      />
                      <div className="text-xs min-w-0">
                        <p className={`font-medium truncate ${task.completed ? 'line-through text-[#71717A]' : 'text-[#FAFAFA]'}`}>
                          {task.text}
                        </p>
                        <p className="text-[10px] text-[#71717A] font-mono uppercase">{task.category}</p>
                      </div>
                    </div>
                    <div className="text-right font-mono text-xs font-semibold shrink-0 ml-2 tabular-nums">
                      <span className={task.completed ? 'text-[#DC2626]' : 'text-[#FAFAFA]'}>{task.current}</span>
                      <span className="text-[#71717A]">/{task.target}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 3. Secondary Trackers: Devotion Continuity & Schedule Blocks (Compact Collapsible Rows) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
        {/* Devotion Continuity */}
        <section id="spiritual-streaks-hub" className="bg-[#121216] border border-[#24242C] rounded-[2px]">
          <button
            type="button"
            aria-expanded={showDevotionDetails}
            onClick={() => {
              setShowDevotionDetails((prev) => !prev);
              playSound('click', soundEnabled);
            }}
            className="w-full min-h-[48px] px-3.5 py-3 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[#19191F] transition-colors"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2 text-[#FAFAFA]">
                <Flame className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                <span className="text-[11px] font-semibold font-mono uppercase tracking-[0.12em]">
                  Devotion Continuity
                </span>
              </div>
              <div className="text-[11px] font-mono text-[#A1A1AA] tabular-nums truncate">
                Salah {planner.worshipStreaks['Salah'] || 0}D · Quran {planner.worshipStreaks['Quran'] || 0}D · Adhkar {planner.worshipStreaks['Adhkar'] || 0}D
              </div>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[#71717A] shrink-0 transition-transform duration-150 ${
                showDevotionDetails ? 'rotate-180 text-[#FAFAFA]' : ''
              }`}
            />
          </button>

          {showDevotionDetails && (
            <div className="px-3.5 pb-3.5 pt-2 border-t border-[#24242C] grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { id: 'Salah', label: 'Farz Prayers', desc: 'Fajr through Isha', streak: planner.worshipStreaks['Salah'] || 0 },
                { id: 'Quran', label: 'Quran Reading', desc: 'Daily verses', streak: planner.worshipStreaks['Quran'] || 0 },
                { id: 'Adhkar', label: 'Daily Dhikr', desc: 'Morning & evening', streak: planner.worshipStreaks['Adhkar'] || 0 }
              ].map((habit) => (
                <div
                  key={habit.id}
                  id={`spiritual-streak-${habit.id}`}
                  className="p-2.5 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] flex items-center justify-between sm:block space-y-0.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#FAFAFA] truncate">{habit.label}</p>
                    <p className="text-[10px] text-[#71717A] truncate">{habit.desc}</p>
                  </div>
                  <p className="text-xs font-mono text-[#DC2626] font-bold tabular-nums shrink-0">
                    {habit.streak}D
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Daily Schedule Blocks */}
        <section id="smart-reminders-panel" className="bg-[#121216] border border-[#24242C] rounded-[2px]">
          <button
            type="button"
            aria-expanded={showScheduleBlocks}
            onClick={() => {
              setShowScheduleBlocks((prev) => !prev);
              playSound('click', soundEnabled);
            }}
            className="w-full min-h-[48px] px-3.5 py-3 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[#19191F] transition-colors"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2 text-[#FAFAFA]">
                <Activity className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                <span className="text-[11px] font-semibold font-mono uppercase tracking-[0.12em]">
                  Daily Schedule Blocks
                </span>
              </div>
              <div className="text-[11px] font-mono text-[#A1A1AA] tabular-nums truncate">
                {planner.availableTimeHours}h Study · {planner.gymSchedule.toUpperCase()} Training · Sleep 22:00
              </div>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[#71717A] shrink-0 transition-transform duration-150 ${
                showScheduleBlocks ? 'rotate-180 text-[#FAFAFA]' : ''
              }`}
            />
          </button>

          {showScheduleBlocks && (
            <div className="px-3.5 pb-3.5 pt-2 border-t border-[#24242C] grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {[
                { title: 'Farz Alignment', desc: 'Obligatory Salah windows.', time: '5 Daily', icon: Compass },
                { title: 'Academic Block', desc: `${planner.availableTimeHours}h deep revision.`, time: 'Study', icon: BookOpen },
                { title: 'Strength Session', desc: `Focus: ${planner.gymSchedule.toUpperCase()}.`, time: 'Training', icon: Dumbbell },
                { title: 'Recovery Sleep', desc: 'Screens offline 1h prior.', time: '22:00', icon: Moon }
              ].map((rem, idx) => {
                const Icon = rem.icon;
                return (
                  <div
                    key={idx}
                    id={`reminder-block-${idx}`}
                    className="p-2.5 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] flex gap-2 items-start"
                  >
                    <Icon className="w-3.5 h-3.5 text-[#DC2626] shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between items-center gap-2">
                        <span className="font-mono font-semibold text-[10px] uppercase tracking-wider text-[#FAFAFA] truncate">
                          {rem.title}
                        </span>
                        <span className="text-[10px] text-[#71717A] font-mono shrink-0">{rem.time}</span>
                      </div>
                      <p className="text-[11px] text-[#A1A1AA] leading-snug mt-0.5">{rem.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
