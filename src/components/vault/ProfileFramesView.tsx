import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Character, ProfileFrame } from '../../types';
import {
  ALL_PROFILE_FRAMES,
  DEFAULT_FRAME_ID,
  FrameEligibilityContext,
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
  Award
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
}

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
  allLegacyRelicsUnlocked = false
}) => {
  const equippedFrameId = character.equippedFrame || DEFAULT_FRAME_ID;
  const [previewFrameId, setPreviewFrameId] = useState<string>(equippedFrameId);
  const [confirmModal, setConfirmModal] = useState<ProfileFrame | null>(null);
  const [busyFrameId, setBusyFrameId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success' | 'info'; text: string } | null>(null);
  const actionGuardRef = useRef(false);

  // Keep preview synced when the active equipped frame updates
  useEffect(() => {
    setPreviewFrameId(equippedFrameId);
  }, [equippedFrameId]);

  // Close confirmation modal on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && confirmModal && !busyFrameId) {
        setConfirmModal(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmModal, busyFrameId]);

  const eligibilityCtx: FrameEligibilityContext = useMemo(
    () => ({
      level: character.level,
      currentStreak: streakDays,
      longestStreak: Math.max(streakDays, longestStreakDays),
      unlockedAchievementsCount,
      discoveredFragments: totalFragmentsCollected,
      founderClaimed,
      allLegacyRelicsUnlocked
    }),
    [
      character.level,
      streakDays,
      longestStreakDays,
      unlockedAchievementsCount,
      totalFragmentsCollected,
      founderClaimed,
      allLegacyRelicsUnlocked
    ]
  );

  const checkOwned = (frame: ProfileFrame): boolean => {
    if (frame.id === 'frame_founder' && !founderClaimed) return false;
    return isFrameOwned(frame.id, unlockedFrames);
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

  const ownedFrames = ALL_PROFILE_FRAMES.filter((f) => checkOwned(f));
  const lockedFrames = ALL_PROFILE_FRAMES.filter((f) => !checkOwned(f));

  const previewFrame = getFrameById(previewFrameId);
  const previewIsOwned = checkOwned(previewFrame);
  const previewEval = evaluateFrameProgression(previewFrame, eligibilityCtx);
  const previewPurchaseEval = evaluateFramePurchaseEligibility(previewFrame, eligibilityCtx);
  const previewIsEquipped = previewFrame.id === equippedFrameId;

  return (
    <div className="space-y-6">
      {/* Live Avatar Preview Banner */}
      <div className="p-6 rounded-[2px] bg-[#121216] border border-[#24242C] flex flex-col sm:flex-row items-center gap-6">
        <div className="relative shrink-0">
          <ProfileAvatar character={character} frameId={previewFrame.id} size="xl" />
        </div>

        <div className="flex-1 text-center sm:text-left space-y-2 min-w-0">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#DC2626] font-semibold">
            <Shield className="w-3.5 h-3.5" />
            <span>Identity Frame Preview</span>
            <span className="text-[#383844]">·</span>
            <span className="text-[#A1A1AA]">{previewFrame.rarity}</span>
          </div>
          <h2 className="font-display text-xl text-[#FAFAFA] tracking-tight">
            {previewFrame.name}
          </h2>
          <p className="text-xs text-[#A1A1AA] max-w-lg leading-relaxed">
            {previewFrame.description}
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-3">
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
                      {previewFrame.coinCost.toLocaleString()} Coins · {previewPurchaseEval.progressLabel || 'Gate Locked'}
                    </span>
                  </>
                )}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#A1A1AA] font-mono text-[11px] uppercase tracking-wider">
                <Lock className="w-3.5 h-3.5 text-[#71717A]" />
                <span>Previewing Locked · {previewEval.progressLabel || previewFrame.unlockRequirement}</span>
              </span>
            )}
          </div>
        </div>

        <div className="px-4 py-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-center sm:text-right font-mono tabular-nums shrink-0 space-y-1">
          <div>
            <div className="text-[10px] text-[#71717A] uppercase tracking-wider">Unlocked Frames</div>
            <div className="text-lg font-bold text-[#FAFAFA]">
              {ownedFrames.length} <span className="text-xs text-[#71717A]">/ {ALL_PROFILE_FRAMES.length}</span>
            </div>
          </div>
          <div className="pt-1 border-t border-[#1E1E26] flex items-center justify-center sm:justify-end gap-1.5 text-xs text-[#A1A1AA]">
            <Coins className="w-3.5 h-3.5 text-[#DC2626]" />
            <span className="font-bold text-[#FAFAFA]">{character.coins.toLocaleString()}</span>
            <span className="text-[10px] text-[#71717A]">COINS</span>
          </div>
        </div>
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
                  <ProfileAvatar
                    character={character}
                    frameId={frame.id}
                    size="md"
                    isInteractive
                    onClick={() => {
                      playSound('click', soundEnabled);
                      setPreviewFrameId(frame.id);
                    }}
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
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
                    onClick={() => {
                      playSound('click', soundEnabled);
                      setPreviewFrameId(frame.id);
                    }}
                    aria-label={`Preview ${frame.name}`}
                    title={`Preview ${frame.name}`}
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
                  <div className="flex items-start gap-4">
                    <div className="relative shrink-0">
                      <ProfileAvatar
                        character={character}
                        frameId={frame.id}
                        size="md"
                        isInteractive
                        onClick={() => {
                          playSound('click', soundEnabled);
                          setPreviewFrameId(frame.id);
                        }}
                      />
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 right-1.5 z-30 w-5 h-5 rounded-[2px] bg-[#0B0B0E]/90 border border-[#383844] flex items-center justify-center pointer-events-none"
                      >
                        <Lock className="w-3 h-3 text-[#A1A1AA]" />
                      </span>
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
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
                      {(isCoinPurchasable ? purchaseEval.progressLabel : evalRes.progressLabel) && (
                        <p className="text-[10px] text-[#71717A] font-mono uppercase tracking-wider">
                          {isCoinPurchasable ? purchaseEval.progressLabel : evalRes.progressLabel}
                        </p>
                      )}
                    </div>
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
                            <Coins className={`w-3.5 h-3.5 ${canAfford ? 'text-[#FAFAFA]' : 'text-[#DC2626]'}`} />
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
                          {frame.id === 'frame_founder' ? 'Founder Only' : 'Locked'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        playSound('click', soundEnabled);
                        setPreviewFrameId(frame.id);
                      }}
                      aria-label={`Preview ${frame.name}`}
                      title={`Preview ${frame.name}`}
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
