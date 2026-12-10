import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Character, ProfileFrame } from '../../types';
import {
  ALL_PROFILE_FRAMES,
  DEFAULT_FRAME_ID,
  FrameEligibilityContext,
  FrameGateProgress,
  evaluateFrameProgression,
  evaluateFramePurchaseEligibility,
  getFrameById,
  isFrameCoinPurchasable,
  isFrameOwned
} from '../../data/profileFramesData';
import { ProfileAvatar } from '../ProfileAvatar';
import { playSound } from '../../utils/sound';
import {
  Check,
  Lock,
  Coins,
  Shield,
  X,
  AlertCircle,
  CheckCircle2,
  Eye,
  Loader2,
  Award,
  Sparkles,
  Columns2
} from 'lucide-react';

export interface FrameActionResult {
  success: boolean;
  error?: string;
  alreadyUnlocked?: boolean;
}

interface ProfileFramesViewProps {
  character: Character;
  onEquipFrame: (frameId: string) => Promise<FrameActionResult> | FrameActionResult | void;
  onUnlockFrameWithCoins: (
    frameId: string,
    cost: number
  ) => Promise<FrameActionResult> | FrameActionResult | void;
  onClaimProgressionFrame?: (
    frameId: string
  ) => Promise<FrameActionResult> | FrameActionResult | void;
  unlockedFrames: string[];
  soundEnabled: boolean;
  totalFragmentsCollected: number;
  streakDays: number;
  longestStreakDays?: number;
  unlockedAchievementsCount?: number;
  founderClaimed?: boolean;
  allLegacyRelicsUnlocked?: boolean;
  unlockedRelicsCount?: number;
  lifetimeCoinsEarned?: number;
}

type RarityFilter = 'all' | ProfileFrame['rarity'];

const RARITY_ACCENT: Record<ProfileFrame['rarity'], string> = {
  common: 'text-[#A1A1AA]',
  rare: 'text-sky-400',
  epic: 'text-cyan-300',
  legendary: 'text-amber-400',
  mythic: 'text-[#EF4444]'
};

const RARITY_FILTERS: { id: RarityFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'common', label: 'Common' },
  { id: 'rare', label: 'Rare' },
  { id: 'epic', label: 'Epic' },
  { id: 'legendary', label: 'Legendary' },
  { id: 'mythic', label: 'Mythic' }
];

const GateProgressList: React.FC<{ gates?: FrameGateProgress[]; compact?: boolean }> = ({
  gates,
  compact = false
}) => {
  if (!gates || gates.length === 0) return null;
  return (
    <div className={compact ? 'space-y-1.5 pt-1' : 'space-y-2'}>
      {gates.map((gate) => (
        <div key={gate.label} className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
            <span className={gate.met ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'}>{gate.label}</span>
            <span className={gate.met ? 'text-[#DC2626] font-semibold' : 'text-[#71717A]'}>
              {gate.current.toLocaleString()} / {gate.target.toLocaleString()}
              {gate.unit ? ` ${gate.unit}` : ''}
            </span>
          </div>
          <div className="h-1 w-full bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${gate.percent}%`,
                backgroundColor: gate.met ? 'var(--theme-accent-primary, #DC2626)' : '#52525B'
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};

export const ProfileFramesView: React.FC<ProfileFramesViewProps> = ({
  character,
  onEquipFrame,
  onUnlockFrameWithCoins,
  onClaimProgressionFrame,
  unlockedFrames,
  soundEnabled,
  totalFragmentsCollected,
  streakDays,
  longestStreakDays = 0,
  unlockedAchievementsCount = 0,
  founderClaimed = false,
  allLegacyRelicsUnlocked = false,
  unlockedRelicsCount = 0,
  lifetimeCoinsEarned
}) => {
  const equippedFrameId = character.equippedFrame || DEFAULT_FRAME_ID;
  const [previewFrameId, setPreviewFrameId] = useState<string>(equippedFrameId);
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>('all');
  const [inspectModalFrame, setInspectModalFrame] = useState<ProfileFrame | null>(null);
  const [compareMode, setCompareMode] = useState<'single' | 'compare'>('compare');
  const [lightSweepActive, setLightSweepActive] = useState<boolean>(true);
  const [confirmModal, setConfirmModal] = useState<ProfileFrame | null>(null);
  const [busyFrameId, setBusyFrameId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success' | 'info'; text: string } | null>(null);
  const actionGuardRef = useRef(false);

  // Keep preview synced when the active equipped frame updates
  useEffect(() => {
    setPreviewFrameId(equippedFrameId);
  }, [equippedFrameId]);

  // Close modals on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmModal && !busyFrameId) {
          setConfirmModal(null);
        } else if (inspectModalFrame) {
          setInspectModalFrame(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmModal, inspectModalFrame, busyFrameId]);

  const resolvedLifetimeCoins = Math.max(
    0,
    Number(lifetimeCoinsEarned ?? character.lifetimeCoinsEarned ?? 0),
    Number(character.coins ?? 0)
  );

  const eligibilityCtx: FrameEligibilityContext = useMemo(
    () => ({
      level: character.level,
      currentStreak: streakDays,
      longestStreak: Math.max(streakDays, longestStreakDays),
      unlockedAchievementsCount,
      discoveredFragments: totalFragmentsCollected,
      founderClaimed,
      allLegacyRelicsUnlocked,
      unlockedRelicsCount: allLegacyRelicsUnlocked ? Math.max(5, unlockedRelicsCount) : unlockedRelicsCount,
      lifetimeCoinsEarned: resolvedLifetimeCoins
    }),
    [
      character.level,
      streakDays,
      longestStreakDays,
      unlockedAchievementsCount,
      totalFragmentsCollected,
      founderClaimed,
      allLegacyRelicsUnlocked,
      unlockedRelicsCount,
      resolvedLifetimeCoins
    ]
  );

  const checkOwned = (frame: ProfileFrame): boolean => {
    if (frame.id === 'frame_founder' && !founderClaimed) return false;
    return isFrameOwned(frame.id, unlockedFrames);
  };

  const openInspectModal = (frame: ProfileFrame) => {
    playSound('click', soundEnabled);
    setPreviewFrameId(frame.id);
    setInspectModalFrame(frame);
  };

  const handleEquip = async (frame: ProfileFrame) => {
    if (actionGuardRef.current || busyFrameId) return;

    if (!checkOwned(frame)) {
      playSound('failure', soundEnabled);
      setFeedback({
        type: 'error',
        text: `${frame.name} is locked. Unlock it before equipping.`
      });
      return;
    }

    if (equippedFrameId === frame.id) {
      setPreviewFrameId(frame.id);
      return;
    }

    actionGuardRef.current = true;
    setBusyFrameId(frame.id);
    setFeedback(null);
    setPreviewFrameId(frame.id);

    try {
      const res = await onEquipFrame(frame.id);
      if (res && !res.success) {
        playSound('failure', soundEnabled);
        setFeedback({
          type: 'error',
          text: res.error || `Could not equip ${frame.name}.`
        });
        return;
      }

      playSound('click', soundEnabled);
      setFeedback({
        type: 'success',
        text: `${frame.name} equipped across your ARISE profile and Guild identity.`
      });
    } catch (err: any) {
      playSound('failure', soundEnabled);
      setFeedback({
        type: 'error',
        text: err?.message || `Failed to equip ${frame.name}.`
      });
    } finally {
      actionGuardRef.current = false;
      setBusyFrameId(null);
    }
  };

  const handleClaimProgression = async (frame: ProfileFrame) => {
    if (actionGuardRef.current || busyFrameId) return;

    const evalRes = evaluateFrameProgression(frame, eligibilityCtx);
    if (!evalRes.eligible) {
      playSound('failure', soundEnabled);
      setFeedback({
        type: 'info',
        text: evalRes.requirementError || `Requirement not met: ${frame.unlockRequirement}`
      });
      return;
    }

    if (!onClaimProgressionFrame) {
      await handleEquip(frame);
      return;
    }

    actionGuardRef.current = true;
    setBusyFrameId(frame.id);
    setFeedback(null);

    try {
      const res = await onClaimProgressionFrame(frame.id);
      if (res && !res.success) {
        playSound('failure', soundEnabled);
        setFeedback({
          type: 'error',
          text: res.error || `Could not claim ${frame.name}.`
        });
        return;
      }
      playSound('achievement', soundEnabled);
      setPreviewFrameId(frame.id);
      setFeedback({
        type: 'success',
        text: `${frame.name} unlocked and added to your owned Identity Frames.`
      });
    } catch (err: any) {
      playSound('failure', soundEnabled);
      setFeedback({
        type: 'error',
        text: err?.message || `Failed to claim ${frame.name}.`
      });
    } finally {
      actionGuardRef.current = false;
      setBusyFrameId(null);
    }
  };

  const handleOpenCoinUnlock = (frame: ProfileFrame) => {
    setPreviewFrameId(frame.id);

    if (checkOwned(frame)) {
      void handleEquip(frame);
      return;
    }

    if (!isFrameCoinPurchasable(frame) || typeof frame.coinCost !== 'number') {
      const evalRes = evaluateFrameProgression(frame, eligibilityCtx);
      playSound('failure', soundEnabled);
      setFeedback({
        type: 'info',
        text: evalRes.requirementError || `${frame.name} requires: ${frame.unlockRequirement}.`
      });
      return;
    }

    const purchaseEval = evaluateFramePurchaseEligibility(frame, eligibilityCtx);
    if (!purchaseEval.eligible) {
      playSound('failure', soundEnabled);
      setFeedback({
        type: 'info',
        text: purchaseEval.requirementError || `${frame.name} requires: ${frame.unlockRequirement}.`
      });
      return;
    }

    if (character.coins < frame.coinCost) {
      const shortfall = frame.coinCost - character.coins;
      playSound('failure', soundEnabled);
      setFeedback({
        type: 'error',
        text: `Insufficient Coins: ${shortfall.toLocaleString()} more Coins required to unlock ${frame.name} (${frame.coinCost.toLocaleString()} Coins).`
      });
      return;
    }

    playSound('click', soundEnabled);
    setFeedback(null);
    setInspectModalFrame(null);
    setConfirmModal(frame);
  };

  const handleConfirmPurchase = async (frame: ProfileFrame) => {
    if (actionGuardRef.current || busyFrameId) return;
    if (!frame.coinCost) return;

    if (checkOwned(frame)) {
      setConfirmModal(null);
      setFeedback({
        type: 'info',
        text: `${frame.name} is already owned. No coins were deducted.`
      });
      return;
    }

    const purchaseEval = evaluateFramePurchaseEligibility(frame, eligibilityCtx);
    if (!purchaseEval.eligible) {
      playSound('failure', soundEnabled);
      setConfirmModal(null);
      setFeedback({
        type: 'error',
        text: purchaseEval.requirementError || `Progression requirements not met for ${frame.name}.`
      });
      return;
    }

    if (character.coins < frame.coinCost) {
      const shortfall = frame.coinCost - character.coins;
      playSound('failure', soundEnabled);
      setConfirmModal(null);
      setFeedback({
        type: 'error',
        text: `Insufficient Coins: ${shortfall.toLocaleString()} more Coins required to unlock ${frame.name}.`
      });
      return;
    }

    actionGuardRef.current = true;
    setBusyFrameId(frame.id);
    setFeedback(null);

    try {
      const res = await onUnlockFrameWithCoins(frame.id, frame.coinCost);
      if (res && !res.success) {
        playSound('failure', soundEnabled);
        setConfirmModal(null);
        setFeedback({
          type: 'error',
          text: res.error || `Could not unlock ${frame.name}. No coins were deducted.`
        });
        return;
      }

      setConfirmModal(null);
      setPreviewFrameId(frame.id);
      setFeedback({
        type: 'success',
        text: res?.alreadyUnlocked
          ? `${frame.name} is already unlocked. Select EQUIP to activate.`
          : `${frame.name} unlocked for ${frame.coinCost.toLocaleString()} Coins and equipped.`
      });
    } catch (err: any) {
      playSound('failure', soundEnabled);
      setConfirmModal(null);
      setFeedback({
        type: 'error',
        text: err?.message || 'Transaction failed. No coins were deducted.'
      });
    } finally {
      actionGuardRef.current = false;
      setBusyFrameId(null);
    }
  };

  const allOwnedFrames = ALL_PROFILE_FRAMES.filter((f) => checkOwned(f));
  const allLockedFrames = ALL_PROFILE_FRAMES.filter((f) => !checkOwned(f));

  const ownedFrames =
    rarityFilter === 'all'
      ? allOwnedFrames
      : allOwnedFrames.filter((f) => f.rarity === rarityFilter);
  const lockedFrames =
    rarityFilter === 'all'
      ? allLockedFrames
      : allLockedFrames.filter((f) => f.rarity === rarityFilter);

  const previewFrame = getFrameById(previewFrameId);
  const previewIsOwned = checkOwned(previewFrame);
  const previewEval = evaluateFrameProgression(previewFrame, eligibilityCtx);
  const previewPurchaseEval = evaluateFramePurchaseEligibility(previewFrame, eligibilityCtx);
  const previewIsEquipped = previewFrame.id === equippedFrameId;

  const inspectModalNode =
    inspectModalFrame &&
    (() => {
      const target = inspectModalFrame;
      const owned = checkOwned(target);
      const equipped = equippedFrameId === target.id;
      const progEval = evaluateFrameProgression(target, eligibilityCtx);
      const buyEval = evaluateFramePurchaseEligibility(target, eligibilityCtx);
      const coinBuyable = isFrameCoinPurchasable(target);
      const gates = coinBuyable ? buyEval.gates : progEval.gates;
      const baselineFrameId =
        equippedFrameId !== target.id ? equippedFrameId : DEFAULT_FRAME_ID;
      const baselineFrame = getFrameById(baselineFrameId);

      return (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/88 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-frame-title"
          onClick={() => setInspectModalFrame(null)}
        >
          <div
            className="w-full max-w-2xl rounded-[2px] bg-[#121216] border border-[#24242C] p-6 space-y-5 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#24242C] pb-4">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em]">
                  <span className={RARITY_ACCENT[target.rarity]}>{target.rarity}</span>
                  <span className="text-[#383844]">·</span>
                  <span className="text-[#A1A1AA]">
                    {target.premiumSvg ? 'Collector Series' : 'Standard Issue'}
                  </span>
                  {target.motionTier && (
                    <>
                      <span className="text-[#383844]">·</span>
                      <span className="text-[#71717A]">{target.motionTier} motion</span>
                    </>
                  )}
                </div>
                <h3
                  id="inspect-frame-title"
                  className="font-display text-xl text-[#FAFAFA] tracking-tight"
                >
                  {target.name}
                </h3>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">{target.description}</p>
              </div>
              <button
                type="button"
                onClick={() => setInspectModalFrame(null)}
                aria-label="Close frame showcase"
                className="p-2 min-w-[40px] min-h-[40px] rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#383844] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCompareMode('compare')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-[2px] border font-mono text-[11px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors ${
                    compareMode === 'compare'
                      ? 'bg-[#19191F] border-[#DC2626] text-[#FAFAFA] font-semibold'
                      : 'bg-[#0B0B0E] border-[#24242C] text-[#A1A1AA] hover:border-[#383844]'
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5" />
                  <span>Before / After</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCompareMode('single')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-[2px] border font-mono text-[11px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors ${
                    compareMode === 'single'
                      ? 'bg-[#19191F] border-[#DC2626] text-[#FAFAFA] font-semibold'
                      : 'bg-[#0B0B0E] border-[#24242C] text-[#A1A1AA] hover:border-[#383844]'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Full Showcase</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setLightSweepActive((prev) => !prev)}
                className={`min-h-[36px] px-3 py-1.5 rounded-[2px] border font-mono text-[11px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors ${
                  lightSweepActive
                    ? 'bg-[#19191F] border-[#383844] text-[#FAFAFA]'
                    : 'bg-[#0B0B0E] border-[#24242C] text-[#71717A]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-[#DC2626]" />
                <span>Light Sweep: {lightSweepActive ? 'On' : 'Off'}</span>
              </button>
            </div>

            {/* Preview Stage */}
            <div className="relative p-6 rounded-[2px] bg-[#08080A] border border-[#24242C] overflow-hidden">
              {lightSweepActive && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 arise-showcase-light"
                />
              )}

              {compareMode === 'compare' ? (
                <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-6 items-center justify-items-center py-2">
                  <div className="flex flex-col items-center gap-3">
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
                      Before · {baselineFrame.name}
                    </span>
                    <ProfileAvatar
                      character={character}
                      frameId={baselineFrame.id}
                      size="xl"
                    />
                  </div>
                  <div className="flex flex-col items-center gap-3">
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#DC2626] font-semibold">
                      After · {target.name}
                    </span>
                    <ProfileAvatar
                      character={character}
                      frameId={target.id}
                      size="xl"
                      showcase
                    />
                  </div>
                </div>
              ) : (
                <div className="relative z-10 flex flex-col items-center justify-center py-4 gap-3">
                  <ProfileAvatar
                    character={character}
                    frameId={target.id}
                    size="2xl"
                    showcase
                  />
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#A1A1AA]">
                    Your original avatar remains untouched · Overlay frame only
                  </span>
                </div>
              )}
            </div>

            {/* Unlock Requirements & Live Progress */}
            {!owned && (
              <div className="p-4 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="uppercase tracking-wider text-[#A1A1AA] font-semibold">
                    Unlock Requirements
                  </span>
                  <span className="text-[#FAFAFA]">{target.unlockRequirement}</span>
                </div>
                <GateProgressList gates={gates} />
              </div>
            )}

            {/* Modal Footer Actions */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setInspectModalFrame(null)}
                className="min-h-[44px] px-4 py-2 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-xs uppercase tracking-wider cursor-pointer"
              >
                Close
              </button>

              {equipped ? (
                <span className="min-h-[44px] px-4 py-2 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626] text-[#FAFAFA] font-mono text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#DC2626]" />
                  <span>Currently Equipped</span>
                </span>
              ) : owned ? (
                <button
                  type="button"
                  disabled={busyFrameId !== null}
                  onClick={() => {
                    void handleEquip(target);
                    setInspectModalFrame(null);
                  }}
                  className="min-h-[44px] px-5 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Equip Frame</span>
                </button>
              ) : progEval.eligible ? (
                <button
                  type="button"
                  disabled={busyFrameId !== null}
                  onClick={() => {
                    void handleClaimProgression(target);
                    setInspectModalFrame(null);
                  }}
                  className="min-h-[44px] px-5 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>Claim Unlocked Frame</span>
                </button>
              ) : coinBuyable && target.coinCost ? (
                <button
                  type="button"
                  disabled={busyFrameId !== null}
                  onClick={() => handleOpenCoinUnlock(target)}
                  className={`min-h-[44px] px-5 py-2 rounded-[2px] font-mono text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer tabular-nums ${
                    buyEval.eligible && character.coins >= target.coinCost
                      ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                      : 'bg-[#19191F] border border-[#383844] text-[#A1A1AA]'
                  }`}
                >
                  <Coins className="w-3.5 h-3.5" />
                  <span>
                    {buyEval.eligible
                      ? `Unlock · ${target.coinCost.toLocaleString()} Coins`
                      : `Gate Locked · ${target.coinCost.toLocaleString()} CR`}
                  </span>
                </button>
              ) : (
                <span className="min-h-[44px] px-4 py-2 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#71717A] font-mono text-xs uppercase tracking-wider inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Progression Exclusive</span>
                </span>
              )}
            </div>
          </div>
        </div>
      );
    })();

  return (
    <div className="space-y-6">
      {/* Live Avatar Preview Banner */}
      <div className="p-6 rounded-[2px] bg-[#121216] border border-[#24242C] flex flex-col sm:flex-row items-center gap-6">
        <div className="relative shrink-0 p-2">
          <ProfileAvatar
            character={character}
            frameId={previewFrame.id}
            size="xl"
            isInteractive
            onClick={() => openInspectModal(previewFrame)}
          />
        </div>

        <div className="flex-1 text-center sm:text-left space-y-2 min-w-0">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#DC2626] font-semibold">
            <Shield className="w-3.5 h-3.5" />
            <span>Identity Frame Preview</span>
            <span className="text-[#383844]">·</span>
            <span className={RARITY_ACCENT[previewFrame.rarity]}>{previewFrame.rarity}</span>
            {previewFrame.premiumSvg && (
              <>
                <span className="text-[#383844]">·</span>
                <span className="text-[#FAFAFA]">Collector Edition</span>
              </>
            )}
          </div>
          <h2 className="font-display text-xl text-[#FAFAFA] tracking-tight">
            {previewFrame.name}
          </h2>
          <p className="text-xs text-[#A1A1AA] max-w-lg leading-relaxed">
            {previewFrame.description}
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
            {previewIsEquipped ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626] text-[#FAFAFA] font-mono text-[11px] font-semibold uppercase tracking-wider">
                <Check className="w-3.5 h-3.5 text-[#DC2626]" />
                <span>Currently Equipped</span>
              </span>
            ) : previewIsOwned ? (
              <button
                type="button"
                disabled={busyFrameId !== null}
                onClick={() => void handleEquip(previewFrame)}
                className="min-h-[38px] inline-flex items-center gap-2 px-4 py-1.5 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-[#FAFAFA] font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer"
              >
                {busyFrameId === previewFrame.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>Equip {previewFrame.name}</span>
              </button>
            ) : previewEval.eligible ? (
              <button
                type="button"
                disabled={busyFrameId !== null}
                onClick={() => void handleClaimProgression(previewFrame)}
                className="min-h-[38px] inline-flex items-center gap-2 px-4 py-1.5 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-[#FAFAFA] font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer"
              >
                <Award className="w-3.5 h-3.5" />
                <span>Claim Unlocked Frame</span>
              </button>
            ) : isFrameCoinPurchasable(previewFrame) && previewFrame.coinCost ? (
              <button
                type="button"
                disabled={busyFrameId !== null}
                onClick={() => handleOpenCoinUnlock(previewFrame)}
                className={`min-h-[38px] inline-flex items-center gap-2 px-4 py-1.5 rounded-[2px] border font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer tabular-nums ${
                  previewPurchaseEval.eligible && character.coins >= previewFrame.coinCost
                    ? 'bg-[#DC2626] hover:bg-[#B91C1C] border-[#DC2626] text-[#FAFAFA]'
                    : 'bg-[#1A1A20] hover:bg-[#24242C] border-[#383844] text-[#A1A1AA]'
                }`}
              >
                {previewPurchaseEval.eligible ? (
                  <>
                    <Coins className="w-3.5 h-3.5 text-[#DC2626]" />
                    <span>Unlock · {previewFrame.coinCost.toLocaleString()} Coins</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5 text-[#71717A]" />
                    <span>
                      {previewFrame.coinCost.toLocaleString()} Coins ·{' '}
                      {previewPurchaseEval.progressLabel || 'Gate Locked'}
                    </span>
                  </>
                )}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#A1A1AA] font-mono text-[11px] uppercase tracking-wider">
                <Lock className="w-3.5 h-3.5 text-[#71717A]" />
                <span>
                  Previewing Locked · {previewEval.progressLabel || previewFrame.unlockRequirement}
                </span>
              </span>
            )}

            <button
              type="button"
              onClick={() => openInspectModal(previewFrame)}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Inspect &amp; Compare</span>
            </button>
          </div>
        </div>

        <div className="px-4 py-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-center sm:text-right font-mono tabular-nums shrink-0 space-y-1">
          <div>
            <div className="text-[10px] text-[#71717A] uppercase tracking-wider">Unlocked Frames</div>
            <div className="text-lg font-bold text-[#FAFAFA]">
              {allOwnedFrames.length}{' '}
              <span className="text-xs text-[#71717A]">/ {ALL_PROFILE_FRAMES.length}</span>
            </div>
          </div>
          <div className="pt-1 border-t border-[#1E1E26] flex items-center justify-center sm:justify-end gap-1.5 text-xs text-[#A1A1AA]">
            <Coins className="w-3.5 h-3.5 text-[#DC2626]" />
            <span className="font-bold text-[#FAFAFA]">{character.coins.toLocaleString()}</span>
            <span className="text-[10px] text-[#71717A]">COINS</span>
          </div>
          <div className="text-[10px] text-[#71717A]">
            Lifetime: {resolvedLifetimeCoins.toLocaleString()} CR
          </div>
        </div>
      </div>

      {/* Rarity Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {RARITY_FILTERS.map((rf) => {
          const active = rarityFilter === rf.id;
          const count =
            rf.id === 'all'
              ? ALL_PROFILE_FRAMES.length
              : ALL_PROFILE_FRAMES.filter((f) => f.rarity === rf.id).length;
          return (
            <button
              key={rf.id}
              type="button"
              onClick={() => {
                playSound('click', soundEnabled);
                setRarityFilter(rf.id);
              }}
              className={`min-h-[36px] px-3 py-1.5 rounded-[2px] border font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                active
                  ? 'bg-[#19191F] border-[#DC2626] text-[#FAFAFA] font-semibold'
                  : 'bg-[#0B0B0E] border-[#24242C] text-[#A1A1AA] hover:border-[#383844]'
              }`}
            >
              {rf.label} <span className="text-[#71717A] ml-1">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Inline Status / Validation Feedback */}
      {feedback && (
        <div
          role="status"
          data-testid="frame-feedback"
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-[2px] border text-xs font-mono ${
            feedback.type === 'error'
              ? 'bg-[#121216] border-[#DC2626] text-[#FAFAFA]'
              : feedback.type === 'success'
              ? 'bg-[#121216] border-[#DC2626]/60 text-[#FAFAFA]'
              : 'bg-[#121216] border-[#383844] text-[#A1A1AA]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {feedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#DC2626] shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="text-[#71717A] hover:text-[#FAFAFA] p-1 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Unlocked Frames */}
      {ownedFrames.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#A1A1AA] font-semibold">
            Unlocked Frames ({ownedFrames.length})
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ownedFrames.map((frame) => {
              const isEquipped = equippedFrameId === frame.id;
              const isPreviewed = previewFrame.id === frame.id;
              const isBusy = busyFrameId === frame.id;

              return (
                <div
                  key={frame.id}
                  data-testid={`frame-card-${frame.id}`}
                  data-owned="true"
                  data-equipped={isEquipped ? 'true' : 'false'}
                  className={`p-4 rounded-[2px] bg-[#121216] border transition-colors flex flex-col justify-between gap-4 ${
                    isEquipped
                      ? 'border-[#DC2626]'
                      : isPreviewed
                      ? 'border-[#FAFAFA]/60'
                      : 'border-[#24242C] hover:border-[#383844]'
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div className="p-1 shrink-0">
                      <ProfileAvatar
                        character={character}
                        frameId={frame.id}
                        size="md"
                        isInteractive
                        onClick={() => openInspectModal(frame)}
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-mono text-[10px] uppercase tracking-wider font-semibold ${RARITY_ACCENT[frame.rarity]}`}
                        >
                          {frame.rarity}
                        </span>
                        {isEquipped && (
                          <span className="font-mono text-[10px] uppercase tracking-wider text-[#DC2626] font-semibold">
                            Active
                          </span>
                        )}
                      </div>
                      <h4 className="font-display text-sm text-[#FAFAFA] tracking-tight truncate">
                        {frame.name}
                      </h4>
                      <p className="text-[11px] text-[#71717A] leading-relaxed line-clamp-2">
                        {frame.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isEquipped || busyFrameId !== null}
                      onClick={() => void handleEquip(frame)}
                      className={`flex-1 min-h-[40px] py-2 px-3 rounded-[2px] font-mono text-xs font-semibold uppercase tracking-wider transition-colors flex items-center justify-center gap-2 ${
                        isEquipped
                          ? 'bg-[#0B0B0E] border border-[#DC2626]/60 text-[#DC2626] cursor-default'
                          : 'bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-[#FAFAFA] cursor-pointer'
                      }`}
                    >
                      {isBusy ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Equipping</span>
                        </>
                      ) : isEquipped ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Equipped</span>
                        </>
                      ) : (
                        <span>Equip</span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => openInspectModal(frame)}
                      aria-label={`Preview ${frame.name}`}
                      title={`Inspect ${frame.name}`}
                      className={`min-h-[40px] px-3 rounded-[2px] border font-mono text-xs uppercase tracking-wider transition-colors flex items-center justify-center cursor-pointer ${
                        isPreviewed
                          ? 'bg-[#1A1A20] border-[#FAFAFA]/60 text-[#FAFAFA]'
                          : 'bg-[#0B0B0E] border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA]'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Locked Frames */}
      {lockedFrames.length > 0 && (
        <div className="space-y-3 pt-2">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#71717A] font-semibold">
            Locked Frames ({lockedFrames.length})
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {lockedFrames.map((frame) => {
              const isPreviewed = previewFrame.id === frame.id;
              const isCoinPurchasable = isFrameCoinPurchasable(frame);
              const purchaseEval = evaluateFramePurchaseEligibility(frame, eligibilityCtx);
              const canAfford =
                isCoinPurchasable &&
                purchaseEval.eligible &&
                character.coins >= (frame.coinCost || 0);
              const evalRes = evaluateFrameProgression(frame, eligibilityCtx);
              const isBusy = busyFrameId === frame.id;
              const gates = isCoinPurchasable ? purchaseEval.gates : evalRes.gates;

              return (
                <div
                  key={frame.id}
                  data-testid={`frame-card-${frame.id}`}
                  data-owned="false"
                  data-equipped="false"
                  className={`p-4 rounded-[2px] bg-[#121216] border transition-colors flex flex-col justify-between gap-4 ${
                    isPreviewed ? 'border-[#FAFAFA]/60' : 'border-[#24242C] hover:border-[#383844]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start gap-4">
                      <div className="relative shrink-0 p-1">
                        <ProfileAvatar
                          character={character}
                          frameId={frame.id}
                          size="md"
                          isInteractive
                          onClick={() => openInspectModal(frame)}
                        />
                        <span
                          aria-hidden="true"
                          className="absolute top-2 right-2 z-30 w-5 h-5 rounded-[2px] bg-[#0B0B0E]/90 border border-[#383844] flex items-center justify-center pointer-events-none"
                        >
                          <Lock className="w-3 h-3 text-[#A1A1AA]" />
                        </span>
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`font-mono text-[10px] uppercase tracking-wider font-semibold ${RARITY_ACCENT[frame.rarity]}`}
                          >
                            {frame.rarity}
                          </span>
                          <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                            {evalRes.eligible
                              ? 'Ready'
                              : isCoinPurchasable && !purchaseEval.eligible
                              ? 'Gate Locked'
                              : 'Locked'}
                          </span>
                        </div>
                        <h4 className="font-display text-sm text-[#FAFAFA] tracking-tight truncate">
                          {frame.name}
                        </h4>
                        <p className="text-[11px] text-[#A1A1AA] font-mono leading-snug">
                          {frame.unlockRequirement}
                        </p>
                      </div>
                    </div>

                    <GateProgressList gates={gates} compact />
                  </div>

                  <div className="flex items-center gap-2">
                    {evalRes.eligible ? (
                      <button
                        type="button"
                        disabled={busyFrameId !== null}
                        onClick={() => void handleClaimProgression(frame)}
                        className="flex-1 min-h-[40px] py-2 px-3 rounded-[2px] font-mono text-xs font-semibold uppercase tracking-wider bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-[#FAFAFA] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Award className="w-3.5 h-3.5" />
                        )}
                        <span>Claim Unlock</span>
                      </button>
                    ) : isCoinPurchasable && frame.coinCost ? (
                      <button
                        type="button"
                        disabled={busyFrameId !== null}
                        onClick={() => handleOpenCoinUnlock(frame)}
                        className={`flex-1 min-h-[40px] py-2 px-3 rounded-[2px] font-mono text-xs font-semibold uppercase tracking-wider transition-colors flex items-center justify-center gap-2 tabular-nums cursor-pointer ${
                          canAfford
                            ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA]'
                            : 'bg-[#0B0B0E] border border-[#24242C] hover:border-[#DC2626]/60 text-[#A1A1AA]'
                        }`}
                      >
                        {purchaseEval.eligible ? (
                          <>
                            <Coins
                              className={`w-3.5 h-3.5 ${canAfford ? 'text-[#FAFAFA]' : 'text-[#DC2626]'}`}
                            />
                            <span>Unlock · {frame.coinCost.toLocaleString()}</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3 h-3 text-[#71717A]" />
                            <span>
                              {frame.requiredLevel ? `Lv. ${frame.requiredLevel} · ` : ''}
                              {frame.coinCost.toLocaleString()} CR
                            </span>
                          </>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleOpenCoinUnlock(frame)}
                        className="flex-1 min-h-[40px] py-2 px-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] hover:border-[#383844] text-[#71717A] font-mono text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Lock className="w-3 h-3" />
                        <span>
                          {frame.id === 'frame_founder' ? 'Founder Only' : 'Progression Only'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => openInspectModal(frame)}
                      aria-label={`Preview ${frame.name}`}
                      title={`Inspect ${frame.name}`}
                      className={`min-h-[40px] px-3 rounded-[2px] border font-mono text-xs uppercase tracking-wider transition-colors flex items-center justify-center cursor-pointer ${
                        isPreviewed
                          ? 'bg-[#1A1A20] border-[#FAFAFA]/60 text-[#FAFAFA]'
                          : 'bg-[#0B0B0E] border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA]'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Large Collectible Preview & Before/After Showcase Modal (portal to body) */}
      {inspectModalNode &&
        (typeof document !== 'undefined'
          ? createPortal(inspectModalNode, document.body)
          : inspectModalNode)}

      {/* Coin Unlock Confirmation Modal */}
      {confirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-frame-unlock-title"
          onClick={() => {
            if (!busyFrameId) setConfirmModal(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-[2px] bg-[#121216] border border-[#24242C] p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#DC2626] font-semibold">
                  Confirm Frame Unlock
                </div>
                <h3
                  id="confirm-frame-unlock-title"
                  className="font-display text-lg text-[#FAFAFA] tracking-tight mt-1"
                >
                  {confirmModal.name}
                </h3>
              </div>
              <button
                type="button"
                disabled={busyFrameId !== null}
                onClick={() => setConfirmModal(null)}
                aria-label="Close confirmation dialog"
                className="p-1.5 text-[#71717A] hover:text-[#FAFAFA] cursor-pointer disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex justify-center py-2">
              <ProfileAvatar character={character} frameId={confirmModal.id} size="lg" />
            </div>

            <div className="p-3.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] space-y-2 text-xs font-mono tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#71717A] uppercase">Cost</span>
                <span className="text-[#FAFAFA] font-semibold">
                  {(confirmModal.coinCost || 0).toLocaleString()} Coins
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#71717A] uppercase">Current Balance</span>
                <span className="text-[#FAFAFA]">{character.coins.toLocaleString()} Coins</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#1E1E26]">
                <span className="text-[#71717A] uppercase">Remaining</span>
                <span className="text-[#DC2626] font-semibold">
                  {(character.coins - (confirmModal.coinCost || 0)).toLocaleString()} Coins
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={busyFrameId !== null}
                onClick={() => setConfirmModal(null)}
                className="min-h-[44px] py-2.5 rounded-[2px] bg-[#1A1A20] hover:bg-[#24242C] disabled:opacity-50 border border-[#2A2A34] text-[#A1A1AA] font-mono text-xs font-semibold uppercase tracking-wider cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyFrameId !== null}
                onClick={() => void handleConfirmPurchase(confirmModal)}
                className="min-h-[44px] py-2.5 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-[#FAFAFA] font-mono text-xs font-semibold uppercase tracking-wider cursor-pointer flex items-center justify-center gap-2"
              >
                {busyFrameId === confirmModal.id ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Unlocking</span>
                  </>
                ) : (
                  <span>Unlock &amp; Equip</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
