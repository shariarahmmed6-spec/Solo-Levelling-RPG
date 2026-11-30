import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  Character,
  InventoryItem,
  SupplyCrateId,
  SupplyCrateRarity
} from '../../types';
import {
  SUPPLY_CRATE_CATALOG,
  SupplyCrateDefinition,
  TierProgressionSummary,
  evaluateCrateProgression,
  selectContextualFeaturedCrateId
} from '../../data/supplyCachesData';
import { CrateOpenLoot } from '../../utils/state';
import { SUPPLY_CACHE_IMAGES } from './supplyCacheAssets';
import { CrateOpeningModal, CrateOpeningStage } from './CrateOpeningModal';
import { playSound } from '../../utils/sound';
import {
  AlertCircle,
  Box,
  CheckCircle2,
  ChevronRight,
  Clock,
  Coins,
  Key,
  Lock,
  Shield,
  Target,
  Zap
} from 'lucide-react';

export interface OpenCrateResponse {
  success: boolean;
  loot: CrateOpenLoot | null;
  error?: string;
}

export interface ClaimCrateResponse {
  success: boolean;
  crateId?: SupplyCrateId;
  alreadyClaimed?: boolean;
  error?: string;
}

interface MysteryCratesViewProps {
  character: Character;
  inventory: InventoryItem[];
  fullState?: AppState;
  onOpenCrate: (crateId: SupplyCrateId) => Promise<OpenCrateResponse> | OpenCrateResponse;
  onClaimEarnedCrate?: (claimKey: string) => Promise<ClaimCrateResponse> | ClaimCrateResponse;
  soundEnabled: boolean;
  streakDays: number;
  hasDefeatedBoss: boolean;
}

type CollectionTab = 'unopened' | 'milestones' | 'history';

const TIER_VISUALS: Record<
  SupplyCrateRarity,
  {
    indexLabel: string;
    cardBg: string;
    cardBorder: string;
    selectedBorder: string;
    topHairline: string;
    rarityText: string;
    progressBar: string;
  }
> = {
  common: {
    indexLabel: 'TIER 01',
    cardBg: 'bg-[#121216]',
    cardBorder: 'border-[#24242C]',
    selectedBorder: 'border-[#A1A1AA]',
    topHairline: 'bg-[#71717A]',
    rarityText: 'text-[#A1A1AA]',
    progressBar: 'bg-[#A1A1AA]'
  },
  rare: {
    indexLabel: 'TIER 02',
    cardBg: 'bg-[#121216]',
    cardBorder: 'border-[#2E2E38]',
    selectedBorder: 'border-[#E4E4E7]',
    topHairline: 'bg-[#D4D4D8]',
    rarityText: 'text-[#E4E4E7]',
    progressBar: 'bg-[#E4E4E7]'
  },
  epic: {
    indexLabel: 'TIER 03',
    cardBg: 'bg-[#101014]',
    cardBorder: 'border-[#382226]',
    selectedBorder: 'border-[#DC2626]',
    topHairline: 'bg-[#DC2626]',
    rarityText: 'text-[#DC2626]',
    progressBar: 'bg-[#DC2626]'
  },
  legendary: {
    indexLabel: 'TIER 04',
    cardBg: 'bg-[#0D0D11]',
    cardBorder: 'border-[#DC2626]/50',
    selectedBorder: 'border-[#DC2626]',
    topHairline: 'bg-[#DC2626]',
    rarityText: 'text-[#DC2626]',
    progressBar: 'bg-[#DC2626]'
  }
};

function formatHistoryTimestamp(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
}

export const MysteryCratesView: React.FC<MysteryCratesViewProps> = ({
  character,
  inventory,
  fullState,
  onOpenCrate,
  onClaimEarnedCrate,
  soundEnabled,
  streakDays,
  hasDefeatedBoss
}) => {
  // Build a truthful fallback state slice if fullState was not supplied (e.g. isolated component render)
  const effectiveState = useMemo<AppState>(() => {
    if (fullState) return fullState;
    return {
      character,
      quests: [],
      bossBattle: hasDefeatedBoss
        ? {
            name: 'Weekly Boss',
            hp: 0,
            maxHp: 3,
            tasks: [],
            rewardXp: 500,
            rewardCoins: 500,
            rewardTitle: 'Boss Slayer',
            rewardBadge: 'Boss Slayer',
            active: false,
            completed: true,
            weekStartDate: ''
          }
        : null,
      achievements: [],
      inventory,
      fitnessLogs: [],
      learningLogs: [],
      businessLogs: [],
      faithLogs: [],
      streak: {
        currentStreak: streakDays,
        longestStreak: streakDays,
        weeklyStreak: 0,
        monthlyStreak: 0
      },
      xpHistory: {},
      settings: {
        pinLock: '',
        soundEnabled,
        vibrationEnabled: false,
        notificationsEnabled: false,
        themeMode: 'dark-cyber'
      },
      crateHistory: [],
      crateClaims: []
    };
  }, [fullState, character, inventory, streakDays, hasDefeatedBoss, soundEnabled]);

  const progression = useMemo(
    () => evaluateCrateProgression(effectiveState),
    [effectiveState]
  );

  const defaultFeaturedId = useMemo(
    () => selectContextualFeaturedCrateId(progression.tiers),
    [progression.tiers]
  );

  const [selectedTierId, setSelectedTierId] = useState<SupplyCrateId | null>(null);
  const [collectionTab, setCollectionTab] = useState<CollectionTab>('unopened');
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // Opening sequence modal state
  const [openingCrate, setOpeningCrate] = useState<SupplyCrateDefinition | null>(null);
  const [openingStage, setOpeningStage] = useState<CrateOpeningStage>('locking');
  const [openingLoot, setOpeningLoot] = useState<CrateOpenLoot | null>(null);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  const inFlightRef = useRef<boolean>(false);
  const timersRef = useRef<number[]>([]);
  const pendingLootRef = useRef<CrateOpenLoot | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  const clearAnimationTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearAnimationTimers();
  }, []);

  const activeFeaturedId: SupplyCrateId = selectedTierId || defaultFeaturedId;
  const featuredTier: TierProgressionSummary =
    progression.tiers.find((t) => t.crate.id === activeFeaturedId) || progression.tiers[0];
  const featuredVisual = TIER_VISUALS[featuredTier.crate.rarity];

  const crateHistory = Array.isArray(effectiveState.crateHistory)
    ? effectiveState.crateHistory
    : [];

  const handleOpenSupplyCache = async (crate: SupplyCrateDefinition) => {
    if (inFlightRef.current || busyAction) return;

    const tierInfo = progression.tiers.find((t) => t.crate.id === crate.id);
    if (!tierInfo || tierInfo.ownedQuantity <= 0) {
      setStatusMessage({
        type: 'error',
        text: `No ${crate.name} available. Complete its earning requirements to claim one.`
      });
      return;
    }

    inFlightRef.current = true;
    setBusyAction(`open:${crate.id}`);
    setStatusMessage(null);
    clearAnimationTimers();

    // User-initiated mechanical click only (never auto-plays on load)
    playSound('click', soundEnabled);

    setOpeningCrate(crate);
    setOpeningLoot(null);
    pendingLootRef.current = null;
    setOpeningStage(reducedMotion ? 'unsealing' : 'locking');

    try {
      const result = await onOpenCrate(crate.id);
      if (!result || !result.success || !result.loot) {
        clearAnimationTimers();
        setOpeningCrate(null);
        setOpeningLoot(null);
        setStatusMessage({
          type: 'error',
          text: result?.error || 'Could not open supply cache. Verify ownership and retry.'
        });
        return;
      }

      pendingLootRef.current = result.loot;

      if (reducedMotion) {
        setOpeningLoot(result.loot);
        setOpeningStage('revealed');
        playSound('achievement', soundEnabled);
        return;
      }

      const t1 = window.setTimeout(() => {
        setOpeningStage('unsealing');
      }, 650);

      const t2 = window.setTimeout(() => {
        setOpeningLoot(pendingLootRef.current);
        setOpeningStage('revealed');
        playSound('achievement', soundEnabled);
      }, 1350);

      timersRef.current = [t1, t2];
    } catch (err: any) {
      clearAnimationTimers();
      setOpeningCrate(null);
      setOpeningLoot(null);
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Unexpected error while opening supply cache.'
      });
    } finally {
      inFlightRef.current = false;
      setBusyAction(null);
    }
  };

  const handleSkipAnimation = () => {
    if (!pendingLootRef.current) return;
    clearAnimationTimers();
    setOpeningLoot(pendingLootRef.current);
    setOpeningStage('revealed');
  };

  const handleCollectReward = () => {
    clearAnimationTimers();
    const collected = openingLoot;
    setOpeningCrate(null);
    setOpeningLoot(null);
    pendingLootRef.current = null;
    if (collected) {
      setStatusMessage({
        type: 'success',
        text: `Collected from ${collected.crateName}: +${collected.coins.toLocaleString()} Coins, +${collected.xp.toLocaleString()} XP${
          collected.rewardItem ? ` · ${collected.rewardItem}` : ''
        }.`
      });
    }
  };

  const handleClaimMilestone = async (claimKey: string, crateId: SupplyCrateId, title: string) => {
    if (!onClaimEarnedCrate) {
      setStatusMessage({
        type: 'error',
        text: 'Supply cache claim handler is unavailable.'
      });
      return;
    }
    if (inFlightRef.current || busyAction) return;

    inFlightRef.current = true;
    setBusyAction(`claim:${claimKey}`);
    setStatusMessage(null);

    try {
      const res = await onClaimEarnedCrate(claimKey);
      if (!res || !res.success) {
        setStatusMessage({
          type: 'error',
          text: res?.error || 'Could not verify and claim earned supply cache.'
        });
        return;
      }

      playSound('achievement', soundEnabled);
      setSelectedTierId(crateId);
      const crateName =
        SUPPLY_CRATE_CATALOG.find((c) => c.id === crateId)?.name || 'Supply Cache';
      setStatusMessage({
        type: 'success',
        text: `Verified "${title}" — +1 ${crateName} added to your inventory and ready to open.`
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Failed to claim earned supply cache.'
      });
    } finally {
      inFlightRef.current = false;
      setBusyAction(null);
    }
  };

  const ownedTiers = progression.tiers.filter((t) => t.ownedQuantity > 0);

  return (
    <div className="space-y-6">
      {/* Top Armory Strip */}
      <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#DC2626] font-mono text-[11px] tracking-[0.14em] uppercase font-semibold">
            <Box className="w-3.5 h-3.5" />
            <span>Merit-Earned Supply Caches</span>
          </div>
          <h3 className="font-display text-base sm:text-lg text-[#FAFAFA] tracking-tight">
            Supply Cache Command
          </h3>
          <p className="text-xs text-[#A1A1AA] max-w-2xl leading-relaxed">
            Every cache is earned strictly through verified streaks, daily clears, weekly sprints, and major milestones — never purchased.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] px-4 py-3 font-mono tabular-nums shrink-0">
          <div>
            <div className="text-[10px] text-[#71717A] uppercase tracking-wider">Ready to Open</div>
            <div className="text-base font-bold text-[#FAFAFA]">
              {progression.totalAvailableCrates}
            </div>
          </div>
          <div className="w-px h-7 bg-[#24242C]" />
          <div>
            <div className="text-[10px] text-[#71717A] uppercase tracking-wider">Ready to Claim</div>
            <div
              className={`text-base font-bold ${
                progression.claimableMilestones.length > 0 ? 'text-[#DC2626]' : 'text-[#FAFAFA]'
              }`}
            >
              {progression.claimableMilestones.length}
            </div>
          </div>
          <div className="w-px h-7 bg-[#24242C]" />
          <div>
            <div className="text-[10px] text-[#71717A] uppercase tracking-wider">Opened</div>
            <div className="text-base font-bold text-[#A1A1AA]">
              {progression.totalOpenedCrates}
            </div>
          </div>
        </div>
      </div>

      {/* Inline Status / Feedback Banner */}
      {statusMessage && (
        <div
          role="status"
          className={`rounded-[2px] border px-4 py-3 flex items-start justify-between gap-3 text-xs font-mono ${
            statusMessage.type === 'success'
              ? 'bg-[#121216] border-[#DC2626]/60 text-[#FAFAFA]'
              : 'bg-[#121216] border-[#DC2626] text-[#FAFAFA]'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
            )}
            <span className="leading-relaxed">{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-[10px] uppercase tracking-wider text-[#71717A] hover:text-[#FAFAFA] cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* =========================================================
          SECTION A: FEATURED SUPPLY CACHE HERO
          ========================================================= */}
      <section
        aria-label="Featured Supply Cache"
        className={`relative bg-[#121216] border ${featuredVisual.cardBorder} rounded-[2px] overflow-hidden`}
      >
        <div className={`h-[2px] w-full ${featuredVisual.topHairline}`} />

        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Artwork Column */}
          <div className="lg:col-span-5 relative bg-[#060608] border-b lg:border-b-0 lg:border-r border-[#24242C] flex flex-col justify-between min-h-[260px]">
            <div className="relative flex-1 overflow-hidden">
              {!brokenImages[featuredTier.crate.id] ? (
                <img
                  src={SUPPLY_CACHE_IMAGES[featuredTier.crate.id]}
                  alt={featuredTier.crate.name}
                  onError={() =>
                    setBrokenImages((prev) => ({ ...prev, [featuredTier.crate.id]: true }))
                  }
                  className="w-full h-full object-cover min-h-[260px] lg:min-h-[340px]"
                />
              ) : (
                <div className="w-full h-full min-h-[260px] flex flex-col items-center justify-center gap-2 text-[#71717A] bg-[#08080A]">
                  <Box className="w-10 h-10" />
                  <span className="font-mono text-xs uppercase">{featuredTier.crate.name}</span>
                </div>
              )}

              {/* Subtle bottom gradient for telemetry readability */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#060608] via-[#060608]/70 to-transparent" />

              {/* Top-left index & availability */}
              <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em]">
                <span className="bg-[#060608]/85 border border-[#24242C] px-2.5 py-1 text-[#FAFAFA]">
                  Featured Cache · {featuredVisual.indexLabel}
                </span>
                <span
                  className={`bg-[#060608]/85 border px-2.5 py-1 tabular-nums font-semibold ${
                    featuredTier.ownedQuantity > 0
                      ? 'border-[#DC2626] text-[#FAFAFA]'
                      : featuredTier.claimableMilestones.length > 0
                      ? 'border-[#DC2626]/70 text-[#DC2626]'
                      : 'border-[#24242C] text-[#A1A1AA]'
                  }`}
                >
                  {featuredTier.ownedQuantity > 0
                    ? `${featuredTier.ownedQuantity} Ready`
                    : featuredTier.claimableMilestones.length > 0
                    ? `${featuredTier.claimableMilestones.length} Earned`
                    : `${featuredTier.overallPercent}% Progress`}
                </span>
              </div>

              {/* Bottom specification line */}
              <div className="absolute bottom-3.5 left-3.5 right-3.5 font-mono text-[10px] text-[#A1A1AA] uppercase tracking-wider truncate">
                {featuredTier.crate.materialSpec}
              </div>
            </div>
          </div>

          {/* Right Command Details Column */}
          <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              {/* Metadata Header */}
              <div className="space-y-1.5">
                <div className="font-mono text-[11px] uppercase tracking-[0.16em] flex flex-wrap items-center gap-2">
                  <span className={`font-bold ${featuredVisual.rarityText}`}>
                    {featuredTier.crate.tierLabel}
                  </span>
                  <span className="text-[#3F3F46]">·</span>
                  <span className="text-[#71717A]">
                    {featuredTier.ownedQuantity > 0
                      ? `${featuredTier.ownedQuantity} In Vault`
                      : featuredTier.claimableMilestones.length > 0
                      ? 'Earned Milestone Ready'
                      : 'In Progress'}
                  </span>
                  <span className="text-[#3F3F46]">·</span>
                  <span className="text-[#71717A] tabular-nums">
                    {featuredTier.openedCount} Opened
                  </span>
                </div>

                <h4 className="font-display text-xl sm:text-2xl text-[#FAFAFA] tracking-tight">
                  {featuredTier.crate.name}
                </h4>

                <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
                  {featuredTier.crate.shortDescription}
                </p>
              </div>

              {/* Truthful Reward Preview Ledger */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.14em] text-[#71717A]">
                  <span>Verified Reward Pool</span>
                  <span>Zero Duplicates</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {featuredTier.crate.rewardPreviews.map((item) => (
                    <div
                      key={item.id}
                      className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] px-3 py-2.5 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#FAFAFA] truncate">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-[#71717A] leading-snug mt-0.5">
                          {item.detail}
                        </div>
                      </div>
                      <span
                        className={`font-mono text-[9px] uppercase tracking-wider shrink-0 mt-0.5 ${
                          item.guaranteed ? 'text-[#DC2626] font-semibold' : 'text-[#71717A]'
                        }`}
                      >
                        {item.guaranteed ? 'Guaranteed' : item.category}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live Earning Progress Panel */}
              <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                  <span className="text-[#FAFAFA] font-semibold uppercase tracking-wider flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5 text-[#DC2626]" />
                    <span>{featuredTier.primaryMilestone.title}</span>
                  </span>
                  <span className="text-[#A1A1AA] tabular-nums">
                    {featuredTier.primaryMilestone.current} / {featuredTier.primaryMilestone.target}{' '}
                    {featuredTier.primaryMilestone.unit}
                  </span>
                </div>

                <div className="h-1.5 w-full bg-[#1C1C22] rounded-[1px] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${featuredVisual.progressBar}`}
                    style={{ width: `${featuredTier.primaryMilestone.percent}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                  <span
                    className={
                      featuredTier.primaryMilestone.claimable
                        ? 'text-[#DC2626] font-semibold'
                        : 'text-[#71717A]'
                    }
                  >
                    {featuredTier.primaryMilestone.remainingText}
                  </span>
                  <span className="text-[#71717A] tabular-nums">
                    {featuredTier.primaryMilestone.percent}%
                  </span>
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {featuredTier.ownedQuantity > 0 ? (
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => handleOpenSupplyCache(featuredTier.crate)}
                  className="min-h-[44px] px-5 py-2.5 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-[#FAFAFA] font-mono text-xs font-semibold uppercase tracking-[0.12em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Box className="w-4 h-4" />
                  <span>
                    {busyAction === `open:${featuredTier.crate.id}`
                      ? 'Unsealing...'
                      : `Open Cache (${featuredTier.ownedQuantity} Ready)`}
                  </span>
                </button>
              ) : featuredTier.claimableMilestones.length > 0 ? (
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => {
                    const ready = featuredTier.claimableMilestones[0];
                    handleClaimMilestone(ready.claimKey, ready.crateId, ready.title);
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-[#FAFAFA] font-mono text-xs font-semibold uppercase tracking-[0.12em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {busyAction?.startsWith('claim:')
                      ? 'Verifying...'
                      : `Claim Earned Cache (+1)`}
                  </span>
                </button>
              ) : (
                <div className="min-h-[44px] px-4 py-2.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#A1A1AA] font-mono text-xs flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                  <span>{featuredTier.primaryMilestone.remainingText}</span>
                </div>
              )}

              {/* Secondary claim button when user both owns a crate AND has another earned milestone ready */}
              {featuredTier.ownedQuantity > 0 && featuredTier.claimableMilestones.length > 0 && (
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => {
                    const ready = featuredTier.claimableMilestones[0];
                    handleClaimMilestone(ready.claimKey, ready.crateId, ready.title);
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-[2px] border border-[#DC2626]/70 bg-[#0B0B0E] hover:bg-[#19191F] disabled:opacity-50 text-[#FAFAFA] font-mono text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  Claim Earned (+1)
                </button>
              )}

              <button
                type="button"
                onClick={() => setCollectionTab('milestones')}
                className="min-h-[44px] px-4 py-2.5 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] hover:border-[#3F3F46] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer ml-auto"
              >
                <span>All Milestones</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================
          SECTION B: FOUR SUPPLY CACHE TIERS
          ========================================================= */}
      <section aria-label="Supply Cache Tiers" className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h4 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#71717A]">
            Supply Cache Tiers · Select to Inspect
          </h4>
          <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
            4 Clearances
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {progression.tiers.map((tier) => {
            const visual = TIER_VISUALS[tier.crate.rarity];
            const isSelected = featuredTier.crate.id === tier.crate.id;
            const readyMilestone = tier.claimableMilestones[0];

            return (
              <div
                key={tier.crate.id}
                className={`${visual.cardBg} border ${
                  isSelected ? visual.selectedBorder : visual.cardBorder
                } rounded-[2px] overflow-hidden flex flex-col justify-between transition-colors`}
              >
                <div className={`h-[2px] w-full ${visual.topHairline}`} />

                <div>
                  {/* Tier Media Header */}
                  <div className="relative h-36 sm:h-40 bg-[#060608] border-b border-[#24242C] overflow-hidden">
                    {!brokenImages[tier.crate.id] ? (
                      <img
                        src={SUPPLY_CACHE_IMAGES[tier.crate.id]}
                        alt={tier.crate.name}
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [tier.crate.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#71717A]">
                        <Box className="w-8 h-8" />
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060608] via-[#060608]/25 to-transparent" />

                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em]">
                      <span className={`bg-[#060608]/85 border border-[#24242C] px-2 py-0.5 font-bold ${visual.rarityText}`}>
                        {tier.crate.tierLabel}
                      </span>
                      <span
                        className={`bg-[#060608]/85 border px-2 py-0.5 tabular-nums font-semibold ${
                          tier.ownedQuantity > 0
                            ? 'border-[#DC2626] text-[#FAFAFA]'
                            : readyMilestone
                            ? 'border-[#DC2626]/70 text-[#DC2626]'
                            : 'border-[#24242C] text-[#A1A1AA]'
                        }`}
                      >
                        {tier.ownedQuantity > 0
                          ? `${tier.ownedQuantity} Ready`
                          : readyMilestone
                          ? 'Claim Ready'
                          : `${tier.overallPercent}%`}
                      </span>
                    </div>

                    <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
                      <h5 className="font-display text-base text-[#FAFAFA] tracking-tight">
                        {tier.crate.name}
                      </h5>
                      <span className="font-mono text-[10px] text-[#A1A1AA] uppercase shrink-0">
                        {visual.indexLabel}
                      </span>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-4 space-y-3.5">
                    <p className="text-xs text-[#A1A1AA] leading-relaxed">
                      {tier.crate.earnSummary}
                    </p>

                    {/* Concise Reward Summary */}
                    <div className="text-[11px] font-mono text-[#D4D4D8] bg-[#0B0B0E] border border-[#24242C] rounded-[2px] px-3 py-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-[#FAFAFA] font-semibold">
                        {tier.crate.rewardPreviews[0].name}
                      </span>
                      <span className="text-[#3F3F46]">·</span>
                      <span className="text-[#A1A1AA]">
                        {tier.crate.rewardPreviews[1].name}
                      </span>
                      <span className="text-[#3F3F46]">·</span>
                      <span className={visual.rarityText}>
                        {tier.crate.rewardPreviews[2].name}
                      </span>
                    </div>

                    {/* Real Milestone Progress */}
                    <div className="space-y-1.5 font-mono">
                      <div className="flex items-center justify-between text-[11px] gap-2">
                        <span className="text-[#D4D4D8] truncate">
                          {tier.primaryMilestone.title}
                        </span>
                        <span className="text-[#A1A1AA] tabular-nums shrink-0">
                          {tier.primaryMilestone.current}/{tier.primaryMilestone.target}{' '}
                          {tier.primaryMilestone.unit}
                        </span>
                      </div>
                      <div className="h-1 w-full bg-[#1C1C22] rounded-[1px] overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${visual.progressBar}`}
                          style={{ width: `${tier.primaryMilestone.percent}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-[#71717A]">
                        {tier.primaryMilestone.remainingText}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="px-4 pb-4 pt-2 border-t border-[#24242C]/80 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedTierId(tier.crate.id)}
                    className={`min-h-[40px] px-3 py-2 rounded-[2px] border font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#FAFAFA]/40 bg-[#19191F] text-[#FAFAFA]'
                        : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46]'
                    }`}
                  >
                    {isSelected ? 'Inspecting' : 'Inspect'}
                  </button>

                  {tier.ownedQuantity > 0 ? (
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => handleOpenSupplyCache(tier.crate)}
                      className="flex-1 min-h-[40px] px-3 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-[#FAFAFA] font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      {busyAction === `open:${tier.crate.id}`
                        ? 'Unsealing...'
                        : `Open Cache (${tier.ownedQuantity})`}
                    </button>
                  ) : readyMilestone ? (
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() =>
                        handleClaimMilestone(
                          readyMilestone.claimKey,
                          readyMilestone.crateId,
                          readyMilestone.title
                        )
                      }
                      className="flex-1 min-h-[40px] px-3 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-[#FAFAFA] font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      Claim Earned (+1)
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="flex-1 min-h-[40px] px-3 py-2 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#71717A] font-mono text-[11px] uppercase tracking-wider cursor-not-allowed flex items-center justify-center gap-1.5"
                    >
                      <Lock className="w-3 h-3" />
                      <span>Earn to Unlock</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* =========================================================
          SECTION C: INVENTORY, MILESTONES & OPENING HISTORY
          ========================================================= */}
      <section aria-label="Vault Collection and Opening History" className="space-y-4">
        {/* Collection Filter Tabs */}
        <div className="flex items-center gap-1 border-b border-[#24242C] overflow-x-auto font-mono">
          <button
            type="button"
            onClick={() => setCollectionTab('unopened')}
            className={`min-h-[44px] px-4 py-2.5 border-b-2 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer tabular-nums transition-colors ${
              collectionTab === 'unopened'
                ? 'border-[#DC2626] text-[#FAFAFA]'
                : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
            }`}
          >
            Unopened Caches ({progression.totalAvailableCrates})
          </button>

          <button
            type="button"
            onClick={() => setCollectionTab('milestones')}
            className={`min-h-[44px] px-4 py-2.5 border-b-2 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer tabular-nums transition-colors ${
              collectionTab === 'milestones'
                ? 'border-[#DC2626] text-[#FAFAFA]'
                : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
            }`}
          >
            Earning Milestones (
            {progression.claimableMilestones.length > 0
              ? `${progression.claimableMilestones.length} Ready`
              : progression.allMilestones.length}
            )
          </button>

          <button
            type="button"
            onClick={() => setCollectionTab('history')}
            className={`min-h-[44px] px-4 py-2.5 border-b-2 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer tabular-nums transition-colors ${
              collectionTab === 'history'
                ? 'border-[#DC2626] text-[#FAFAFA]'
                : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
            }`}
          >
            Opening History ({crateHistory.length})
          </button>
        </div>

        {/* TAB 1: UNOPENED CACHES */}
        {collectionTab === 'unopened' && (
          <div className="space-y-3">
            {ownedTiers.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {ownedTiers.map((tier) => {
                  const visual = TIER_VISUALS[tier.crate.rarity];
                  return (
                    <div
                      key={tier.crate.id}
                      className="bg-[#121216] border border-[#DC2626]/40 rounded-[2px] p-4 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-16 h-12 rounded-[2px] bg-[#060608] border border-[#24242C] overflow-hidden shrink-0">
                          {!brokenImages[tier.crate.id] ? (
                            <img
                              src={SUPPLY_CACHE_IMAGES[tier.crate.id]}
                              alt={tier.crate.name}
                              onError={() =>
                                setBrokenImages((prev) => ({ ...prev, [tier.crate.id]: true }))
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#71717A]">
                              <Box className="w-5 h-5" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-mono text-[10px] uppercase tracking-[0.14em] flex items-center gap-1.5">
                            <span className={visual.rarityText}>{tier.crate.tierLabel}</span>
                            <span className="text-[#3F3F46]">·</span>
                            <span className="text-[#FAFAFA] font-semibold tabular-nums">
                              {tier.ownedQuantity} Armed
                            </span>
                          </div>
                          <div className="font-display text-sm text-[#FAFAFA] truncate">
                            {tier.crate.name}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => handleOpenSupplyCache(tier.crate)}
                        className="min-h-[40px] px-4 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-[#FAFAFA] font-mono text-[11px] font-semibold uppercase tracking-wider cursor-pointer shrink-0"
                      >
                        Open
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[#FAFAFA]">
                    No Unopened Caches in Containment
                  </div>
                  <p className="text-xs text-[#A1A1AA] max-w-xl leading-relaxed">
                    {progression.claimableMilestones.length > 0
                      ? `You have ${progression.claimableMilestones.length} verified earning milestone${
                          progression.claimableMilestones.length === 1 ? '' : 's'
                        } ready to claim immediately.`
                      : `Closest active target: ${featuredTier.primaryMilestone.title} (${featuredTier.primaryMilestone.current}/${featuredTier.primaryMilestone.target} ${featuredTier.primaryMilestone.unit} — ${featuredTier.primaryMilestone.remainingText}).`}
                  </p>
                </div>

                {progression.claimableMilestones.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCollectionTab('milestones')}
                    className="min-h-[40px] px-4 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] font-mono text-[11px] font-semibold uppercase tracking-wider cursor-pointer shrink-0"
                  >
                    Claim Ready ({progression.claimableMilestones.length})
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: EARNING MILESTONES */}
        {collectionTab === 'milestones' && (
          <div className="divide-y divide-[#24242C] border border-[#24242C] bg-[#0B0B0E] rounded-[2px]">
            {progression.allMilestones.map((m) => {
              const crate = SUPPLY_CRATE_CATALOG.find((c) => c.id === m.crateId)!;
              const visual = TIER_VISUALS[crate.rarity];

              return (
                <div
                  key={m.claimKey}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em]">
                      <span className={`font-bold ${visual.rarityText}`}>{crate.tierLabel}</span>
                      <span className="text-[#3F3F46]">·</span>
                      <span className="text-[#A1A1AA]">{crate.name}</span>
                      <span className="text-[#3F3F46]">·</span>
                      <span className="text-[#71717A] tabular-nums">
                        {m.current} / {m.target} {m.unit}
                      </span>
                    </div>

                    <div className="text-xs font-semibold text-[#FAFAFA]">{m.title}</div>

                    <div className="max-w-md space-y-1">
                      <div className="h-1 w-full bg-[#1C1C22] rounded-[1px] overflow-hidden">
                        <div
                          className={`h-full ${visual.progressBar}`}
                          style={{ width: `${m.percent}%` }}
                        />
                      </div>
                      <div className="text-[11px] font-mono text-[#71717A]">
                        {m.remainingText}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {m.claimable ? (
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => handleClaimMilestone(m.claimKey, m.crateId, m.title)}
                        className="min-h-[40px] px-4 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-[#FAFAFA] font-mono text-[11px] font-semibold uppercase tracking-wider cursor-pointer"
                      >
                        {busyAction === `claim:${m.claimKey}` ? 'Verifying...' : 'Claim (+1)'}
                      </button>
                    ) : m.claimed ? (
                      <span className="font-mono text-[11px] uppercase tracking-wider text-[#71717A] flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#71717A]" />
                        <span>Claimed</span>
                      </span>
                    ) : (
                      <span className="font-mono text-[11px] uppercase tracking-wider text-[#71717A] tabular-nums">
                        {m.percent}% Complete
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 3: OPENING HISTORY ARCHIVE */}
        {collectionTab === 'history' && (
          <div>
            {crateHistory.length > 0 ? (
              <div className="divide-y divide-[#24242C] border border-[#24242C] bg-[#08080A] rounded-[2px]">
                {crateHistory.map((entry) => {
                  const visual = TIER_VISUALS[entry.crateRarity] || TIER_VISUALS.common;
                  return (
                    <div
                      key={entry.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-14 h-11 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] overflow-hidden shrink-0 opacity-75 grayscale-[30%]">
                          {!brokenImages[entry.crateId] ? (
                            <img
                              src={SUPPLY_CACHE_IMAGES[entry.crateId]}
                              alt={entry.crateName}
                              onError={() =>
                                setBrokenImages((prev) => ({ ...prev, [entry.crateId]: true }))
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#71717A]">
                              <Box className="w-4 h-4" />
                            </div>
                          )}
                        </div>

                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em]">
                            <span className={visual.rarityText}>{entry.crateRarity}</span>
                            <span className="text-[#3F3F46]">·</span>
                            <span className="text-[#FAFAFA] font-semibold">{entry.crateName}</span>
                            <span className="text-[#3F3F46]">·</span>
                            <span className="text-[#71717A] flex items-center gap-1 tabular-nums">
                              <Clock className="w-3 h-3" />
                              {formatHistoryTimestamp(entry.openedAt)}
                            </span>
                          </div>

                          <div className="text-xs text-[#D4D4D8] font-medium">
                            {entry.rewardItem || 'Operational Allocation'}
                            {entry.rewardRarity && (
                              <span className="font-mono text-[10px] uppercase text-[#71717A] ml-2">
                                [{entry.rewardRarity}]
                              </span>
                            )}
                          </div>

                          {entry.fragmentNumber && (
                            <div className="font-mono text-[10px] text-[#DC2626] flex items-center gap-1">
                              <Key className="w-3 h-3" />
                              <span>
                                Fragment #{entry.fragmentNumber}
                                {entry.fragmentName ? ` · ${entry.fragmentName}` : ''}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-4 font-mono text-xs tabular-nums shrink-0 pl-17 sm:pl-0">
                        <span className="text-[#FAFAFA] flex items-center gap-1">
                          <Coins className="w-3.5 h-3.5 text-[#DC2626]" />
                          +{entry.coins.toLocaleString()}
                        </span>
                        <span className="text-[#A1A1AA] flex items-center gap-1">
                          <Zap className="w-3.5 h-3.5 text-[#71717A]" />
                          +{entry.xp.toLocaleString()} XP
                        </span>
                        {entry.frameId && (
                          <span className="text-[#DC2626] flex items-center gap-1 text-[10px] uppercase">
                            <Shield className="w-3 h-3" />
                            Frame
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-6 space-y-1">
                <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[#FAFAFA]">
                  No Opening Records Archived
                </div>
                <p className="text-xs text-[#A1A1AA]">
                  Opened Supply Caches and every earned allocation (Coins, XP, Supplies, Frames, Titles, Fragments) will be logged here permanently.
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Cinematic Mechanical Opening Sequence Modal */}
      {openingCrate && (
        <CrateOpeningModal
          crate={openingCrate}
          stage={openingStage}
          loot={openingLoot}
          reducedMotion={reducedMotion}
          characterAvatar={character.avatar}
          onSkip={handleSkipAnimation}
          onCollect={handleCollectReward}
        />
      )}
    </div>
  );
};
