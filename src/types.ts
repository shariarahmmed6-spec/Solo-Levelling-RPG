export interface StatProgress {
  level: number;
  xp: number;
  xpNeeded: number;
}

export type UserGoalStatus = 'active' | 'paused' | 'archived';

export interface UserGoal {
  id: string;
  text: string;
  category: 'Education' | 'Fitness' | 'Faith' | 'Finance' | 'Career' | 'Business' | 'Skills' | 'Health' | 'Personal Growth';
  priority: number;
  missionName: string;
  description?: string;
  target?: string;
  status?: UserGoalStatus;
  isPrimary?: boolean;
  createdAt?: string;
  updatedAt?: string;
  pausedAt?: string | null;
  archivedAt?: string | null;
  userId?: string;
}

export type ThemeMode =
  | 'dark-cyber'
  | 'neon-blue'
  | 'monarch-purple'
  | 'white-standard'
  | 'emerald-matrix'
  | 'crimson-protocol'
  | 'gold-commander'
  | 'arctic-ghost'
  | 'obsidian-elite'
  | 'origin-protocol';

export interface ProfileFrame {
  id: string;
  name: string;
  description: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
  unlockType: 'level' | 'coins' | 'crate' | 'streak' | 'fragments' | 'founder' | 'legacy' | 'default';
  unlockRequirement: string;
  coinCost?: number;
  requiredLevel?: number;
  requiredStreak?: number;
  requiredAchievements?: number;
  requiredFragments?: number;
  requiredLifetimeCoins?: number;
  requiredRelicsCount?: number;
  crateTiers?: ('chest_rare' | 'chest_epic' | 'chest_legendary')[];
  animated?: boolean;
  premiumSvg?: boolean;
  motionTier?: 'static' | 'shimmer' | 'sweep' | 'layered';
  borderStyle: string;
  glowColor: string;
}

export interface SystemFragment {
  id: string; // e.g. 'frag_001'
  number: number; // 1 to 100
  name: string;
  description: string;
  hint: string;
  discoveryDate: string | null;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic';
  category: 'Discipline' | 'Strength' | 'Knowledge' | 'Spirit' | 'Mastery' | 'Legacy';
  icon: string;
}

export interface Character {
  name: string;
  avatar: string; // URL or local emoji/svg identifier
  birthDate?: string; // YYYY-MM-DD
  age?: number;
  goals?: UserGoal[];
  createdAt?: string; // YYYY-MM-DD
  level: number;
  rank: string;
  xp: number;
  xpNeeded: number;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  coins: number;
  lifetimeCoinsEarned?: number;
  activeTitle: string;
  titles: string[];
  equippedFrame?: string;
  unlockedFrames?: string[];
  unlockedThemes?: string[];
  stats: {
    Strength: StatProgress;
    Agility: StatProgress;
    Endurance: StatProgress;
    Intelligence: StatProgress;
    Discipline: StatProgress;
    Charisma: StatProgress;
    Knowledge: StatProgress;
    Faith: StatProgress;
    Vitality: StatProgress;
    Business: StatProgress;
  };
}

export type QuestStatus = 'active' | 'completed' | 'cancelled';

export type QuestCancellationReason =
  | 'goal_paused'
  | 'goal_archived'
  | 'goal_deleted'
  | 'goal_inactive'
  | 'user_dismissed';

export interface Quest {
  id: string;
  text: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'extreme';
  category: keyof Character['stats'] | 'General';
  completed: boolean;
  date: string; // YYYY-MM-DD
  xpReward: number;
  coinReward: number;
  missionId?: 'hsc' | 'creator' | 'faith' | 'fitness' | string;
  goalId?: string;
  goalTitleSnapshot?: string;
  goalCategorySnapshot?: UserGoal['category'];
  goalPrioritySnapshot?: number;
  isPrimaryGoal?: boolean;
  goalSyncNotice?: string;
  status?: QuestStatus;
  cancelledAt?: string;
  cancellationReason?: QuestCancellationReason;
}

export interface BossTask {
  id: string;
  text: string;
  completed: boolean;
  target: number;
  current: number;
  unit: string;
  category: keyof Character['stats'] | 'General';
}

export interface BossBattle {
  active: boolean;
  name: string;
  hp: number;
  maxHp: number;
  tasks: BossTask[];
  rewardXp: number;
  rewardCoins: number;
  rewardTitle: string;
  rewardBadge: string;
  completed: boolean;
  weekStartDate: string; // YYYY-MM-DD
}

export type AchievementRarity = 'Common' | 'Rare' | 'Epic' | 'Legendary';

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string; // Name of Lucide icon
  category: 'General' | 'Fitness' | 'Learning' | 'Business' | 'Faith' | 'Streak';
  rarity?: AchievementRarity;
  progressCurrent: number;
  progressGoal: number;
  unlocked: boolean;
  unlockedAt?: string;
  unlockedByAction?: string;
  rewardCoins: number;
  rewardXp?: number;
  rewardCrate?: 'common' | 'rare' | 'epic' | 'legendary';
  rewardFragmentNumber?: number;
  rewardFrameId?: string;
  rewardTitle?: string;
}

export interface AttributeXpEvent {
  id: string;
  date: string; // YYYY-MM-DD
  stat: keyof Character['stats'];
  xp: number;
  sourceType: 'quest' | 'focus' | 'fitness' | 'learning' | 'business' | 'faith' | 'boss' | 'other';
  label: string;
  referenceId?: string;
}

export type SupplyCrateId = 'crate_common' | 'chest_rare' | 'chest_epic' | 'chest_legendary';
export type SupplyCrateRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface CrateOpeningRecord {
  id: string;
  crateId: SupplyCrateId;
  crateName: string;
  crateRarity: SupplyCrateRarity;
  openedAt: string;
  coins: number;
  xp: number;
  rewardItem?: string;
  rewardDescription?: string;
  rewardCategory?: 'coins' | 'supply' | 'frame' | 'title' | 'fragment';
  rewardRarity: SupplyCrateRarity;
  frameId?: string;
  title?: string;
  fragmentNumber?: number;
  fragmentName?: string;
}

export interface CrateMilestoneClaim {
  claimKey: string;
  crateId: SupplyCrateId;
  sourceLabel: string;
  claimedAt: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  type: 'potion' | 'energy' | 'chest_rare' | 'chest_epic' | 'chest_legendary' | 'crate_common' | 'crate_rare' | 'crate_epic' | 'crate_legendary' | 'cosmetic' | 'title';
  description: string;
  quantity: number;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  icon: string; // Lucide icon name
  effectValue?: number; // e.g. HP or Energy recovery value
}

// Trackers
export interface FitnessLog {
  date: string; // YYYY-MM-DD
  pushups: number;
  pullups: number;
  squats: number;
  runKm: number;
  runMinutes: number;
  calories: number;
  weight: number;
  bodyFat: number;
  notes: string;
  photoUrl?: string; // local simulation URL/base64
}

export interface LearningLog {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'book' | 'course' | 'video' | 'other';
  title: string;
  durationMinutes: number;
  progressPercent: number;
  notes: string;
}

export interface BusinessLog {
  id: string;
  date: string; // YYYY-MM-DD
  deepWorkHours: number;
  income: number;
  clientsCount: number;
  revenue: number;
  projectName: string;
  completedTasksCount: number;
}

export interface FaithLog {
  date: string; // YYYY-MM-DD
  prayers: {
    fajr: boolean;
    dhuhr: boolean;
    asr: boolean;
    maghrib: boolean;
    isha: boolean;
  };
  quranPages: number;
  dhikrCount: number;
  lastDhikrPhrase: string;
}

// Streaks
export interface StreakState {
  currentStreak: number;
  longestStreak: number;
  lastActiveDate?: string; // YYYY-MM-DD
  weeklyStreak: number;
  monthlyStreak: number;
}

export interface LifeCalendarSettings {
  expectedLifespanYears: number; // default 60
  birthDate: string; // YYYY-MM-DD, default '2007-04-17'
  themeColor: 'cyan' | 'emerald' | 'amber' | 'blue' | 'rose'; // default 'cyan'
  showStats: boolean; // default true
  showMotivations: boolean; // default true
  customMilestones?: { id: string; ageYears: number; label: string }[];
}

export interface DailyLifeArchive {
  date: string; // YYYY-MM-DD
  reflection?: string;
  completedQuests: {
    id: string;
    text: string;
    category: string;
    difficulty: string;
    xpReward: number;
    coinReward: number;
    goalId?: string;
    goalTitleSnapshot?: string;
    goalCategorySnapshot?: UserGoal['category'];
  }[];
  studyHours: number;
  workout: { pushups: number; pullups: number; squats: number; runKm: number; calories: number } | null;
  prayerCompleted: { fajr: boolean; dhuhr: boolean; asr: boolean; maghrib: boolean; isha: boolean } | null;
  missionProgress: { missionId: string; name: string; level: number; xp: number }[];
  xpEarned: number;
  achievementsUnlocked: string[];
}

// Full State for localStorage
export interface QuestPlanner {
  hscCountdownDays: number;
  hscWeakerSubjects: string[];
  gymSchedule: 'push' | 'pull' | 'legs' | 'cardio' | 'rest';
  contentSchedule: 'scripting' | 'recording' | 'editing' | 'uploading' | 'analyzing';
  availableTimeHours: number;
  energyLevel: 'low' | 'medium' | 'high';
  worshipStreaks: { [act: string]: number };
  missedObligatoryCount: number;
  procrastinationModeActive: boolean;
  completedActsToday: string[];
}

export interface MissionObjective {
  id: string;
  text: string;
  current: number;
  target: number;
  completed: boolean;
  unit: string;
}

export interface MissionBoss {
  name: string;
  hp: number;
  maxHp: number;
  completed: boolean;
  rewardCoins: number;
  rewardXp: number;
  rewardTitle: string;
  tasks: {
    id: string;
    text: string;
    current: number;
    target: number;
    completed: boolean;
    unit: string;
  }[];
}

export interface Mission {
  id: 'hsc' | 'creator' | 'faith' | 'fitness' | string;
  name: string;
  icon: string;
  description: string;
  level: number;
  xp: number;
  xpNeeded: number;
  rank: string;
  streak: number;
  stats: { [key: string]: any };
  weeklyObjectives: MissionObjective[];
  monthlyObjectives: MissionObjective[];
  bossBattle: MissionBoss;
  goalCategory?: 'Education' | 'Fitness' | 'Faith' | 'Finance' | 'Career' | 'Business' | 'Skills' | 'Health' | 'Personal Growth' | string;
  originalGoal?: string;
  priority?: number;
}

export type TreeStage =
  | 'seed'
  | 'sprout'
  | 'young_tree'
  | 'growing_tree'
  | 'ancient_tree'
  | 'legendary_tree'
  | 'eternal_tree';

export type GrowthCategory =
  | 'education'
  | 'fitness'
  | 'faith'
  | 'career'
  | 'creativity'
  | 'health'
  | 'discipline';

export type SeasonMode = 'auto' | 'spring' | 'summer' | 'autumn' | 'winter';

export interface LegacyMilestone {
  id: string;
  category: GrowthCategory;
  title: string;
  description: string;
  requirementDesc: string;
  branchLevel: number; // 1 to 4
  unlocked: boolean;
  unlockedAt: string | null;
  relicRewardId?: string;
  reflectionQuote: string;
}

export interface LegacyRelic {
  id: string; // 'crystal_fruit' | 'golden_leaf' | 'ancient_rune' | 'eternal_bloom' | 'shadow_seed'
  name: string;
  category: GrowthCategory;
  description: string;
  lore: string;
  icon: string;
  unlocked: boolean;
  unlockedAt: string | null;
  color: string;
  branchTarget: string;
}

export interface MemoryCapsule {
  id: string;
  date: string; // YYYY-MM-DD
  milestoneTitle: string;
  branchName: string;
  category: GrowthCategory;
  level: number;
  rank: string;
  reflection: string;
  userNote?: string;
}

export interface LegacyTreeData {
  stage: TreeStage;
  totalLeaves: number;
  seasonMode: SeasonMode;
  seasonalEnabled: boolean;
  milestones: LegacyMilestone[];
  relics: LegacyRelic[];
  memoryCapsules: MemoryCapsule[];
  lastDailyMessageDate?: string;
  isEternalAwakened?: boolean;
  seenMilestoneIds?: string[];
  seenLeafCount?: number;
  lastEvaluatedActiveDays?: number;
}

export type SoundEventId =
  | 'click'
  | 'missionStart'
  | 'missionComplete'
  | 'levelUp'
  | 'xpEarned'
  | 'achievement'
  | 'failure'
  | 'allDailyComplete'
  | 'guildInvite'
  | 'dailyLogin';

export type SoundCategoryId = 'interface' | 'progression' | 'operations' | 'social';

export type SoundPackId = 'cinematic' | 'minimal' | 'silent';

export type MotionIntensity = 'off' | 'subtle' | 'cinematic';

export interface SoundSettings {
  masterEnabled: boolean;
  volume: number; // 0 to 100
  soundPack?: SoundPackId;
  ambientEnabled?: boolean;
  categories: Record<SoundCategoryId, boolean>;
  events: Record<SoundEventId, boolean>;
  eventVolumes?: Partial<Record<SoundEventId, number>>; // 0 to 100 per event
}

export type DayContextMode = 'active' | 'rest' | 'difficult' | 'paused_goals';

export type JourneyMemoryCategory =
  | 'victory'
  | 'difficulty'
  | 'lesson'
  | 'milestone'
  | 'proud'
  | 'perseverance'
  | 'reflection';

export type DashboardProgressCategory =
  | 'study'
  | 'fitness'
  | 'faith'
  | 'business'
  | 'discipline'
  | 'custom';

export interface PersonalAmbition {
  id: string;
  title: string;
  whyItMatters: string;
  supportingHabits: string[];
  status: 'active' | 'paused' | 'completed';
  createdAt: string;
  completedAt?: string;
}

export interface PersonalIdentity {
  futureSelfTitle: string;
  futureSelfVision: string;
  whyIStarted: string;
  personalValues: string[];
  longTermAmbitions: PersonalAmbition[];
  updatedAt?: string;
}

export interface JourneyMemory {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  content: string;
  category: JourneyMemoryCategory;
  lessonLearned?: string;
  photoId?: string; // Stored locally in IndexedDB so Firestore stays lean & private
  pinnedToLegacy?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DailyReflection {
  id: string;
  date: string; // YYYY-MM-DD
  title?: string;
  promptUsed?: string;
  gratefulFor?: string;
  proudOf?: string;
  learned?: string;
  whatWasDifficult?: string;
  whyStarted?: string;
  wantToRemember?: string;
  wantToImprove?: string;
  tomorrowIntention?: string;
  savedAt: string;
  updatedAt?: string;
}

export interface DayContextRecord {
  date: string; // YYYY-MM-DD
  mode: DayContextMode;
  note?: string;
  updatedAt: string;
}

export interface PersonalAccomplishment {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  category: string;
  note?: string;
  highlighted?: boolean;
  createdAt: string;
}

export interface DashboardPreferences {
  visibleCategories: DashboardProgressCategory[];
  highlightedAchievementIds: string[];
  showReflectionPrompt: boolean;
  dismissedReflectionDates?: string[];
}

export interface LevelUpHistoryRecord {
  id: string;
  levelReached: number;
  previousLevel: number;
  date: string; // YYYY-MM-DD
  recordedAt: string; // ISO timestamp
  xpMilestone: number; // XP threshold required to advance from previousLevel -> levelReached
  rank: string;
  milestoneTitle?: string;
  milestoneDescription?: string;
  isMajorMilestone?: boolean;
  unlockedRewards: string[];
  relevantAchievements: string[];
}

export interface CoinTransactionRecord {
  id: string;
  timestamp: string;
  type: 'earn' | 'spend' | 'reversal';
  amount: number;
  balanceAfter: number;
  source: string;
  referenceId?: string;
}

export interface ProgressionMilestone {
  level: number;
  title: string;
  subtitle: string;
  tier: 'early' | 'established' | 'advanced' | 'elite' | 'exceptional' | 'legendary';
  description: string;
  coinBonus: number;
  unlockedFeatures: string[];
}

export type FocusSessionMode = 'pomodoro' | 'deep' | 'extended' | 'custom';
export type FocusPhase = 'focus' | 'short_break' | 'long_break';
export type FocusTimerStatus = 'running' | 'paused' | 'awaiting_break' | 'awaiting_focus';
export type FocusTaskPriority = 'high' | 'medium' | 'low';
export type FocusTaskCategory =
  | 'Academic'
  | 'Income'
  | 'Programming'
  | 'Personal Development'
  | 'Fitness'
  | 'Faith'
  | 'Custom';

export interface FocusSoundPreferences {
  enabled: boolean;
  focusStart: boolean;
  focusComplete: boolean;
  breakStart: boolean;
  breakComplete: boolean;
  sessionInterrupted: boolean;
}

export interface FocusCommandSettings {
  mode: FocusSessionMode;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsBeforeLongBreak: number;
  autoStartBreak: boolean;
  autoStartNextFocus: boolean;
  dailyTargetMinutes: number;
  weeklyTargetMinutes: number;
  notificationsEnabled: boolean;
  sound: FocusSoundPreferences;
}

export interface FocusTask {
  id: string;
  title: string;
  category: FocusTaskCategory;
  priority: FocusTaskPriority;
  estimatedMinutes: number;
  completed: boolean;
  completedAt?: string;
  linkedGoalId?: string;
  linkedGoalTitle?: string;
  linkedMissionId?: string;
  linkedQuestId?: string;
  totalFocusedMinutes: number;
  createdAt: string;
  updatedAt: string;
}

export interface FocusTargetSelection {
  source: 'task' | 'goal' | 'quest' | 'free';
  title: string;
  category: string;
  taskId?: string;
  goalId?: string;
  questId?: string;
  missionId?: string;
  connectedGoalTitle?: string;
  estimatedMinutes?: number;
  activityKey?: string;
}

export interface FocusSelectionUnavailableState {
  title: string;
  source: FocusTargetSelection['source'];
  reason: 'deleted' | 'paused' | 'archived';
  category?: string;
  connectedGoalTitle?: string;
  taskId?: string;
  goalId?: string;
  questId?: string;
  updatedAt: string;
}

export type PersonalTaskPriority = 'low' | 'medium' | 'high';

export interface PersonalTask {
  id: string;
  userId?: string;
  title: string;
  description?: string;
  category: string;
  priority: PersonalTaskPriority;
  estimatedMinutes?: number;
  deadline?: string;
  reminder?: string;
  completed: boolean;
  completedAt?: string | null;
  scheduledDate: string; // YYYY-MM-DD
  order: number;
  linkedGoalId?: string;
  linkedGoalTitle?: string;
  carryOverDismissedDate?: string;
  createdAt: string; // ISO
  updatedAt: string; // ISO
}

export interface DailyPlanData {
  tasks: PersonalTask[];
  customCategories: string[];
}

export interface FocusPendingNotification {
  id: string;
  type: 'focus_complete' | 'break_complete' | 'session_interrupted';
  title: string;
  message: string;
  minutesCompleted?: number;
  nextPhase?: FocusPhase;
  xpAwarded?: number;
  coinsAwarded?: number;
  createdAtMs: number;
}

export interface FocusActiveTimerState {
  sessionId: string;
  phase: FocusPhase;
  status: FocusTimerStatus;
  mode: FocusSessionMode;
  plannedDurationSeconds: number;
  startedAtMs: number;
  targetEndAtMs: number;
  pausedAtMs: number | null;
  totalPausedMs: number;
  remainingSecondsAtPause: number | null;
  completedFocusCyclesInStreak: number;
  targetSnapshot: FocusTargetSelection | null;
  pendingNotification?: FocusPendingNotification | null;
}

export interface FocusSessionRecord {
  id: string;
  userId?: string;
  date: string; // YYYY-MM-DD local date
  taskTitle: string;
  category: string;
  sessionType: FocusSessionMode;
  phase: 'focus';
  plannedMinutes: number;
  actualFocusedSeconds: number;
  actualFocusedMinutes: number;
  startedAt: string; // ISO
  endedAt: string; // ISO
  status: 'completed' | 'interrupted';
  activityKey?: string;
  linkedGoalId?: string;
  linkedGoalTitle?: string;
  linkedMissionId?: string;
  linkedQuestId?: string;
  linkedTaskId?: string;
  xpAwarded: number;
  coinsAwarded: number;
  undone?: boolean;
}

export interface FocusDailyAggregateBucket {
  date: string; // YYYY-MM-DD
  completedSeconds: number;
  interruptedSeconds: number;
  completedSessions: number;
  interruptedSessions: number;
  categories?: { [category: string]: number };
}

export interface FocusActivityAggregateBucket {
  activityKey: string;
  taskId?: string;
  questId?: string;
  goalId?: string;
  missionId?: string;
  title: string;
  category: string;
  linkedGoalTitle?: string;
  completedSeconds: number;
  interruptedSeconds: number;
  completedSessions: number;
  interruptedSessions: number;
  longestSessionSeconds: number;
  firstSessionDate: string;
  lastSessionDate: string;
  lastStartedAt: string;
  dailySeconds?: { [date: string]: number };
}

export interface FocusRunningAggregates {
  id?: string;
  userId?: string;
  version: number;
  updatedAt: string;
  totalCompletedSeconds: number;
  totalInterruptedSeconds: number;
  totalCompletedSessions: number;
  totalInterruptedSessions: number;
  daily: { [date: string]: FocusDailyAggregateBucket };
  activities: { [activityKey: string]: FocusActivityAggregateBucket };
  accountedSessionIds: string[];
}

export interface FocusCommandData {
  settings: FocusCommandSettings;
  tasks: FocusTask[];
  selectedTarget: FocusTargetSelection | null;
  activeTimer: FocusActiveTimerState | null;
  sessions: FocusSessionRecord[];
  aggregates?: FocusRunningAggregates;
  selectionClearedNotice?: string | null;
  selectionUnavailableState?: FocusSelectionUnavailableState | null;
}

export interface PersonalJourneyData {
  identity: PersonalIdentity;
  memories: JourneyMemory[];
  reflections: DailyReflection[];
  dayContexts: { [date: string]: DayContextRecord };
  customAccomplishments: PersonalAccomplishment[];
  levelHistory?: LevelUpHistoryRecord[];
  pausedMissionIds: string[];
  dashboardPreferences: DashboardPreferences;
}

export interface AppState {
  character: Character | null;
  quests: Quest[];
  bossBattle: BossBattle | null;
  achievements: Achievement[];
  inventory: InventoryItem[];
  fitnessLogs: FitnessLog[];
  learningLogs: LearningLog[];
  businessLogs: BusinessLog[];
  faithLogs: FaithLog[];
  streak: StreakState;
  xpHistory: { [date: string]: number }; // Heatmap: YYYY-MM-DD -> XP earned
  settings: {
    pinLock: string; // Empty if disabled
    soundEnabled: boolean;
    soundSettings?: SoundSettings;
    vibrationEnabled: boolean;
    notificationsEnabled: boolean;
    themeMode: ThemeMode;
    motionIntensity?: MotionIntensity;
    particlesEnabled?: boolean;
    batterySaverMode?: boolean;
    treeAnimationsEnabled?: boolean;
    treeWindSoundEnabled?: boolean;
  };
  systemFragments?: SystemFragment[];
  founderClaimed?: boolean;
  questPlanner?: QuestPlanner;
  missions?: Mission[];
  lifeCalendarSettings?: LifeCalendarSettings;
  lifeReflections?: { [date: string]: string };
  lifeHistoryArchive?: { [date: string]: DailyLifeArchive };
  legacyTree?: LegacyTreeData;
  crateHistory?: CrateOpeningRecord[];
  crateClaims?: CrateMilestoneClaim[];
  personalJourney?: PersonalJourneyData;
  coinTransactions?: CoinTransactionRecord[];
  focusCommand?: FocusCommandData;
  dailyPlan?: DailyPlanData;
  pinnedAchievementIds?: string[];
  revealedAchievementIds?: string[];
  guildParticipationCount?: number;
  attributeXpLog?: AttributeXpEvent[];
}


