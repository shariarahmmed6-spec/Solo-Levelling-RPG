import { AppState, AttributeXpEvent, Character, Quest, BossBattle, Achievement, InventoryItem, FitnessLog, LearningLog, BusinessLog, FaithLog, StreakState, QuestPlanner, Mission, MissionObjective, MissionBoss, DailyLifeArchive, SystemFragment, CrateOpeningRecord, SupplyCrateId, SupplyCrateRarity, PersonalJourneyData, CoinTransactionRecord, FocusCommandData, FocusSessionRecord, LegacyTreeData } from '../types';
import { playSound } from './sound';
import { generateGoalQuests } from './aiMissions';
import {
  INITIAL_SYSTEM_FRAGMENTS,
  evaluateSystemFragments,
  isFragmentDiscovered,
  normalizeSystemFragments
} from '../data/systemFragmentsData';
import { getCrateDefinition } from '../data/supplyCachesData';
import { createDefaultPersonalJourney, normalizePersonalJourney } from '../data/journeyData';
import { createDefaultFocusCommandData, normalizeFocusCommandData } from '../data/focusCommandData';
import { createDefaultDailyPlanData } from '../data/dailyPlanData';
import { isQuestEligibleForActiveDisplay } from '../data/goalManagementData';
import {
  ACHIEVEMENT_CATALOG,
  computeBackfilledLifetimeCoinsEarned,
  evaluateAchievementProgress,
  formatAchievementTriggerFallback,
  normalizeAchievementsCatalog
} from '../data/achievementsData';
import { mapFocusCategoryToStatKey } from '../data/attributesDossierData';
import { evaluateLegacyTree } from '../data/legacyTreeData';
import { parseQuestDisplay } from './questDisplay';
import {
  calculateXpNeeded as canonicalCalculateXpNeeded,
  calculateStatXpNeeded as canonicalCalculateStatXpNeeded,
  calculateMissionXpNeeded as canonicalCalculateMissionXpNeeded,
  QUEST_REWARD_TIERS,
  STAT_LEVEL_UP_COIN_BONUS,
  MISSION_LEVEL_UP_COIN_BONUS,
  getLevelUpCoinBonus,
  appendCoinTransaction,
  createLevelUpHistoryRecords
} from '../data/progressionData';

// Helper to format date as YYYY-MM-DD
export function getTodayDateString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Calculate XP needed for character level (Hardcore Escalating Curve: 500 + 150 * (level - 1)^1.25)
export function calculateXpNeeded(level: number): number {
  return canonicalCalculateXpNeeded(level);
}

// Calculate XP needed for an individual stat level
export function calculateStatXpNeeded(statLevel: number): number {
  return canonicalCalculateStatXpNeeded(statLevel);
}

// Calculate XP needed for a mission track level
export function calculateMissionXpNeeded(missionLevel: number): number {
  return canonicalCalculateMissionXpNeeded(missionLevel);
}

// Map level to Rank (aligned with major progression milestones: Lv5, Lv10, Lv20, Lv30, Lv50, Lv100)
export function getRankFromLevel(level: number): string {
  if (level >= 140) return 'Shadow Monarch';
  if (level >= 120) return 'Monarch';
  if (level >= 100) return 'National Level';
  if (level >= 85) return 'Rank SSS';
  if (level >= 70) return 'Rank SS';
  if (level >= 50) return 'Rank S';
  if (level >= 30) return 'Rank A';
  if (level >= 20) return 'Rank B';
  if (level >= 10) return 'Rank C';
  if (level >= 5) return 'Rank D';
  return 'Rank E';
}

// Default list of achievements to seed (23 system-tied achievements preserving all 8 originals)
export const defaultAchievements: Achievement[] = ACHIEVEMENT_CATALOG.map((ach) => ({ ...ach }));

function adjustCharacterCoins(char: Character, delta: number, isReversal = false): Character {
  const safeCurrent = Math.max(0, Math.floor(Number.isFinite(char.coins) ? char.coins : 0));
  const baseLifetime = Math.max(
    typeof char.lifetimeCoinsEarned === 'number' && Number.isFinite(char.lifetimeCoinsEarned)
      ? Math.floor(char.lifetimeCoinsEarned)
      : 0,
    safeCurrent
  );
  const nextCoins = Math.max(0, safeCurrent + delta);
  let nextLifetime = baseLifetime;
  if (delta > 0) {
    nextLifetime = baseLifetime + delta;
  } else if (delta < 0 && isReversal) {
    nextLifetime = Math.max(0, baseLifetime + delta);
  }
  return {
    ...char,
    coins: nextCoins,
    lifetimeCoinsEarned: nextLifetime
  };
}

export interface AttributeXpEventMeta {
  sourceType: AttributeXpEvent['sourceType'];
  label: string;
  referenceId?: string;
  date?: string;
}

// Default starting inventory
export const defaultInventory: InventoryItem[] = [
  { id: 'potion_hp', name: 'Elixir of Life', type: 'potion', description: 'Restores 50 HP. Essential for recovering from fatigue.', quantity: 3, rarity: 'common', icon: 'HeartPulse', effectValue: 50 },
  { id: 'energy_drink', name: 'Elixir of Mana', type: 'energy', description: 'Restores 30 Energy. Replenish your focus capacity.', quantity: 3, rarity: 'common', icon: 'Sparkles', effectValue: 30 },
  { id: 'crate_common', name: 'Operative Supply Crate', type: 'crate_common', description: 'Standard tactical drop containing essential coins, recovery supplies, and operative gear.', quantity: 1, rarity: 'common', icon: 'Box' },
  { id: 'chest_rare', name: 'Rare Dungeon Chest', type: 'chest_rare', description: 'Open to obtain Coins, random potions, or Rare titles.', quantity: 1, rarity: 'rare', icon: 'Box' },
  { id: 'chest_epic', name: 'Epic S-Rank Chest', type: 'chest_epic', description: 'Contains substantial gold coins, epic potions, and special epic avatars.', quantity: 0, rarity: 'epic', icon: 'Gem' },
  { id: 'chest_legendary', name: 'Monarch’s Relic Chest', type: 'chest_legendary', description: 'Contains the ultimate loot. Unlocks Shadow Monarch cosmetics and legendary titles.', quantity: 0, rarity: 'legendary', icon: 'Crown' }
];

// Static default Quest Planner
export const defaultQuestPlanner: QuestPlanner = {
  hscCountdownDays: 210, // 7 months left until HSC exams
  hscWeakerSubjects: ['Physics', 'Chemistry', 'Math'],
  gymSchedule: 'push',
  contentSchedule: 'scripting',
  availableTimeHours: 8,
  energyLevel: 'medium',
  worshipStreaks: {
    'Salah': 0,
    'Quran': 0,
    'Adhkar': 0
  },
  missedObligatoryCount: 0,
  procrastinationModeActive: false,
  completedActsToday: []
};

// Calculate Progressive and Adaptive Study Goal Hours
export function calculateProgressiveStudyGoal(state: AppState | null, todayStr: string): { goalHours: number; totalCompletedDays: number } {
  const logs = state?.learningLogs || [];
  if (logs.length === 0) {
    return { goalHours: 2.0, totalCompletedDays: 0 };
  }

  // Calculate total duration in hours per day
  const dailyHours: { [date: string]: number } = {};
  logs.forEach(log => {
    dailyHours[log.date] = (dailyHours[log.date] || 0) + (log.durationMinutes / 60);
  });

  // Get all unique dates sorted
  const sortedDates = Object.keys(dailyHours).sort();
  if (sortedDates.length === 0) {
    return { goalHours: 2.0, totalCompletedDays: 0 };
  }

  const startDateStr = sortedDates[0];
  
  // We want to trace chronologically from startDateStr up to yesterday.
  const parts = todayStr.split('-');
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const yesterday = new Date(year, month, day);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

  let activeTarget = 2.0;
  let totalSuccessDays = 0;
  let consecutiveSuccessDays = 0;
  let consecutiveMissDays = 0;

  if (startDateStr <= yesterdayStr) {
    const startParts = startDateStr.split('-');
    const endParts = yesterdayStr.split('-');
    const currentDate = new Date(parseInt(startParts[0], 10), parseInt(startParts[1], 10) - 1, parseInt(startParts[2], 10));
    const endDate = new Date(parseInt(endParts[0], 10), parseInt(endParts[1], 10) - 1, parseInt(endParts[2], 10));

    while (currentDate <= endDate) {
      const cy = currentDate.getFullYear();
      const cm = String(currentDate.getMonth() + 1).padStart(2, '0');
      const cd = String(currentDate.getDate()).padStart(2, '0');
      const dateStr = `${cy}-${cm}-${cd}`;
      const hoursLogged = dailyHours[dateStr] || 0;

      if (hoursLogged >= activeTarget) {
        totalSuccessDays++;
        consecutiveSuccessDays++;
        consecutiveMissDays = 0;

        // If consistently completing for several days (e.g. 3 days),
        // gradually increase the target by 30-60 minutes (0.5 hours)
        if (consecutiveSuccessDays >= 3) {
          activeTarget = Math.min(5.0, activeTarget + 0.5);
          consecutiveSuccessDays = 0;
        }
      } else {
        consecutiveSuccessDays = 0;
        consecutiveMissDays++;

        // If they miss several days (e.g. 3 days), maintain or slightly reduce by 30 mins
        if (consecutiveMissDays >= 3) {
          activeTarget = Math.max(2.0, activeTarget - 0.5);
          consecutiveMissDays = 0;
        }
      }

      currentDate.setDate(currentDate.getDate() + 1);
    }
  }

  // Also align with baseline progression based on total completed days
  let baselineTarget = 2.0;
  if (totalSuccessDays >= 35) {
    baselineTarget = 5.0;
  } else if (totalSuccessDays >= 25) {
    baselineTarget = 4.5;
  } else if (totalSuccessDays >= 18) {
    baselineTarget = 4.0;
  } else if (totalSuccessDays >= 12) {
    baselineTarget = 3.5;
  } else if (totalSuccessDays >= 7) {
    baselineTarget = 3.0;
  } else if (totalSuccessDays >= 3) {
    baselineTarget = 2.5;
  }

  // To prevent sudden jumps, clamp final goal near baselineTarget
  let finalTarget = activeTarget;
  if (finalTarget > baselineTarget + 1.0) {
    finalTarget = baselineTarget + 1.0;
  } else if (finalTarget < baselineTarget - 1.0) {
    finalTarget = baselineTarget - 1.0;
  }

  finalTarget = Math.max(2.0, Math.min(5.0, finalTarget));

  return {
    goalHours: finalTarget,
    totalCompletedDays: totalSuccessDays
  };
}

// Procedural generator to create daily quests
export function generateDailyQuests(stateOrDate: AppState | string | null, dateStrInput?: string): Quest[] {
  let state: AppState | null = null;
  let dateStr = getTodayDateString();

  if (stateOrDate && typeof stateOrDate === 'object') {
    state = stateOrDate;
    dateStr = dateStrInput || getTodayDateString();
  } else if (typeof stateOrDate === 'string') {
    dateStr = stateOrDate;
  }

  const planner = state?.questPlanner || defaultQuestPlanner;
  const generated: Quest[] = [];
  const procActive = planner.procrastinationModeActive;

  // Day of week detection
  const dateParts = dateStr.split('-');
  let dayOfWeek = 0;
  if (dateParts.length === 3) {
    const dateObj = new Date(parseInt(dateParts[0]), parseInt(dateParts[1]) - 1, parseInt(dateParts[2]));
    dayOfWeek = dateObj.getDay();
  } else {
    dayOfWeek = new Date().getDay();
  }
  const isFriday = dayOfWeek === 5;

  // --- MISSION 3: FAITH (Obligatory Farz is #1 Priority) ---
  // 1. Salah Quest (Obligatory Farz)
  generated.push({
    id: `q_${dateStr}_salah`,
    text: "🕋 PRAY ALL 5 OBLIGATORY SALAH ON TIME: Pray Fajr, Dhuhr, Asr, Maghrib, & Isha with pristine focus (Niyyah for Allah alone)",
    difficulty: 'hard',
    category: 'Faith',
    completed: false,
    date: dateStr,
    xpReward: QUEST_REWARD_TIERS.hard.xp,
    coinReward: QUEST_REWARD_TIERS.hard.coins
  });

  // 2. Quran Quest
  const quranPages = planner.energyLevel === 'high' ? 5 : 2;
  generated.push({
    id: `q_${dateStr}_quran`,
    text: `📖 READ QURAN: Recite ${quranPages} pages of Quran with translation and deep Tafsir contemplation`,
    difficulty: 'medium',
    category: 'Faith',
    completed: false,
    date: dateStr,
    xpReward: QUEST_REWARD_TIERS.medium.xp,
    coinReward: QUEST_REWARD_TIERS.medium.coins
  });

  // Friday Special
  if (isFriday) {
    generated.push({
      id: `q_${dateStr}_friday`,
      text: "=== FRIDAY SUNNAH === Recite Surah Al-Kahf, make plenty of Du'a, and send 100+ Salawat upon the Prophet (PBUH)",
      difficulty: 'medium',
      category: 'Faith',
      completed: false,
      date: dateStr,
      xpReward: QUEST_REWARD_TIERS.medium.xp,
      coinReward: QUEST_REWARD_TIERS.medium.coins
    });
  }

  // Recitations Quest (Mondays & Thursdays)
  const isRecitationsDay = dayOfWeek === 1 || dayOfWeek === 4;
  if (isRecitationsDay) {
    generated.push({
      id: `q_${dateStr}_adhkar`,
      text: "📿 RECITATIONS: Complete Morning and Evening Adhkar (protection and remembrance)",
      difficulty: 'easy',
      category: 'Faith',
      completed: false,
      date: dateStr,
      xpReward: QUEST_REWARD_TIERS.easy.xp,
      coinReward: QUEST_REWARD_TIERS.easy.coins
    });
  }

  // Spiritual Elevation Quest (Tuesdays & Saturdays)
  const isSpiritualElevationDay = dayOfWeek === 2 || dayOfWeek === 6;
  if (isSpiritualElevationDay) {
    generated.push({
      id: `q_${dateStr}_worship_daily`,
      text: "🤲 SPIRITUAL ELEVATION: Complete 100x Istighfar & 100x Salawat to purify intention and heart",
      difficulty: 'easy',
      category: 'Faith',
      completed: false,
      date: dateStr,
      xpReward: QUEST_REWARD_TIERS.easy.xp,
      coinReward: QUEST_REWARD_TIERS.easy.coins
    });
  }

  // --- MISSION 2: HSC GPA-5 STUDY HOURS PREPARATION (#2 Priority) ---
  // Generate exactly one Study Hours quest every day, tracking total focused study time.
  const targetObj = calculateProgressiveStudyGoal(state, dateStr);
  const calculatedStudyHours = targetObj.goalHours;
  const studyDifficulty = calculatedStudyHours >= 4.5 ? 'extreme' : calculatedStudyHours >= 3.5 ? 'hard' : calculatedStudyHours >= 2.5 ? 'medium' : 'easy';

  generated.push({
    id: `q_${dateStr}_hsc_block`, // keeping hsc_block in the ID to support yesterday's critical check and other features
    text: `🎓 Study for ${calculatedStudyHours} Hour${calculatedStudyHours === 1 ? '' : 's'}`,
    difficulty: studyDifficulty,
    category: 'Intelligence',
    completed: false,
    date: dateStr,
    xpReward: Math.round(calculatedStudyHours * 16),
    coinReward: Math.round(calculatedStudyHours * 10),
    missionId: 'hsc'
  });

  // --- MISSION 1: CREATOR ECONOMY CAREER ENGINE (#3 Priority) ---
  // Skip or simplify if procrastination mode is active to protect user from burnout
  if (!procActive) {
    let mainText = "";
    let mainDiff: 'easy' | 'medium' | 'hard' | 'extreme' = 'medium';
    let subText = "";
    let subDiff: 'easy' | 'medium' | 'hard' | 'extreme' = 'easy';

    switch (dayOfWeek) {
      case 1: // Monday
        mainText = "🎥 CREATOR (YouTube): Research one content idea and write a high-storytelling video script";
        mainDiff = 'medium';
        subText = "💰 CREATOR (Skill): Complete a deep work session to study professional video storytelling techniques";
        subDiff = 'easy';
        break;
      case 2: // Tuesday
        mainText = "✂️ CREATOR (YouTube): Record raw voice-overs/videos and perform a 2-hour video editing sprint";
        mainDiff = 'hard';
        subText = "💰 CREATOR (Skill): Practice raw editing cuts, timing, or visual transitions to optimize workflow speed";
        subDiff = 'easy';
        break;
      case 3: // Wednesday
        mainText = "🏆 CREATOR (Contest): Find a suitable freelancer contest, research requirements, and start a submission draft";
        mainDiff = 'medium';
        subText = "💰 CREATOR (Skill): Research trending designer styles or market demands to expand your digital portfolio";
        subDiff = 'easy';
        break;
      case 4: // Thursday
        mainText = "⚡ CREATOR (YouTube): Design a high-CTR thumbnail, write an SEO-optimized title, and upload content";
        mainDiff = 'medium';
        subText = "💰 CREATOR (Skill): Refine your digital portfolio layout or research professional freelance networks";
        subDiff = 'easy';
        break;
      case 5: // Friday
        mainText = "🏆 CREATOR (Contest): Review and improve your design entry and submit a finalized freelancer contest submission";
        mainDiff = 'hard';
        subText = "💰 CREATOR (Skill): Complete a focused deep work session to study advanced client communication skills";
        subDiff = 'medium';
        break;
      case 6: // Saturday
        mainText = "📊 CREATOR (YouTube): Audit channel analytics, study successful creator layouts, and brainstorm 5 video premises";
        mainDiff = 'easy';
        subText = "💰 CREATOR (Skill): Learn a new professional AI tool (e.g., Midjourney, ChatGPT, or specialized copilot)";
        subDiff = 'easy';
        break;
      case 0: // Sunday
        mainText = "📈 CREATOR (Review): Conduct your Creator Weekly Review: assess logs, deep work hours, and plan next week's schedule";
        mainDiff = 'easy';
        subText = "💰 CREATOR (Skill): Practice creative copy drafting, high-CTR headline writing, or client outreach for 45 minutes";
        subDiff = 'medium';
        break;
    }

    generated.push({
      id: `q_${dateStr}_creator_main`,
      text: mainText,
      difficulty: mainDiff,
      category: 'Business',
      completed: false,
      date: dateStr,
      xpReward: QUEST_REWARD_TIERS[mainDiff].xp,
      coinReward: QUEST_REWARD_TIERS[mainDiff].coins,
      missionId: 'creator'
    });

    generated.push({
      id: `q_${dateStr}_creator_sub`,
      text: subText,
      difficulty: subDiff,
      category: 'Business',
      completed: false,
      date: dateStr,
      xpReward: QUEST_REWARD_TIERS[subDiff].xp,
      coinReward: QUEST_REWARD_TIERS[subDiff].coins,
      missionId: 'creator'
    });
  } else {
    // Inject easy accountability recovery quest instead of complex content creation
    generated.push({
      id: `q_${dateStr}_recovery_creator`,
      text: "🌱 RECOVERY PROTOCOL: Study 1 successful content creator's layout or portfolio for 15 minutes to recover momentum",
      difficulty: 'easy',
      category: 'Business',
      completed: false,
      date: dateStr,
      xpReward: QUEST_REWARD_TIERS.easy.xp,
      coinReward: QUEST_REWARD_TIERS.easy.coins,
      missionId: 'creator'
    });
  }

  // --- MISSION 4: GYM & PHYSICAL WELLNESS (#4 Priority) ---
  let gymText = "";
  let gymCategory: keyof Character['stats'] = 'Strength';
  let gymDiff: 'easy' | 'medium' | 'hard' = 'hard';

  // If low energy, recommend a lighter workout or stretching to avoid burnout
  if (planner.energyLevel === 'low') {
    gymText = "🧘 RECOVERY STRETCHING: Perform 20 minutes of deep static stretching, joint mobility work, and muscle recovery breathing";
    gymCategory = 'Vitality';
    gymDiff = 'easy';
  } else {
    switch (planner.gymSchedule) {
      case 'push':
        gymText = "💪 PUSH WORKOUT: Heavy Bench press, Overhead shoulder presses, Tricep pushdowns & progressive overload tracking";
        gymCategory = 'Strength';
        gymDiff = 'hard';
        break;
      case 'pull':
        gymText = "⚡ PULL WORKOUT: Weighted Pullups, Barbell/Cable rows, Bicep curls, and posture improvement exercises";
        gymCategory = 'Strength';
        gymDiff = 'hard';
        break;
      case 'legs':
        gymText = "🦵 LEG DAY: Heavy Squats, Romanian Deadlifts, leg presses, and calf elevation training";
        gymCategory = 'Strength';
        gymDiff = 'hard';
        break;
      case 'cardio':
        gymText = "🏃 AGILITY & CORE: 5km continuous cardio run / interval sprint session, paired with 3-minute plank core circuits";
        gymCategory = 'Agility';
        gymDiff = 'medium';
        break;
      case 'rest':
        gymText = "🛡️ REST DAY RECOMMENDATION: Complete 20 minutes of light mobility exercises and foam rolling to prevent overtraining";
        gymCategory = 'Vitality';
        gymDiff = 'easy';
        break;
    }
  }

  generated.push({
    id: `q_${dateStr}_gym`,
    text: gymText,
    difficulty: gymDiff,
    category: gymCategory,
    completed: false,
    date: dateStr,
    xpReward: QUEST_REWARD_TIERS[gymDiff].xp,
    coinReward: QUEST_REWARD_TIERS[gymDiff].coins
  });

  // Physical nourishment: Water & Protein
  generated.push({
    id: `q_${dateStr}_nutrition`,
    text: `🍗 NUTRITION MATRIX: Consume 80g+ clean protein, hydrate with 3L pure water, and prepare clean unprocessed meals`,
    difficulty: 'easy',
    category: 'Vitality',
    completed: false,
    date: dateStr,
    xpReward: QUEST_REWARD_TIERS.easy.xp,
    coinReward: QUEST_REWARD_TIERS.easy.coins
  });

  // High quality Sleep
  generated.push({
    id: `q_${dateStr}_sleep`,
    text: "💤 REGENERATIVE SLEEP: Block blue screens 1 hour before bed and achieve 8 hours of deep restorative sleep",
    difficulty: 'easy',
    category: 'Vitality',
    completed: false,
    date: dateStr,
    xpReward: QUEST_REWARD_TIERS.easy.xp,
    coinReward: QUEST_REWARD_TIERS.easy.coins
  });

  // --- CATEGORY 5: PERSONAL DEVELOPMENT & CHARACTER (#5 Priority) ---
  generated.push({
    id: `q_${dateStr}_char_dev`,
    text: "👁️ CHARACTER TRIAL: Practice strict self-discipline: Lower your gaze, speak kind words to parents, and display good character",
    difficulty: 'medium',
    category: 'Discipline',
    completed: false,
    date: dateStr,
    xpReward: QUEST_REWARD_TIERS.medium.xp,
    coinReward: QUEST_REWARD_TIERS.medium.coins
  });

  // Inject prioritized goal-based quests if character has goals
  if (state?.character?.goals && state.character.goals.length > 0) {
    const goalQuests = generateGoalQuests(state.character.goals, dateStr);
    generated.unshift(...goalQuests);
  }

  // Sort generated quests based on strict Priority system:
  // 0. User's personalized #1 Priority Goal
  // 1. Obligatory Islamic acts (Faith)
  // 2. User's other prioritized Goals
  // 3. HSC preparation (Intelligence / Knowledge)
  // 4. Content creation (Business)
  // 5. Health & Gym (Strength / Agility / Vitality)
  // 6. Personal development (Discipline)
  const getPriorityWeight = (q: Quest) => {
    if (q.isPrimaryGoal) return 0.1;
    if (q.goalId || q.id.includes('goal_')) {
      if (typeof q.goalPrioritySnapshot === 'number' && Number.isFinite(q.goalPrioritySnapshot)) {
        return 0.2 + Math.max(0, q.goalPrioritySnapshot - 1) * 0.5;
      }
      const match = q.id.match(/_(\d+)$/);
      const priorityIndex = match ? parseInt(match[1], 10) : 0;
      return 0.2 + priorityIndex * 0.5; // Top priority goals get lowest numeric weights
    }
    if (q.id.includes('salah')) return 1;
    if (q.id.includes('quran')) return 2;
    if (q.category === 'Faith' && q.id.includes('friday')) return 3;
    if (q.category === 'Faith') return 4;
    if (q.id.includes('hsc_block')) return 5;
    if (q.id.includes('hsc_practice')) return 6;
    if (q.id.includes('hsc_revision')) return 7;
    if (q.id.includes('content')) return 8;
    if (q.id.includes('gym')) return 9;
    if (q.id.includes('nutrition')) return 10;
    if (q.id.includes('sleep')) return 11;
    if (q.id.includes('char_dev')) return 12;
    return 100;
  };

  generated.sort((a, b) => getPriorityWeight(a) - getPriorityWeight(b));

  const seenQuestIds = new Set<string>();
  const deduped = generated.filter((q) => {
    if (seenQuestIds.has(q.id)) return false;
    seenQuestIds.add(q.id);
    return true;
  });

  return deduped.map(q => {
    let missionId: 'hsc' | 'creator' | 'faith' | 'fitness' | string = q.missionId || 'fitness';
    if (q.goalId || q.id.includes('goal_')) {
      const targetGoal =
        (q.goalId ? state?.character?.goals?.find((g) => g.id === q.goalId) : undefined) ||
        (() => {
          const match = q.id.match(/_(\d+)$/);
          const priorityIndex = match ? parseInt(match[1], 10) : 0;
          return state?.character?.goals?.[priorityIndex];
        })();

      if (targetGoal) {
        const foundMission = state?.missions?.find(
          m =>
            m.id === `m_goal_${targetGoal.id}` ||
            m.originalGoal === targetGoal.text ||
            m.name === targetGoal.missionName
        );
        if (foundMission) {
          missionId = foundMission.id;
        } else if (targetGoal.category === 'Fitness' || targetGoal.category === 'Health') missionId = 'fitness';
        else if (targetGoal.category === 'Faith') missionId = 'faith';
        else if (targetGoal.category === 'Finance' || targetGoal.category === 'Business' || targetGoal.category === 'Career') missionId = 'creator';
        else if (targetGoal.category === 'Education' || targetGoal.category === 'Skills') missionId = 'hsc';
      }
    } else if (q.id.includes('salah') || q.id.includes('quran') || q.id.includes('adhkar') || q.id.includes('friday') || q.id.includes('worship') || q.category === 'Faith') {
      missionId = 'faith';
    } else if (q.id.includes('hsc') || q.category === 'Intelligence' || q.category === 'Knowledge') {
      missionId = 'hsc';
    } else if (q.id.includes('content') || q.id.includes('creator') || q.category === 'Business' || q.category === 'Charisma') {
      missionId = 'creator';
    } else if (q.id.includes('gym') || q.id.includes('nutrition') || q.id.includes('sleep') || q.category === 'Strength' || q.category === 'Agility' || q.category === 'Endurance' || q.category === 'Vitality') {
      missionId = 'fitness';
    } else if (q.id.includes('char_dev') || q.category === 'Discipline') {
      missionId = 'faith'; // character discipline counts for faith development
    }
    return { ...q, missionId };
  });
}

// Generate weekly boss battle
export function generateWeeklyBossBattle(dateStr: string): BossBattle {
  const bossNames = [
    'The Blue Venom Fang Kasaka (E-Rank Dungeon Boss)',
    'The Blood-Red Knight Commander Igris (A-Rank Sentry)',
    'Antares the Monarch of Destruction (SSS-Rank Raid)',
    'Baran, Monarch of White Flames (S-Rank Demon Lord)',
    'The Architect of the System (SS-Rank Final Trial)'
  ];
  // Select boss based on week or random
  const name = bossNames[Math.floor(Math.random() * bossNames.length)];
  
  return {
    active: true,
    name,
    hp: 5, // Requires 5 epic tasks to defeat
    maxHp: 5,
    tasks: [
      { id: 'bt_1', text: 'Complete all daily quests on Sunday', completed: false, target: 1, current: 0, unit: 'times', category: 'Discipline' },
      { id: 'bt_2', text: 'Perform 100 pushups/squats/pullups combo', completed: false, target: 100, current: 0, unit: 'reps', category: 'Strength' },
      { id: 'bt_3', text: 'Run or walk a continuous 10 km distance', completed: false, target: 10, current: 0, unit: 'km', category: 'Agility' },
      { id: 'bt_4', text: 'Conduct a 4-hour deep work/coding/business sprint', completed: false, target: 4, current: 0, unit: 'hours', category: 'Business' },
      { id: 'bt_5', text: 'Read 100 pages of books or learn a complete chapter', completed: false, target: 100, current: 0, unit: 'pages', category: 'Knowledge' }
    ],
    rewardXp: 250,
    rewardCoins: 250,
    rewardTitle: 'Dragon Slayer',
    rewardBadge: 'Shadow Seal',
    completed: false,
    weekStartDate: dateStr
  };
}

export function getInitialState(): AppState {
  return {
    character: null, // triggers onboarding
    quests: [],
    bossBattle: null,
    achievements: defaultAchievements,
    inventory: defaultInventory,
    fitnessLogs: [],
    learningLogs: [],
    businessLogs: [],
    faithLogs: [],
    streak: {
      currentStreak: 0,
      longestStreak: 0,
      weeklyStreak: 0,
      monthlyStreak: 0
    },
    xpHistory: {},
    settings: {
      pinLock: '',
      soundEnabled: true,
      vibrationEnabled: true,
      notificationsEnabled: true,
      themeMode: 'dark-cyber',
      motionIntensity: 'subtle',
      particlesEnabled: true,
      batterySaverMode: false,
      treeAnimationsEnabled: true,
      treeWindSoundEnabled: false
    },
    questPlanner: defaultQuestPlanner,
    missions: defaultMissions,
    lifeCalendarSettings: {
      expectedLifespanYears: 60,
      birthDate: '',
      themeColor: 'cyan',
      showStats: true,
      showMotivations: true,
      customMilestones: []
    },
    lifeReflections: {},
    lifeHistoryArchive: {},
    systemFragments: INITIAL_SYSTEM_FRAGMENTS,
    founderClaimed: false,
    crateHistory: [],
    crateClaims: [],
    personalJourney: createDefaultPersonalJourney(),
    coinTransactions: [],
    focusCommand: createDefaultFocusCommandData(),
    dailyPlan: createDefaultDailyPlanData(),
    pinnedAchievementIds: [],
    revealedAchievementIds: [],
    guildParticipationCount: 0,
    attributeXpLog: []
  };
}

// Check and unlock achievements without ever re-locking already unlocked achievements
export function updateAchievements(
  state: AppState,
  triggerAction?: string
): { unlockedList: Achievement[]; newState: AppState } {
  const normalizedCatalog = normalizeAchievementsCatalog(state.achievements);
  const backfilledLifetime = state.character
    ? computeBackfilledLifetimeCoinsEarned({
        character: state.character,
        coinTransactions: state.coinTransactions,
        achievements: normalizedCatalog
      })
    : 0;

  const evalState: AppState = state.character
    ? {
        ...state,
        character: {
          ...state.character,
          lifetimeCoinsEarned: backfilledLifetime
        },
        achievements: normalizedCatalog
      }
    : { ...state, achievements: normalizedCatalog };

  const unlockedList: Achievement[] = [];
  const today = getTodayDateString();

  const updatedAchievements = normalizedCatalog.map((ach) => {
    const rawCurrent = evaluateAchievementProgress(evalState, ach);

    // Bug fix (c): Never re-lock an already unlocked achievement
    if (ach.unlocked) {
      return {
        ...ach,
        unlocked: true,
        progressCurrent: Math.max(ach.progressCurrent || 0, rawCurrent, ach.progressGoal)
      };
    }

    if (rawCurrent >= ach.progressGoal) {
      const newlyUnlocked: Achievement = {
        ...ach,
        progressCurrent: rawCurrent,
        unlocked: true,
        unlockedAt: ach.unlockedAt || today,
        unlockedByAction: triggerAction && triggerAction.trim().length > 0
          ? triggerAction.trim()
          : formatAchievementTriggerFallback(ach)
      };
      unlockedList.push(newlyUnlocked);
      return newlyUnlocked;
    }

    // Store raw real value internally; UI displays clamped values cleanly via getClampedAchievementProgress
    return {
      ...ach,
      progressCurrent: rawCurrent
    };
  });

  let updatedChar = evalState.character ? { ...evalState.character } : null;
  let coinTransactions = state.coinTransactions;

  if (unlockedList.length > 0 && updatedChar) {
    const titleSet = new Set<string>(Array.isArray(updatedChar.titles) ? updatedChar.titles : []);

    unlockedList.forEach((ach) => {
      if (ach.rewardCoins > 0) {
        updatedChar = adjustCharacterCoins(updatedChar!, ach.rewardCoins);
        coinTransactions = appendCoinTransaction(coinTransactions, {
          type: 'earn',
          amount: ach.rewardCoins,
          balanceAfter: updatedChar.coins,
          source: `Achievement: ${ach.name}`,
          referenceId: ach.id
        });
      }

      if (ach.rewardTitle) {
        titleSet.add(ach.rewardTitle);
      }

      if (ach.rewardXp && ach.rewardXp > 0 && updatedChar) {
        updatedChar.xp += ach.rewardXp;
        let needed = calculateXpNeeded(updatedChar.level);
        while (updatedChar.xp >= needed) {
          updatedChar.xp -= needed;
          updatedChar.level += 1;
          updatedChar.rank = getRankFromLevel(updatedChar.level);
          updatedChar.maxHp = 100 + (updatedChar.level - 1) * 15;
          updatedChar.maxEnergy = 50 + (updatedChar.level - 1) * 5;
          updatedChar.hp = updatedChar.maxHp;
          updatedChar.energy = updatedChar.maxEnergy;
          needed = calculateXpNeeded(updatedChar.level);
        }
        updatedChar.xpNeeded = calculateXpNeeded(updatedChar.level);
      }
    });

    if (updatedChar) {
      updatedChar.titles = Array.from(titleSet);
    }
  }

  return {
    unlockedList,
    newState: {
      ...state,
      achievements: updatedAchievements,
      character: updatedChar,
      coinTransactions
    }
  };
}

// Add XP to Character and specific Stats
export function addXp(
  state: AppState,
  amount: number,
  category: keyof Character['stats'] | 'General',
  xpEventMeta?: AttributeXpEventMeta
): { leveledUp: boolean; statLeveledUp: string | null; newState: AppState } {
  if (!state.character) return { leveledUp: false, statLeveledUp: null, newState: state };

  let leveledUp = false;
  let statLeveledUp: string | null = null;
  const oldLevel = state.character.level || 1;
  let updatedChar: Character = {
    ...state.character,
    stats: { ...state.character.stats }
  };

  let coinTransactions = state.coinTransactions;
  let attributeXpLog: AttributeXpEvent[] = Array.isArray(state.attributeXpLog)
    ? [...state.attributeXpLog]
    : [];

  // 1. Add XP to Heatmap (never allow negative daily XP; delete zeroed date key on undo)
  const today = xpEventMeta?.date || getTodayDateString();
  const updatedXpHistory = { ...state.xpHistory };
  const nextDailyXp = Math.max(0, (updatedXpHistory[today] || 0) + amount);
  if (nextDailyXp > 0) {
    updatedXpHistory[today] = nextDailyXp;
  } else {
    delete updatedXpHistory[today];
  }

  // 2. Add XP to specific stat (if not General)
  // Rebalanced: stat level-ups award modest coins without injecting cascade character XP.
  if (category !== 'General' && updatedChar.stats[category]) {
    const stat = { ...updatedChar.stats[category] };
    stat.xp += amount;

    let neededForStat = calculateStatXpNeeded(stat.level);
    while (stat.xp >= neededForStat) {
      stat.xp -= neededForStat;
      stat.level += 1;
      statLeveledUp = category;
      neededForStat = calculateStatXpNeeded(stat.level);

      updatedChar = adjustCharacterCoins(updatedChar, STAT_LEVEL_UP_COIN_BONUS);
      coinTransactions = appendCoinTransaction(coinTransactions, {
        type: 'earn',
        amount: STAT_LEVEL_UP_COIN_BONUS,
        balanceAfter: updatedChar.coins,
        source: `Attribute Level Up: ${category} Lv.${stat.level}`
      });
    }

    // Safe downward borrow if reversing XP
    while (stat.xp < 0 && stat.level > 1) {
      stat.level -= 1;
      neededForStat = calculateStatXpNeeded(stat.level);
      stat.xp += neededForStat;
    }
    if (stat.xp < 0) stat.xp = 0;
    stat.xpNeeded = calculateStatXpNeeded(stat.level);
    updatedChar.stats[category] = stat;

    // Record or reverse real attribute XP event
    if (amount > 0) {
      const eventRecord: AttributeXpEvent = {
        id: `axp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        date: today,
        stat: category,
        xp: Math.round(amount),
        sourceType: xpEventMeta?.sourceType || 'other',
        label: xpEventMeta?.label || `${category} progression`,
        ...(xpEventMeta?.referenceId ? { referenceId: xpEventMeta.referenceId } : {})
      };
      attributeXpLog = [eventRecord, ...attributeXpLog].slice(0, 250);
    } else if (amount < 0 && xpEventMeta?.referenceId) {
      attributeXpLog = attributeXpLog.filter(
        (ev) => !(ev.referenceId === xpEventMeta.referenceId && ev.stat === category)
      );
    }
  }

  // 3. Add XP to character (Hardcore Escalating Curve)
  updatedChar.xp += amount;
  let neededForChar = calculateXpNeeded(updatedChar.level);
  while (updatedChar.xp >= neededForChar) {
    updatedChar.xp -= neededForChar;
    updatedChar.level += 1;
    leveledUp = true;
    updatedChar.rank = getRankFromLevel(updatedChar.level);
    updatedChar.maxHp = 100 + (updatedChar.level - 1) * 15;
    updatedChar.maxEnergy = 50 + (updatedChar.level - 1) * 5;
    updatedChar.hp = updatedChar.maxHp; // Refill HP on level up
    updatedChar.energy = updatedChar.maxEnergy; // Refill energy on level up

    const levelBonus = getLevelUpCoinBonus(updatedChar.level);
    updatedChar = adjustCharacterCoins(updatedChar, levelBonus);
    coinTransactions = appendCoinTransaction(coinTransactions, {
      type: 'earn',
      amount: levelBonus,
      balanceAfter: updatedChar.coins,
      source: `Level ${updatedChar.level} Progression Reserve`,
      referenceId: `level_${updatedChar.level}`
    });

    neededForChar = calculateXpNeeded(updatedChar.level);
  }

  while (updatedChar.xp < 0 && updatedChar.level > 1) {
    updatedChar.level -= 1;
    neededForChar = calculateXpNeeded(updatedChar.level);
    updatedChar.xp += neededForChar;
    updatedChar.rank = getRankFromLevel(updatedChar.level);
    updatedChar.maxHp = 100 + (updatedChar.level - 1) * 15;
    updatedChar.maxEnergy = 50 + (updatedChar.level - 1) * 5;
    updatedChar.hp = Math.min(updatedChar.hp, updatedChar.maxHp);
    updatedChar.energy = Math.min(updatedChar.energy, updatedChar.maxEnergy);
  }
  if (updatedChar.xp < 0) updatedChar.xp = 0;
  updatedChar.xpNeeded = calculateXpNeeded(updatedChar.level);

  // Create temporary state to check achievement updates
  const intermediateState: AppState = {
    ...state,
    character: updatedChar,
    xpHistory: updatedXpHistory,
    coinTransactions,
    attributeXpLog
  };

  const { unlockedList, newState: achievementState } = updateAchievements(
    intermediateState,
    xpEventMeta?.label
  );

  let finalState = achievementState;

  // Automatically log every level-up milestone into My Journey progression history
  if (leveledUp && finalState.character && finalState.character.level > oldLevel) {
    const newLevel = finalState.character.level;
    const baseJourney = normalizePersonalJourney(finalState.personalJourney, finalState);
    const existingHistory = Array.isArray(baseJourney.levelHistory) ? baseJourney.levelHistory : [];
    const newlyUnlockedNames = unlockedList.map((a) => a.name);
    const newRecords = createLevelUpHistoryRecords(oldLevel, newLevel, today, newlyUnlockedNames);

    // Avoid duplicate entries for the same level if somehow already logged on the exact same date
    const existingKeys = new Set(existingHistory.map((h) => `${h.levelReached}_${h.date}`));
    const filteredNew = newRecords.filter((r) => !existingKeys.has(`${r.levelReached}_${r.date}`));

    if (filteredNew.length > 0) {
      finalState = {
        ...finalState,
        personalJourney: {
          ...baseJourney,
          levelHistory: [...filteredNew.reverse(), ...existingHistory]
        }
      };
    }
  }

  return {
    leveledUp,
    statLeveledUp,
    newState: finalState
  };
}

// Complete Daily Quest
export function toggleQuestCompletion(
  state: AppState,
  questId: string
): { completed: boolean; rewards: { xp: number; coins: number; item?: InventoryItem } | null; newState: AppState } {
  let rewardApplied: { xp: number; coins: number; item?: InventoryItem } | null = null;
  let leveledUpFlag = false;
  let statLeveledUpFlag: string | null = null;

  const targetQuest = state.quests.find(q => q.id === questId);
  if (!targetQuest) {
    return { completed: false, rewards: null, newState: state };
  }
  if (!targetQuest.completed && !isQuestEligibleForActiveDisplay(targetQuest, state.character?.goals)) {
    return { completed: false, rewards: null, newState: state };
  }

  const updatedQuests = state.quests.map(q => {
    if (q.id === questId) {
      const newStatus = !q.completed;
      if (newStatus) {
        rewardApplied = {
          xp: q.xpReward,
          coins: q.coinReward
        };
      } else {
        // Reverse rewards
        rewardApplied = {
          xp: -q.xpReward,
          coins: -q.coinReward
        };
      }
      return { ...q, completed: newStatus, status: newStatus ? ('completed' as const) : ('active' as const) };
    }
    return q;
  });

  let nextState = { ...state, quests: updatedQuests };

  const parsedQuestTitle = parseQuestDisplay(targetQuest, 0).title || targetQuest.text;

  if (rewardApplied && state.character) {
    // Apply rewards using mission-integrated XP allocator
    const activeQuest = updatedQuests.find(q => q.id === questId);
    const missionId = activeQuest?.missionId || getMissionIdFromCategory(activeQuest?.category);

    const oldLevel = state.character?.level || 1;
    nextState = addMissionAndCharXp(
      nextState,
      missionId,
      rewardApplied.xp,
      activeQuest?.category || 'General',
      {
        sourceType: 'quest',
        label: parsedQuestTitle,
        referenceId: questId,
        date: activeQuest?.date || getTodayDateString()
      }
    );
    const newLevel = nextState.character?.level || 1;
    leveledUpFlag = newLevel > oldLevel;

    // Apply coins & record validated ledger transaction (reversal subtracts lifetimeCoinsEarned cleanly)
    if (nextState.character && rewardApplied.coins !== 0) {
      const updatedChar = adjustCharacterCoins(
        nextState.character,
        rewardApplied.coins,
        rewardApplied.coins < 0
      );
      nextState.character = updatedChar;
      nextState.coinTransactions = appendCoinTransaction(nextState.coinTransactions, {
        type: rewardApplied.coins > 0 ? 'earn' : 'reversal',
        amount: Math.abs(rewardApplied.coins),
        balanceAfter: updatedChar.coins,
        source: rewardApplied.coins > 0 ? `Mission Completed: ${activeQuest?.category || 'General'}` : 'Mission Reversal',
        referenceId: questId
      });
    }

    // Play quest completion cue immediately; CinematicTakeover plays the synchronized levelUp cue on reveal
    if (rewardApplied.xp > 0) {
      playSound(leveledUpFlag ? 'missionComplete' : 'reward', state.settings.soundEnabled);
    }
  }

  // Handle worship streaks & completed acts updates
  const activeQuest = updatedQuests.find(q => q.id === questId);
  if (activeQuest && nextState.questPlanner) {
    const updatedPlanner = { ...nextState.questPlanner };
    updatedPlanner.worshipStreaks = { ...updatedPlanner.worshipStreaks };
    updatedPlanner.completedActsToday = [...(updatedPlanner.completedActsToday || [])];

    if (activeQuest.completed) {
      if (activeQuest.id.includes('salah')) {
        updatedPlanner.worshipStreaks['Salah'] = (updatedPlanner.worshipStreaks['Salah'] || 0) + 1;
        if (!updatedPlanner.completedActsToday.includes('Salah')) {
          updatedPlanner.completedActsToday.push('Salah');
        }
      } else if (activeQuest.id.includes('quran')) {
        updatedPlanner.worshipStreaks['Quran'] = (updatedPlanner.worshipStreaks['Quran'] || 0) + 1;
        if (!updatedPlanner.completedActsToday.includes('Quran')) {
          updatedPlanner.completedActsToday.push('Quran');
        }
      } else if (activeQuest.id.includes('adhkar')) {
        updatedPlanner.worshipStreaks['Adhkar'] = (updatedPlanner.worshipStreaks['Adhkar'] || 0) + 1;
        if (!updatedPlanner.completedActsToday.includes('Adhkar')) {
          updatedPlanner.completedActsToday.push('Adhkar');
        }
      }
    } else {
      // Uncompleted
      if (activeQuest.id.includes('salah')) {
        updatedPlanner.worshipStreaks['Salah'] = Math.max(0, (updatedPlanner.worshipStreaks['Salah'] || 1) - 1);
        updatedPlanner.completedActsToday = updatedPlanner.completedActsToday.filter(act => act !== 'Salah');
      } else if (activeQuest.id.includes('quran')) {
        updatedPlanner.worshipStreaks['Quran'] = Math.max(0, (updatedPlanner.worshipStreaks['Quran'] || 1) - 1);
        updatedPlanner.completedActsToday = updatedPlanner.completedActsToday.filter(act => act !== 'Quran');
      } else if (activeQuest.id.includes('adhkar')) {
        updatedPlanner.worshipStreaks['Adhkar'] = Math.max(0, (updatedPlanner.worshipStreaks['Adhkar'] || 1) - 1);
        updatedPlanner.completedActsToday = updatedPlanner.completedActsToday.filter(act => act !== 'Adhkar');
      }
    }
    nextState.questPlanner = updatedPlanner;
  }

  // Re-evaluate streak on completion change (ignore withdrawn/cancelled missions)
  const today = getTodayDateString();
  const allTodayQuests = nextState.quests.filter(
    q => q.date === today && (q.completed || isQuestEligibleForActiveDisplay(q, nextState.character?.goals, today))
  );
  const completedToday = allTodayQuests.filter(q => q.completed);
  
  const updatedStreak = { ...state.streak };
  if (allTodayQuests.length > 0 && completedToday.length === allTodayQuests.length) {
    // If all completed, daily streak rises
    if (updatedStreak.lastActiveDate !== today) {
      updatedStreak.currentStreak += 1;
      updatedStreak.longestStreak = Math.max(updatedStreak.longestStreak, updatedStreak.currentStreak);
      updatedStreak.lastActiveDate = today;
    }
  }

  nextState.streak = updatedStreak;

  // Final achievements check
  const finalRes = updateAchievements(
    nextState,
    activeQuest?.completed ? `Completed quest: ${parsedQuestTitle}` : undefined
  );

  return {
    completed: updatedQuests.find(q => q.id === questId)?.completed || false,
    rewards: rewardApplied,
    newState: finalRes.newState
  };
}

export const QUEST_UNDO_WINDOW_MS = 10_000;

export interface QuestCompletionReceipt {
  txId: string;
  questId: string;
  questTitle: string;
  category: Quest['category'];
  xpAwarded: number;
  coinsAwarded: number;
  completedAt: number;
  expiresAt: number;
  triggeredLevelUp: boolean;
  beforeSnapshot: {
    character: Character;
    missions: Mission[];
    xpHistory: Record<string, number>;
    streak: AppState['streak'];
    questPlanner: QuestPlanner | undefined;
    achievements: Achievement[];
    personalJourney?: PersonalJourneyData;
    coinTransactions?: CoinTransactionRecord[];
    attributeXpLog?: AttributeXpEvent[];
    legacyTree?: LegacyTreeData;
    systemFragments?: SystemFragment[];
  };
  afterFingerprint: {
    coins: number;
    level: number;
    xp: number;
    unlockedAchievementIds: string[];
    crateClaimsCount: number;
    crateHistoryCount: number;
  };
}

export interface QuestCompletionTransactionResult {
  success: boolean;
  alreadyCompleted?: boolean;
  error?: string;
  receipt?: QuestCompletionReceipt;
  leveledUp?: boolean;
  allDailyComplete?: boolean;
  newState: AppState;
}

export interface QuestUndoTransactionResult {
  success: boolean;
  reason?: 'expired' | 'already_reverted' | 'dependent_event' | 'insufficient_balance' | 'not_found';
  error?: string;
  revertedExactSnapshot?: boolean;
  newState: AppState;
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * Atomic, idempotent quest completion transaction.
 * Guarantees an already-completed quest cannot be re-completed or award duplicate XP/coins,
 * and captures a complete pre-completion snapshot for exact transactional undo protection.
 */
export function completeQuestTransaction(
  state: AppState,
  questId: string,
  now: number = Date.now()
): QuestCompletionTransactionResult {
  if (!state.character) {
    return { success: false, error: 'Profile not initialized.', newState: state };
  }

  const targetQuest = state.quests.find(q => q.id === questId);
  if (!targetQuest) {
    return { success: false, error: 'Mission not found.', newState: state };
  }

  if (targetQuest.completed) {
    return {
      success: false,
      alreadyCompleted: true,
      error: 'Mission is already completed.',
      newState: state
    };
  }

  if (targetQuest.status === 'cancelled' || !isQuestEligibleForActiveDisplay(targetQuest, state.character?.goals)) {
    return {
      success: false,
      error: 'This mission is no longer active because its linked goal is inactive or removed.',
      newState: state
    };
  }

  const beforeWithMissions = ensureMissionsExist(state);
  const beforeSnapshot: QuestCompletionReceipt['beforeSnapshot'] = {
    character: deepClone(beforeWithMissions.character!),
    missions: deepClone(beforeWithMissions.missions || []),
    xpHistory: deepClone(beforeWithMissions.xpHistory || {}),
    streak: deepClone(beforeWithMissions.streak),
    questPlanner: beforeWithMissions.questPlanner ? deepClone(beforeWithMissions.questPlanner) : undefined,
    achievements: deepClone(beforeWithMissions.achievements || []),
    personalJourney: beforeWithMissions.personalJourney ? deepClone(beforeWithMissions.personalJourney) : undefined,
    coinTransactions: deepClone(beforeWithMissions.coinTransactions || []),
    attributeXpLog: deepClone(beforeWithMissions.attributeXpLog || []),
    legacyTree: beforeWithMissions.legacyTree ? deepClone(beforeWithMissions.legacyTree) : undefined,
    systemFragments: deepClone(normalizeSystemFragments(beforeWithMissions.systemFragments))
  };

  const today = getTodayDateString();
  const todayBefore = beforeWithMissions.quests.filter(
    q => q.date === today && (q.completed || isQuestEligibleForActiveDisplay(q, beforeWithMissions.character?.goals, today))
  );
  const wasAllComplete = todayBefore.length > 0 && todayBefore.every(q => q.completed);

  const res = toggleQuestCompletion(beforeWithMissions, questId);
  const evaluatedTreeRes = evaluateLegacyTree(res.newState);
  const nextState: AppState = {
    ...res.newState,
    legacyTree: evaluatedTreeRes.updatedTree
  };
  const completedNow = nextState.quests.find(q => q.id === questId)?.completed === true;

  if (!completedNow || !nextState.character) {
    return { success: false, error: 'Failed to record mission completion.', newState: state };
  }

  const oldLevel = beforeSnapshot.character.level || 1;
  const newLevel = nextState.character.level || 1;
  const leveledUp = newLevel > oldLevel;

  const todayAfter = nextState.quests.filter(
    q => q.date === today && (q.completed || isQuestEligibleForActiveDisplay(q, nextState.character?.goals, today))
  );
  const isNowAllComplete = todayAfter.length > 0 && todayAfter.every(q => q.completed);

  const receipt: QuestCompletionReceipt = {
    txId: `qtx_${now}_${Math.random().toString(36).slice(2, 8)}`,
    questId: targetQuest.id,
    questTitle: targetQuest.text,
    category: targetQuest.category,
    xpAwarded: targetQuest.xpReward,
    coinsAwarded: targetQuest.coinReward,
    completedAt: now,
    expiresAt: now + QUEST_UNDO_WINDOW_MS,
    triggeredLevelUp: leveledUp,
    beforeSnapshot,
    afterFingerprint: {
      coins: nextState.character.coins,
      level: nextState.character.level,
      xp: nextState.character.xp,
      unlockedAchievementIds: (nextState.achievements || []).filter(a => a.unlocked).map(a => a.id),
      crateClaimsCount: (nextState.crateClaims || []).length,
      crateHistoryCount: (nextState.crateHistory || []).length
    }
  };

  return {
    success: true,
    receipt,
    leveledUp,
    allDailyComplete: !wasAllComplete && isNowAllComplete,
    newState: nextState
  };
}

/**
 * Atomic, idempotent quest completion reversal.
 * - Restores exact pre-completion snapshot when no intervening progression events occurred.
 * - Blocks duplicate reversals and expired undo attempts.
 * - Refuses unsafe partial rollbacks when dependent rewards/purchases/level-ups occurred afterward.
 */
export function undoQuestCompletionTransaction(
  state: AppState,
  receipt: QuestCompletionReceipt,
  now: number = Date.now()
): QuestUndoTransactionResult {
  if (!state.character) {
    return { success: false, reason: 'not_found', error: 'Profile not initialized.', newState: state };
  }

  if (now > receipt.expiresAt) {
    return {
      success: false,
      reason: 'expired',
      error: 'Undo window has expired.',
      newState: state
    };
  }

  const targetQuest = state.quests.find(q => q.id === receipt.questId);
  if (!targetQuest) {
    return {
      success: false,
      reason: 'not_found',
      error: 'Mission no longer exists.',
      newState: state
    };
  }

  if (!targetQuest.completed) {
    return {
      success: false,
      reason: 'already_reverted',
      error: 'Mission completion was already reversed.',
      newState: state
    };
  }

  const currentUnlockedIds = (state.achievements || []).filter(a => a.unlocked).map(a => a.id);
  const sameAchievements =
    currentUnlockedIds.length === receipt.afterFingerprint.unlockedAchievementIds.length &&
    currentUnlockedIds.every((id, idx) => id === receipt.afterFingerprint.unlockedAchievementIds[idx]);

  const noInterveningProgression =
    state.character.coins === receipt.afterFingerprint.coins &&
    state.character.level === receipt.afterFingerprint.level &&
    state.character.xp === receipt.afterFingerprint.xp &&
    sameAchievements &&
    (state.crateClaims || []).length === receipt.afterFingerprint.crateClaimsCount &&
    (state.crateHistory || []).length === receipt.afterFingerprint.crateHistoryCount;

  // Case A: Exact atomic rollback (zero drift across XP, coins, level-up bonuses, stats, streaks, achievements, and Legacy Tree)
  if (noInterveningProgression) {
    const restoredQuests = state.quests.map(q =>
      q.id === receipt.questId ? { ...q, completed: false, status: 'active' as const } : q
    );
    const restoredBase: AppState = {
      ...state,
      quests: restoredQuests,
      character: deepClone(receipt.beforeSnapshot.character),
      missions: deepClone(receipt.beforeSnapshot.missions),
      xpHistory: deepClone(receipt.beforeSnapshot.xpHistory),
      streak: deepClone(receipt.beforeSnapshot.streak),
      questPlanner: receipt.beforeSnapshot.questPlanner
        ? deepClone(receipt.beforeSnapshot.questPlanner)
        : state.questPlanner,
      achievements: deepClone(receipt.beforeSnapshot.achievements),
      personalJourney: receipt.beforeSnapshot.personalJourney
        ? deepClone(receipt.beforeSnapshot.personalJourney)
        : undefined,
      coinTransactions: deepClone(receipt.beforeSnapshot.coinTransactions || []),
      attributeXpLog: deepClone(receipt.beforeSnapshot.attributeXpLog || []),
      legacyTree: receipt.beforeSnapshot.legacyTree
        ? deepClone(receipt.beforeSnapshot.legacyTree)
        : state.legacyTree,
      systemFragments: receipt.beforeSnapshot.systemFragments
        ? deepClone(receipt.beforeSnapshot.systemFragments)
        : state.systemFragments
    };
    const recalculatedTree = evaluateLegacyTree(restoredBase).updatedTree;
    return {
      success: true,
      revertedExactSnapshot: true,
      newState: {
        ...restoredBase,
        legacyTree: recalculatedTree
      }
    };
  }

  // Case B: Intervening event occurred — guard against dependent events and negative balances
  if (
    (state.crateClaims || []).length > receipt.afterFingerprint.crateClaimsCount ||
    (state.crateHistory || []).length > receipt.afterFingerprint.crateHistoryCount
  ) {
    return {
      success: false,
      reason: 'dependent_event',
      error: 'Cannot undo because a supply cache or milestone reward was claimed after this completion.',
      newState: state
    };
  }

  if (state.character.coins < receipt.coinsAwarded) {
    return {
      success: false,
      reason: 'insufficient_balance',
      error: 'Cannot undo because credits awarded by this mission were already spent.',
      newState: state
    };
  }

  const beforeUnlockedCount = receipt.beforeSnapshot.achievements.filter(a => a.unlocked).length;
  const triggeredAchievement = receipt.afterFingerprint.unlockedAchievementIds.length > beforeUnlockedCount;
  if (receipt.triggeredLevelUp || triggeredAchievement) {
    return {
      success: false,
      reason: 'dependent_event',
      error: 'Cannot safely undo after subsequent activity because this mission triggered a level-up or milestone reward.',
      newState: state
    };
  }

  // Safe non-conflicting reversal (e.g., user completed a second independent quest while still holding sufficient credits/XP)
  const reversal = toggleQuestCompletion(state, receipt.questId);
  const recalculatedTree = evaluateLegacyTree(reversal.newState).updatedTree;
  const reversedFragments = receipt.beforeSnapshot.systemFragments
    ? evaluateSystemFragments({
        ...reversal.newState,
        legacyTree: recalculatedTree,
        systemFragments: deepClone(receipt.beforeSnapshot.systemFragments)
      }).updatedFragments
    : reversal.newState.systemFragments;
  return {
    success: true,
    revertedExactSnapshot: false,
    newState: {
      ...reversal.newState,
      legacyTree: recalculatedTree,
      systemFragments: reversedFragments
    }
  };
}

export interface CrateOpenLoot {
  crateId: SupplyCrateId;
  crateName: string;
  coins: number;
  xp: number;
  rewardItem?: string;
  rewardDescription?: string;
  rewardCategory: 'Coins' | 'Recovery Supply' | 'Identity Frame' | 'Exclusive Title';
  rarity: SupplyCrateRarity;
  rewardRarity: SupplyCrateRarity;
  frameId?: string;
  title?: string;
  fragment?: SystemFragment;
  record: CrateOpeningRecord;
}

export interface CrateOpenResult {
  success: boolean;
  loot: CrateOpenLoot | null;
  error?: string;
  newState: AppState;
}

// Open supply cache container with truthful, zero-duplicate rewards and persisted history
export function openChest(
  state: AppState,
  chestId: string
): CrateOpenResult {
  if (!state.character) {
    return {
      success: false,
      loot: null,
      error: 'Operative profile not initialized.',
      newState: state
    };
  }

  const itemIndex = state.inventory.findIndex(
    (item) => (item.id === chestId || item.type === chestId) && item.quantity > 0
  );
  if (itemIndex === -1) {
    return {
      success: false,
      loot: null,
      error: 'You do not own an available supply cache of this tier.',
      newState: state
    };
  }

  const targetItem = state.inventory[itemIndex];
  const resolvedCrateId = (
    targetItem.id === 'crate_common' ||
    targetItem.id === 'chest_rare' ||
    targetItem.id === 'chest_epic' ||
    targetItem.id === 'chest_legendary'
      ? targetItem.id
      : targetItem.type
  ) as SupplyCrateId;

  const crateDef = getCrateDefinition(resolvedCrateId);
  if (!crateDef) {
    return {
      success: false,
      loot: null,
      error: 'Selected container is not a valid supply cache.',
      newState: state
    };
  }

  const updatedInventory = state.inventory.map((item, idx) =>
    idx === itemIndex ? { ...item, quantity: Math.max(0, item.quantity - 1) } : { ...item }
  );

  const grantInventorySupply = (supplyId: 'potion_hp' | 'energy_drink') => {
    const idx = updatedInventory.findIndex((i) => i.id === supplyId);
    if (idx !== -1) {
      updatedInventory[idx] = {
        ...updatedInventory[idx],
        quantity: Math.max(0, updatedInventory[idx].quantity) + 1
      };
    } else if (supplyId === 'potion_hp') {
      updatedInventory.push({
        id: 'potion_hp',
        name: 'Elixir of Life',
        type: 'potion',
        description: 'Restores 50 HP. Essential for recovering from fatigue.',
        quantity: 1,
        rarity: 'common',
        icon: 'HeartPulse',
        effectValue: 50
      });
    } else {
      updatedInventory.push({
        id: 'energy_drink',
        name: 'Elixir of Mana',
        type: 'energy',
        description: 'Restores 30 Energy. Replenish your focus capacity.',
        quantity: 1,
        rarity: 'common',
        icon: 'Sparkles',
        effectValue: 30
      });
    }
  };

  let coinsEarned = 0;
  let xpEarned = 0;
  let rewardItem = '';
  let rewardDescription = '';
  let rewardCategory: CrateOpenLoot['rewardCategory'] = 'Coins';
  const rarity: SupplyCrateRarity = crateDef.rarity;
  let rewardRarity: SupplyCrateRarity = crateDef.rarity;
  let droppedFrameId: string | undefined;
  let droppedTitle: string | undefined;

  const ownedFrames = Array.isArray(state.character.unlockedFrames)
    ? state.character.unlockedFrames
    : ['frame_default'];
  const ownedTitles = Array.isArray(state.character.titles)
    ? state.character.titles
    : [];

  if (resolvedCrateId === 'crate_common') {
    coinsEarned = Math.floor(Math.random() * 36) + 25; // 25..60
    xpEarned = Math.floor(Math.random() * 26) + 20; // 20..45
    rewardCategory = 'Recovery Supply';
    rewardRarity = 'common';

    if (Math.random() < 0.55) {
      grantInventorySupply('potion_hp');
      rewardItem = 'Elixir of Life (+1 HP Potion)';
      rewardDescription = 'Added 1 HP Recovery Potion (+50 HP) directly to Field Supplies.';
    } else {
      grantInventorySupply('energy_drink');
      rewardItem = 'Elixir of Mana (+1 Energy Surge)';
      rewardDescription = 'Added 1 Energy Surge (+30 Energy) directly to Field Supplies.';
    }
  } else if (resolvedCrateId === 'chest_rare') {
    coinsEarned = Math.floor(Math.random() * 86) + 75; // 75..160
    xpEarned = Math.floor(Math.random() * 61) + 50; // 50..110

    const rareFramePool = [
      {
        id: 'frame_emerald',
        label: 'Tactical Steel',
        desc: 'Unlocked the Tactical Steel Identity Frame. Ready to equip in Identity Frames.'
      },
      {
        id: 'frame_cyber_blue',
        label: 'Tungsten Sentry',
        desc: 'Unlocked the Tungsten Sentry Identity Frame. Ready to equip in Identity Frames.'
      }
    ].filter((f) => !ownedFrames.includes(f.id));

    if (rareFramePool.length > 0 && Math.random() < 0.45) {
      const picked = rareFramePool[Math.floor(Math.random() * rareFramePool.length)];
      rewardItem = picked.label;
      rewardDescription = picked.desc;
      rewardCategory = 'Identity Frame';
      rewardRarity = 'rare';
      droppedFrameId = picked.id;
    } else if (Math.random() < 0.55) {
      grantInventorySupply('potion_hp');
      rewardItem = 'Elixir of Life (+1 HP Potion)';
      rewardDescription = 'Added 1 HP Recovery Potion (+50 HP) directly to Field Supplies.';
      rewardCategory = 'Recovery Supply';
      rewardRarity = 'common';
    } else {
      coinsEarned += 40;
      rewardItem = 'Tactical Coin Reserve (+40 Bonus Coins)';
      rewardDescription = 'Extra operational coin disbursement added directly to your balance.';
      rewardCategory = 'Coins';
      rewardRarity = 'rare';
    }
  } else if (resolvedCrateId === 'chest_epic') {
    coinsEarned = Math.floor(Math.random() * 201) + 180; // 180..380
    xpEarned = Math.floor(Math.random() * 121) + 100; // 100..220

    const unownedEpicTitles = ['Knight Sentry', 'Dungeon Raider', 'White Flame Lord'].filter(
      (t) => !ownedTitles.includes(t)
    );

    if (!ownedFrames.includes('frame_crimson_knight') && Math.random() < 0.4) {
      rewardItem = 'Crimson Vanguard';
      rewardDescription = 'Unlocked the Crimson Vanguard Epic Identity Frame. Ready to equip immediately.';
      rewardCategory = 'Identity Frame';
      rewardRarity = 'epic';
      droppedFrameId = 'frame_crimson_knight';
    } else if (unownedEpicTitles.length > 0) {
      const pickedTitle = unownedEpicTitles[Math.floor(Math.random() * unownedEpicTitles.length)];
      droppedTitle = pickedTitle;
      rewardItem = pickedTitle;
      rewardDescription = `Unlocked permanent operative title "${pickedTitle}" in Supplies & Titles.`;
      rewardCategory = 'Exclusive Title';
      rewardRarity = 'epic';
    } else {
      coinsEarned += 100;
      rewardItem = 'Command Coin Reserve (+100 Bonus Coins)';
      rewardDescription = 'All Senior Command cosmetics already owned — bonus operational coins granted instead.';
      rewardCategory = 'Coins';
      rewardRarity = 'epic';
    }
  } else if (resolvedCrateId === 'chest_legendary') {
    coinsEarned = Math.floor(Math.random() * 451) + 450; // 450..900
    xpEarned = Math.floor(Math.random() * 231) + 220; // 220..450

    const hasSovereignTitle = ownedTitles.includes('Shadow Monarch Legacy');
    if (!hasSovereignTitle) {
      droppedTitle = 'Shadow Monarch Legacy';
    }

    if (!ownedFrames.includes('frame_legendary')) {
      droppedFrameId = 'frame_legendary';
      rewardItem = droppedTitle ? 'Sovereign Noir + Shadow Monarch Legacy' : 'Sovereign Noir';
      rewardDescription = droppedTitle
        ? 'Unlocked the Sovereign Noir Legendary Identity Frame and permanent Shadow Monarch Legacy title.'
        : 'Unlocked the Sovereign Noir Legendary Identity Frame. Ready to equip immediately.';
      rewardCategory = 'Identity Frame';
      rewardRarity = 'legendary';
    } else if (droppedTitle) {
      coinsEarned += 250;
      rewardItem = 'Shadow Monarch Legacy (+250 Bonus Coins)';
      rewardDescription = 'Unlocked the permanent Shadow Monarch Legacy title plus Sovereign Reserve bonus coins.';
      rewardCategory = 'Exclusive Title';
      rewardRarity = 'legendary';
    } else {
      coinsEarned += 250;
      rewardItem = 'Sovereign Tribute Reserve (+250 Bonus Coins)';
      rewardDescription = 'Sovereign cosmetics already owned — bonus treasury reserve disbursed with zero duplicates.';
      rewardCategory = 'Coins';
      rewardRarity = 'legendary';
    }
  }

  let nextState: AppState = {
    ...state,
    inventory: updatedInventory
  };

  // Apply coins, frames, and titles with strict deduplication
  if (nextState.character) {
    const updatedChar = adjustCharacterCoins(nextState.character, coinsEarned);
    nextState.coinTransactions = appendCoinTransaction(nextState.coinTransactions, {
      type: 'earn',
      amount: coinsEarned,
      balanceAfter: updatedChar.coins,
      source: `Supply Cache: ${crateDef.name}`,
      referenceId: resolvedCrateId
    });

    const frameSet = new Set<string>(['frame_default', ...(updatedChar.unlockedFrames || [])]);
    if (droppedFrameId) {
      frameSet.add(droppedFrameId);
    }
    updatedChar.unlockedFrames = Array.from(frameSet);

    const titleSet = new Set<string>(updatedChar.titles || []);
    if (droppedTitle) {
      titleSet.add(droppedTitle);
    }
    updatedChar.titles = Array.from(titleSet);

    nextState.character = updatedChar;
  }

  // Apply XP
  const xpRes = addXp(nextState, xpEarned, 'General');
  nextState = xpRes.newState;

  // Evaluate fragment discovery immutably (#24 Crate Infiltrator, #57 Monarch's Relic Crate)
  const todayStr = getTodayDateString();
  const baseFragments = normalizeSystemFragments(nextState.systemFragments);

  let discoveredFrag24: SystemFragment | undefined;
  let discoveredFrag57: SystemFragment | undefined;

  const updatedFragments = baseFragments.map((frag) => {
    if (frag.number === 24 && !isFragmentDiscovered(frag)) {
      const unlocked = { ...frag, discoveryDate: todayStr };
      discoveredFrag24 = unlocked;
      return unlocked;
    }
    if (
      frag.number === 57 &&
      !isFragmentDiscovered(frag) &&
      (resolvedCrateId === 'chest_epic' || resolvedCrateId === 'chest_legendary')
    ) {
      const unlocked = { ...frag, discoveryDate: todayStr };
      discoveredFrag57 = unlocked;
      return unlocked;
    }
    return frag;
  });

  nextState.systemFragments = updatedFragments;
  const newlyDiscoveredFragment = discoveredFrag57 || discoveredFrag24;

  const openedAt = new Date().toISOString();
  const historyRecord: CrateOpeningRecord = {
    id: `open_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    crateId: resolvedCrateId,
    crateName: crateDef.name,
    crateRarity: crateDef.rarity,
    openedAt,
    coins: coinsEarned,
    xp: xpEarned,
    rewardItem: rewardItem || undefined,
    rewardRarity,
    frameId: droppedFrameId,
    title: droppedTitle,
    fragmentNumber: newlyDiscoveredFragment?.number,
    fragmentName: newlyDiscoveredFragment?.name
  };

  const prevHistory = Array.isArray(nextState.crateHistory) ? nextState.crateHistory : [];
  nextState.crateHistory = [historyRecord, ...prevHistory].slice(0, 100);

  return {
    success: true,
    loot: {
      crateId: resolvedCrateId,
      crateName: crateDef.name,
      coins: coinsEarned,
      xp: xpEarned,
      rewardItem: rewardItem || undefined,
      rewardDescription,
      rewardCategory,
      rarity,
      rewardRarity,
      frameId: droppedFrameId,
      title: droppedTitle,
      fragment: newlyDiscoveredFragment,
      record: historyRecord
    },
    newState: nextState
  };
}

// Use Potion or Energy Item
export function consumeItem(
  state: AppState,
  itemId: string
): { success: boolean; recoveredValue: number; newState: AppState } {
  if (!state.character) return { success: false, recoveredValue: 0, newState: state };

  const itemIndex = state.inventory.findIndex(item => item.id === itemId && item.quantity > 0);
  if (itemIndex === -1) return { success: false, recoveredValue: 0, newState: state };

  const item = state.inventory[itemIndex];
  const updatedChar = { ...state.character };
  let valueRecovered = item.effectValue || 0;

  if (item.type === 'potion') {
    if (updatedChar.hp >= updatedChar.maxHp) return { success: false, recoveredValue: 0, newState: state };
    updatedChar.hp = Math.min(updatedChar.maxHp, updatedChar.hp + valueRecovered);
  } else if (item.type === 'energy') {
    if (updatedChar.energy >= updatedChar.maxEnergy) return { success: false, recoveredValue: 0, newState: state };
    updatedChar.energy = Math.min(updatedChar.maxEnergy, updatedChar.energy + valueRecovered);
  } else {
    return { success: false, recoveredValue: 0, newState: state }; // not a consumable
  }

  const updatedInventory = [...state.inventory];
  updatedInventory[itemIndex] = {
    ...item,
    quantity: item.quantity - 1
  };

  playSound('heal', state.settings.soundEnabled);

  const nextState = {
    ...state,
    character: updatedChar,
    inventory: updatedInventory
  };

  return {
    success: true,
    recoveredValue: valueRecovered,
    newState: nextState
  };
}

// Generate weekly boss and manage task updates
export function updateBossTaskProgress(
  state: AppState,
  taskId: string,
  amount: number
): { completedNow: boolean; newState: AppState } {
  if (!state.bossBattle || !state.bossBattle.active) return { completedNow: false, newState: state };

  let completedNow = false;
  const updatedTasks = state.bossBattle.tasks.map(t => {
    if (t.id === taskId) {
      const prevCompleted = t.completed;
      const nextCurrent = Math.min(t.target, t.current + amount);
      const nowCompleted = nextCurrent >= t.target;
      if (nowCompleted && !prevCompleted) {
        completedNow = true;
      }
      return { ...t, current: nextCurrent, completed: nowCompleted };
    }
    return t;
  });

  const allCompleted = updatedTasks.every(t => t.completed);
  let updatedBoss = {
    ...state.bossBattle,
    tasks: updatedTasks,
    hp: state.bossBattle.maxHp - updatedTasks.filter(t => t.completed).length,
    completed: allCompleted
  };

  let nextState = {
    ...state,
    bossBattle: updatedBoss
  };

  if (allCompleted && !state.bossBattle.completed && state.character) {
    // Reward for defeating boss
    playSound('bossDefeated', state.settings.soundEnabled);
    
    // Add title and coins
    let updatedChar = adjustCharacterCoins(nextState.character!, updatedBoss.rewardCoins);
    if (!updatedChar.titles.includes(updatedBoss.rewardTitle)) {
      updatedChar = {
        ...updatedChar,
        titles: [...updatedChar.titles, updatedBoss.rewardTitle]
      };
    }
    
    // Add Chest reward to inventory immutably and record boss claimKey to prevent duplicate claiming
    const bossClaimKey = `legendary_boss_${state.bossBattle.weekStartDate || getTodayDateString().slice(0, 7)}`;
    const existingClaims = Array.isArray(nextState.crateClaims) ? nextState.crateClaims : [];
    const alreadyClaimedBoss = existingClaims.some((c) => c.claimKey === bossClaimKey);

    const updatedInventory = nextState.inventory.map((item) =>
      item.id === 'chest_legendary' && !alreadyClaimedBoss
        ? { ...item, quantity: item.quantity + 1 }
        : item
    );

    const nextClaims = alreadyClaimedBoss
      ? existingClaims
      : [
          ...existingClaims,
          {
            claimKey: bossClaimKey,
            crateId: 'chest_legendary' as SupplyCrateId,
            sourceLabel: 'Weekly Boss Defeat',
            claimedAt: new Date().toISOString()
          }
        ];

    nextState = {
      ...nextState,
      character: updatedChar,
      inventory: updatedInventory,
      crateClaims: nextClaims
    };

    // Apply XP reward
    const xpRes = addXp(nextState, updatedBoss.rewardXp, 'General', {
      sourceType: 'boss',
      label: `Defeated Boss: ${updatedBoss.name}`
    });
    nextState = xpRes.newState;
  }

  const finalRes = updateAchievements(
    nextState,
    allCompleted ? `Defeated Boss: ${updatedBoss.name}` : undefined
  );
  return {
    completedNow,
    newState: finalRes.newState
  };
}

// Helper to compile a daily archive of progress before day-end rollover
export function archiveDay(state: AppState, dateStr: string): DailyLifeArchive {
  const completedQuests = (state.quests || [])
    .filter(q => q.date === dateStr && q.completed)
    .map(q => ({
      id: q.id,
      text: q.text,
      category: q.category,
      difficulty: q.difficulty,
      xpReward: q.xpReward,
      coinReward: q.coinReward,
      ...(q.goalId ? { goalId: q.goalId } : {}),
      ...(q.goalTitleSnapshot ? { goalTitleSnapshot: q.goalTitleSnapshot } : {}),
      ...(q.goalCategorySnapshot ? { goalCategorySnapshot: q.goalCategorySnapshot } : {})
    }));

  const studyMinutes = (state.learningLogs || [])
    .filter(l => l.date === dateStr)
    .reduce((acc, curr) => acc + curr.durationMinutes, 0);
  const studyHours = Number((studyMinutes / 60).toFixed(2));

  const fitnessLog = (state.fitnessLogs || []).find(l => l.date === dateStr);
  const workout = fitnessLog
    ? {
        pushups: fitnessLog.pushups || 0,
        pullups: fitnessLog.pullups || 0,
        squats: fitnessLog.squats || 0,
        runKm: fitnessLog.runKm || 0,
        calories: fitnessLog.calories || 0
      }
    : null;

  const faithLog = (state.faithLogs || []).find(l => l.date === dateStr);
  const prayerCompleted = faithLog
    ? {
        fajr: !!faithLog.prayers.fajr,
        dhuhr: !!faithLog.prayers.dhuhr,
        asr: !!faithLog.prayers.asr,
        maghrib: !!faithLog.prayers.maghrib,
        isha: !!faithLog.prayers.isha
      }
    : null;

  const missionProgress = (state.missions || []).map(m => ({
    missionId: m.id,
    name: m.name,
    level: m.level,
    xp: m.xp
  }));

  const xpEarned = state.xpHistory?.[dateStr] || 0;

  const achievementsUnlocked = (state.achievements || [])
    .filter(ach => ach.unlocked && ach.unlockedAt === dateStr)
    .map(ach => ach.name);

  const reflection = state.lifeReflections?.[dateStr] || '';

  return {
    date: dateStr,
    reflection,
    completedQuests,
    studyHours,
    workout,
    prayerCompleted,
    missionProgress,
    xpEarned,
    achievementsUnlocked
  };
}

// Reset daily quests on date change and calculate streak penalties
export function checkInDaily(state: AppState): { streakBroken: boolean; newState: AppState } {
  const today = getTodayDateString();
  const safeStreak = state.streak || {
    currentStreak: 0,
    longestStreak: 0,
    weeklyStreak: 0,
    monthlyStreak: 0
  };
  const safeQuests = Array.isArray(state.quests) ? state.quests : [];
  const lastActive = safeStreak.lastActiveDate;

  if (lastActive === today) {
    // Already checked in today, but let's make sure we filter out past quests and generate today's if missing
    const todayQuests = safeQuests.filter(q => q.date === today);
    if (todayQuests.length > 0) {
      return { 
        streakBroken: false, 
        newState: {
          ...state,
          streak: safeStreak,
          quests: todayQuests
        } 
      };
    } else {
      // No quests for today in the list, regenerate today's daily quests
      const newQuests = generateDailyQuests(state, today);
      return {
        streakBroken: false,
        newState: {
          ...state,
          streak: safeStreak,
          quests: newQuests
        }
      };
    }
  }

  let streakBroken = false;
  const updatedStreak = { ...safeStreak };

  if (lastActive) {
    const lastDate = new Date(lastActive);
    const todayDate = new Date(today);
    const diffTime = Math.abs(todayDate.getTime() - lastDate.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays > 1) {
      // Streak broken!
      updatedStreak.currentStreak = 0;
      streakBroken = true;
      playSound('failure', state.settings?.soundEnabled ?? true);
    }
  }

  // Evaluate previous day's skipped high-priority tasks to trigger anti-procrastination mode
  let missedCount = state.questPlanner?.missedObligatoryCount || 0;
  let procActive = state.questPlanner?.procrastinationModeActive || false;
  let worshipStreaks = state.questPlanner ? { ...state.questPlanner.worshipStreaks } : { Salah: 0, Quran: 0, Adhkar: 0 };
  let completedActsToday = state.questPlanner?.completedActsToday || [];

  if (lastActive) {
    const yesterdayQuests = state.quests.filter(q => q.date === lastActive);
    // Important quests are Obligatory Salah & HSC core study block
    const importantQuests = yesterdayQuests.filter(q => q.id.includes('salah') || q.id.includes('hsc_block'));
    const anyImportantSkipped = importantQuests.length > 0 && importantQuests.some(q => !q.completed);

    if (anyImportantSkipped) {
      missedCount += 1;
      if (missedCount >= 2) {
        procActive = true;
      }
    } else {
      missedCount = 0;
      procActive = false;
    }

    // Reset worship streaks if acts were missed yesterday
    worshipStreaks = { ...worshipStreaks };
    if (!completedActsToday.includes('Salah')) worshipStreaks['Salah'] = 0;
    if (!completedActsToday.includes('Quran')) worshipStreaks['Quran'] = 0;
    if (!completedActsToday.includes('Adhkar')) worshipStreaks['Adhkar'] = 0;
  }

  // Prepare updated planner for today
  let hscCountdown = state.questPlanner?.hscCountdownDays ?? 210;
  if (lastActive && hscCountdown > 0) {
    hscCountdown = Math.max(0, hscCountdown - 1); // countdown ticks down daily
  }

  const updatedPlanner: QuestPlanner = {
    hscCountdownDays: hscCountdown,
    hscWeakerSubjects: state.questPlanner?.hscWeakerSubjects || ['Physics', 'Chemistry', 'Math'],
    gymSchedule: state.questPlanner?.gymSchedule || 'push',
    contentSchedule: state.questPlanner?.contentSchedule || 'scripting',
    availableTimeHours: state.questPlanner?.availableTimeHours || 8,
    energyLevel: state.questPlanner?.energyLevel || 'medium',
    worshipStreaks,
    missedObligatoryCount: missedCount,
    procrastinationModeActive: procActive,
    completedActsToday: [] // reset completed acts for the new day
  };

  // Generate new daily quests for today passing the state with today's planner
  const tempStateForGeneration: AppState = {
    ...state,
    questPlanner: updatedPlanner
  };
  const newQuests = generateDailyQuests(tempStateForGeneration, today);

  // Generate boss battle if Sunday and not active
  const todayObj = new Date();
  let updatedBoss = state.bossBattle;
  if (todayObj.getDay() === 0) { // Sunday
    if (!state.bossBattle || state.bossBattle.weekStartDate !== today) {
      updatedBoss = generateWeeklyBossBattle(today);
    }
  }

  const targetObj = calculateProgressiveStudyGoal(tempStateForGeneration, today);
  let updatedMissions = state.missions;
  if (updatedMissions) {
    updatedMissions = updatedMissions.map(m => {
      if (m.id === 'hsc') {
        const stats = m.stats || {};
        return {
          ...m,
          stats: {
            ...stats,
            dailyGoalHours: targetObj.goalHours
          }
        };
      }
      return m;
    });
  }

  // Generate the archive entry for yesterday
  const updatedArchive = { ...(state.lifeHistoryArchive || {}) };
  if (lastActive && lastActive !== today) {
    updatedArchive[lastActive] = archiveDay(state, lastActive);
  }

  return {
    streakBroken,
    newState: {
      ...state,
      quests: newQuests,
      bossBattle: updatedBoss,
      questPlanner: updatedPlanner,
      streak: {
        ...updatedStreak,
        lastActiveDate: today // Set to today so we are fully checked in
      },
      missions: updatedMissions,
      lifeHistoryArchive: updatedArchive
    }
  };
}

// Log Fitness Action
export function logFitness(state: AppState, log: Omit<FitnessLog, 'date'>): AppState {
  const today = getTodayDateString();
  const newLog: FitnessLog = { ...log, date: today };
  const updatedFitness = [newLog, ...state.fitnessLogs.filter(l => l.date !== today)];

  let nextState = {
    ...state,
    fitnessLogs: updatedFitness
  };

  // Give rebalanced XP proportional to physical effort (capped per daily workout log to prevent farming)
  let earnedXp = 0;
  if (log.pushups > 0) earnedXp += Math.min(25, Math.floor(log.pushups / 10));
  if (log.pullups > 0) earnedXp += Math.min(25, Math.floor(log.pullups / 3) * 2);
  if (log.squats > 0) earnedXp += Math.min(25, Math.floor(log.squats / 10));
  if (log.runKm > 0) earnedXp += Math.min(35, Math.floor(log.runKm * 7));
  earnedXp = Math.min(90, earnedXp);

  // Apply XP to Strength & Agility on both character and fitness mission
  if (earnedXp > 0) {
    nextState = addMissionAndCharXp(nextState, 'fitness', earnedXp, 'Strength', {
      sourceType: 'fitness',
      label: `Fitness workout (${log.pushups || 0} pushups${log.runKm ? `, ${log.runKm}km run` : ''})`,
      referenceId: `fit_${today}`,
      date: today
    });
  }

  if (log.runKm > 0) {
    const agilityXp = Math.min(30, Math.floor(log.runKm * 5));
    if (agilityXp > 0) {
      nextState = addMissionAndCharXp(nextState, 'fitness', agilityXp, 'Agility', {
        sourceType: 'fitness',
        label: `Running session (${log.runKm} km)`,
        referenceId: `fit_${today}`,
        date: today
      });
    }
  }

  // Update fitness mission statistics!
  nextState = updateMissionStats(nextState, 'fitness', (stats) => ({
    ...stats,
    workouts: (stats.workouts || 0) + 1,
    waterLitres: Math.min(stats.waterLitres || 3, (stats.waterLitres || 0) + 1),
    proteinDays: (stats.proteinDays || 0) + (earnedXp > 10 ? 1 : 0)
  }));

  // Update fitness objectives
  nextState = updateMissionObjectiveProgress(nextState, 'fitness', 'fitness_w_gym', 1);
  nextState = updateMissionObjectiveProgress(nextState, 'fitness', 'fitness_w_protein', earnedXp > 10 ? 1 : 0);
  nextState = updateMissionObjectiveProgress(nextState, 'fitness', 'fitness_m_intensity', 1);

  // Update fitness Boss Battle progress
  nextState = updateMissionBossTaskProgress(nextState, 'fitness', 'fitness_b_gym', 1);

  // Check Weekly Boss task updates (task bt_2 is reps, bt_3 is running km)
  if (nextState.bossBattle && nextState.bossBattle.active) {
    const totalReps = log.pushups + log.pullups + log.squats;
    if (totalReps > 0) {
      nextState = updateBossTaskProgress(nextState, 'bt_2', totalReps).newState;
    }
    if (log.runKm > 0) {
      nextState = updateBossTaskProgress(nextState, 'bt_3', log.runKm).newState;
    }
  }

  return updateAchievements(
    nextState,
    `Logged fitness workout (${log.pushups || 0} pushups${log.runKm ? `, ${log.runKm}km run` : ''})`
  ).newState;
}

// Log Learning Action
export function logLearning(state: AppState, log: Omit<LearningLog, 'id' | 'date'>): AppState {
  const today = getTodayDateString();
  const id = `learn_${Date.now()}`;
  const newLog: LearningLog = { ...log, id, date: today };
  const updatedLearning = [newLog, ...state.learningLogs];

  let nextState = {
    ...state,
    learningLogs: updatedLearning
  };

  // Rebalanced Study XP: proportional to real focused duration without instant multi-level exploits.
  // 30m -> ~22 XP, 60m -> ~45 XP, 120m -> ~91 XP, 240m -> ~157 XP (capped at 165 XP per session).
  const durationMin = Math.max(0, Math.min(480, log.durationMinutes || 0));
  let earnedXp = Math.min(140, Math.max(8, Math.round(durationMin * 0.55)));

  // Modest deep-focus continuity bonus
  if (durationMin >= 90) {
    earnedXp += 25;
  } else if (durationMin >= 50) {
    earnedXp += 12;
  } else if (durationMin >= 25) {
    earnedXp += 5;
  }

  const cat: keyof Character['stats'] = 'Intelligence';
  nextState = addMissionAndCharXp(nextState, 'hsc', earnedXp, cat, {
    sourceType: 'learning',
    label: `Study (${durationMin}m): ${log.title || log.type}`,
    referenceId: id,
    date: today
  });

  // Update HSC mission statistics!
  const durationHours = durationMin / 60;
  const isDeep = durationMin >= 50;

  nextState = updateMissionStats(nextState, 'hsc', (stats) => {
    const prevStats = stats || {};
    return {
      ...prevStats,
      studyHours: (prevStats.studyHours || 0) + durationHours,
      focusSessions: (prevStats.focusSessions || 0) + 1,
      deepWorkSessions: (prevStats.deepWorkSessions || 0) + (isDeep ? 1 : 0),
      lifetimeStudyHours: (prevStats.lifetimeStudyHours || 0) + durationHours
    };
  });

  // Update HSC objectives
  nextState = updateMissionObjectiveProgress(nextState, 'hsc', 'hsc_w_hours', durationHours);
  nextState = updateMissionObjectiveProgress(nextState, 'hsc', 'hsc_w_sessions', 1);
  if (isDeep) {
    nextState = updateMissionObjectiveProgress(nextState, 'hsc', 'hsc_w_deep', 1);
  }
  nextState = updateMissionObjectiveProgress(nextState, 'hsc', 'hsc_m_hours', durationHours);
  nextState = updateMissionObjectiveProgress(nextState, 'hsc', 'hsc_m_sessions', 1);

  // Update HSC Boss Battle progress
  nextState = updateMissionBossTaskProgress(nextState, 'hsc', 'hsc_b_study', durationHours);

  // Check Weekly Boss task updates (task bt_5 is reading pages)
  if (log.type === 'book' && nextState.bossBattle && nextState.bossBattle.active) {
    // Assume roughly 1.5 minutes per page
    const pagesRead = Math.round(durationMin / 1.5);
    nextState = updateBossTaskProgress(nextState, 'bt_5', pagesRead).newState;
  }

  return updateAchievements(nextState, `Logged study session: ${log.title || `${durationMin}m`}`).newState;
}

// Log Business Action
export function logBusiness(state: AppState, log: Omit<BusinessLog, 'id' | 'date'>): AppState {
  const today = getTodayDateString();
  const id = `biz_${Date.now()}`;
  const newLog: BusinessLog = { ...log, id, date: today };
  const updatedBusiness = [newLog, ...state.businessLogs];

  let nextState = {
    ...state,
    businessLogs: updatedBusiness
  };

  // Rebalanced & Anti-Exploit: decouple real-world income tracking from ARISE coin minting.
  // Rewards scale fairly with verified deep work hours and completed deliverables, capped per log.
  const safeHours = Math.max(0, Math.min(12, log.deepWorkHours || 0));
  const safeTasks = Math.max(0, Math.min(20, log.completedTasksCount || 0));
  const earnedXp = Math.min(110, Math.floor(safeHours * 18) + Math.floor(safeTasks * 8));
  const earnedCoins = Math.min(55, Math.floor(safeHours * 8) + Math.floor(safeTasks * 4));

  if (earnedXp > 0) {
    nextState = addMissionAndCharXp(nextState, 'creator', earnedXp, 'Business', {
      sourceType: 'business',
      label: `Business deep work: ${log.projectName || `${safeHours}h`}`,
      referenceId: id,
      date: today
    });
  }

  if (nextState.character && earnedCoins > 0) {
    const updatedChar = adjustCharacterCoins(nextState.character, earnedCoins);
    nextState.character = updatedChar;
    nextState.coinTransactions = appendCoinTransaction(nextState.coinTransactions, {
      type: 'earn',
      amount: earnedCoins,
      balanceAfter: updatedChar.coins,
      source: 'Business Deep Work Log',
      referenceId: id
    });
  }

  // Update Creator mission statistics! (Real-world income is still faithfully tracked in stats)
  nextState = updateMissionStats(nextState, 'creator', (stats) => ({
    ...stats,
    videosCreated: (stats.videosCreated || 0) + (log.projectName?.toLowerCase().includes('youtube') && log.completedTasksCount > 0 ? 1 : 0),
    contestsSubmitted: (stats.contestsSubmitted || 0) + (log.projectName?.toLowerCase().includes('contest') ? 1 : 0),
    contestsWon: (stats.contestsWon || 0) + (log.projectName?.toLowerCase().includes('contest win') || log.projectName?.toLowerCase().includes('won') ? 1 : 0),
    incomeEarned: (stats.incomeEarned || 0) + (log.income || log.revenue || 0),
    deepWorkHours: (stats.deepWorkHours || 0) + safeHours,
    // Preserve old stats compatibility
    scriptsWritten: (stats.scriptsWritten || 0) + (log.completedTasksCount > 0 ? 1 : 0),
    videosEdited: (stats.videosEdited || 0) + (safeHours > 1 ? 1 : 0),
    videosPublished: (stats.videosPublished || 0) + (log.income > 0 ? 1 : 0)
  }));

  // Update Creator objectives
  if (log.projectName?.toLowerCase().includes('youtube') && log.completedTasksCount > 0) {
    nextState = updateMissionObjectiveProgress(nextState, 'creator', 'creator_w_video', 1);
    nextState = updateMissionObjectiveProgress(nextState, 'creator', 'creator_m_videos', 1);
  }
  if (log.projectName?.toLowerCase().includes('contest')) {
    nextState = updateMissionObjectiveProgress(nextState, 'creator', 'creator_w_contest', 1);
    nextState = updateMissionObjectiveProgress(nextState, 'creator', 'creator_m_contests', 1);
    // Update creator Boss Battle progress
    nextState = updateMissionBossTaskProgress(nextState, 'creator', 'creator_b_contest', 1);
  }

  // Check Weekly Boss task updates (task bt_4 is deep work hours)
  if (safeHours > 0 && nextState.bossBattle && nextState.bossBattle.active) {
    nextState = updateBossTaskProgress(nextState, 'bt_4', safeHours).newState;
  }

  return updateAchievements(
    nextState,
    `Logged business deep work: ${log.projectName || `${safeHours}h`}`
  ).newState;
}

// Log Faith Action
export function logFaith(state: AppState, log: Omit<FaithLog, 'date'>): AppState {
  const today = getTodayDateString();
  const newLog: FaithLog = { ...log, date: today };
  const updatedFaith = [newLog, ...state.faithLogs.filter(l => l.date !== today)];

  let nextState = {
    ...state,
    faithLogs: updatedFaith
  };

  // Rebalanced Faith XP: meaningful spiritual consistency without single-log multi-leveling
  let earnedXp = 0;
  const prayersDone = Object.values(log.prayers).filter(Boolean).length;
  earnedXp += prayersDone * 10; // up to 50 XP for all 5 Salah
  earnedXp += Math.min(60, Math.max(0, log.quranPages) * 6);
  earnedXp += Math.min(25, Math.floor(Math.max(0, log.dhikrCount) / 33) * 3);

  if (earnedXp > 0) {
    nextState = addMissionAndCharXp(nextState, 'faith', earnedXp, 'Faith', {
      sourceType: 'faith',
      label: `Faith log (${prayersDone}/5 prayers${log.quranPages ? `, ${log.quranPages}p Quran` : ''})`,
      referenceId: `faith_${today}`,
      date: today
    });
  }

  // Increment mission statistics for prayers, quran pages, dhikr
  nextState = updateMissionStats(nextState, 'faith', (stats) => ({
    ...stats,
    prayersCompleted: (stats.prayersCompleted || 0) + prayersDone,
    quranPages: (stats.quranPages || 0) + log.quranPages,
    dhikrCount: (stats.dhikrCount || 0) + log.dhikrCount
  }));

  // Update weekly objective progress
  nextState = updateMissionObjectiveProgress(nextState, 'faith', 'faith_w_salah', prayersDone);
  nextState = updateMissionObjectiveProgress(nextState, 'faith', 'faith_w_quran', log.quranPages);

  // Update Faith Boss Battle progress
  nextState = updateMissionBossTaskProgress(nextState, 'faith', 'faith_b_salah', prayersDone);

  return updateAchievements(
    nextState,
    `Logged Faith practice (${prayersDone}/5 prayers${log.quranPages ? `, ${log.quranPages}p Quran` : ''})`
  ).newState;
}

// ==========================================
// MISSION PROGRESSION SYSTEM IMPLEMENTATION
// ==========================================



export const defaultMissions: Mission[] = [
  {
    id: 'hsc',
    name: 'HSC GPA-5',
    icon: '🎓',
    description: 'Our highest academic priority: secure a pristine GPA-5 in the upcoming HSC board exam.',
    level: 1,
    xp: 0,
    xpNeeded: 300,
    streak: 0,
    rank: 'Novice Scholar',
    stats: {
      studyHours: 0,
      deepWorkSessions: 0,
      focusSessions: 0,
      dailyGoalHours: 2,
      weeklyGoalHours: 35,
      monthlyGoalHours: 150,
      lifetimeStudyHours: 0,
      studyStreak: 0
    },
    weeklyObjectives: [
      { id: 'hsc_w_hours', text: 'Study for 35 Hours', current: 0, target: 35, completed: false, unit: 'Hours' },
      { id: 'hsc_w_sessions', text: 'Complete 15 Focus Sessions', current: 0, target: 15, completed: false, unit: 'Sessions' },
      { id: 'hsc_w_deep', text: 'Complete 5 Deep Work Sessions', current: 0, target: 5, completed: false, unit: 'Sessions' }
    ],
    monthlyObjectives: [
      { id: 'hsc_m_hours', text: 'Complete 150 study hours', current: 0, target: 150, completed: false, unit: 'Hours' },
      { id: 'hsc_m_sessions', text: 'Complete 60 Focus Sessions', current: 0, target: 60, completed: false, unit: 'Sessions' }
    ],
    bossBattle: {
      name: 'The Academic Procrastination Overlord',
      hp: 35,
      maxHp: 35,
      completed: false,
      rewardCoins: 250,
      rewardXp: 300,
      rewardTitle: 'S-Rank Scholar',
      tasks: [
        { id: 'hsc_b_study', text: 'Log 35 Study Hours this week', current: 0, target: 35, completed: false, unit: 'Hours' }
      ]
    }
  },
  {
    id: 'creator',
    name: 'Creator Economy',
    icon: '💼',
    description: 'Build valuable skills, create digital assets, participate in freelancing contests, grow your online presence, and eventually earn money.',
    level: 1,
    xp: 0,
    xpNeeded: 300,
    streak: 0,
    rank: 'Novice Freelancer',
    stats: {
      videosCreated: 0,
      contestsSubmitted: 0,
      contestsWon: 0,
      incomeEarned: 0,
      deepWorkHours: 0,
      skillsLearned: [],
      ideas: []
    },
    weeklyObjectives: [
      { id: 'creator_w_contest', text: 'Submit 2 Freelancer Contest Entries', current: 0, target: 2, completed: false, unit: 'Entries' },
      { id: 'creator_w_video', text: 'Complete 1 YouTube Video Cycle', current: 0, target: 1, completed: false, unit: 'Video' }
    ],
    monthlyObjectives: [
      { id: 'creator_m_contests', text: 'Submit 8 Freelancer Contests', current: 0, target: 8, completed: false, unit: 'Contests' },
      { id: 'creator_m_videos', text: 'Publish 4 YouTube videos', current: 0, target: 4, completed: false, unit: 'Videos' },
      { id: 'creator_m_skills', text: 'Learn 4 new professional skills', current: 0, target: 4, completed: false, unit: 'Skills' }
    ],
    bossBattle: {
      name: 'The Freelance & Algorithm Apex',
      hp: 3,
      maxHp: 3,
      completed: false,
      rewardCoins: 350,
      rewardXp: 400,
      rewardTitle: 'Apex Creator-Entrepreneur',
      tasks: [
        { id: 'creator_b_contest', text: 'Submit 2 Contest Entries and Publish 1 Video', current: 0, target: 1, completed: false, unit: 'Milestone' }
      ]
    }
  },
  {
    id: 'faith',
    name: 'Closer to Allah',
    icon: '🕌',
    description: 'Maintain absolute daily consistency and sincerity in acts of worship for Allah alone.',
    level: 1,
    xp: 0,
    xpNeeded: 300,
    streak: 0,
    rank: 'Seeker of Truth',
    stats: {
      prayersCompleted: 0,
      quranPages: 0,
      dhikrCount: 0,
      charityCount: 0,
      reflectionEntries: 0
    },
    weeklyObjectives: [
      { id: 'faith_w_salah', text: 'Pray all 35 obligatory Salah on time', current: 0, target: 35, completed: false, unit: 'Prayers' },
      { id: 'faith_w_quran', text: 'Read 15 pages of Quran with Tafsir', current: 0, target: 15, completed: false, unit: 'Pages' }
    ],
    monthlyObjectives: [
      { id: 'faith_m_tahajjud', text: 'Pray Tahajjud or Duha 10 times', current: 0, target: 10, completed: false, unit: 'Prayers' },
      { id: 'faith_m_journal', text: 'Write 10 reflection journal entries', current: 0, target: 10, completed: false, unit: 'Entries' }
    ],
    bossBattle: {
      name: 'The Whispers of Nafs (Ego Challenge)',
      hp: 35,
      maxHp: 35,
      completed: false,
      rewardCoins: 250,
      rewardXp: 300,
      rewardTitle: 'Sincere Servant',
      tasks: [
        { id: 'faith_b_salah', text: 'Complete all 35 Salah on time this week', current: 0, target: 35, completed: false, unit: 'Prayers' }
      ]
    }
  },
  {
    id: 'fitness',
    name: 'Strong Body',
    icon: '💪',
    description: 'Sculpt a strong, agile physical body through workouts, proper sleep, and hydration.',
    level: 1,
    xp: 0,
    xpNeeded: 300,
    streak: 0,
    rank: 'Iron Apprentice',
    stats: {
      workouts: 0,
      proteinDays: 0,
      waterLitres: 0,
      weightLogs: []
    },
    weeklyObjectives: [
      { id: 'fitness_w_gym', text: 'Complete 4 workouts', current: 0, target: 4, completed: false, unit: 'Workouts' },
      { id: 'fitness_w_protein', text: 'Hit protein target (150g) for 5 days', current: 0, target: 5, completed: false, unit: 'Days' }
    ],
    monthlyObjectives: [
      { id: 'fitness_m_intensity', text: 'Log 16 intense gym workouts', current: 0, target: 16, completed: false, unit: 'Workouts' }
    ],
    bossBattle: {
      name: 'The Gravity Titan (Endurance Block)',
      hp: 4,
      maxHp: 4,
      completed: false,
      rewardCoins: 250,
      rewardXp: 300,
      rewardTitle: 'Indomitable Beast',
      tasks: [
        { id: 'fitness_b_gym', text: 'Finish 4 major workout splits this week', current: 0, target: 4, completed: false, unit: 'Sessions' }
      ]
    }
  }
];

// Hydrate state to guarantee missions list exists
export function ensureMissionsExist(state: AppState): AppState {
  if (!state.missions || state.missions.length === 0) {
    return {
      ...state,
      missions: defaultMissions
    };
  }
  return state;
}

// Map mission ID to corresponding prestigious ranks
export function getMissionRank(missionId: 'hsc' | 'creator' | 'faith' | 'fitness' | string, level: number): string {
  if (missionId === 'hsc') {
    if (level < 10) return 'Novice Scholar';
    if (level < 25) return 'Academic Slayer';
    if (level < 50) return 'A+ Contender';
    if (level < 75) return 'Golden GPA-5 Elite';
    return 'National Topper';
  } else if (missionId === 'creator') {
    if (level < 10) return 'Aspiring Creator';
    if (level < 25) return 'Content Artisan';
    if (level < 50) return 'Scripting Sensei';
    if (level < 75) return 'Algorithm Conqueror';
    return 'Viral Legend';
  } else if (missionId === 'faith') {
    if (level < 10) return 'Seeker of Truth';
    if (level < 25) return 'Faith Practitioner';
    if (level < 50) return 'Consistent Pray-er';
    if (level < 75) return 'Guardian of Sincerity';
    return 'Al-Mumin';
  } else if (missionId === 'fitness') {
    if (level < 10) return 'Iron Apprentice';
    if (level < 25) return 'Gym Regular';
    if (level < 50) return 'Fitness Beast';
    if (level < 75) return 'Titan Lifter';
    return 'Aesthetic God';
  } else {
    // Custom/dynamic mission ranks
    if (level < 10) return 'Protocol Novice';
    if (level < 25) return 'Protocol Operative';
    if (level < 50) return 'Tactical Elite';
    if (level < 75) return 'Master Practitioner';
    return 'Protocol Paragon';
  }
}

// Maps category to corresponding mission ID
export function getMissionIdFromCategory(category?: string): 'hsc' | 'creator' | 'faith' | 'fitness' | string {
  if (!category) return 'fitness';
  if (category === 'Faith') return 'faith';
  if (category === 'Intelligence' || category === 'Knowledge') return 'hsc';
  if (category === 'Business' || category === 'Charisma') return 'creator';
  return 'fitness'; // Default fallback
}

// Add XP to both a mission and the character
export function addMissionAndCharXp(
  state: AppState,
  missionId: 'hsc' | 'creator' | 'faith' | 'fitness' | string,
  amount: number,
  category: keyof Character['stats'] | 'General' = 'General',
  xpEventMeta?: AttributeXpEventMeta
): AppState {
  let nextState = ensureMissionsExist(state);
  let missionLevelUpCoins = 0;

  // Update the specific mission's XP
  const updatedMissions = nextState.missions!.map(m => {
    if (m.id === missionId) {
      let mXp = m.xp + amount;
      let mLevel = m.level;
      let mXpNeeded = calculateMissionXpNeeded(mLevel);

      while (mXp >= mXpNeeded) {
        mXp -= mXpNeeded;
        mLevel += 1;
        mXpNeeded = calculateMissionXpNeeded(mLevel);
        // Modest coin reserve on mission track level-up
        missionLevelUpCoins += MISSION_LEVEL_UP_COIN_BONUS;
      }

      while (mXp < 0 && mLevel > 1) {
        mLevel -= 1;
        mXpNeeded = calculateMissionXpNeeded(mLevel);
        mXp += mXpNeeded;
      }
      if (mXp < 0) {
        mXp = 0;
      }

      const rank = getMissionRank(missionId, mLevel);

      return {
        ...m,
        level: mLevel,
        xp: mXp,
        xpNeeded: mXpNeeded,
        rank
      };
    }
    return m;
  });

  const nextCharAfterMission =
    nextState.character && missionLevelUpCoins > 0
      ? adjustCharacterCoins(nextState.character, missionLevelUpCoins)
      : nextState.character;
  const nextCoinTransactions =
    nextCharAfterMission && missionLevelUpCoins > 0
      ? appendCoinTransaction(nextState.coinTransactions, {
          type: 'earn',
          amount: missionLevelUpCoins,
          balanceAfter: nextCharAfterMission.coins,
          source: `Mission Track Level Up (${missionId})`,
          referenceId: missionId
        })
      : nextState.coinTransactions;

  nextState = {
    ...nextState,
    missions: updatedMissions,
    coinTransactions: nextCoinTransactions,
    character: nextCharAfterMission
  };

  // Add identical XP to character overall
  const xpRes = addXp(nextState, amount, category, xpEventMeta);
  return xpRes.newState;
}

// Update helper to increment stats fields inside a specific mission
export function updateMissionStats(
  state: AppState,
  missionId: 'hsc' | 'creator' | 'faith' | 'fitness',
  updater: (stats: { [key: string]: any }) => { [key: string]: any }
): AppState {
  let nextState = ensureMissionsExist(state);
  nextState.missions = nextState.missions!.map(m => {
    if (m.id === missionId) {
      return {
        ...m,
        stats: updater(m.stats || {})
      };
    }
    return m;
  });
  return nextState;
}

// Update weekly/monthly objective progress for a mission
export function updateMissionObjectiveProgress(
  state: AppState,
  missionId: 'hsc' | 'creator' | 'faith' | 'fitness',
  objectiveId: string,
  progressIncrement: number
): AppState {
  let nextState = ensureMissionsExist(state);
  nextState.missions = nextState.missions!.map(m => {
    if (m.id === missionId) {
      const updatedWeekly = m.weeklyObjectives.map(obj => {
        if (obj.id === objectiveId) {
          const current = Math.min(obj.target, obj.current + progressIncrement);
          const completed = current >= obj.target;
          return { ...obj, current, completed };
        }
        return obj;
      });

      const updatedMonthly = m.monthlyObjectives.map(obj => {
        if (obj.id === objectiveId) {
          const current = Math.min(obj.target, obj.current + progressIncrement);
          const completed = current >= obj.target;
          return { ...obj, current, completed };
        }
        return obj;
      });

      return {
        ...m,
        weeklyObjectives: updatedWeekly,
        monthlyObjectives: updatedMonthly
      };
    }
    return m;
  });
  return nextState;
}

// Update boss challenge task progress for a mission
export function updateMissionBossTaskProgress(
  state: AppState,
  missionId: 'hsc' | 'creator' | 'faith' | 'fitness',
  taskId: string,
  progressIncrement: number
): AppState {
  let nextState = ensureMissionsExist(state);
  nextState.missions = nextState.missions!.map(m => {
    if (m.id === missionId && !m.bossBattle.completed) {
      const updatedTasks = m.bossBattle.tasks.map(t => {
        if (t.id === taskId) {
          const current = Math.min(t.target, t.current + progressIncrement);
          const completed = current >= t.target;
          return { ...t, current, completed };
        }
        return t;
      });

      const allCompleted = updatedTasks.every(t => t.completed);
      let hp = m.bossBattle.hp;
      if (allCompleted) {
        hp = 0;
      } else {
        // Decrease HP based on completed tasks
        const completedCount = updatedTasks.filter(t => t.completed).length;
        hp = Math.max(0, m.bossBattle.maxHp - completedCount);
      }

      const bossCompleted = hp === 0;

      if (bossCompleted && !m.bossBattle.completed && nextState.character) {
        // Reward boss defeat
        let rewardedChar = adjustCharacterCoins(nextState.character, m.bossBattle.rewardCoins);
        if (!rewardedChar.titles.includes(m.bossBattle.rewardTitle)) {
          rewardedChar = {
            ...rewardedChar,
            titles: [...rewardedChar.titles, m.bossBattle.rewardTitle]
          };
        }
        nextState.character = rewardedChar;
        // Also award mission XP
        setTimeout(() => {
          playSound('achievement', state.settings.soundEnabled);
        }, 100);
      }

      return {
        ...m,
        bossBattle: {
          ...m.bossBattle,
          tasks: updatedTasks,
          hp,
          completed: bossCompleted
        }
      };
    }
    return m;
  });
  return nextState;
}

function mapFocusCategoryToStatCategory(category?: string): keyof Character['stats'] {
  const lower = (category || '').toLowerCase();
  if (lower.includes('academ') || lower.includes('study') || lower.includes('educat')) return 'Intelligence';
  if (lower.includes('program') || lower.includes('code') || lower.includes('skill')) return 'Knowledge';
  if (lower.includes('income') || lower.includes('busin') || lower.includes('financ')) return 'Business';
  if (lower.includes('fit') || lower.includes('health') || lower.includes('strength')) return 'Strength';
  if (lower.includes('faith') || lower.includes('spirit')) return 'Faith';
  return 'Discipline';
}

/**
 * Atomically records a Focus Command session into AppState with strict idempotency.
 * - Guarantees a sessionId can NEVER award duplicate XP or coins.
 * - Completed focus sessions award rebalanced Focus discipline XP/coins and contribute focused hours to linked Missions.
 * - Interrupted / partial sessions preserve focused time honestly with ZERO XP/coin rewards.
 * - NEVER auto-completes any linked Daily Quest and NEVER grants quest XP/coin rewards.
 */
export function applyFocusSessionToAppState(
  state: AppState,
  session: FocusSessionRecord,
  overrideFocusData?: FocusCommandData
): { applied: boolean; rewardsGranted: boolean; leveledUp: boolean; newState: AppState } {
  const baseFocus = normalizeFocusCommandData(overrideFocusData || state.focusCommand);
  const alreadyRecordedInPrev = (state.focusCommand?.sessions || []).some((s) => s.id === session.id);
  const alreadyRewarded = (state.coinTransactions || []).some((tx) => tx.referenceId === session.id);

  // Ensure session exists once in focusCommand.sessions and update running aggregates losslessly
  const hasInBase = baseFocus.sessions.some((s) => s.id === session.id);
  const normalizedSession: FocusSessionRecord = {
    ...session,
    activityKey:
      session.activityKey ||
      (session.linkedTaskId
        ? `task:${session.linkedTaskId}`
        : session.linkedQuestId
          ? `quest:${session.linkedQuestId}`
          : session.linkedGoalId
            ? `goal:${session.linkedGoalId}`
            : `free:${(session.taskTitle || 'focused-deep-work').trim().toLowerCase().replace(/\s+/g, '-')}`)
  };
  const mergedSessions = hasInBase
    ? baseFocus.sessions
    : [normalizedSession, ...baseFocus.sessions].slice(0, 2000);

  const normalizedAfter = normalizeFocusCommandData({
    ...baseFocus,
    sessions: mergedSessions
  });

  let nextState: AppState = {
    ...state,
    focusCommand: normalizedAfter
  };

  if (!nextState.character || session.phase !== 'focus') {
    return { applied: !alreadyRecordedInPrev, rewardsGranted: false, leveledUp: false, newState: nextState };
  }

  // Only completed focus sessions that have never been recorded/rewarded earn Focus discipline XP & coins
  if (session.status !== 'completed' || alreadyRecordedInPrev || alreadyRewarded) {
    return {
      applied: !alreadyRecordedInPrev,
      rewardsGranted: false,
      leveledUp: false,
      newState: nextState
    };
  }

  const safeXp = Math.max(0, Math.min(150, Math.round(session.xpAwarded || 0)));
  const safeCoins = Math.max(0, Math.min(45, Math.round(session.coinsAwarded || 0)));
  const statCategory = mapFocusCategoryToStatKey(session.category);
  const focusActionLabel = `Focus (${Math.round(session.actualFocusedMinutes || 0)}m): ${session.taskTitle}`;

  let leveledUp = false;
  if (safeXp > 0) {
    const xpRes = addXp(nextState, safeXp, statCategory, {
      sourceType: 'focus',
      label: focusActionLabel,
      referenceId: session.id,
      date: session.date || getTodayDateString()
    });
    nextState = xpRes.newState;
    leveledUp = xpRes.leveledUp;
  }

  if (nextState.character && safeCoins > 0) {
    const updatedChar = adjustCharacterCoins(nextState.character, safeCoins);
    nextState = {
      ...nextState,
      character: updatedChar,
      coinTransactions: appendCoinTransaction(nextState.coinTransactions, {
        type: 'earn',
        amount: safeCoins,
        balanceAfter: updatedChar.coins,
        source: `Focus Session (${Math.round(session.actualFocusedMinutes)}m): ${session.taskTitle.slice(0, 42)}`,
        referenceId: session.id
      })
    };
  }

  // Contribute real focused hours to linked Mission stats (without altering quests or granting quest rewards)
  if (session.linkedMissionId && nextState.missions && nextState.missions.length > 0) {
    const addedHours = Math.round((session.actualFocusedSeconds / 3600) * 100) / 100;
    nextState = {
      ...nextState,
      missions: nextState.missions.map((m) => {
        if (m.id !== session.linkedMissionId) return m;
        const stats = { ...(m.stats || {}) };
        if (typeof stats.deepWorkHours === 'number' || m.id === 'creator') {
          stats.deepWorkHours = Math.round(((stats.deepWorkHours || 0) + addedHours) * 100) / 100;
        } else {
          stats.studyHours = Math.round(((stats.studyHours || 0) + addedHours) * 100) / 100;
        }
        return {
          ...m,
          stats
        };
      })
    };
  }

  // Evaluate focus & study achievements immediately
  nextState = updateAchievements(nextState, `Completed focus session: ${session.taskTitle}`).newState;

  return {
    applied: true,
    rewardsGranted: safeXp > 0 || safeCoins > 0,
    leveledUp,
    newState: nextState
  };
}


