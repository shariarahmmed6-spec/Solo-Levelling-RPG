import React, { useState, useEffect, useRef } from 'react';
import { AppState, Character, LifeCalendarSettings, UserGoal, Mission, ThemeMode, SupplyCrateId, PersonalJourneyData, FocusCommandData, FocusSessionRecord } from './types';
import {
  getInitialState,
  checkInDaily,
  completeQuestTransaction,
  undoQuestCompletionTransaction,
  QuestCompletionReceipt,
  QUEST_UNDO_WINDOW_MS,
  consumeItem,
  openChest,
  logFitness,
  logLearning,
  logBusiness,
  logFaith,
  getTodayDateString,
  generateDailyQuests,
  defaultMissions,
  calculateXpNeeded,
  calculateStatXpNeeded,
  calculateMissionXpNeeded,
  getRankFromLevel,
  CrateOpenLoot,
  applyFocusSessionToAppState
} from './utils/state';
import {
  QUEST_REWARD_TIERS,
  LevelUpCelebrationData,
  buildLevelUpCelebrationData,
  appendCoinTransaction
} from './data/progressionData';
import { playSound, playFocusSound, syncSoundSettings } from './utils/sound';
import {
  advanceFocusTimerTick,
  computeRemainingSeconds,
  createDefaultFocusCommandData,
  formatCountdownMMSS,
  loadActiveTimerSnapshot,
  normalizeFocusCommandData,
  persistActiveTimerSnapshot,
  sendFocusBrowserNotification
} from './data/focusCommandData';
import { INITIAL_SYSTEM_FRAGMENTS, evaluateSystemFragments } from './data/systemFragmentsData';
import {
  getThemeCatalogItem,
  isThemeUnlocked,
  ORIGIN_REQUIRED_FRAGMENTS,
  STANDARD_FREE_THEMES
} from './data/themesData';
import {
  DEFAULT_FRAME_ID,
  evaluateFrameProgression,
  evaluateFramePurchaseEligibility,
  extractFrameEligibilityContext,
  getFrameCatalogItem,
  isFrameCoinPurchasable,
  isFrameOwned,
  resolveAuthorizedFrames,
  resolveEquippedFrame
} from './data/profileFramesData';
import {
  claimEarnedCrateInState,
  getLocalDateKey
} from './data/supplyCachesData';
import { ProfileAvatar, DEFAULT_ARISE_AVATAR } from './components/ProfileAvatar';
import { EditSystemIdentityModal } from './components/identity/EditSystemIdentityModal';
import { saveAvatarToStorage, getAvatarFromStorage, removeAvatarFromStorage } from './utils/avatarStorage';
import {
  auth,
  saveStateToCloud,
  fetchStateFromCloud,
  unlockThemeWithTransaction,
  unlockOriginThemeWithTransaction,
  saveThemeSelectionToCloud,
  unlockFrameWithTransaction,
  claimProgressionFrameWithTransaction,
  saveEquippedFrameToCloud,
  claimFounderAllocationWithTransaction,
  claimEarnedCrateWithTransaction,
  openSupplyCrateWithTransaction,
  recordFocusSessionToCloud,
  commitGoalSyncBatchToCloud,
  reconcileUserGoalsAndQuestsInCloud,
  fetchUserGoalsFromCloud
} from './services/firebase';
import { syncUserGuildMemberFrame } from './services/guildService';
import { User, onAuthStateChanged } from 'firebase/auth';

import Dashboard from './components/Dashboard';
import QuestsList from './components/QuestsList';
import StatsView from './components/StatsView';
import InventoryView from './components/InventoryView';
import Trackers from './components/Trackers';
import FocusMode from './components/FocusMode';
import AchievementsView from './components/AchievementsView';
import CalendarHeatmap from './components/CalendarHeatmap';
import AnalyticsView from './components/AnalyticsView';
import SettingsView from './components/SettingsView';
import SystemInitialization from './components/SystemInitialization';
import LifeCalendar from './components/LifeCalendar';
import { LegacyTreeView } from './components/legacy/LegacyTreeView';
import { INITIAL_LEGACY_TREE, evaluateLegacyTree } from './data/legacyTreeData';
import { SystemUnlockTransition } from './components/SystemUnlockTransition';
import { WelcomeOverlay } from './components/WelcomeOverlay';
import { calculateMissionDay } from './utils/missionDay';
import { PWAInstallButton } from './components/PWAInstallPrompt';
import {
  QuestCompletionConfirmModal,
  QuestCompletionUndoToast,
  QuestCompletionFeedback
} from './components/QuestCompletionGuard';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ThemeProvider } from './context/ThemeContext';
import { GuildHubView } from './components/guilds/GuildHubView';
import { MyJourneyView, JourneyDimensionTab } from './components/journey/MyJourneyView';
import { ManageGoalsView } from './components/goals/ManageGoalsView';
import { normalizePersonalJourney } from './data/journeyData';
import {
  GoalDraftInput,
  addUserGoal,
  archiveUserGoal,
  deleteUserGoal,
  dismissIncompleteGoalQuest,
  editUserGoal,
  isQuestEligibleForActiveDisplay,
  mergeDailyQuestsPreservingProgress,
  normalizeUserGoals,
  pauseUserGoal,
  reconcileGoalsAndQuests,
  reorderUserGoalPriority,
  restoreUserGoal,
  resumeUserGoal,
  setPrimaryUserGoal
} from './data/goalManagementData';

import {
  Home,
  Compass,
  Activity,
  Box,
  Brain,
  Trophy,
  Calendar,
  CalendarDays,
  BarChart2,
  Settings as SettingsIcon,
  Lock,
  Flame,
  Clock,
  TreePine,
  Shield,
  ChevronRight,
  Menu,
  X,
  Bookmark,
  Target
} from 'lucide-react';

interface NavGroup {
  section: string;
  items: { id: string; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    section: 'Command',
    items: [
      { id: 'dashboard', label: 'Overview', icon: Home },
      { id: 'journey', label: 'My Journey', icon: Bookmark },
      { id: 'goals', label: 'Manage Goals', icon: Target },
      { id: 'quests', label: 'Daily Quests', icon: Compass },
      { id: 'focus', label: 'Focus Command', icon: Clock }
    ]
  },
  {
    section: 'Progression',
    items: [
      { id: 'stats', label: 'Attributes', icon: Activity },
      { id: 'legacy-tree', label: 'Legacy Tree', icon: TreePine },
      { id: 'achievements', label: 'Achievements', icon: Trophy },
      { id: 'analytics', label: 'Analytics', icon: BarChart2 }
    ]
  },
  {
    section: 'Chronicle',
    items: [
      { id: 'life-calendar', label: 'Life Calendar', icon: Calendar },
      { id: 'calendar', label: 'Consistency Map', icon: CalendarDays },
      { id: 'trackers', label: 'Activity Logs', icon: Brain }
    ]
  },
  {
    section: 'Network & Vault',
    items: [
      { id: 'guilds', label: 'Guilds', icon: Shield },
      { id: 'inventory', label: 'Vault & Armory', icon: Box }
    ]
  },
  {
    section: 'System',
    items: [
      { id: 'settings', label: 'Settings', icon: SettingsIcon }
    ]
  }
];

const MOBILE_PRIMARY_TABS = [
  { id: 'dashboard', label: 'Overview', icon: Home },
  { id: 'journey', label: 'Journey', icon: Bookmark },
  { id: 'quests', label: 'Quests', icon: Compass },
  { id: 'inventory', label: 'Vault', icon: Box }
];

function AriseBrandMark({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path d="M12 2.5L21.5 20H2.5L12 2.5Z" stroke="currentColor" strokeWidth="1.75" />
      <path d="M12 9L16 17H8L12 9Z" fill="#DC2626" />
    </svg>
  );
}

export function normalizeHydratedAppState(raw: any): AppState {
  const base = getInitialState();
  if (!raw || typeof raw !== 'object') {
    return base;
  }

  const parsed: AppState = {
    ...base,
    ...raw,
    settings: {
      ...base.settings,
      ...(raw.settings || {})
    },
    streak: {
      ...base.streak,
      ...(raw.streak || {})
    },
    quests: Array.isArray(raw.quests) ? raw.quests : base.quests,
    achievements: Array.isArray(raw.achievements) ? raw.achievements : base.achievements,
    inventory: Array.isArray(raw.inventory) ? raw.inventory : base.inventory,
    fitnessLogs: Array.isArray(raw.fitnessLogs) ? raw.fitnessLogs : base.fitnessLogs,
    learningLogs: Array.isArray(raw.learningLogs) ? raw.learningLogs : base.learningLogs,
    businessLogs: Array.isArray(raw.businessLogs) ? raw.businessLogs : base.businessLogs,
    faithLogs: Array.isArray(raw.faithLogs) ? raw.faithLogs : base.faithLogs,
    xpHistory: raw.xpHistory && typeof raw.xpHistory === 'object' ? raw.xpHistory : base.xpHistory,
    questPlanner: raw.questPlanner
      ? {
          ...base.questPlanner!,
          ...raw.questPlanner,
          worshipStreaks: {
            ...base.questPlanner!.worshipStreaks,
            ...(raw.questPlanner.worshipStreaks || {})
          },
          completedActsToday: Array.isArray(raw.questPlanner.completedActsToday)
            ? raw.questPlanner.completedActsToday
            : []
        }
      : base.questPlanner,
    lifeCalendarSettings: raw.lifeCalendarSettings
      ? {
          ...base.lifeCalendarSettings!,
          ...raw.lifeCalendarSettings,
          customMilestones: Array.isArray(raw.lifeCalendarSettings.customMilestones)
            ? raw.lifeCalendarSettings.customMilestones
            : []
        }
      : base.lifeCalendarSettings,
    lifeReflections: raw.lifeReflections && typeof raw.lifeReflections === 'object' ? raw.lifeReflections : {},
    lifeHistoryArchive: raw.lifeHistoryArchive && typeof raw.lifeHistoryArchive === 'object' ? raw.lifeHistoryArchive : {},
    systemFragments:
      Array.isArray(raw.systemFragments) && raw.systemFragments.length > 0
        ? raw.systemFragments
        : INITIAL_SYSTEM_FRAGMENTS,
    founderClaimed: raw.founderClaimed ?? false,
    crateHistory: Array.isArray(raw.crateHistory) ? raw.crateHistory : [],
    crateClaims: Array.isArray(raw.crateClaims) ? raw.crateClaims : [],
    coinTransactions: Array.isArray(raw.coinTransactions) ? raw.coinTransactions.slice(0, 100) : [],
    focusCommand: normalizeFocusCommandData(raw.focusCommand)
  };

  if (!parsed.missions || parsed.missions.length === 0) {
    parsed.missions = defaultMissions;
  } else {
    parsed.missions = parsed.missions.map((m: any) => {
      if (m.id === 'creator' && m.name !== 'Creator Economy') {
        return {
          ...m,
          name: 'Creator Economy',
          icon: '💼',
          description: 'Build valuable skills, create digital assets, participate in freelancing contests, grow your online presence, and eventually earn money.',
          rank: 'Novice Freelancer',
          stats: {
            videosCreated: m.stats?.videosPublished || 0,
            contestsSubmitted: m.stats?.contestsSubmitted || 0,
            contestsWon: m.stats?.contestsWon || 0,
            incomeEarned: m.stats?.incomeEarned || 0,
            deepWorkHours: m.stats?.deepWorkHours || 0,
            skillsLearned: m.stats?.skillsLearned || [],
            ideas: m.stats?.ideas || []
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
          },
          xpNeeded: calculateMissionXpNeeded(m.level || 1)
        };
      }
      return {
        ...m,
        xpNeeded: calculateMissionXpNeeded(m.level || 1)
      };
    });
  }

  if (parsed.inventory && !parsed.inventory.some((i: any) => i.id === 'crate_common')) {
    parsed.inventory.push({
      id: 'crate_common',
      name: 'Operative Supply Crate',
      type: 'crate_common',
      description: 'Standard tactical drop containing essential coins, recovery supplies, and operative gear.',
      quantity: 1,
      rarity: 'common',
      icon: 'Box'
    });
  }

  if (parsed.character) {
    const safeLevel = Math.max(
      1,
      Number.isFinite(Number(parsed.character.level)) ? Math.floor(Number(parsed.character.level)) : 1
    );
    const normalizeStat = (rawStat?: { level?: number; xp?: number; xpNeeded?: number }) => {
      const sLevel = Math.max(1, Number.isFinite(Number(rawStat?.level)) ? Math.floor(Number(rawStat?.level)) : 1);
      const sXp = Math.max(0, Number.isFinite(Number(rawStat?.xp)) ? Number(rawStat?.xp) : 0);
      return {
        level: sLevel,
        xp: sXp,
        xpNeeded: calculateStatXpNeeded(sLevel)
      };
    };

    const existingStats = (parsed.character.stats || {}) as Partial<Character['stats']>;
    // Safe non-destructive migration: preserve earned level, XP, coins, and owned cosmetics
    // while aligning xpNeeded to the canonical escalating curve.
    const safeXp = Math.max(0, Number.isFinite(Number(parsed.character.xp)) ? Number(parsed.character.xp) : 0);
    const canonicalXpNeeded = calculateXpNeeded(safeLevel);

    parsed.character = {
      ...parsed.character,
      name: parsed.character.name || 'Operative',
      avatar: parsed.character.avatar || DEFAULT_ARISE_AVATAR,
      goals: normalizeUserGoals(parsed.character.goals),
      createdAt: parsed.character.createdAt || getTodayDateString(),
      level: safeLevel,
      rank: getRankFromLevel(safeLevel),
      xp: safeXp,
      xpNeeded: canonicalXpNeeded,
      hp: Number.isFinite(Number(parsed.character.hp)) ? Number(parsed.character.hp) : 100,
      maxHp: Number.isFinite(Number(parsed.character.maxHp)) ? Number(parsed.character.maxHp) : 100,
      energy: Number.isFinite(Number(parsed.character.energy)) ? Number(parsed.character.energy) : 50,
      maxEnergy: Number.isFinite(Number(parsed.character.maxEnergy)) ? Number(parsed.character.maxEnergy) : 50,
      coins: Number.isFinite(Number(parsed.character.coins)) ? Math.max(0, Number(parsed.character.coins)) : 0,
      activeTitle: parsed.character.activeTitle || 'The Practitioner',
      titles: Array.isArray(parsed.character.titles) && parsed.character.titles.length > 0
        ? parsed.character.titles
        : ['The Practitioner'],
      equippedFrame: parsed.character.equippedFrame || 'frame_default',
      unlockedFrames: Array.isArray(parsed.character.unlockedFrames) && parsed.character.unlockedFrames.length > 0
        ? parsed.character.unlockedFrames
        : ['frame_default'],
      unlockedThemes: Array.isArray(parsed.character.unlockedThemes) && parsed.character.unlockedThemes.length > 0
        ? parsed.character.unlockedThemes
        : [...STANDARD_FREE_THEMES],
      stats: {
        Strength: normalizeStat(existingStats.Strength),
        Agility: normalizeStat(existingStats.Agility),
        Endurance: normalizeStat(existingStats.Endurance),
        Intelligence: normalizeStat(existingStats.Intelligence),
        Discipline: normalizeStat(existingStats.Discipline),
        Charisma: normalizeStat(existingStats.Charisma),
        Knowledge: normalizeStat(existingStats.Knowledge),
        Faith: normalizeStat(existingStats.Faith),
        Vitality: normalizeStat(existingStats.Vitality),
        Business: normalizeStat(existingStats.Business)
      }
    };
  }

  parsed.personalJourney = normalizePersonalJourney(raw.personalJourney, parsed);

  const { updatedFragments } = evaluateSystemFragments(parsed);
  parsed.systemFragments = updatedFragments;
  const discoveredCount = updatedFragments.filter(f => f.discoveryDate !== null).length;

  if (!parsed.legacyTree) parsed.legacyTree = INITIAL_LEGACY_TREE;
  const { updatedTree: evaluatedTree } = evaluateLegacyTree(parsed);
  parsed.legacyTree = evaluatedTree;

  if (parsed.character) {
    const rawThemes: string[] = Array.isArray(parsed.character.unlockedThemes)
      ? parsed.character.unlockedThemes
      : [];
    const normalizedSet = new Set<string>([...STANDARD_FREE_THEMES, ...rawThemes]);
    if (discoveredCount >= ORIGIN_REQUIRED_FRAGMENTS) {
      normalizedSet.add('origin-protocol');
    } else {
      normalizedSet.delete('origin-protocol');
    }
    parsed.character.unlockedThemes = Array.from(normalizedSet);

    if (
      !isThemeUnlocked(
        parsed.settings.themeMode,
        parsed.character.unlockedThemes,
        discoveredCount
      )
    ) {
      parsed.settings.themeMode = 'dark-cyber';
    }

    const frameCtx = extractFrameEligibilityContext(parsed);
    const { normalizedUnlocked } = resolveAuthorizedFrames(parsed.character.unlockedFrames, frameCtx);
    parsed.character.unlockedFrames = normalizedUnlocked;
    parsed.character.equippedFrame = resolveEquippedFrame(
      parsed.character.equippedFrame,
      normalizedUnlocked
    );

    // Existing-data reconciliation: align active quests & Focus Command selection with
    // current active goals without touching completed missions, XP, coins, or archives.
    return reconcileGoalsAndQuests(parsed).newState;
  }

  return parsed;
}

export default function App() {
  const [state, setState] = useState<AppState>(() => {
    const local = localStorage.getItem('solo-leveling-state');
    if (local) {
      try {
        const parsed = JSON.parse(local);
        if (parsed && parsed.settings) {
          const hydrated = normalizeHydratedAppState(parsed);
          if (hydrated.character) {
            const snapshot = loadActiveTimerSnapshot();
            if (
              snapshot &&
              (!hydrated.focusCommand?.activeTimer ||
                snapshot.startedAtMs >= hydrated.focusCommand.activeTimer.startedAtMs)
            ) {
              const baseFocus = normalizeFocusCommandData(hydrated.focusCommand);
              hydrated.focusCommand = {
                ...baseFocus,
                activeTimer: snapshot
              };
            }
          }
          return hydrated;
        }
      } catch (err) {
        console.error('State parse failed, falling back', err);
      }
    }
    return getInitialState();
  });

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [journeyInitialTab, setJourneyInitialTab] = useState<JourneyDimensionTab>('built');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [pinEntry, setPinEntry] = useState<string>('');
  const [pinError, setPinError] = useState<string>('');

  const [levelUpAlert, setLevelUpAlert] = useState<LevelUpCelebrationData | null>(null);
  const [streakBrokenAlert, setStreakBrokenAlert] = useState<boolean>(false);

  const [isUnlocking, setIsUnlocking] = useState<boolean>(false);
  const [showWelcome, setShowWelcome] = useState<boolean>(false);
  const [isFirstDayOrUnlock, setIsFirstDayOrUnlock] = useState<boolean>(false);
  const [isEditIdentityOpen, setIsEditIdentityOpen] = useState<boolean>(false);

  // Sync Web Audio configuration whenever audio settings change
  useEffect(() => {
    syncSoundSettings(state.settings.soundSettings, state.settings.soundEnabled);
  }, [state.settings.soundSettings, state.settings.soundEnabled]);

  useEffect(() => {
    if (state.character && !isUnlocking) {
      const hasGreetedSession = sessionStorage.getItem('arise_session_greeted');
      if (!hasGreetedSession) {
        sessionStorage.setItem('arise_session_greeted', 'true');
        setIsFirstDayOrUnlock(false);
        setShowWelcome(true);
      }
    }
  }, [state.character, isUnlocking]);

  useEffect(() => {
    try {
      localStorage.setItem('solo-leveling-state', JSON.stringify(state));
    } catch (err) {
      console.warn('[App] LocalStorage write quota reached; state safely buffered.', err);
    }
  }, [state]);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(() => auth.currentUser);
  const prevAuthUidRef = useRef<string | null>(localStorage.getItem('arise_last_auth_uid'));
  const stateRef = useRef<AppState>(state);
  stateRef.current = state;
  const lastAtomicGoalSyncStateRef = useRef<AppState | null>(null);
  const unlockInFlightRef = useRef<boolean>(false);
  const frameActionInFlightRef = useRef<boolean>(false);
  const crateActionInFlightRef = useRef<boolean>(false);
  const questTxInFlightRef = useRef<boolean>(false);
  const revertedTxIdsRef = useRef<Set<string>>(new Set());
  const undoTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const [pendingQuestCompletionId, setPendingQuestCompletionId] = useState<string | null>(null);
  const [isConfirmingQuest, setIsConfirmingQuest] = useState(false);
  const [isUndoingQuest, setIsUndoingQuest] = useState(false);
  const [activeQuestReceipt, setActiveQuestReceipt] = useState<QuestCompletionReceipt | null>(null);
  const [questCompletionFeedback, setQuestCompletionFeedback] = useState<QuestCompletionFeedback | null>(null);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);

      if (!user) {
        // Signed out: clear prior user's local session so another user cannot access their unlocked presets or balances
        if (prevAuthUidRef.current !== null) {
          prevAuthUidRef.current = null;
          localStorage.removeItem('solo-leveling-state');
          localStorage.removeItem('arise_theme');
          localStorage.removeItem('arise_last_cloud_sync');
          localStorage.removeItem('arise_last_auth_uid');
          persistActiveTimerSnapshot(null);
          sessionStorage.removeItem('arise_session_greeted');
          setState(getInitialState());
          setActiveTab('dashboard');
        }
        return;
      }

      const previousUid = prevAuthUidRef.current;
      const isDifferentUser = Boolean(previousUid && previousUid !== user.uid);
      prevAuthUidRef.current = user.uid;
      localStorage.setItem('arise_last_auth_uid', user.uid);

      try {
        const cloudData = await fetchStateFromCloud(user);
        let cloudGoals: UserGoal[] = [];
        try {
          cloudGoals = await fetchUserGoalsFromCloud(user);
        } catch (goalFetchErr) {
          console.warn('[App] Cloud goals subcollection check:', goalFetchErr);
        }

        if (cloudData?.gameState?.character) {
          const authoritativeGoals =
            cloudGoals.length > 0 || cloudData.goalsSubcollectionAuthoritative
              ? cloudGoals
              : cloudData.gameState.character.goals;

          const mergedGameState: AppState = {
            ...cloudData.gameState,
            character: {
              ...cloudData.gameState.character,
              goals: normalizeUserGoals(authoritativeGoals, user.uid)
            }
          };

          const reconciledMerged = reconcileGoalsAndQuests(
            mergedGameState,
            getTodayDateString(),
            user.uid
          ).newState;

          if (isDifferentUser || !stateRef.current.character) {
            handleImportState(reconciledMerged);
            localStorage.setItem('arise_last_cloud_sync', cloudData.lastSyncedAt);
          } else {
            const localSync = localStorage.getItem('arise_last_cloud_sync') || '';
            if (cloudData.lastSyncedAt && (!localSync || cloudData.lastSyncedAt > localSync)) {
              handleImportState(reconciledMerged);
              localStorage.setItem('arise_last_cloud_sync', cloudData.lastSyncedAt);
            } else {
              // Ensure current session is reconciled cleanly against authoritative goals
              const reconciledLocal = reconcileGoalsAndQuests(
                stateRef.current,
                getTodayDateString(),
                user.uid
              ).newState;
              stateRef.current = reconciledLocal;
              setState(reconciledLocal);
            }
          }
        } else if (isDifferentUser) {
          // Different account has no cloud profile yet: isolate cleanly
          localStorage.removeItem('solo-leveling-state');
          localStorage.removeItem('arise_theme');
          localStorage.removeItem('arise_last_cloud_sync');
          persistActiveTimerSnapshot(null);
          setState(getInitialState());
          setActiveTab('dashboard');
        } else if (stateRef.current.character) {
          // Signed-in user with local profile but no Firestore doc yet: initialize profile & goals atomically
          const reconciledInit = reconcileGoalsAndQuests(
            stateRef.current,
            getTodayDateString(),
            user.uid
          ).newState;
          stateRef.current = reconciledInit;
          setState(reconciledInit);
          const savedAt = await commitGoalSyncBatchToCloud(user, reconciledInit);
          localStorage.setItem('arise_last_cloud_sync', savedAt);
        }
      } catch (err) {
        console.warn('[App] Auth cloud hydration check:', err);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!firebaseUser || !state.character) return;
    if (lastAtomicGoalSyncStateRef.current === state) return;
    const timer = setTimeout(() => {
      saveStateToCloud(firebaseUser, state)
        .then((savedAt) => {
          localStorage.setItem('arise_last_cloud_sync', savedAt);
        })
        .catch(err => {
          console.warn('[App] Background cloud auto-sync:', err);
        });
    }, 1200);
    return () => clearTimeout(timer);
  }, [state, firebaseUser]);

  useEffect(() => {
    async function hydratePersistentAvatar() {
      try {
        const storedAvatar = await getAvatarFromStorage();
        if (storedAvatar && state.character && (!state.character.avatar || state.character.avatar === DEFAULT_ARISE_AVATAR)) {
          setState(prev => prev.character ? {
            ...prev,
            character: { ...prev.character, avatar: storedAvatar }
          } : prev);
        }
      } catch (err) {
        console.warn('[App] Failed to hydrate persistent avatar:', err);
      }
    }
    hydratePersistentAvatar();
  }, []);

  useEffect(() => {
    if (state.settings.pinLock) {
      setIsAuthenticated(false);
    } else {
      setIsAuthenticated(true);
    }
  }, [state.settings.pinLock]);

  const hasCharacter = Boolean(state.character);
  useEffect(() => {
    if (hasCharacter && isAuthenticated) {
      setState(prev => {
        if (!prev.character) return prev;
        const today = getTodayDateString();
        const alreadyCheckedToday = prev.streak?.lastActiveDate === today;
        const hasTodayQuests = (prev.quests || []).some(q => q.date === today);
        if (alreadyCheckedToday && hasTodayQuests) {
          return prev;
        }
        const res = checkInDaily(prev);
        if (res.streakBroken) {
          setStreakBrokenAlert(true);
        }
        return res.newState;
      });
    }
  }, [isAuthenticated, hasCharacter]);

  useEffect(() => {
    if (!state.character) return;
    const { updatedTree } = evaluateLegacyTree(state);
    if (
      !state.legacyTree ||
      state.legacyTree.stage !== updatedTree.stage ||
      state.legacyTree.totalLeaves !== updatedTree.totalLeaves ||
      state.legacyTree.milestones.filter(m => m.unlocked).length !== updatedTree.milestones.filter(m => m.unlocked).length ||
      state.legacyTree.relics.filter(r => r.unlocked).length !== updatedTree.relics.filter(r => r.unlocked).length
    ) {
      setState(prev => ({
        ...prev,
        legacyTree: updatedTree
      }));
    }
  }, [
    state.fitnessLogs?.length,
    state.faithLogs?.length,
    state.learningLogs?.length,
    state.businessLogs?.length,
    state.character?.level,
    state.streak?.currentStreak,
    state.quests,
    state.personalJourney?.memories?.length,
    state.personalJourney?.customAccomplishments?.length,
    state.personalJourney?.identity?.longTermAmbitions
  ]);

  useEffect(() => {
    if (!state.character || !isAuthenticated) return;

    const interval = setInterval(() => {
      const today = getTodayDateString();
      setState(current => {
        if (current.character && current.streak.lastActiveDate !== today) {
          const res = checkInDaily(current);
          if (res.streakBroken) {
            setStreakBrokenAlert(true);
          }
          return res.newState;
        }
        return current;
      });
    }, 30000);

    return () => clearInterval(interval);
  }, [isAuthenticated, state.character]);

  const checkAndTriggerLevelUp = (prevState: AppState, nextState: AppState) => {
    const celebration = buildLevelUpCelebrationData(prevState, nextState);
    if (celebration) {
      setLevelUpAlert(celebration);
      playSound('levelUp', prevState.settings.soundEnabled);
      if (celebration.isMajorMilestone) {
        window.setTimeout(() => {
          playSound('achievement', prevState.settings.soundEnabled);
        }, 260);
      }
    }
  };

  const handlePinDigit = (num: string) => {
    playSound('click', state.settings.soundEnabled);
    if (pinEntry.length < 4) {
      const nextPin = pinEntry + num;
      setPinEntry(nextPin);
      setPinError('');

      if (nextPin === state.settings.pinLock) {
        setIsAuthenticated(true);
        playSound('dailyLogin', state.settings.soundEnabled);
      } else if (nextPin.length === 4) {
        setTimeout(() => {
          setPinError('Invalid 4-digit passcode');
          setPinEntry('');
          playSound('failure', state.settings.soundEnabled);
        }, 300);
      }
    }
  };

  const handlePinClear = () => {
    setPinEntry('');
    playSound('click', state.settings.soundEnabled);
  };

  const handleUpdateAvatar = async (newAvatar: string) => {
    try {
      if (newAvatar && newAvatar !== DEFAULT_ARISE_AVATAR) {
        await saveAvatarToStorage(newAvatar);
      } else {
        await removeAvatarFromStorage();
      }
    } catch (storageErr) {
      console.warn('[App] avatarStorage save failed:', storageErr);
    }

    setState(prev => {
      if (!prev.character) return prev;
      return {
        ...prev,
        character: {
          ...prev.character,
          avatar: newAvatar
        }
      };
    });
  };

  const handleSystemInitialize = (
    {
      name,
      birthDate,
      age,
      avatar,
      goals,
      missions
    }: {
      name: string;
      birthDate: string;
      age: number;
      avatar?: string;
      goals?: UserGoal[];
      missions?: Mission[];
    },
    isNewUnlock: boolean = true
  ) => {
    const today = getTodayDateString();

    if (avatar && avatar !== DEFAULT_ARISE_AVATAR) {
      saveAvatarToStorage(avatar).catch(err => {
        console.warn('[App] Failed to save initial avatar to storage:', err);
      });
    }

    const normalizedOnboardingGoals = normalizeUserGoals(goals, firebaseUser?.uid);

    const initialCharacter: Character = {
      name,
      avatar: avatar || DEFAULT_ARISE_AVATAR,
      birthDate,
      age,
      goals: normalizedOnboardingGoals,
      createdAt: today,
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
      titles: ['The Practitioner', 'Novice Builder'],
      equippedFrame: 'frame_default',
      unlockedFrames: ['frame_default'],
      unlockedThemes: [...STANDARD_FREE_THEMES],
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

    if (isNewUnlock) {
      setIsUnlocking(true);
      setIsFirstDayOrUnlock(true);
      sessionStorage.setItem('arise_session_greeted', 'true');
    }

    setState(prev => {
      const lifeCal = prev.lifeCalendarSettings || {
        expectedLifespanYears: 60,
        birthDate,
        themeColor: 'cyan',
        showStats: true,
        showMotivations: true,
        customMilestones: []
      };

      const resolvedMissions = (missions && missions.length > 0)
        ? missions
        : (prev.missions || defaultMissions);

      const nextState: AppState = {
        ...prev,
        character: initialCharacter,
        missions: resolvedMissions,
        lifeCalendarSettings: {
          ...lifeCal,
          birthDate
        },
        streak: {
          currentStreak: 1,
          longestStreak: 1,
          lastActiveDate: today,
          weeklyStreak: 1,
          monthlyStreak: 1
        },
        systemFragments: prev.systemFragments || INITIAL_SYSTEM_FRAGMENTS,
        founderClaimed: prev.founderClaimed || false
      };

      nextState.quests = generateDailyQuests(nextState, today);
      return nextState;
    });
  };

  const persistQuestStateImmediately = (nextState: AppState) => {
    try {
      localStorage.setItem('solo-leveling-state', JSON.stringify(nextState));
    } catch (err) {
      console.warn('[App] Immediate quest persistence to localStorage failed:', err);
    }

    if (firebaseUser && nextState.character) {
      saveStateToCloud(firebaseUser, nextState)
        .then((savedAt) => {
          localStorage.setItem('arise_last_cloud_sync', savedAt);
        })
        .catch((err) => {
          console.warn('[App] Immediate quest cloud sync failed:', err);
        });
    }
  };

  const showQuestFeedback = (feedback: QuestCompletionFeedback, durationMs: number = 3800) => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    setQuestCompletionFeedback(feedback);
    feedbackTimerRef.current = window.setTimeout(() => {
      setQuestCompletionFeedback(null);
      feedbackTimerRef.current = null;
    }, durationMs);
  };

  // Step 1: Clicking an incomplete quest opens confirmation without modifying state or awarding rewards.
  // Clicking an already-completed quest is a safe no-op (never re-awards XP/coins).
  const handleToggleQuest = (questId: string) => {
    if (questTxInFlightRef.current) return;
    const current = stateRef.current;
    const targetQuest = current.quests.find(q => q.id === questId);
    if (!targetQuest || targetQuest.completed) return;

    playSound('click', current.settings.soundEnabled);
    setPendingQuestCompletionId(questId);
  };

  const handleCancelQuestCompletion = () => {
    if (questTxInFlightRef.current) return;
    playSound('click', stateRef.current.settings.soundEnabled);
    setPendingQuestCompletionId(null);
  };

  // Step 2: Explicitly confirming completion executes the atomic transaction once and opens the 10s UNDO window.
  const handleConfirmQuestCompletion = () => {
    const questId = pendingQuestCompletionId;
    if (!questId || questTxInFlightRef.current) return;

    questTxInFlightRef.current = true;
    setIsConfirmingQuest(true);

    try {
      const prevState = stateRef.current;
      const res = completeQuestTransaction(prevState, questId);

      if (!res.success || !res.receipt) {
        setPendingQuestCompletionId(null);
        return;
      }

      stateRef.current = res.newState;
      setState(res.newState);
      persistQuestStateImmediately(res.newState);
      checkAndTriggerLevelUp(prevState, res.newState);

      if (res.allDailyComplete) {
        playSound('allDailyComplete', prevState.settings.soundEnabled);
      }

      setPendingQuestCompletionId(null);

      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = null;
      }
      setQuestCompletionFeedback(null);

      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
      const receipt = res.receipt;
      setActiveQuestReceipt(receipt);
      undoTimerRef.current = window.setTimeout(() => {
        setActiveQuestReceipt((currentReceipt) =>
          currentReceipt?.txId === receipt.txId ? null : currentReceipt
        );
        undoTimerRef.current = null;
      }, QUEST_UNDO_WINDOW_MS);
    } finally {
      questTxInFlightRef.current = false;
      setIsConfirmingQuest(false);
    }
  };

  // Step 3: Safe, single-use transactional undo within the 10-second protection window.
  const handleUndoQuestCompletion = () => {
    const receipt = activeQuestReceipt;
    if (!receipt || questTxInFlightRef.current || revertedTxIdsRef.current.has(receipt.txId)) {
      return;
    }

    questTxInFlightRef.current = true;
    setIsUndoingQuest(true);

    try {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
        undoTimerRef.current = null;
      }

      const currentState = stateRef.current;
      const undoRes = undoQuestCompletionTransaction(currentState, receipt);
      setActiveQuestReceipt(null);

      if (!undoRes.success) {
        playSound('failure', currentState.settings.soundEnabled);
        showQuestFeedback(
          {
            type: 'error',
            title: 'UNDO UNAVAILABLE',
            message: undoRes.error || 'Cannot safely reverse this completion due to a dependent progression change.'
          },
          5000
        );
        return;
      }

      revertedTxIdsRef.current.add(receipt.txId);
      stateRef.current = undoRes.newState;
      setState(undoRes.newState);
      persistQuestStateImmediately(undoRes.newState);

      if (receipt.triggeredLevelUp) {
        setLevelUpAlert(null);
      }

      playSound('click', currentState.settings.soundEnabled);
      showQuestFeedback(
        {
          type: 'reverted',
          title: 'COMPLETION REVERSED',
          message: `Restored mission to incomplete and reversed +${receipt.xpAwarded} XP / +${receipt.coinsAwarded} CR.`
        },
        3500
      );
    } finally {
      questTxInFlightRef.current = false;
      setIsUndoingQuest(false);
    }
  };

  const handleDismissQuestToast = () => {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
    setActiveQuestReceipt(null);
    setQuestCompletionFeedback(null);
  };

  const handleAddQuest = (
    text: string,
    difficulty: 'easy' | 'medium' | 'hard' | 'extreme',
    category: keyof Character['stats']
  ) => {
    const tier = QUEST_REWARD_TIERS[difficulty] || QUEST_REWARD_TIERS.easy;
    const xpReward = tier.xp;
    const coinReward = tier.coins;

    const newQ = {
      id: `custom_${Date.now()}`,
      text,
      difficulty,
      category,
      completed: false,
      date: getTodayDateString(),
      xpReward,
      coinReward
    };

    setState(prev => ({
      ...prev,
      quests: [newQ, ...prev.quests]
    }));
  };

  const handleRollQuests = () => {
    const today = getTodayDateString();
    setState(prev => {
      const fresh = generateDailyQuests(prev, today);
      const merged: AppState = {
        ...prev,
        quests: mergeDailyQuestsPreservingProgress(prev.quests, fresh, today, prev.character?.goals)
      };
      return reconcileGoalsAndQuests(merged, today, firebaseUser?.uid).newState;
    });
  };

  const handleUpdateQuestPlanner = (updates: any) => {
    setState(prev => {
      const updatedPlanner = {
        ...(prev.questPlanner || {
          hscCountdownDays: 210,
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
        }),
        ...updates
      };
      const today = getTodayDateString();
      const tempState = { ...prev, questPlanner: updatedPlanner };
      const freshQuests = generateDailyQuests(tempState, today);
      const merged: AppState = {
        ...tempState,
        quests: mergeDailyQuestsPreservingProgress(prev.quests, freshQuests, today, prev.character?.goals)
      };
      return reconcileGoalsAndQuests(merged, today, firebaseUser?.uid).newState;
    });
  };

  // ==========================================
  // UNIFIED GOAL MANAGEMENT HANDLERS (AUTO-SYNCHRONIZED)
  // ==========================================

  const commitGoalMutation = (
    nextState: AppState,
    options?: {
      deletedGoalId?: string;
    }
  ) => {
    lastAtomicGoalSyncStateRef.current = nextState;
    stateRef.current = nextState;
    setState(nextState);

    // Cancel any open quest confirmation dialog if that quest was withdrawn during reconciliation
    setPendingQuestCompletionId((prevPendingId) => {
      if (!prevPendingId) return null;
      const latest = nextState.quests.find((q) => q.id === prevPendingId);
      if (!latest || !isQuestEligibleForActiveDisplay(latest, nextState.character?.goals)) {
        return null;
      }
      return prevPendingId;
    });

    try {
      localStorage.setItem('solo-leveling-state', JSON.stringify(nextState));
    } catch (err) {
      console.warn('[App] Immediate goal state localStorage persistence failed:', err);
    }

    if (firebaseUser) {
      commitGoalSyncBatchToCloud(firebaseUser, nextState, {
        deletedGoalIds: options?.deletedGoalId ? [options.deletedGoalId] : undefined
      })
        .then((syncedAt) => {
          localStorage.setItem('arise_last_cloud_sync', syncedAt);
        })
        .catch((err) => {
          console.warn('[App] Atomic cloud goal/quest batch sync failed:', err);
        });
    }
  };

  const handleAddGoal = (draft: GoalDraftInput) => {
    const today = getTodayDateString();
    const res = addUserGoal(stateRef.current, draft, firebaseUser?.uid, today);
    if (!res.success) return { success: false, error: res.error };

    commitGoalMutation(res.newState);
    return { success: true };
  };

  const handleEditGoal = (goalId: string, updates: GoalDraftInput) => {
    const today = getTodayDateString();
    const res = editUserGoal(stateRef.current, goalId, updates, firebaseUser?.uid, today);
    if (!res.success) return { success: false, error: res.error };
    commitGoalMutation(res.newState);
    return { success: true };
  };

  const handlePauseGoal = (goalId: string) => {
    const today = getTodayDateString();
    const res = pauseUserGoal(stateRef.current, goalId, firebaseUser?.uid, today);
    if (!res.success) return { success: false, error: res.error };
    commitGoalMutation(res.newState);
    return { success: true, affectedActiveQuestsCount: res.affectedActiveQuestsCount };
  };

  const handleResumeGoal = (goalId: string) => {
    const today = getTodayDateString();
    const res = resumeUserGoal(stateRef.current, goalId, firebaseUser?.uid, today);
    if (!res.success) return { success: false, error: res.error };
    commitGoalMutation(res.newState);
    return { success: true };
  };

  const handleArchiveGoal = (goalId: string) => {
    const today = getTodayDateString();
    const res = archiveUserGoal(stateRef.current, goalId, firebaseUser?.uid, today);
    if (!res.success) return { success: false, error: res.error };
    commitGoalMutation(res.newState);
    return { success: true, affectedActiveQuestsCount: res.affectedActiveQuestsCount };
  };

  const handleRestoreGoal = (goalId: string) => {
    const today = getTodayDateString();
    const res = restoreUserGoal(stateRef.current, goalId, firebaseUser?.uid, today);
    if (!res.success) return { success: false, error: res.error };
    commitGoalMutation(res.newState);
    return { success: true };
  };

  const handleDeleteGoal = (goalId: string) => {
    const today = getTodayDateString();
    const res = deleteUserGoal(stateRef.current, goalId, firebaseUser?.uid, today);
    if (!res.success) return { success: false, error: res.error };
    commitGoalMutation(res.newState, { deletedGoalId: goalId });
    return { success: true, affectedActiveQuestsCount: res.affectedActiveQuestsCount };
  };

  const handleSetPrimaryGoal = (goalId: string) => {
    const today = getTodayDateString();
    const res = setPrimaryUserGoal(stateRef.current, goalId, firebaseUser?.uid, today);
    if (!res.success) return { success: false, error: res.error };
    commitGoalMutation(res.newState);
    return { success: true };
  };

  const handleReorderGoal = (goalId: string, direction: 'up' | 'down') => {
    const today = getTodayDateString();
    const res = reorderUserGoalPriority(stateRef.current, goalId, direction, firebaseUser?.uid, today);
    if (!res.success) return { success: false, error: res.error };
    commitGoalMutation(res.newState);
    return { success: true };
  };

  const handleSyncGoalQuests = async (): Promise<{ success: boolean; message: string }> => {
    const today = getTodayDateString();

    try {
      if (firebaseUser) {
        const { reconciledState, summary, syncedAt } = await reconcileUserGoalsAndQuestsInCloud(
          firebaseUser,
          stateRef.current,
          today
        );
        lastAtomicGoalSyncStateRef.current = reconciledState;
        stateRef.current = reconciledState;
        setState(reconciledState);
        localStorage.setItem('solo-leveling-state', JSON.stringify(reconciledState));
        localStorage.setItem('arise_last_cloud_sync', syncedAt);

        const parts = [`${summary.activeGoalsCount} active goal${summary.activeGoalsCount === 1 ? '' : 's'}`];
        if (summary.addedQuestsCount > 0) parts.push(`${summary.addedQuestsCount} added`);
        if (summary.updatedQuestsCount > 0) parts.push(`${summary.updatedQuestsCount} updated`);
        if (summary.withdrawnQuestsCount > 0) parts.push(`${summary.withdrawnQuestsCount} withdrawn`);

        return {
          success: true,
          message: `Reconciled Daily Quests & Focus Command with cloud (${parts.join(' · ')}). Completed history preserved.`
        };
      }

      const { newState, summary } = reconcileGoalsAndQuests(stateRef.current, today);
      stateRef.current = newState;
      setState(newState);
      localStorage.setItem('solo-leveling-state', JSON.stringify(newState));

      const parts = [`${summary.activeGoalsCount} active goal${summary.activeGoalsCount === 1 ? '' : 's'}`];
      if (summary.addedQuestsCount > 0) parts.push(`${summary.addedQuestsCount} added`);
      if (summary.updatedQuestsCount > 0) parts.push(`${summary.updatedQuestsCount} updated`);
      if (summary.withdrawnQuestsCount > 0) parts.push(`${summary.withdrawnQuestsCount} withdrawn`);

      return {
        success: true,
        message: `Reconciled Daily Quests & Focus Command (${parts.join(' · ')}). Completed history preserved.`
      };
    } catch (err: any) {
      console.warn('[App] Manual goal/quest reconciliation failed:', err);
      return {
        success: false,
        message: err?.message
          ? `Synchronization failed: ${err.message}`
          : 'Unable to reconcile with cloud right now. Please try again.'
      };
    }
  };

  const handleDismissGoalQuest = (questId: string) => {
    const res = dismissIncompleteGoalQuest(stateRef.current, questId);
    if (!res.success) return;
    commitGoalMutation(res.newState);
  };

  const handleConsumeItem = (itemId: string) => {
    const res = consumeItem(state, itemId);
    if (res.success) {
      setState(res.newState);
      playSound('xpEarned', state.settings.soundEnabled);
    }
  };

  const handleOpenChest = async (
    chestId: SupplyCrateId
  ): Promise<{ success: boolean; loot: CrateOpenLoot | null; error?: string }> => {
    const current = stateRef.current;
    if (!current.character) {
      return { success: false, loot: null, error: 'Operative profile not initialized.' };
    }

    if (crateActionInFlightRef.current) {
      return { success: false, loot: null, error: 'Another supply cache action is already in progress.' };
    }
    crateActionInFlightRef.current = true;

    try {
      if (firebaseUser) {
        let txRes = await openSupplyCrateWithTransaction(firebaseUser, chestId);
        if (!txRes.success && txRes.error?.includes('Cloud profile not synchronized')) {
          await saveStateToCloud(firebaseUser, current);
          txRes = await openSupplyCrateWithTransaction(firebaseUser, chestId);
        }

        if (!txRes.success || !txRes.loot || !txRes.newState) {
          playSound('failure', current.settings.soundEnabled);
          return {
            success: false,
            loot: null,
            error: txRes.error || 'You do not own an available supply cache of this tier.'
          };
        }

        setState(txRes.newState);
        checkAndTriggerLevelUp(current, txRes.newState);
        localStorage.setItem('arise_last_cloud_sync', new Date().toISOString());
        return { success: true, loot: txRes.loot };
      }

      const res = openChest(current, chestId);
      if (!res.success || !res.loot) {
        playSound('failure', current.settings.soundEnabled);
        return {
          success: false,
          loot: null,
          error: res.error || 'You do not own an available supply cache of this tier.'
        };
      }

      setState(res.newState);
      checkAndTriggerLevelUp(current, res.newState);
      return { success: true, loot: res.loot };
    } catch (err: any) {
      console.error('[App] Supply cache open failed:', err);
      playSound('failure', current.settings.soundEnabled);
      return {
        success: false,
        loot: null,
        error: err?.message || 'Failed to open supply cache.'
      };
    } finally {
      crateActionInFlightRef.current = false;
    }
  };

  const handleClaimEarnedCrate = async (
    claimKey: string
  ): Promise<{ success: boolean; crateId?: SupplyCrateId; alreadyClaimed?: boolean; error?: string }> => {
    const current = stateRef.current;
    if (!current.character) {
      return { success: false, error: 'Operative profile not initialized.' };
    }

    if (crateActionInFlightRef.current) {
      return { success: false, error: 'Another supply cache action is already in progress.' };
    }
    crateActionInFlightRef.current = true;

    try {
      const todayKey = getLocalDateKey();
      const localCheck = claimEarnedCrateInState(current, claimKey, todayKey);
      if (!localCheck.success) {
        playSound('failure', current.settings.soundEnabled);
        return {
          success: false,
          alreadyClaimed: localCheck.alreadyClaimed,
          error: localCheck.error || 'Milestone requirement not verified.'
        };
      }

      if (firebaseUser) {
        let txRes = await claimEarnedCrateWithTransaction(firebaseUser, claimKey, todayKey);
        if (!txRes.success && txRes.error?.includes('Cloud profile not synchronized')) {
          await saveStateToCloud(firebaseUser, current);
          txRes = await claimEarnedCrateWithTransaction(firebaseUser, claimKey, todayKey);
        }

        if (!txRes.success) {
          playSound('failure', current.settings.soundEnabled);
          return {
            success: false,
            alreadyClaimed: txRes.alreadyClaimed,
            error: txRes.error || 'Could not claim earned supply cache.'
          };
        }

        setState((prev) => ({
          ...prev,
          inventory: txRes.inventory || prev.inventory,
          crateClaims: txRes.crateClaims || prev.crateClaims
        }));
        localStorage.setItem('arise_last_cloud_sync', new Date().toISOString());
        return {
          success: true,
          crateId: txRes.crateId,
          alreadyClaimed: txRes.alreadyClaimed
        };
      }

      setState(localCheck.newState);
      return { success: true, crateId: localCheck.crateId };
    } catch (err: any) {
      console.error('[App] Supply cache milestone claim failed:', err);
      playSound('failure', current.settings.soundEnabled);
      return {
        success: false,
        error: err?.message || 'Could not verify and claim supply cache.'
      };
    } finally {
      crateActionInFlightRef.current = false;
    }
  };

  const handleEquipTitle = (title: string) => {
    setState(prev => {
      if (!prev.character) return prev;
      return {
        ...prev,
        character: {
          ...prev.character,
          activeTitle: title
        }
      };
    });
  };

  const handleUnlockTheme = async (
    theme: ThemeMode
  ): Promise<{ success: boolean; error?: string; alreadyUnlocked?: boolean }> => {
    if (unlockInFlightRef.current) {
      return { success: false, error: 'Unlock already in progress.' };
    }

    const catalogItem = getThemeCatalogItem(theme);
    if (!catalogItem) {
      return { success: false, error: 'Preset not found.' };
    }

    if (catalogItem.id === 'origin-protocol' || catalogItem.category === 'Mythic') {
      return {
        success: false,
        error: 'Origin Sovereign requires 100 System Fragments and cannot be unlocked with coins.'
      };
    }

    const currentChar = stateRef.current.character;
    if (!currentChar) {
      return { success: false, error: 'Initialize an operator profile first.' };
    }

    const currentUnlocked = Array.from(
      new Set([...STANDARD_FREE_THEMES, ...(currentChar.unlockedThemes || [])])
    );
    if (currentUnlocked.includes(theme)) {
      return { success: true, alreadyUnlocked: true };
    }

    unlockInFlightRef.current = true;
    try {
      if (firebaseUser) {
        // Ensure latest earned balance is synced if the user has never created their cloud doc yet
        const result = await unlockThemeWithTransaction(firebaseUser, theme);
        if (!result.success) {
          if (typeof result.coins === 'number' && result.error?.startsWith('Insufficient Coins')) {
            setState(prev =>
              prev.character
                ? { ...prev, character: { ...prev.character, coins: result.coins } }
                : prev
            );
          }
          playSound('failure', stateRef.current.settings.soundEnabled);
          return { success: false, error: result.error || 'Could not complete unlock.' };
        }

        setState(prev => {
          if (!prev.character) return prev;
          return {
            ...prev,
            character: {
              ...prev.character,
              coins: result.coins,
              unlockedThemes: result.unlockedThemes
            }
          };
        });

        if (!result.alreadyUnlocked) {
          playSound('achievement', stateRef.current.settings.soundEnabled);
        }
        return { success: true, alreadyUnlocked: result.alreadyUnlocked };
      }

      // Guest Mode atomic functional update using canonical catalog price (never trusting client cost)
      let outcome: { success: boolean; error?: string; alreadyUnlocked?: boolean } = {
        success: false,
        error: 'Unable to unlock preset.'
      };

      setState(prev => {
        if (!prev.character) {
          outcome = { success: false, error: 'No operator profile found.' };
          return prev;
        }
        const existingThemes = Array.from(
          new Set([...STANDARD_FREE_THEMES, ...(prev.character.unlockedThemes || [])])
        );
        if (existingThemes.includes(theme)) {
          outcome = { success: true, alreadyUnlocked: true };
          return prev;
        }
        if (prev.character.coins < catalogItem.price) {
          const shortfall = catalogItem.price - prev.character.coins;
          outcome = {
            success: false,
            error: `Insufficient Coins: ${shortfall.toLocaleString()} more Coins required to unlock ${catalogItem.name}.`
          };
          return prev;
        }

        const nextCoins = Math.max(0, prev.character.coins - catalogItem.price);
        const nextThemes = [...existingThemes, theme];
        outcome = { success: true, alreadyUnlocked: false };
        playSound('achievement', prev.settings.soundEnabled);

        return {
          ...prev,
          character: {
            ...prev.character,
            coins: nextCoins,
            unlockedThemes: nextThemes
          }
        };
      });

      if (!outcome.success) {
        playSound('failure', stateRef.current.settings.soundEnabled);
      }
      return outcome;
    } finally {
      unlockInFlightRef.current = false;
    }
  };

  const handleActivateTheme = async (
    theme: ThemeMode
  ): Promise<{ success: boolean; error?: string }> => {
    const current = stateRef.current;
    const discoveredCount = (current.systemFragments || []).filter(
      f => f.discoveryDate !== null
    ).length;
    const unlockedList = current.character?.unlockedThemes || STANDARD_FREE_THEMES;

    if (!isThemeUnlocked(theme, unlockedList, discoveredCount)) {
      playSound('failure', current.settings.soundEnabled);
      return { success: false, error: 'This preset must be unlocked before activating.' };
    }

    localStorage.setItem('arise_theme', theme);
    setState(prev => ({
      ...prev,
      settings: {
        ...prev.settings,
        themeMode: theme
      }
    }));

    if (firebaseUser) {
      try {
        await saveThemeSelectionToCloud(firebaseUser, theme);
        localStorage.setItem('arise_last_cloud_sync', new Date().toISOString());
      } catch (err) {
        console.warn('[App] Immediate theme cloud persistence failed:', err);
      }
    }

    return { success: true };
  };

  const handleEquipFrame = async (
    frameId: string
  ): Promise<{ success: boolean; error?: string }> => {
    const current = stateRef.current;
    if (!current.character) {
      return { success: false, error: 'Operative profile not initialized.' };
    }

    const catalogItem = getFrameCatalogItem(frameId);
    if (!catalogItem) {
      return { success: false, error: 'Selected identity frame does not exist.' };
    }

    const ctx = extractFrameEligibilityContext(current);
    const { normalizedUnlocked } = resolveAuthorizedFrames(current.character.unlockedFrames, ctx);

    if (!isFrameOwned(frameId, normalizedUnlocked)) {
      playSound('failure', current.settings.soundEnabled);
      return { success: false, error: `${catalogItem.name} must be unlocked before equipping.` };
    }

    if (frameActionInFlightRef.current) {
      return { success: false, error: 'Another frame update is already in progress.' };
    }
    frameActionInFlightRef.current = true;

    try {
      const previousFrame = current.character.equippedFrame || DEFAULT_FRAME_ID;

      // Optimistic local state update for zero-latency cross-app rendering
      setState(prev => {
        if (!prev.character) return prev;
        return {
          ...prev,
          character: {
            ...prev.character,
            unlockedFrames: normalizedUnlocked,
            equippedFrame: frameId
          }
        };
      });

      if (firebaseUser) {
        const res = await saveEquippedFrameToCloud(firebaseUser, frameId);
        if (!res.success) {
          // Roll back if server rejected ownership
          setState(prev => {
            if (!prev.character) return prev;
            return {
              ...prev,
              character: {
                ...prev.character,
                equippedFrame: previousFrame
              }
            };
          });
          playSound('failure', current.settings.soundEnabled);
          return { success: false, error: res.error || 'Could not persist equipped frame.' };
        }
        localStorage.setItem('arise_last_cloud_sync', new Date().toISOString());
        // Sync to active Guild member record so teammates see the updated frame
        void syncUserGuildMemberFrame(firebaseUser.uid, frameId, current.character.avatar);
      }

      playSound('click', current.settings.soundEnabled);
      return { success: true };
    } catch (err: any) {
      console.error('[App] Equip frame failed:', err);
      return { success: false, error: err?.message || 'Failed to save equipped identity frame.' };
    } finally {
      frameActionInFlightRef.current = false;
    }
  };

  const handleUnlockFrameWithCoins = async (
    frameId: string,
    _clientCost?: number
  ): Promise<{ success: boolean; error?: string; alreadyUnlocked?: boolean }> => {
    const current = stateRef.current;
    if (!current.character) {
      return { success: false, error: 'Operative profile not initialized.' };
    }

    const catalogItem = getFrameCatalogItem(frameId);
    if (!catalogItem) {
      return { success: false, error: 'Identity frame not found in catalog.' };
    }

    if (!isFrameCoinPurchasable(catalogItem) || typeof catalogItem.coinCost !== 'number') {
      playSound('failure', current.settings.soundEnabled);
      return {
        success: false,
        error: `${catalogItem.name} cannot be purchased with coins (${catalogItem.unlockRequirement}).`
      };
    }

    if (frameActionInFlightRef.current) {
      return { success: false, error: 'A transaction is already in progress. Please wait.' };
    }
    frameActionInFlightRef.current = true;

    try {
      const canonicalCost = catalogItem.coinCost;
      const ctx = extractFrameEligibilityContext(current);
      const { normalizedUnlocked } = resolveAuthorizedFrames(current.character.unlockedFrames, ctx);

      if (isFrameOwned(frameId, normalizedUnlocked)) {
        return { success: true, alreadyUnlocked: true };
      }

      const purchaseEval = evaluateFramePurchaseEligibility(catalogItem, ctx);
      if (!purchaseEval.purchasable || !purchaseEval.eligible) {
        playSound('failure', current.settings.soundEnabled);
        return {
          success: false,
          error: purchaseEval.requirementError || `${catalogItem.name} progression requirements not met.`
        };
      }

      if (current.character.coins < canonicalCost) {
        const shortfall = canonicalCost - current.character.coins;
        playSound('failure', current.settings.soundEnabled);
        return {
          success: false,
          error: `Insufficient Coins: ${shortfall.toLocaleString()} more Coins required to unlock ${catalogItem.name}.`
        };
      }

      // Signed-in mode: server-authoritative atomic Firestore transaction
      if (firebaseUser) {
        let txResult = await unlockFrameWithTransaction(firebaseUser, frameId, true);

        // If cloud profile hasn't been created yet, sync once and retry atomically
        if (
          !txResult.success &&
          txResult.error?.includes('Cloud profile not synchronized')
        ) {
          await saveStateToCloud(firebaseUser, current);
          txResult = await unlockFrameWithTransaction(firebaseUser, frameId, true);
        }

        if (!txResult.success) {
          playSound('failure', current.settings.soundEnabled);
          return { success: false, error: txResult.error || 'Purchase transaction failed.' };
        }

        setState(prev => {
          if (!prev.character) return prev;
          return {
            ...prev,
            character: {
              ...prev.character,
              coins: txResult.coins,
              unlockedFrames: txResult.unlockedFrames,
              equippedFrame: txResult.equippedFrame || frameId
            }
          };
        });
        localStorage.setItem('arise_last_cloud_sync', new Date().toISOString());
        void syncUserGuildMemberFrame(
          firebaseUser.uid,
          txResult.equippedFrame || frameId,
          current.character.avatar
        );
        playSound('achievement', current.settings.soundEnabled);
        return { success: true, alreadyUnlocked: txResult.alreadyUnlocked };
      }

      // Guest mode: single atomic functional state update with strict balance & duplicate guards
      let localSuccess = false;
      let localAlreadyOwned = false;
      let localError: string | undefined;

      setState(prev => {
        if (!prev.character) {
          localError = 'Operative profile not initialized.';
          return prev;
        }
        const prevCtx = extractFrameEligibilityContext(prev);
        const { normalizedUnlocked: prevOwned } = resolveAuthorizedFrames(
          prev.character.unlockedFrames,
          prevCtx
        );

        if (isFrameOwned(frameId, prevOwned)) {
          localSuccess = true;
          localAlreadyOwned = true;
          return prev;
        }

        const prevPurchaseEval = evaluateFramePurchaseEligibility(catalogItem, prevCtx);
        if (!prevPurchaseEval.purchasable || !prevPurchaseEval.eligible) {
          localError = prevPurchaseEval.requirementError || `Progression requirements not met for ${catalogItem.name}.`;
          return prev;
        }

        if (prev.character.coins < canonicalCost) {
          const shortfall = canonicalCost - prev.character.coins;
          localError = `Insufficient Coins: ${shortfall.toLocaleString()} more Coins required to unlock ${catalogItem.name}.`;
          return prev;
        }

        const nextCoins = prev.character.coins - canonicalCost;
        localSuccess = true;
        return {
          ...prev,
          coinTransactions: appendCoinTransaction(prev.coinTransactions, {
            type: 'spend',
            amount: canonicalCost,
            balanceAfter: nextCoins,
            source: `Identity Frame: ${catalogItem.name}`,
            referenceId: frameId
          }),
          character: {
            ...prev.character,
            coins: nextCoins,
            unlockedFrames: Array.from(new Set([...prevOwned, frameId])),
            equippedFrame: frameId
          }
        };
      });

      if (!localSuccess) {
        playSound('failure', current.settings.soundEnabled);
        return { success: false, error: localError || 'Unable to complete purchase.' };
      }

      playSound('achievement', current.settings.soundEnabled);
      return { success: true, alreadyUnlocked: localAlreadyOwned };
    } catch (err: any) {
      console.error('[App] Frame unlock transaction failed:', err);
      playSound('failure', current.settings.soundEnabled);
      return { success: false, error: err?.message || 'Transaction failed. No coins were deducted.' };
    } finally {
      frameActionInFlightRef.current = false;
    }
  };

  const handleClaimProgressionFrame = async (
    frameId: string
  ): Promise<{ success: boolean; error?: string; alreadyUnlocked?: boolean }> => {
    const current = stateRef.current;
    if (!current.character) {
      return { success: false, error: 'Operative profile not initialized.' };
    }

    const catalogItem = getFrameCatalogItem(frameId);
    if (!catalogItem) {
      return { success: false, error: 'Identity frame not found in catalog.' };
    }

    if (frameActionInFlightRef.current) {
      return { success: false, error: 'Another frame update is already in progress.' };
    }
    frameActionInFlightRef.current = true;

    try {
      const ctx = extractFrameEligibilityContext(current);
      const evalRes = evaluateFrameProgression(catalogItem, ctx);

      if (!evalRes.eligible) {
        playSound('failure', current.settings.soundEnabled);
        return {
          success: false,
          error: evalRes.requirementError || `Unlock requirement not met: ${catalogItem.unlockRequirement}`
        };
      }

      if (firebaseUser) {
        let txRes = await claimProgressionFrameWithTransaction(firebaseUser, frameId);
        if (!txRes.success && txRes.error?.includes('Cloud profile not synchronized')) {
          await saveStateToCloud(firebaseUser, current);
          txRes = await claimProgressionFrameWithTransaction(firebaseUser, frameId);
        }
        if (!txRes.success) {
          playSound('failure', current.settings.soundEnabled);
          return { success: false, error: txRes.error || 'Could not claim identity frame.' };
        }

        setState(prev => {
          if (!prev.character) return prev;
          return {
            ...prev,
            character: {
              ...prev.character,
              unlockedFrames: txRes.unlockedFrames
            }
          };
        });
        localStorage.setItem('arise_last_cloud_sync', new Date().toISOString());
        playSound('achievement', current.settings.soundEnabled);
        return { success: true, alreadyUnlocked: txRes.alreadyUnlocked };
      }

      setState(prev => {
        if (!prev.character) return prev;
        const prevOwned = Array.from(
          new Set([DEFAULT_FRAME_ID, ...(prev.character.unlockedFrames || []), frameId])
        );
        return {
          ...prev,
          character: {
            ...prev.character,
            unlockedFrames: prevOwned
          }
        };
      });
      playSound('achievement', current.settings.soundEnabled);
      return { success: true };
    } catch (err: any) {
      console.error('[App] Progression frame claim failed:', err);
      return { success: false, error: err?.message || 'Could not claim identity frame.' };
    } finally {
      frameActionInFlightRef.current = false;
    }
  };

  const handleClaimFounder = async (): Promise<{ success: boolean; error?: string }> => {
    const current = stateRef.current;
    if (!current.character) {
      return { success: false, error: 'Operative profile not initialized.' };
    }
    if (current.founderClaimed) {
      return { success: true };
    }

    if (!firebaseUser) {
      playSound('failure', current.settings.soundEnabled);
      return {
        success: false,
        error: 'Founder Vanguard 001 is restricted to verified ARISE Cloud accounts. Sign in with Google first.'
      };
    }

    if (frameActionInFlightRef.current) {
      return { success: false, error: 'Verification already in progress.' };
    }
    frameActionInFlightRef.current = true;

    try {
      let txRes = await claimFounderAllocationWithTransaction(firebaseUser);
      if (!txRes.success && txRes.error?.includes('Cloud profile not synchronized')) {
        await saveStateToCloud(firebaseUser, current);
        txRes = await claimFounderAllocationWithTransaction(firebaseUser);
      }

      if (!txRes.success) {
        playSound('failure', current.settings.soundEnabled);
        return { success: false, error: txRes.error || 'Unable to verify Founder Collection eligibility.' };
      }

      const today = getTodayDateString();
      setState(prev => {
        if (!prev.character) return prev;
        const currentTitles = Array.from(new Set([...prev.character.titles, 'System Founder']));
        const fragments = (prev.systemFragments || INITIAL_SYSTEM_FRAGMENTS).map(f =>
          f.number === 1 && !f.discoveryDate ? { ...f, discoveryDate: today } : f
        );

        return {
          ...prev,
          founderClaimed: true,
          systemFragments: fragments,
          character: {
            ...prev.character,
            unlockedFrames: txRes.unlockedFrames,
            equippedFrame: txRes.equippedFrame || 'frame_founder',
            titles: currentTitles,
            activeTitle: 'System Founder'
          }
        };
      });

      localStorage.setItem('arise_last_cloud_sync', new Date().toISOString());
      void syncUserGuildMemberFrame(
        firebaseUser.uid,
        txRes.equippedFrame || 'frame_founder',
        current.character.avatar
      );
      playSound('achievement', current.settings.soundEnabled);
      return { success: true };
    } catch (err: any) {
      console.error('[App] Founder claim failed:', err);
      playSound('failure', current.settings.soundEnabled);
      return { success: false, error: err?.message || 'Founder verification failed.' };
    } finally {
      frameActionInFlightRef.current = false;
    }
  };

  const handleActivateOriginProtocol = () => {
    setState(prev => {
      if (!prev.character) return prev;
      const discoveredCount = (prev.systemFragments || []).filter(
        f => f.discoveryDate !== null
      ).length;
      if (discoveredCount < ORIGIN_REQUIRED_FRAGMENTS) return prev;

      const currentTitles = [...prev.character.titles];
      if (!currentTitles.includes('Origin Sovereign')) {
        currentTitles.push('Origin Sovereign');
      }
      const currentFrames = prev.character.unlockedFrames || [DEFAULT_FRAME_ID];
      const updatedFrames = Array.from(new Set([DEFAULT_FRAME_ID, ...currentFrames, 'frame_origin']));
      const currentThemes = Array.from(
        new Set([...STANDARD_FREE_THEMES, ...(prev.character.unlockedThemes || []), 'origin-protocol'])
      );

      localStorage.setItem('arise_theme', 'origin-protocol');
      playSound('levelUp', prev.settings.soundEnabled);
      return {
        ...prev,
        character: {
          ...prev.character,
          titles: currentTitles,
          activeTitle: 'Origin Sovereign',
          unlockedFrames: updatedFrames,
          equippedFrame: 'frame_origin',
          unlockedThemes: currentThemes
        },
        settings: {
          ...prev.settings,
          themeMode: 'origin-protocol'
        }
      };
    });

    if (firebaseUser) {
      void saveEquippedFrameToCloud(firebaseUser, 'frame_origin').catch(() => {});
      void syncUserGuildMemberFrame(firebaseUser.uid, 'frame_origin');
    }
  };

  useEffect(() => {
    if (!state.character) return;
    const evalRes = evaluateSystemFragments(state);
    const discoveredCount = evalRes.updatedFragments.filter(f => f.discoveryDate !== null).length;
    const hasOriginUnlocked = (state.character.unlockedThemes || []).includes('origin-protocol');
    const shouldUnlockOrigin = discoveredCount >= ORIGIN_REQUIRED_FRAGMENTS && !hasOriginUnlocked;

    const frameCtx = extractFrameEligibilityContext({
      ...state,
      systemFragments: evalRes.updatedFragments
    });
    const { normalizedUnlocked, newlyEarnedProgressionFrames } = resolveAuthorizedFrames(
      state.character.unlockedFrames,
      frameCtx
    );

    if (
      evalRes.newlyDiscovered.length > 0 ||
      shouldUnlockOrigin ||
      newlyEarnedProgressionFrames.length > 0
    ) {
      setState(prev => {
        if (!prev.character) return prev;
        const baseThemes = Array.from(
          new Set([...STANDARD_FREE_THEMES, ...(prev.character.unlockedThemes || [])])
        );
        const nextThemes =
          discoveredCount >= ORIGIN_REQUIRED_FRAGMENTS && !baseThemes.includes('origin-protocol')
            ? [...baseThemes, 'origin-protocol']
            : baseThemes;

        const nextFrames = Array.from(
          new Set([
            DEFAULT_FRAME_ID,
            ...(prev.character.unlockedFrames || []),
            ...normalizedUnlocked
          ])
        );

        return {
          ...prev,
          systemFragments: evalRes.updatedFragments,
          character: {
            ...prev.character,
            unlockedThemes: nextThemes,
            unlockedFrames: nextFrames
          }
        };
      });

      if (shouldUnlockOrigin && firebaseUser) {
        unlockOriginThemeWithTransaction(firebaseUser).catch(err => {
          console.warn('[App] Origin fragment cloud unlock failed:', err);
        });
      }
    }
  }, [
    state.character?.level,
    state.character?.coins,
    state.character?.equippedFrame,
    state.character?.unlockedThemes,
    state.character?.unlockedFrames,
    state.settings?.themeMode,
    state.founderClaimed,
    state.lifeCalendarSettings,
    state.streak?.currentStreak,
    state.streak?.longestStreak,
    state.legacyTree?.isEternalAwakened,
    state.legacyTree?.relics,
    state.fitnessLogs?.length,
    state.learningLogs?.length,
    state.businessLogs?.length,
    state.faithLogs?.length,
    state.quests?.filter(q => q.completed).length,
    state.bossBattle?.completed,
    state.systemFragments,
    firebaseUser
  ]);

  // Global wall-clock Focus Command timer engine (survives tab switching, route navigation, and browser sleep)
  const [focusHeaderNowMs, setFocusHeaderNowMs] = useState<number>(() => Date.now());
  const activeFocusTimerRunning = state.focusCommand?.activeTimer?.status === 'running';

  useEffect(() => {
    if (!activeFocusTimerRunning) return;

    const evaluateFocusTick = () => {
      const now = Date.now();
      setFocusHeaderNowMs(now);

      const prevSnapshot = stateRef.current;
      const currentFocus = normalizeFocusCommandData(prevSnapshot.focusCommand);
      if (currentFocus.activeTimer?.status !== 'running') return;

      const outcome = advanceFocusTimerTick(currentFocus, now, firebaseUser?.uid);
      if (outcome.event === 'none') return;

      persistActiveTimerSnapshot(outcome.nextData.activeTimer);

      if (outcome.event === 'focus_completed' && outcome.completedFocusSession) {
        const session = outcome.completedFocusSession;
        const applied = applyFocusSessionToAppState(prevSnapshot, session, outcome.nextData);
        stateRef.current = applied.newState;
        setState(applied.newState);

        playFocusSound('focusComplete', prevSnapshot.settings.soundEnabled, outcome.nextData.settings.sound);
        sendFocusBrowserNotification(
          'ARISE — Focus Session Complete',
          outcome.nextData.activeTimer?.pendingNotification?.message ||
            `Completed ${session.actualFocusedMinutes}m on "${session.taskTitle}".`,
          outcome.nextData.settings.notificationsEnabled
        );
        checkAndTriggerLevelUp(prevSnapshot, applied.newState);

        if (firebaseUser) {
          recordFocusSessionToCloud(firebaseUser, session).catch((err) => {
            console.warn('[App] Cloud focus session log warning:', err);
          });
        }
      } else if (outcome.event === 'break_completed') {
        const nextState: AppState = {
          ...prevSnapshot,
          focusCommand: outcome.nextData
        };
        stateRef.current = nextState;
        setState(nextState);

        playFocusSound('breakComplete', prevSnapshot.settings.soundEnabled, outcome.nextData.settings.sound);
        sendFocusBrowserNotification(
          'ARISE — Break Complete',
          outcome.nextData.activeTimer?.pendingNotification?.message ||
            'Break finished. Ready for your next focus session.',
          outcome.nextData.settings.notificationsEnabled
        );
      }
    };

    evaluateFocusTick();
    const interval = window.setInterval(evaluateFocusTick, 1000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        evaluateFocusTick();
      }
    };
    window.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', evaluateFocusTick);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', evaluateFocusTick);
    };
  }, [activeFocusTimerRunning, firebaseUser]);

  const handleUpdateFocusData = (updater: (prev: FocusCommandData) => FocusCommandData) => {
    setState((prev) => {
      const current = normalizeFocusCommandData(prev.focusCommand);
      const updated = updater(current);
      const nextState: AppState = {
        ...prev,
        focusCommand: updated
      };
      stateRef.current = nextState;
      return nextState;
    });
  };

  const handleRecordFocusSession = (session: FocusSessionRecord) => {
    const prevSnapshot = stateRef.current;
    if (!prevSnapshot.character) return;

    const applied = applyFocusSessionToAppState(prevSnapshot, session);
    stateRef.current = applied.newState;
    setState(applied.newState);

    if (applied.leveledUp) {
      checkAndTriggerLevelUp(prevSnapshot, applied.newState);
    }

    if (firebaseUser) {
      recordFocusSessionToCloud(firebaseUser, session).catch((err) => {
        console.warn('[App] Cloud partial focus session log warning:', err);
      });
    }
  };

  const handleLogFitness = (log: any) => {
    const next = logFitness(state, log);
    setState(next);
    checkAndTriggerLevelUp(state, next);
  };

  const handleLogLearning = (log: any) => {
    const next = logLearning(state, log);
    setState(next);
    checkAndTriggerLevelUp(state, next);
  };

  const handleLogBusiness = (log: any) => {
    const next = logBusiness(state, log);
    setState(next);
    checkAndTriggerLevelUp(state, next);
  };

  const handleLogFaith = (log: any) => {
    const next = logFaith(state, log);
    setState(next);
    checkAndTriggerLevelUp(state, next);
  };

  const handleResetProgress = () => {
    sessionStorage.removeItem('arise_session_greeted');
    persistActiveTimerSnapshot(null);
    setIsUnlocking(false);
    setShowWelcome(false);
    const initial = getInitialState();
    initial.settings.themeMode = state.settings.themeMode;
    setState(initial);
    setActiveTab('dashboard');
  };

  const handleImportState = (imported: AppState) => {
    if (imported.character?.avatar && imported.character.avatar !== DEFAULT_ARISE_AVATAR) {
      saveAvatarToStorage(imported.character.avatar).catch(err => {
        console.warn('[App] Failed to save imported avatar to storage:', err);
      });
    }
    const nextState = normalizeHydratedAppState(imported);
    if (nextState.character) {
      localStorage.setItem('arise_theme', nextState.settings.themeMode || 'dark-cyber');
    }
    setState(nextState);
    setActiveTab('dashboard');
  };

  const handleUpdateSettings = (newSet: Partial<AppState['settings']>) => {
    setState(prev => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...newSet
      }
    }));
  };

  const handleUpdateLifeCalendarSettings = (newSettings: Partial<LifeCalendarSettings>) => {
    setState(prev => {
      const current = prev.lifeCalendarSettings || {
        expectedLifespanYears: 60,
        birthDate: '2007-04-17',
        themeColor: 'cyan',
        showStats: true,
        showMotivations: true,
        customMilestones: []
      };
      return {
        ...prev,
        lifeCalendarSettings: {
          ...current,
          ...newSettings
        }
      };
    });
  };

  const navigateToTab = (tabId: string) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
    playSound('click', state.settings.soundEnabled);
  };

  const handleOpenJourneyTab = (subTab: JourneyDimensionTab) => {
    setJourneyInitialTab(subTab);
    setActiveTab('journey');
    setMobileMenuOpen(false);
    playSound('click', state.settings.soundEnabled);
  };

  const handleUpdatePersonalJourney = (
    updater: (prev: PersonalJourneyData) => PersonalJourneyData
  ) => {
    setState(prev => {
      const current = normalizePersonalJourney(prev.personalJourney, prev);
      const nextJourney = updater(current);
      return {
        ...prev,
        personalJourney: nextJourney
      };
    });
  };

  // 1. Onboarding Screen
  if (!state.character) {
    return (
      <ThemeProvider
        initialTheme={state.settings.themeMode}
        onThemeChange={(newTheme) => {
          void handleActivateTheme(newTheme);
        }}
      >
        <SystemInitialization
          onInitialize={handleSystemInitialize}
          soundEnabled={state.settings.soundEnabled}
          onRestoreState={handleImportState}
        />
      </ThemeProvider>
    );
  }

  // 2. Security PIN Entry
  if (state.settings.pinLock && !isAuthenticated) {
    return (
      <ThemeProvider
        initialTheme={state.settings.themeMode}
        onThemeChange={(newTheme) => {
          void handleActivateTheme(newTheme);
        }}
      >
        <div className="min-h-screen bg-[#060608] text-zinc-100 flex flex-col justify-center items-center px-4 relative select-none">
          <div className="relative max-w-sm w-full bg-[#121216] border border-[#24242C] rounded-[2px] p-8 text-center space-y-6 shadow-[0_24px_48px_rgba(0,0,0,0.85)]">
            <div className="flex flex-col items-center gap-2">
              <div className="w-12 h-12 rounded-[2px] bg-[#08080A] border border-[#24242C] flex items-center justify-center mb-1">
                <Lock className="w-5 h-5 text-red-500" />
              </div>
              <span className="text-[11px] font-display text-zinc-400">Console Lock</span>
              <h1 className="text-lg font-display text-white">Security Verification</h1>
            </div>

            <div className="flex justify-center gap-3 py-2">
              {[0, 1, 2, 3].map((idx) => {
                const hasDigit = pinEntry.length > idx;
                return (
                  <div
                    key={idx}
                    className={`w-11 h-11 rounded-[2px] border flex items-center justify-center font-display text-base transition-colors ${
                      hasDigit
                        ? 'border-red-600 bg-red-600/10 text-red-500'
                        : 'border-[#24242C] bg-[#08080A] text-zinc-700'
                    }`}
                  >
                    {hasDigit ? '●' : ''}
                  </div>
                );
              })}
            </div>

            {pinError && <p className="text-red-400 text-xs font-display animate-shake">{pinError}</p>}

            <div className="grid grid-cols-3 gap-2.5 max-w-xs mx-auto pt-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  onClick={() => handlePinDigit(digit)}
                  className="py-3 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-base font-display rounded-[2px] cursor-pointer text-white transition-colors tabular-nums"
                >
                  {digit}
                </button>
              ))}
              <button
                onClick={handlePinClear}
                className="py-3 bg-[#0B0B0E] hover:bg-red-950/30 border border-red-600/30 text-red-400 text-xs font-display rounded-[2px] cursor-pointer transition-colors"
              >
                Clear
              </button>
              <button
                onClick={() => handlePinDigit('0')}
                className="py-3 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-base font-display rounded-[2px] cursor-pointer text-white tabular-nums"
              >
                0
              </button>
              <div className="flex items-center justify-center text-zinc-500 text-[10px] font-display">
                PIN
              </div>
            </div>
          </div>
        </div>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider
      initialTheme={state.settings.themeMode}
      onThemeChange={(newTheme) => {
        void handleActivateTheme(newTheme);
      }}
    >
      <div className={`min-h-dvh bg-[#060608] text-zinc-100 relative flex flex-col md:flex-row select-none theme-${state.settings.themeMode}`}>
        <OfflineIndicator />

        {/* 1. Desktop Vertical Command Rail */}
        <aside className="hidden md:flex flex-col w-64 bg-[#0B0B0E] border-r border-[#24242C] p-5 shrink-0 z-20">
          {/* Brand Header */}
          <div className="mb-5 flex items-center justify-between border-b border-[#24242C] pb-4">
            <div className="flex items-center gap-2.5">
              <AriseBrandMark className="w-5 h-5 text-white shrink-0" />
              <span className="font-display text-base tracking-[0.14em] text-white">
                ARISE
              </span>
            </div>
            <span className="text-[11px] font-display text-zinc-500">OS 2.0</span>
          </div>

          {/* Operator Identity Block */}
          <button
            type="button"
            onClick={() => setIsEditIdentityOpen(true)}
            title="Edit Operator Identity"
            className="mb-5 p-3.5 bg-[#121216] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] rounded-[2px] space-y-2.5 cursor-pointer group transition-colors text-left w-full"
          >
            <div className="flex items-center gap-3">
              <ProfileAvatar
                avatar={state.character.avatar}
                equippedFrame={state.character.equippedFrame}
                level={state.character.level}
                size="sm"
                showLevelBadge={false}
                isClickable={false}
              />
              <div className="min-w-0 flex-1">
                <div className="flex justify-between items-center text-[11px] text-zinc-400">
                  <span>Operator</span>
                  <span className="font-display text-red-400">{state.character.rank}</span>
                </div>
                <h4 className="text-sm font-display text-white truncate mt-0.5">
                  {state.character.name}
                </h4>
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] font-display text-zinc-400 border-t border-[#24242C] pt-2 tabular-nums">
              <span className="text-white">Level {state.character.level ?? 1}</span>
              <span aria-hidden="true">·</span>
              <span className="text-zinc-200">{(state.character.coins ?? 0).toLocaleString()} Credits</span>
            </div>
          </button>

          {/* Grouped Navigation */}
          <nav className="space-y-5 flex-1 overflow-y-auto pr-1">
            {NAV_GROUPS.map((group) => (
              <div key={group.section} className="space-y-1">
                <div className="px-2.5 pb-1 text-[10px] font-display tracking-wider uppercase text-zinc-500">
                  {group.section}
                </div>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => navigateToTab(item.id)}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-[2px] text-xs cursor-pointer transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-[#19191F] text-white border border-[#383844] font-medium'
                          : 'bg-transparent border border-transparent text-zinc-400 hover:text-white hover:bg-[#121216]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-red-500' : 'text-zinc-500'}`} />
                        <span className="truncate font-display tracking-wide">{item.label}</span>
                      </span>
                      {isActive && <span className="w-1.5 h-1.5 bg-red-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Active Background Focus Timer Quick Return (shown only when running outside Focus tab) */}
          {activeTab !== 'focus' && state.focusCommand?.activeTimer?.status === 'running' && (
            <button
              type="button"
              onClick={() => navigateToTab('focus')}
              className="mt-3 p-2.5 bg-[#121216] border border-[#DC2626] rounded-[2px] text-left cursor-pointer hover:bg-[#19191F] transition-colors"
            >
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider">
                <span className="text-[#DC2626] font-semibold">
                  {state.focusCommand.activeTimer.phase === 'focus' ? 'Focus Live' : 'Break Live'}
                </span>
                <span className="text-[#FAFAFA] tabular-nums font-bold">
                  {formatCountdownMMSS(
                    computeRemainingSeconds(
                      state.focusCommand.activeTimer,
                      state.focusCommand.settings,
                      focusHeaderNowMs
                    )
                  )}
                </span>
              </div>
              <div className="text-[11px] text-[#A1A1AA] truncate mt-1">
                {state.focusCommand.activeTimer.targetSnapshot?.title || 'Return to Focus Command'}
              </div>
            </button>
          )}

          <PWAInstallButton variant="sidebar" soundEnabled={state.settings.soundEnabled} />
        </aside>

        {/* 2. Mobile Compact Top Bar (48px height, <=15% sticky budget with bottom bar) */}
        <header className="md:hidden sticky top-0 h-12 flex justify-between items-center px-3.5 bg-[#0B0B0E] border-b border-[#24242C] z-30 shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsEditIdentityOpen(true)}
              className="min-w-[44px] min-h-[44px] flex items-center justify-start cursor-pointer"
              aria-label="Edit operator identity"
            >
              <ProfileAvatar
                avatar={state.character.avatar}
                equippedFrame={state.character.equippedFrame}
                level={state.character.level}
                size="xs"
                showLevelBadge={false}
                isClickable={false}
              />
            </button>
            <div className="flex items-center gap-1.5">
              <AriseBrandMark className="w-4 h-4 text-white" />
              <span className="font-display text-sm tracking-[0.14em] text-white">ARISE</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-xs font-display tabular-nums">
            {activeTab !== 'focus' && state.focusCommand?.activeTimer?.status === 'running' && (
              <button
                type="button"
                onClick={() => navigateToTab('focus')}
                className="px-2 py-1 rounded-[2px] border border-[#DC2626] bg-[#121216] text-[10px] font-mono text-[#FAFAFA] cursor-pointer"
                aria-label="Return to running Focus timer"
              >
                {formatCountdownMMSS(
                  computeRemainingSeconds(
                    state.focusCommand.activeTimer,
                    state.focusCommand.settings,
                    focusHeaderNowMs
                  )
                )}
              </button>
            )}
            <span className="text-zinc-300">{(state.character.coins ?? 0).toLocaleString()} CR</span>
            <span className="text-zinc-600">/</span>
            <span className="text-red-400">LVL {state.character.level ?? 1}</span>
          </div>
        </header>

        {/* 3. Main Workspace Canvas */}
        <main
          className={`flex-1 flex flex-col max-w-6xl mx-auto w-full overflow-y-auto relative z-10 ${
            activeTab === 'quests'
              ? 'px-4 pt-4 pb-0 md:p-8 md:pb-10'
              : 'p-4 pb-[calc(var(--mobile-nav-height,3.5rem)+env(safe-area-inset-bottom,0px)+1.5rem)] md:p-8 md:pb-10'
          }`}
        >
          {activeTab === 'dashboard' && (
            <Dashboard
              character={state.character}
              quests={state.quests}
              streak={state.streak}
              achievements={state.achievements}
              inventory={state.inventory}
              missions={state.missions || []}
              onConsumeItem={handleConsumeItem}
              onNavigate={setActiveTab}
              soundEnabled={state.settings.soundEnabled}
              onUpdateState={(fields) => setState(prev => ({ ...prev, ...fields }))}
              onLogLearning={handleLogLearning}
              onLogBusiness={handleLogBusiness}
              onLogFaith={handleLogFaith}
              onLogFitness={handleLogFitness}
              learningLogs={state.learningLogs}
              onEditIdentity={() => setIsEditIdentityOpen(true)}
              fullState={state}
              onToggleQuest={handleToggleQuest}
              onUpdateJourney={handleUpdatePersonalJourney}
              onOpenJourneyTab={handleOpenJourneyTab}
            />
          )}

          {activeTab === 'journey' && (
            <MyJourneyView
              state={state}
              onUpdateJourney={handleUpdatePersonalJourney}
              onNavigateTab={navigateToTab}
              soundEnabled={state.settings.soundEnabled}
              initialTab={journeyInitialTab}
            />
          )}

          {activeTab === 'goals' && (
            <ManageGoalsView
              state={state}
              soundEnabled={state.settings.soundEnabled}
              onAddGoal={handleAddGoal}
              onEditGoal={handleEditGoal}
              onPauseGoal={handlePauseGoal}
              onResumeGoal={handleResumeGoal}
              onArchiveGoal={handleArchiveGoal}
              onRestoreGoal={handleRestoreGoal}
              onDeleteGoal={handleDeleteGoal}
              onSetPrimaryGoal={handleSetPrimaryGoal}
              onReorderGoal={handleReorderGoal}
              onSyncQuests={handleSyncGoalQuests}
              onNavigateTab={navigateToTab}
            />
          )}

          {activeTab === 'guilds' && (
            <GuildHubView
              fullState={state}
              onUpdateState={setState}
              soundEnabled={state.settings.soundEnabled}
            />
          )}

          {activeTab === 'quests' && (
            <QuestsList
              quests={state.quests}
              bossBattle={state.bossBattle}
              character={state.character}
              onToggleQuest={handleToggleQuest}
              onAddQuest={handleAddQuest}
              onRollQuests={handleRollQuests}
              soundEnabled={state.settings.soundEnabled}
              questPlanner={state.questPlanner}
              onUpdateQuestPlanner={handleUpdateQuestPlanner}
              fullState={state}
              onUpdateJourney={handleUpdatePersonalJourney}
              onDismissQuest={handleDismissGoalQuest}
              onOpenManageGoals={() => navigateToTab('goals')}
            />
          )}

          {activeTab === 'stats' && (
            <StatsView
              character={state.character}
              soundEnabled={state.settings.soundEnabled}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryView
              inventory={state.inventory}
              character={state.character}
              fullState={state}
              onConsumeItem={handleConsumeItem}
              onOpenChest={handleOpenChest}
              onClaimEarnedCrate={handleClaimEarnedCrate}
              onEquipTitle={handleEquipTitle}
              soundEnabled={state.settings.soundEnabled}
              systemFragments={state.systemFragments}
              unlockedThemes={(state.character.unlockedThemes || STANDARD_FREE_THEMES) as ThemeMode[]}
              unlockedFrames={state.character.unlockedFrames || ['frame_default']}
              founderClaimed={state.founderClaimed || false}
              legacyRelics={state.legacyTree?.relics}
              onUnlockTheme={handleUnlockTheme}
              onActivateTheme={handleActivateTheme}
              onEquipFrame={handleEquipFrame}
              onUnlockFrameWithCoins={handleUnlockFrameWithCoins}
              onClaimProgressionFrame={handleClaimProgressionFrame}
              onClaimFounder={handleClaimFounder}
              streakDays={state.streak.currentStreak}
              longestStreakDays={state.streak.longestStreak}
              isAuthenticated={Boolean(firebaseUser)}
              isEternalAwakened={Boolean(state.legacyTree?.isEternalAwakened)}
              hasDefeatedBoss={Boolean(state.bossBattle?.completed || state.missions?.some(m => m.bossBattle?.completed))}
              onActivateOriginProtocol={handleActivateOriginProtocol}
            />
          )}

          {activeTab === 'legacy-tree' && (
            <LegacyTreeView
              state={state}
              onUpdateState={setState}
              soundEnabled={state.settings.soundEnabled}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'trackers' && (
            <Trackers
              onLogFitness={handleLogFitness}
              onLogLearning={handleLogLearning}
              onLogBusiness={handleLogBusiness}
              onLogFaith={handleLogFaith}
              fitnessLogs={state.fitnessLogs}
              learningLogs={state.learningLogs}
              businessLogs={state.businessLogs}
              faithLogs={state.faithLogs}
              character={state.character}
              soundEnabled={state.settings.soundEnabled}
            />
          )}

          {activeTab === 'focus' && (
            <FocusMode
              focusData={state.focusCommand || createDefaultFocusCommandData()}
              quests={state.quests}
              goals={state.character.goals || []}
              ambitions={state.personalJourney?.identity?.longTermAmbitions || []}
              missions={state.missions || []}
              soundEnabled={state.settings.soundEnabled}
              userId={firebaseUser?.uid}
              onUpdateFocusData={handleUpdateFocusData}
              onRecordFocusSession={handleRecordFocusSession}
              onNavigateTab={navigateToTab}
            />
          )}

          {activeTab === 'achievements' && (
            <AchievementsView
              achievements={state.achievements}
              soundEnabled={state.settings.soundEnabled}
            />
          )}

          {activeTab === 'life-calendar' && (
            <LifeCalendar
              state={state}
              onUpdateState={setState}
            />
          )}

          {activeTab === 'calendar' && (
            <CalendarHeatmap
              xpHistory={state.xpHistory}
              currentStreak={state.streak.currentStreak}
              longestStreak={state.streak.longestStreak}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              character={state.character}
              xpHistory={state.xpHistory}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={state.settings}
              character={state.character}
              onUpdateSettings={handleUpdateSettings}
              onResetProgress={handleResetProgress}
              onImportState={handleImportState}
              fullState={state}
              soundEnabled={state.settings.soundEnabled}
              onUpdateLifeCalendarSettings={handleUpdateLifeCalendarSettings}
              onUpdateAvatar={handleUpdateAvatar}
              onOpenManageGoals={() => navigateToTab('goals')}
            />
          )}
        </main>

        {/* 4. Mobile Thumb-Zone Bottom Command Dock (56px bar + safe-area inset) */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 bg-[#0B0B0E] border-t border-[#24242C] pb-[env(safe-area-inset-bottom,0px)] z-30"
        >
          <div className="h-14 grid grid-cols-5">
            {MOBILE_PRIMARY_TABS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => navigateToTab(item.id)}
                  className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer transition-colors relative ${
                    isActive ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {isActive && <span className="absolute top-0 left-3 right-3 h-[2px] bg-red-600" />}
                  <Icon className={`w-4 h-4 mb-0.5 ${isActive ? 'text-red-500' : ''}`} />
                  <span className="text-[10px] font-display whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
            <button
              onClick={() => {
                setMobileMenuOpen(prev => !prev);
                playSound('click', state.settings.soundEnabled);
              }}
              className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer transition-colors relative ${
                mobileMenuOpen ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {mobileMenuOpen && <span className="absolute top-0 left-3 right-3 h-[2px] bg-red-600" />}
              {mobileMenuOpen ? <X className="w-4 h-4 mb-0.5 text-red-500" /> : <Menu className="w-4 h-4 mb-0.5" />}
              <span className="text-[10px] font-display whitespace-nowrap">Commands</span>
            </button>
          </div>
        </nav>

        {/* Mobile Slide-Up Command Drawer */}
        {mobileMenuOpen && (
          <div
            className="md:hidden fixed inset-0 z-40 bg-black/80 flex items-end animate-fadeIn"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div
              className="w-full max-h-[80vh] bg-[#121216] border-t border-[#383844] p-5 pb-[calc(var(--mobile-nav-height,3.5rem)+env(safe-area-inset-bottom,0px)+1.5rem)] overflow-y-auto space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[#24242C] pb-3">
                <span className="font-display text-sm text-white">All Command Modules</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                  aria-label="Close commands drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4">
                {NAV_GROUPS.map((group) => (
                  <div key={group.section} className="space-y-1.5">
                    <div className="text-[10px] font-display uppercase tracking-wider text-zinc-500">
                      {group.section}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            onClick={() => navigateToTab(item.id)}
                            className={`flex items-center gap-2.5 px-3 min-h-[44px] rounded-[2px] border text-left transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-[#19191F] border-red-600 text-white'
                                : 'bg-[#0B0B0E] border-[#24242C] text-zinc-300 hover:text-white'
                            }`}
                          >
                            <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-red-500' : 'text-zinc-500'}`} />
                            <span className="text-xs font-display truncate">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <PWAInstallButton
                variant="sidebar"
                soundEnabled={state.settings.soundEnabled}
                className="pt-2 border-t border-[#24242C]"
              />
            </div>
          </div>
        )}

        {/* BRUTALIST CRIMSON/WHITE LEVEL UP OVERLAY */}
        {levelUpAlert && (
          <div
            className="fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-4 animate-fadeIn"
            role="dialog"
            aria-modal="true"
            aria-labelledby="level-up-modal-title"
          >
            <div
              className={`relative max-w-md w-full bg-[#121216] border p-7 sm:p-8 rounded-[2px] text-center space-y-5 shadow-[0_24px_48px_rgba(0,0,0,0.95)] animate-scaleUp overflow-hidden ${
                levelUpAlert.isMajorMilestone ? 'border-[#DC2626]' : 'border-[#383844]'
              }`}
            >
              <div
                className={`w-full bg-[#DC2626] absolute top-0 left-0 animate-level-slash ${
                  levelUpAlert.isMajorMilestone ? 'h-[3px]' : 'h-[2px]'
                }`}
              />

              <div className="flex flex-col items-center gap-1.5">
                <span className="text-[11px] font-mono tracking-[0.16em] text-[#DC2626] uppercase font-semibold">
                  {levelUpAlert.milestone
                    ? `Major Milestone · Level ${levelUpAlert.milestone.level}`
                    : levelUpAlert.rankPromoted
                    ? 'Rank Advancement'
                    : 'Level Progression'}
                </span>
                <h1
                  id="level-up-modal-title"
                  className="text-xl font-display text-[#FAFAFA] tracking-tight"
                >
                  {levelUpAlert.milestone
                    ? levelUpAlert.milestone.title
                    : 'Level Up Achieved'}
                </h1>
                {levelUpAlert.milestone && (
                  <span className="text-[11px] font-mono text-[#A1A1AA] uppercase tracking-wider">
                    {levelUpAlert.milestone.subtitle}
                  </span>
                )}
              </div>

              {/* Previous -> Current Level + XP Threshold */}
              <div className="py-4 border-y border-[#24242C] space-y-3 tabular-nums">
                <div className="flex justify-center items-center gap-6">
                  <div className="text-center">
                    <span className="text-[10px] text-[#71717A] block font-mono uppercase">Previous</span>
                    <span className="text-2xl font-display text-[#A1A1AA]">{levelUpAlert.oldLevel}</span>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[#DC2626]" />
                  <div className="text-center">
                    <span className="text-[10px] text-[#DC2626] block font-mono uppercase font-semibold">
                      New Level
                    </span>
                    <span className="text-4xl font-display text-[#FAFAFA]">{levelUpAlert.newLevel}</span>
                  </div>
                </div>

                <div className="flex items-center justify-center gap-3 text-[11px] font-mono text-[#A1A1AA]">
                  <span>{levelUpAlert.xpMilestoneAchieved.toLocaleString()} XP Crossed</span>
                  <span className="text-[#383844]" aria-hidden="true">·</span>
                  <span className="text-[#FAFAFA]">{levelUpAlert.newRank}</span>
                  <span className="text-[#383844]" aria-hidden="true">·</span>
                  <span>Next: {levelUpAlert.nextLevelXpRequired.toLocaleString()} XP</span>
                </div>
              </div>

              <p className="text-xs text-[#A1A1AA] leading-relaxed max-w-sm mx-auto">
                {levelUpAlert.milestone
                  ? levelUpAlert.milestone.description
                  : 'Sustained real-world effort carried you past another threshold. Health and energy reserves have been restored.'}
              </p>

              {/* Unlocked Rewards & Milestones */}
              {(levelUpAlert.unlockedRewards.length > 0 || levelUpAlert.newlyUnlockedAchievements.length > 0) && (
                <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3.5 text-left space-y-2">
                  <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#71717A]">
                    Unlocked Through Your Effort
                  </div>
                  <ul className="space-y-1.5 text-xs text-[#FAFAFA]">
                    {levelUpAlert.unlockedRewards.map((item, idx) => (
                      <li key={`rew_${idx}`} className="flex items-start gap-2 leading-snug">
                        <span className="text-[#DC2626] font-mono shrink-0">—</span>
                        <span>{item}</span>
                      </li>
                    ))}
                    {levelUpAlert.newlyUnlockedAchievements.map((ach, idx) => (
                      <li key={`ach_${idx}`} className="flex items-start gap-2 leading-snug text-[#D4D4D8]">
                        <span className="text-[#DC2626] font-mono shrink-0">—</span>
                        <span>Achievement: {ach}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                Recorded automatically in My Journey · Progression History
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setLevelUpAlert(null);
                    handleOpenJourneyTab('grown');
                  }}
                  className="sm:flex-1 py-3 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-[11px] uppercase tracking-wider rounded-[2px] cursor-pointer transition-colors"
                >
                  View in My Journey
                </button>
                <button
                  type="button"
                  onClick={() => setLevelUpAlert(null)}
                  className="sm:flex-1 py-3 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] font-display text-xs rounded-[2px] cursor-pointer transition-colors"
                >
                  Continue
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CALM WELCOME BACK DIALOG (Never treats a paused streak as loss) */}
        {streakBrokenAlert && (
          <div className="fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-4 animate-fadeIn">
            <div className="relative max-w-sm w-full bg-[#121216] border border-[#383844] p-7 rounded-[2px] text-center space-y-5 shadow-[0_24px_48px_rgba(0,0,0,0.95)]">
              <div className="flex flex-col items-center gap-2">
                <div className="w-12 h-12 rounded-[2px] bg-[#08080A] border border-[#24242C] flex items-center justify-center mb-1">
                  <Flame className="w-5 h-5 text-[#DC2626]" />
                </div>
                <span className="text-[11px] font-display text-[#A1A1AA] uppercase">Welcome Back</span>
                <h1 className="text-base font-display text-white">Your Progress Still Stands</h1>
              </div>

              <p className="text-xs text-zinc-400 leading-relaxed max-w-xs mx-auto">
                A pause in daily check-ins never erases what you have already built. Your peak rhythm ({state.streak.longestStreak} days), achievements, and memories remain permanently yours.
              </p>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setStreakBrokenAlert(false)}
                  className="w-full py-3 bg-[#DC2626] hover:bg-[#B91C1C] text-white font-display text-xs rounded-[2px] cursor-pointer transition-colors"
                >
                  Start Fresh Today
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const today = getTodayDateString();
                      handleUpdatePersonalJourney((prev) => ({
                        ...prev,
                        dayContexts: {
                          ...prev.dayContexts,
                          [today]: { date: today, mode: 'rest', updatedAt: new Date().toISOString() }
                        }
                      }));
                      setStreakBrokenAlert(false);
                    }}
                    className="py-2.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] text-zinc-300 font-mono text-[11px] uppercase rounded-[2px] cursor-pointer transition-colors"
                  >
                    Mark Rest Day
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const today = getTodayDateString();
                      handleUpdatePersonalJourney((prev) => ({
                        ...prev,
                        dayContexts: {
                          ...prev.dayContexts,
                          [today]: { date: today, mode: 'difficult', updatedAt: new Date().toISOString() }
                        }
                      }));
                      setStreakBrokenAlert(false);
                    }}
                    className="py-2.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] text-zinc-300 font-mono text-[11px] uppercase rounded-[2px] cursor-pointer transition-colors"
                  >
                    Difficult Day
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Two-Step Accidental Quest Completion Protection & 10s Undo Toast */}
        <QuestCompletionConfirmModal
          quest={
            pendingQuestCompletionId
              ? state.quests.find(q => q.id === pendingQuestCompletionId && !q.completed) || null
              : null
          }
          isSubmitting={isConfirmingQuest}
          onCancel={handleCancelQuestCompletion}
          onConfirm={handleConfirmQuestCompletion}
        />

        <QuestCompletionUndoToast
          receipt={activeQuestReceipt}
          feedback={questCompletionFeedback}
          isUndoing={isUndoingQuest}
          onUndo={handleUndoQuestCompletion}
          onDismiss={handleDismissQuestToast}
        />

        {isUnlocking && (
          <SystemUnlockTransition
            startPhase={2}
            soundEnabled={state.settings.soundEnabled}
            onComplete={() => {
              setIsUnlocking(false);
              setShowWelcome(true);
            }}
          />
        )}

        {showWelcome && state.character && (
          <WelcomeOverlay
            userName={state.character.name}
            missionDay={calculateMissionDay(state.character.createdAt)}
            isFirstDayOrUnlock={isFirstDayOrUnlock}
            onDismiss={() => setShowWelcome(false)}
          />
        )}

        {state.character && (
          <EditSystemIdentityModal
            isOpen={isEditIdentityOpen}
            onClose={() => setIsEditIdentityOpen(false)}
            character={state.character}
            onSaveAvatar={handleUpdateAvatar}
            onUpdateAvatar={handleUpdateAvatar}
            soundEnabled={state.settings.soundEnabled}
          />
        )}
      </div>
    </ThemeProvider>
  );
}
