import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  AppState,
  LegacyTreeData,
  LegacyRelic,
  GrowthCategory,
  SeasonMode
} from '../../types';
import {
  BRANCH_CATEGORIES,
  getCurrentSeason,
  getDailyQuote,
  evaluateLegacyTree,
  INITIAL_LEGACY_TREE,
  getStageProgressInfo,
  computeLegacyMastery
} from '../../data/legacyTreeData';
import { getSortedActiveDays, getTreeAgeDays } from '../../data/activeDays';
import { LegacyTreeCanvas } from './LegacyTreeCanvas';
import { MemoryCapsulesList } from './MemoryCapsulesList';
import { LegacyRelicsModal } from './LegacyRelicsModal';
import { EternalTreeModal } from './EternalTreeModal';
import { playSound, syncLegacyWindLoop } from '../../utils/sound';
import {
  Sparkles,
  TreePine,
  Award,
  Shield,
  CheckCircle2,
  Lock,
  Gem,
  ChevronRight,
  Eye,
  Bookmark,
  ArrowUpRight,
  Info
} from 'lucide-react';
import { MEMORY_CATEGORY_META, normalizePersonalJourney } from '../../data/journeyData';

interface LegacyTreeViewProps {
  state: AppState;
  onUpdateState: (newState: AppState | ((prev: AppState) => AppState)) => void;
  soundEnabled: boolean;
  onNavigateTab?: (tab: string) => void;
}

export const LegacyTreeView: React.FC<LegacyTreeViewProps> = ({
  state,
  onUpdateState,
  soundEnabled,
  onNavigateTab
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'branches' | 'relics' | 'capsules' | 'roots'>('branches');
  const [selectedCategory, setSelectedCategory] = useState<GrowthCategory | 'all'>('all');
  const [selectedRelic, setSelectedRelic] = useState<LegacyRelic | null>(null);
  const [isRelicsModalOpen, setIsRelicsModalOpen] = useState<boolean>(false);
  const [isEternalModalOpen, setIsEternalModalOpen] = useState<boolean>(false);
  const [surgeNonce, setSurgeNonce] = useState<number>(0);
  const [isSurging, setIsSurging] = useState<boolean>(false);
  const [showMasteryInfo, setShowMasteryInfo] = useState<boolean>(false);
  const [growthAlert, setGrowthAlert] = useState<{ title: string; branch: string } | null>(null);
  const surgeTimerRef = useRef<number | null>(null);

  // Single source of truth for active calendar days (excludes undone quests & empty rollovers)
  const activeCalendarDays = useMemo(() => getSortedActiveDays(state), [state]);

  // Tree Age = elapsed calendar days since account/onboarding start (never mixed with active days)
  const treeAgeDays = useMemo(() => getTreeAgeDays(state), [state]);

  // Synchronize Legacy Tree on mount when uninitialized or stale
  useEffect(() => {
    const evaluation = evaluateLegacyTree(state);
    const prevTree = state.legacyTree;
    const prevUnlocked = prevTree ? prevTree.milestones.filter((m) => m.unlocked).length : -1;
    const nextUnlocked = evaluation.updatedTree.milestones.filter((m) => m.unlocked).length;
    const prevRelics = prevTree ? prevTree.relics.filter((r) => r.unlocked).length : -1;
    const nextRelics = evaluation.updatedTree.relics.filter((r) => r.unlocked).length;

    if (
      !prevTree ||
      evaluation.newlyGrownBranches.length > 0 ||
      evaluation.newlyUnlockedRelics.length > 0 ||
      evaluation.stageChanged ||
      prevTree.totalLeaves !== evaluation.updatedTree.totalLeaves ||
      prevUnlocked !== nextUnlocked ||
      prevRelics !== nextRelics ||
      prevTree.lastEvaluatedActiveDays !== evaluation.activeDays.length
    ) {
      if (evaluation.newlyGrownBranches.length > 0) {
        playSound('systemUnlock', soundEnabled);
        setGrowthAlert({
          title: `${evaluation.newlyGrownBranches[0]} Expanded`,
          branch: evaluation.newlyGrownBranches[0]
        });
      }
      onUpdateState((prev) => ({
        ...prev,
        legacyTree: evaluation.updatedTree
      }));
    }
  }, []);

  const treeData: LegacyTreeData = state.legacyTree || INITIAL_LEGACY_TREE;

  const activeSeason = useMemo(() => {
    if (!treeData.seasonalEnabled) return 'summer' as const;
    if (treeData.seasonMode === 'auto') return getCurrentSeason();
    return treeData.seasonMode;
  }, [treeData.seasonalEnabled, treeData.seasonMode]);

  const treeAnimationsEnabled = state.settings.treeAnimationsEnabled ?? true;
  const treeWindSoundEnabled = Boolean(state.settings.treeWindSoundEnabled ?? false);

  // Sync optional synthesized ambient wind strictly while Legacy Tree is active; always stop on unmount
  useEffect(() => {
    syncLegacyWindLoop(treeWindSoundEnabled && soundEnabled, activeSeason, false);
    return () => {
      syncLegacyWindLoop(false, activeSeason, false);
    };
  }, [treeWindSoundEnabled, soundEnabled, activeSeason]);

  // Local fallback store for seen growth markers so reloads NEVER replay a one-time growth animation
  const localSeenGrowth = useMemo(() => {
    try {
      if (typeof localStorage === 'undefined') {
        return { milestoneIds: [] as string[], leafCount: -1 };
      }
      const raw = localStorage.getItem('arise_legacy_seen_growth_v1');
      if (!raw) return { milestoneIds: [] as string[], leafCount: -1 };
      const parsed = JSON.parse(raw);
      return {
        milestoneIds: Array.isArray(parsed?.milestoneIds)
          ? parsed.milestoneIds.filter((x: unknown): x is string => typeof x === 'string')
          : [],
        leafCount: typeof parsed?.leafCount === 'number' ? parsed.leafCount : -1
      };
    } catch {
      return { milestoneIds: [] as string[], leafCount: -1 };
    }
  }, [treeData.seenMilestoneIds, treeData.seenLeafCount]);

  // Detect any newly earned branches or leaves that have not played their one-time grow-in animation yet
  const unlockedMilestoneIds = useMemo(
    () => treeData.milestones.filter((m) => m.unlocked).map((m) => m.id),
    [treeData.milestones]
  );

  const unseenMilestoneIds = useMemo(() => {
    if (!Array.isArray(treeData.seenMilestoneIds)) return [];
    const seen = new Set([...treeData.seenMilestoneIds, ...localSeenGrowth.milestoneIds]);
    return unlockedMilestoneIds.filter((id) => !seen.has(id));
  }, [treeData.seenMilestoneIds, localSeenGrowth.milestoneIds, unlockedMilestoneIds]);

  const previousSeenLeafCount = useMemo(() => {
    if (typeof treeData.seenLeafCount !== 'number') return treeData.totalLeaves;
    const effective = Math.max(treeData.seenLeafCount, localSeenGrowth.leafCount);
    return Math.min(effective, treeData.totalLeaves);
  }, [treeData.seenLeafCount, localSeenGrowth.leafCount, treeData.totalLeaves]);

  const hasUnseenGrowth = unseenMilestoneIds.length > 0 || treeData.totalLeaves > previousSeenLeafCount;

  // After a new leaf or branch animates in once (~1.25s), persist seen markers so reload NEVER repeats it
  useEffect(() => {
    if (!hasUnseenGrowth) return;
    const timer = window.setTimeout(() => {
      try {
        if (typeof localStorage !== 'undefined') {
          const mergedIds = Array.from(
            new Set([
              ...(treeData.seenMilestoneIds || []),
              ...localSeenGrowth.milestoneIds,
              ...unlockedMilestoneIds
            ])
          );
          localStorage.setItem(
            'arise_legacy_seen_growth_v1',
            JSON.stringify({
              milestoneIds: mergedIds,
              leafCount: Math.max(treeData.totalLeaves, localSeenGrowth.leafCount)
            })
          );
        }
      } catch {
        // Ignore storage quota errors
      }
      onUpdateState((prev) => {
        if (!prev.legacyTree) return prev;
        const currentUnlockedIds = prev.legacyTree.milestones
          .filter((m) => m.unlocked)
          .map((m) => m.id);
        const alreadySyncedMilestones =
          Array.isArray(prev.legacyTree.seenMilestoneIds) &&
          currentUnlockedIds.every((id) => prev.legacyTree!.seenMilestoneIds!.includes(id));
        const alreadySyncedLeaves =
          typeof prev.legacyTree.seenLeafCount === 'number' &&
          prev.legacyTree.seenLeafCount >= prev.legacyTree.totalLeaves;

        if (alreadySyncedMilestones && alreadySyncedLeaves) return prev;

        return {
          ...prev,
          legacyTree: {
            ...prev.legacyTree,
            seenMilestoneIds: Array.from(
              new Set([...(prev.legacyTree.seenMilestoneIds || []), ...currentUnlockedIds])
            ),
            seenLeafCount: prev.legacyTree.totalLeaves
          }
        };
      });
    }, 1250);

    return () => window.clearTimeout(timer);
  }, [
    hasUnseenGrowth,
    onUpdateState,
    treeData.seenMilestoneIds,
    treeData.totalLeaves,
    localSeenGrowth.milestoneIds,
    localSeenGrowth.leafCount,
    unlockedMilestoneIds
  ]);

  useEffect(() => {
    return () => {
      if (surgeTimerRef.current !== null) {
        window.clearTimeout(surgeTimerRef.current);
      }
    };
  }, []);

  const totalMilestones = treeData.milestones.length;
  const unlockedMilestones = unlockedMilestoneIds.length;
  const unlockedRelics = treeData.relics.filter((r) => r.unlocked).length;

  const stageProgress = useMemo(
    () => getStageProgressInfo(treeData, activeCalendarDays.length),
    [treeData, activeCalendarDays.length]
  );

  const mastery = useMemo(
    () => computeLegacyMastery(treeData, activeCalendarDays.length),
    [treeData, activeCalendarDays.length]
  );

  const journey = useMemo(
    () => normalizePersonalJourney(state.personalJourney, state),
    [state]
  );

  const legacyMemories = useMemo(
    () => journey.memories.filter((m) => m.pinnedToLegacy !== false),
    [journey.memories]
  );

  const completedAmbitions = useMemo(
    () => journey.identity.longTermAmbitions.filter((a) => a.status === 'completed'),
    [journey.identity.longTermAmbitions]
  );

  const dailyQuote = useMemo(() => getDailyQuote(), []);

  const filteredMilestones = useMemo(() => {
    if (selectedCategory === 'all') return treeData.milestones;
    return treeData.milestones.filter((m) => m.category === selectedCategory);
  }, [treeData.milestones, selectedCategory]);

  // Identity-linked caption directly beneath the tree
  const treeIdentityCaption = useMemo(() => {
    const days = activeCalendarDays.length;
    const leaves = treeData.totalLeaves;
    if (days === 0 && leaves === 0) {
      return `Day ${treeAgeDays} — your seed is planted. Complete a quest, personal task, or focus session to anchor your first root.`;
    }
    const dayText = `${days} ${days === 1 ? 'day' : 'days'} anchored`;
    if (leaves > 0) {
      return `${dayText} · ${leaves.toLocaleString()} ${leaves === 1 ? 'leaf' : 'leaves'} earned. Every leaf is something you actually did.`;
    }
    return `${dayText}. Every root marks a real day you showed up.`;
  }, [activeCalendarDays.length, treeData.totalLeaves, treeAgeDays]);

  const handleTriggerGrowth = () => {
    playSound('systemUnlock', soundEnabled);
    if (surgeTimerRef.current !== null) {
      window.clearTimeout(surgeTimerRef.current);
    }
    setSurgeNonce((n) => n + 1);
    setIsSurging(true);
    surgeTimerRef.current = window.setTimeout(() => {
      setIsSurging(false);
      surgeTimerRef.current = null;
    }, 2800);
  };

  const handleToggleTreeAnimations = () => {
    const next = !treeAnimationsEnabled;
    playSound('click', soundEnabled);
    onUpdateState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        treeAnimationsEnabled: next
      }
    }));
  };

  const handleToggleWindSound = () => {
    const next = !treeWindSoundEnabled;
    playSound('click', soundEnabled);
    syncLegacyWindLoop(next && soundEnabled, activeSeason, true);
    onUpdateState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        treeWindSoundEnabled: next
      }
    }));
  };

  const handleClaimEternal = () => {
    const relics = treeData.relics || [];
    const allRelicsUnlocked = relics.length >= 5 && relics.every((r) => r.unlocked);
    if (!allRelicsUnlocked) {
      playSound('failure', soundEnabled);
      return;
    }

    playSound('achievement', soundEnabled);
    onUpdateState((prev) => ({
      ...prev,
      character: prev.character
        ? {
            ...prev.character,
            activeTitle: 'Eternal Sovereign',
            titles: prev.character.titles?.includes('Eternal Sovereign')
              ? prev.character.titles
              : [...(prev.character.titles || []), 'Eternal Sovereign'],
            equippedFrame: 'frame_eternal',
            unlockedFrames: Array.from(
              new Set(['frame_default', ...(prev.character.unlockedFrames || []), 'frame_eternal'])
            )
          }
        : null,
      legacyTree: prev.legacyTree
        ? {
            ...prev.legacyTree,
            stage: 'eternal_tree',
            isEternalAwakened: true
          }
        : undefined
    }));
    setIsEternalModalOpen(false);
  };

  const handleSeasonToggle = (mode: SeasonMode) => {
    playSound('click', soundEnabled);
    onUpdateState((prev) => ({
      ...prev,
      legacyTree: prev.legacyTree
        ? {
            ...prev.legacyTree,
            seasonMode: mode,
            seasonalEnabled: true
          }
        : {
            ...INITIAL_LEGACY_TREE,
            seasonMode: mode,
            seasonalEnabled: true
          }
    }));
  };

  const handleSaveCapsuleNote = (capsuleId: string, note: string) => {
    playSound('click', soundEnabled);
    onUpdateState((prev) => {
      if (!prev.legacyTree) return prev;
      const updated = prev.legacyTree.memoryCapsules.map((c) =>
        c.id === capsuleId ? { ...c, userNote: note } : c
      );
      return {
        ...prev,
        legacyTree: {
          ...prev.legacyTree,
          memoryCapsules: updated
        }
      };
    });
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Daily Contemplation Banner */}
      <div className="rounded-[2px] bg-[#121216] border border-[#24242C] p-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] flex items-center justify-center shrink-0">
              <TreePine className="w-5 h-5 text-[#DC2626]" />
            </div>
            <div>
              <div className="text-[10px] font-mono text-[#DC2626] uppercase tracking-wider font-semibold">
                Daily System Contemplation
              </div>
              <p className="text-xs sm:text-sm text-[#FAFAFA] mt-0.5">
                &ldquo;{dailyQuote}&rdquo;
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => {
                  playSound('click', soundEnabled);
                  onNavigateTab('journey');
                }}
                className="px-3.5 py-2 min-h-[40px] rounded-[2px] border border-[#24242C] hover:border-[#383844] bg-[#0B0B0E] hover:bg-[#19191F] text-[11px] font-mono font-bold uppercase tracking-wider text-[#FAFAFA] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Bookmark className="w-3.5 h-3.5 text-[#DC2626]" />
                <span>My Journey</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsEternalModalOpen(true)}
              className={`px-3.5 py-2 min-h-[40px] rounded-[2px] border text-[11px] font-mono font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                treeData.isEternalAwakened
                  ? 'bg-[#DC2626] border-[#DC2626] text-white'
                  : 'bg-[#0B0B0E] border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#383844]'
              }`}
            >
              <Award className={`w-3.5 h-3.5 ${treeData.isEternalAwakened ? 'text-white' : 'text-[#DC2626]'}`} />
              <span>The Eternal Tree</span>
            </button>
          </div>
        </div>
      </div>

      {/* Growth Alert Notice */}
      {growthAlert && (
        <div className="p-3 rounded-[2px] bg-[#121216] border border-[#DC2626] flex items-center justify-between text-xs font-mono">
          <span className="text-[#FAFAFA]">
            <strong className="text-[#DC2626] uppercase mr-2">Branch Expanded:</strong>
            {growthAlert.title}
          </span>
          <button
            type="button"
            onClick={() => setGrowthAlert(null)}
            className="text-[#71717A] hover:text-[#FAFAFA] text-[10px] uppercase cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Core Header & Season Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#24242C] pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-display font-bold text-[#FAFAFA] tracking-tight uppercase">
              The Legacy Tree
            </h1>
            <span className="text-[11px] font-mono text-[#DC2626] uppercase font-bold tracking-wider">
              Stage · {stageProgress.current.label}
            </span>
          </div>
          <p className="text-xs text-[#A1A1AA] mt-1 max-w-xl leading-relaxed">
            The Life Calendar measures time elapsed. The Legacy Tree records what you constructed with it.
          </p>
        </div>

        {/* Season Segmented Selector */}
        <div className="flex items-center gap-1 bg-[#0B0B0E] p-1 rounded-[2px] border border-[#24242C] text-[10px] font-mono self-start lg:self-auto overflow-x-auto max-w-full">
          <span className="text-[#71717A] px-2 uppercase shrink-0">Season</span>
          {(['auto', 'spring', 'summer', 'autumn', 'winter'] as SeasonMode[]).map((mode) => (
            <button
              type="button"
              key={mode}
              onClick={() => handleSeasonToggle(mode)}
              className={`px-2.5 py-1.5 rounded-[2px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                treeData.seasonMode === mode
                  ? 'bg-[#DC2626] text-white font-bold'
                  : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Living Statistics Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        <div className="p-3 bg-[#121216] rounded-[2px] border border-[#24242C] space-y-1">
          <div className="text-[10px] font-mono text-[#71717A] uppercase">Tree Age</div>
          <div className="text-base font-bold text-[#FAFAFA] font-mono tabular-nums">
            {treeAgeDays} <span className="text-[10px] font-normal text-[#71717A]">{treeAgeDays === 1 ? 'Day' : 'Days'}</span>
          </div>
        </div>

        <div className="p-3 bg-[#121216] rounded-[2px] border border-[#24242C] space-y-1">
          <div className="text-[10px] font-mono text-[#71717A] uppercase">Awakened Days</div>
          <div className="text-base font-bold text-[#FAFAFA] font-mono tabular-nums">
            {activeCalendarDays.length} <span className="text-[10px] font-normal text-[#71717A]">Active</span>
          </div>
        </div>

        <div className="p-3 bg-[#121216] rounded-[2px] border border-[#24242C] space-y-1">
          <div className="text-[10px] font-mono text-[#71717A] uppercase">Branches Grown</div>
          <div className="text-base font-bold text-[#DC2626] font-mono tabular-nums">
            {unlockedMilestones} / {totalMilestones}
          </div>
        </div>

        <div className="p-3 bg-[#121216] rounded-[2px] border border-[#24242C] space-y-1">
          <div className="text-[10px] font-mono text-[#71717A] uppercase">Leaves Earned</div>
          <div className="text-base font-bold text-[#FAFAFA] font-mono tabular-nums">
            {treeData.totalLeaves.toLocaleString()}
          </div>
        </div>

        <div className="p-3 bg-[#121216] rounded-[2px] border border-[#24242C] space-y-1">
          <div className="text-[10px] font-mono text-[#71717A] uppercase">Root Network</div>
          <div className="text-base font-bold text-[#FAFAFA] font-mono tabular-nums">
            {activeCalendarDays.length} <span className="text-[10px] font-normal text-[#71717A]">{activeCalendarDays.length === 1 ? 'Node' : 'Nodes'}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsRelicsModalOpen(true)}
          className="p-3 bg-[#121216] hover:bg-[#19191F] rounded-[2px] border border-[#24242C] hover:border-[#DC2626] transition-colors cursor-pointer space-y-1 text-left"
        >
          <div className="text-[10px] font-mono text-[#71717A] uppercase flex items-center justify-between">
            <span>Hidden Relics</span>
            <Eye className="w-3 h-3 text-[#DC2626]" />
          </div>
          <div className="text-base font-bold text-[#FAFAFA] font-mono tabular-nums">
            {unlockedRelics} / {treeData.relics.length}
          </div>
        </button>

        {/* Legacy Mastery with documented formula tooltip */}
        <div
          className="relative p-3 bg-[#121216] rounded-[2px] border border-[#24242C] space-y-1 col-span-2 sm:col-span-2 lg:col-span-1"
          onMouseEnter={() => setShowMasteryInfo(true)}
          onMouseLeave={() => setShowMasteryInfo(false)}
        >
          <div className="text-[10px] font-mono text-[#71717A] uppercase flex items-center justify-between gap-1">
            <span>Legacy Mastery</span>
            <button
              type="button"
              onClick={() => setShowMasteryInfo((prev) => !prev)}
              aria-label="How Legacy Mastery percentage is calculated"
              aria-expanded={showMasteryInfo}
              className="text-[#71717A] hover:text-[#FAFAFA] cursor-pointer transition-colors"
            >
              <Info className="w-3 h-3" />
            </button>
          </div>
          <div className="text-base font-bold text-[#DC2626] font-mono tabular-nums">
            {mastery.percent}%
          </div>

          {showMasteryInfo && (
            <div
              role="tooltip"
              className="absolute right-0 top-full mt-1.5 w-64 sm:w-72 p-3 rounded-[2px] bg-[#0B0B0E] border border-[#383844] z-40 text-[11px] font-mono space-y-1.5 shadow-lg"
            >
              <div className="text-[#FAFAFA] font-bold uppercase text-[10px] tracking-wider">
                Legacy Mastery Formula
              </div>
              <div className="text-[#A1A1AA] space-y-1 tabular-nums text-[10px]">
                <div className="flex justify-between">
                  <span>Branches (60%):</span>
                  <span className="text-[#FAFAFA]">{mastery.unlockedBranches}/{mastery.totalBranches} ({mastery.branchesPoints}%)</span>
                </div>
                <div className="flex justify-between">
                  <span>Hidden Relics (20%):</span>
                  <span className="text-[#FAFAFA]">{mastery.unlockedRelics}/{mastery.totalRelics} ({mastery.relicsPoints}%)</span>
                </div>
                <div className="flex justify-between">
                  <span>Root Days (10% · 90d cap):</span>
                  <span className="text-[#FAFAFA]">{mastery.activeDays}d ({mastery.rootsPoints}%)</span>
                </div>
                <div className="flex justify-between">
                  <span>Canopy Leaves (10% · 500 cap):</span>
                  <span className="text-[#FAFAFA]">{mastery.totalLeaves} ({mastery.leavesPoints}%)</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Stage Evolution Progress Bar */}
      <div className="p-3.5 rounded-[2px] bg-[#121216] border border-[#24242C] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
          <div className="flex items-center gap-2">
            <span className="text-[#FAFAFA] font-bold uppercase tracking-wider">
              {stageProgress.current.label}
            </span>
            <span className="text-[#383844]" aria-hidden="true">·</span>
            <span className="text-[#A1A1AA]">{stageProgress.requirementSummary}</span>
          </div>
          <span className="text-[#DC2626] font-bold">
            {stageProgress.progressPercent}%
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Legacy Tree stage progression"
          aria-valuenow={stageProgress.progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="w-full h-1.5 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden"
        >
          <div
            className="h-full bg-[#DC2626] transition-all duration-300"
            style={{ width: `${stageProgress.progressPercent}%` }}
          />
        </div>
      </div>

      {/* Interactive Tree Canvas + Identity Caption */}
      <div className="space-y-2.5">
        <LegacyTreeCanvas
          treeData={treeData}
          activeCalendarDays={activeCalendarDays}
          selectedRelic={selectedRelic}
          onSelectRelic={(relic) => {
            setSelectedRelic(relic);
            setIsRelicsModalOpen(true);
          }}
          soundEnabled={soundEnabled}
          onTriggerGrowthAnimation={handleTriggerGrowth}
          surgeNonce={surgeNonce}
          isSurging={isSurging}
          newMilestoneIds={unseenMilestoneIds}
          previousSeenLeafCount={previousSeenLeafCount}
          motionIntensity={state.settings.motionIntensity}
          particlesEnabled={state.settings.particlesEnabled ?? true}
          batterySaverMode={Boolean(state.settings.batterySaverMode)}
          treeAnimationsEnabled={treeAnimationsEnabled}
          treeWindSoundEnabled={treeWindSoundEnabled}
          onToggleTreeAnimations={handleToggleTreeAnimations}
          onToggleWindSound={handleToggleWindSound}
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 px-1 text-xs">
          <p className="text-[#A1A1AA] font-mono tabular-nums">
            {treeIdentityCaption}
          </p>
          <span className="text-[10px] font-mono text-[#71717A]">
            Hover or click any branch, bud, root node, or relic slot to inspect.
          </span>
        </div>
      </div>

      {/* Sub-Navigation Underline Tabs */}
      <div className="flex items-center border-b border-[#24242C] overflow-x-auto gap-1">
        <button
          type="button"
          onClick={() => setActiveSubTab('branches')}
          className={`px-4 py-2.5 border-b-2 text-xs font-mono uppercase tracking-wider cursor-pointer transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeSubTab === 'branches'
              ? 'border-[#DC2626] text-[#FAFAFA] font-bold'
              : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
          }`}
        >
          <TreePine className="w-4 h-4 text-[#DC2626]" />
          <span>Milestones &amp; Branches</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('relics')}
          className={`px-4 py-2.5 border-b-2 text-xs font-mono uppercase tracking-wider cursor-pointer transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeSubTab === 'relics'
              ? 'border-[#DC2626] text-[#FAFAFA] font-bold'
              : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
          }`}
        >
          <Gem className="w-4 h-4 text-[#DC2626]" />
          <span className="tabular-nums">Hidden Relics ({unlockedRelics}/{treeData.relics.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('capsules')}
          className={`px-4 py-2.5 border-b-2 text-xs font-mono uppercase tracking-wider cursor-pointer transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeSubTab === 'capsules'
              ? 'border-[#DC2626] text-[#FAFAFA] font-bold'
              : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
          }`}
        >
          <Sparkles className="w-4 h-4 text-[#A1A1AA]" />
          <span className="tabular-nums">
            Memories &amp; Capsules ({treeData.memoryCapsules.length + legacyMemories.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('roots')}
          className={`px-4 py-2.5 border-b-2 text-xs font-mono uppercase tracking-wider cursor-pointer transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeSubTab === 'roots'
              ? 'border-[#DC2626] text-[#FAFAFA] font-bold'
              : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
          }`}
        >
          <Shield className="w-4 h-4 text-[#A1A1AA]" />
          <span>Subterranean Roots</span>
        </button>
      </div>

      {/* Branches Tab */}
      {activeSubTab === 'branches' && (
        <div className="space-y-4">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 rounded-[2px] text-xs font-mono tracking-wider cursor-pointer transition-colors border whitespace-nowrap shrink-0 ${
                selectedCategory === 'all'
                  ? 'bg-[#DC2626] text-white border-[#DC2626] font-bold'
                  : 'text-[#A1A1AA] hover:text-[#FAFAFA] bg-[#0B0B0E] border-[#24242C]'
              }`}
            >
              ALL PILLARS ({treeData.milestones.length})
            </button>
            {(Object.keys(BRANCH_CATEGORIES) as GrowthCategory[]).map((cat) => {
              const meta = BRANCH_CATEGORIES[cat];
              const isSelected = selectedCategory === cat;
              return (
                <button
                  type="button"
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-[2px] text-xs font-mono tracking-wider cursor-pointer transition-colors border whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-[#DC2626] text-white border-[#DC2626] font-bold'
                      : 'text-[#A1A1AA] hover:text-[#FAFAFA] bg-[#0B0B0E] border-[#24242C]'
                  }`}
                >
                  {meta.name}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredMilestones.map((milestone) => {
              const meta = BRANCH_CATEGORIES[milestone.category];
              return (
                <div
                  key={milestone.id}
                  className={`p-4 rounded-[2px] border space-y-3 ${
                    milestone.unlocked
                      ? 'bg-[#121216] border-[#383844]'
                      : 'bg-[#0B0B0E] border-[#24242C] opacity-70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#71717A]">
                        <span className="text-[#A1A1AA] font-semibold">
                          {meta.branchName} · Tier {milestone.branchLevel}
                        </span>
                        {milestone.relicRewardId && (
                          <>
                            <span aria-hidden="true">/</span>
                            <span className="text-[#DC2626] font-semibold inline-flex items-center gap-1">
                              <Gem className="w-3 h-3" />
                              Relic Reward
                            </span>
                          </>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-[#FAFAFA] tracking-tight mt-1">
                        {milestone.title}
                      </h4>
                    </div>

                    {milestone.unlocked ? (
                      <span className="text-[10px] font-mono font-bold text-[#DC2626] flex items-center gap-1 shrink-0 uppercase">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Grown
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono text-[#71717A] flex items-center gap-1 shrink-0 uppercase">
                        <Lock className="w-3.5 h-3.5" />
                        Locked
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#A1A1AA] leading-relaxed">
                    {milestone.description}
                  </p>

                  <div className="flex items-center justify-between text-[11px] font-mono border-t border-[#24242C] pt-2 tabular-nums">
                    <span className="text-[#71717A]">Requirement: {milestone.requirementDesc}</span>
                    {milestone.unlockedAt && (
                      <span className="text-[#FAFAFA]">{milestone.unlockedAt}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Relics Tab */}
      {activeSubTab === 'relics' && (
        <div className="space-y-4">
          <div className="p-4 bg-[#121216] rounded-[2px] border border-[#24242C] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#FAFAFA] tracking-tight">
                Artifacts of the Legacy Tree
              </h3>
              <p className="text-xs text-[#A1A1AA] mt-0.5">
                Five relics anchored across the subterranean roots and branch pinnacles upon verified mastery milestones.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsRelicsModalOpen(true)}
              className="px-4 py-2 min-h-[40px] bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded-[2px] text-xs font-mono font-bold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap"
            >
              Open Relic Archive
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {treeData.relics.map((relic) => (
              <button
                type="button"
                key={relic.id}
                onClick={() => {
                  setSelectedRelic(relic);
                  setIsRelicsModalOpen(true);
                }}
                className={`p-4 rounded-[2px] border text-left transition-colors cursor-pointer space-y-3 ${
                  relic.unlocked
                    ? 'bg-[#121216] border-[#383844] hover:border-[#DC2626]'
                    : 'bg-[#0B0B0E] border-[#24242C] opacity-65'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#FAFAFA]">{relic.name}</div>
                  {relic.unlocked ? (
                    <span className="text-[10px] font-mono text-[#DC2626] font-bold uppercase shrink-0">
                      Discovered
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono text-[#71717A] uppercase shrink-0">
                      Locked
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  &ldquo;{relic.unlocked ? relic.lore : 'Anchored within the roots and upper canopy for operators who reach tier-4 mastery.'}&rdquo;
                </p>
                <div className="text-[11px] font-mono text-[#71717A] flex items-center justify-between border-t border-[#24242C] pt-2">
                  <span>Target: {relic.branchTarget}</span>
                  <ChevronRight className="w-3.5 h-3.5 text-[#71717A]" />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Memory Capsules & Personal Journey History Tab */}
      {activeSubTab === 'capsules' && (
        <div className="space-y-6">
          <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#24242C] pb-3">
              <div>
                <div className="text-[10px] font-mono text-[#DC2626] uppercase tracking-[0.14em] font-semibold">
                  Anchored From My Journey · Private to Your Account
                </div>
                <h3 className="text-sm font-bold text-[#FAFAFA] tracking-tight mt-0.5">
                  Personal Memories &amp; Completed Ambitions
                </h3>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  Moments you chose to preserve and long-term ambitions you completed grow real leaves on your Legacy Tree.
                </p>
              </div>
              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    onNavigateTab('journey');
                  }}
                  className="min-h-[38px] px-3.5 py-1.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#383844] hover:border-[#DC2626] text-[#FAFAFA] font-mono text-[11px] uppercase tracking-wider rounded-[2px] flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 self-start sm:self-auto"
                >
                  <span>Record in My Journey</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#DC2626]" />
                </button>
              )}
            </div>

            {legacyMemories.length === 0 && completedAmbitions.length === 0 ? (
              <div className="p-4 bg-[#0B0B0E] border border-dashed border-[#24242C] rounded-[2px] text-xs text-[#71717A] leading-relaxed">
                No personal memories or completed ambitions are anchored here yet. Save a moment worth remembering or complete an ambition in My Journey to grow it into your Legacy Tree.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {completedAmbitions.map((amb) => (
                  <div
                    key={amb.id}
                    className="p-4 bg-[#0B0B0E] border border-[#383844] rounded-[2px] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase">
                      <span className="text-[#DC2626] font-semibold">Completed Ambition</span>
                      <span className="text-[#71717A] tabular-nums">{amb.completedAt || amb.createdAt}</span>
                    </div>
                    <h4 className="text-sm font-semibold text-[#FAFAFA]">{amb.title}</h4>
                    {amb.whyItMatters && (
                      <p className="text-xs text-[#A1A1AA] leading-relaxed">{amb.whyItMatters}</p>
                    )}
                  </div>
                ))}

                {legacyMemories.map((mem) => (
                  <div
                    key={mem.id}
                    className="p-4 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase">
                      <span className="text-[#A1A1AA] font-semibold">
                        {MEMORY_CATEGORY_META[mem.category]?.label || mem.category}
                      </span>
                      <span className="text-[#71717A] tabular-nums">{mem.date}</span>
                    </div>
                    <h4 className="text-sm font-semibold text-[#FAFAFA]">{mem.title}</h4>
                    <p className="text-xs text-[#A1A1AA] leading-relaxed line-clamp-3">{mem.content}</p>
                    {mem.lessonLearned && (
                      <p className="text-[11px] text-[#FAFAFA] pt-2 border-t border-[#24242C]">
                        <span className="font-mono text-[10px] text-[#71717A] uppercase mr-1.5">Lesson:</span>
                        {mem.lessonLearned}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <MemoryCapsulesList
            capsules={treeData.memoryCapsules}
            onSaveNote={handleSaveCapsuleNote}
            soundEnabled={soundEnabled}
          />
        </div>
      )}

      {/* Subterranean Roots Tab */}
      {activeSubTab === 'roots' && (
        <div className="space-y-4">
          <div className="p-5 rounded-[2px] bg-[#121216] border border-[#24242C] space-y-3">
            <div className="flex items-center gap-2.5">
              <Shield className="w-5 h-5 text-[#DC2626]" />
              <h3 className="text-base font-bold text-[#FAFAFA] tracking-tight">
                The Subterranean Mirror: Consistency as Bedrock
              </h3>
            </div>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Visible branches mark discrete milestones. Subterranean roots record raw daily continuity. Every distinct calendar day with a real completed quest, personal task, focus session, tracker log, or check-in extends your root anchor network.
            </p>
            <div className="p-3 bg-[#08080A] rounded-[2px] border border-[#24242C] text-xs font-mono text-[#FAFAFA] flex flex-wrap items-center justify-between gap-2 tabular-nums">
              <span>&ldquo;Branches are milestones. Roots are daily execution.&rdquo;</span>
              <span className="text-[#DC2626] text-[11px] font-bold">
                {activeCalendarDays.length} Active {activeCalendarDays.length === 1 ? 'Day' : 'Days'} Anchored
              </span>
            </div>
          </div>

          <div className="p-4 bg-[#121216] rounded-[2px] border border-[#24242C] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-mono uppercase tracking-wider text-[#A1A1AA] font-bold tabular-nums">
                Anchor Node History ({activeCalendarDays.length} Active {activeCalendarDays.length === 1 ? 'Date' : 'Dates'})
              </h4>
              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('life-calendar')}
                  className="text-xs text-[#DC2626] hover:text-[#FAFAFA] font-mono flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span>Open Life Calendar</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {activeCalendarDays.length === 0 ? (
              <div className="p-4 bg-[#0B0B0E] border border-dashed border-[#24242C] rounded-[2px] text-xs text-[#71717A] leading-relaxed">
                No active days anchored yet. Complete a quest, personal task, or focus session today to anchor Root #1.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 text-center">
                {activeCalendarDays.slice(-24).reverse().map((date, idx) => (
                  <div
                    key={date}
                    className="p-2.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[11px] font-mono text-[#FAFAFA] tabular-nums"
                  >
                    <div className="text-[#DC2626] text-[10px] font-bold">Root #{activeCalendarDays.length - idx}</div>
                    <div className="mt-0.5">{date}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Relics Modal */}
      {isRelicsModalOpen && (
        <LegacyRelicsModal
          relics={treeData.relics}
          selectedRelic={selectedRelic}
          onClose={() => setIsRelicsModalOpen(false)}
          onSelectRelic={(relic) => setSelectedRelic(relic)}
        />
      )}

      {/* Eternal Tree Modal */}
      {isEternalModalOpen && (
        <EternalTreeModal
          treeData={treeData}
          onClose={() => setIsEternalModalOpen(false)}
          onClaimEternal={handleClaimEternal}
          isEternalClaimed={Boolean(treeData.isEternalAwakened)}
        />
      )}
    </div>
  );
};
