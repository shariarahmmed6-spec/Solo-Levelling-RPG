import React, { useEffect, useState } from 'react';
import {
  Coins,
  Zap,
  Shield,
  Key,
  Check,
  FastForward,
  Award,
  HeartPulse,
  Box
} from 'lucide-react';
import { SupplyCrateDefinition } from '../../data/supplyCachesData';
import { CrateOpenLoot } from '../../utils/state';
import { SUPPLY_CACHE_IMAGES } from './supplyCacheAssets';
import { IdentityFrame } from '../IdentityFrame';
import { getFrameCatalogItem } from '../../data/profileFramesData';
import { DEFAULT_ARISE_AVATAR } from '../ProfileAvatar';

export type CrateOpeningStage = 'locking' | 'unsealing' | 'revealed';

interface CrateOpeningModalProps {
  crate: SupplyCrateDefinition;
  stage: CrateOpeningStage;
  loot: CrateOpenLoot | null;
  reducedMotion: boolean;
  characterAvatar?: string;
  onSkip: () => void;
  onCollect: () => void;
}

const RARITY_ACCENT: Record<
  SupplyCrateDefinition['rarity'],
  { border: string; topBar: string; label: string; seam: string }
> = {
  common: {
    border: 'border-[#3F3F46]',
    topBar: 'bg-[#A1A1AA]',
    label: 'text-[#A1A1AA]',
    seam: 'bg-[#FAFAFA]'
  },
  rare: {
    border: 'border-[#52525B]',
    topBar: 'bg-[#E4E4E7]',
    label: 'text-[#E4E4E7]',
    seam: 'bg-[#DC2626]'
  },
  epic: {
    border: 'border-[#DC2626]/70',
    topBar: 'bg-[#DC2626]',
    label: 'text-[#DC2626]',
    seam: 'bg-[#DC2626]'
  },
  legendary: {
    border: 'border-[#DC2626]',
    topBar: 'bg-[#DC2626]',
    label: 'text-[#DC2626]',
    seam: 'bg-[#DC2626]'
  }
};

export const CrateOpeningModal: React.FC<CrateOpeningModalProps> = ({
  crate,
  stage,
  loot,
  reducedMotion,
  characterAvatar,
  onSkip,
  onCollect
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const accent = RARITY_ACCENT[crate.rarity];
  const crateImage = SUPPLY_CACHE_IMAGES[crate.id];
  const unlockedFrameMeta = loot?.frameId ? getFrameCatalogItem(loot.frameId) : undefined;

  useEffect(() => {
    setImgFailed(false);
  }, [crate.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stage === 'revealed') {
        onCollect();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, onCollect]);

  const getRewardIcon = () => {
    if (!loot) return Box;
    if (loot.rewardCategory === 'Identity Frame') return Shield;
    if (loot.rewardCategory === 'Exclusive Title') return Award;
    if (loot.rewardCategory === 'Recovery Supply') return HeartPulse;
    return Coins;
  };

  const RewardIcon = getRewardIcon();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="crate-opening-title"
    >
      <div
        className={`relative w-full max-w-xl bg-[#0B0B0E] border ${accent.border} rounded-[2px] overflow-hidden shadow-2xl`}
      >
        {/* Top architectural hairline */}
        <div className={`h-[2px] w-full ${accent.topBar}`} />

        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-[#24242C] flex items-center justify-between gap-4 bg-[#121216]">
          <div className="min-w-0">
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#71717A] flex items-center gap-2">
              <span className={accent.label}>{crate.tierLabel}</span>
              <span>·</span>
              <span>
                {stage === 'locking' && 'SEAL VERIFICATION'}
                {stage === 'unsealing' && 'CONTAINMENT RELEASE'}
                {stage === 'revealed' && 'ALLOCATION CONFIRMED'}
              </span>
            </div>
            <h3
              id="crate-opening-title"
              className="font-display text-base sm:text-lg text-[#FAFAFA] tracking-tight truncate mt-0.5"
            >
              {crate.name}
            </h3>
          </div>

          {stage !== 'revealed' && (
            <button
              type="button"
              onClick={onSkip}
              className="min-h-[38px] px-3 py-1.5 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] hover:border-[#FAFAFA]/40 text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>Skip Animation</span>
            </button>
          )}
        </div>

        {/* Stage Body */}
        <div className="p-5 sm:p-6">
          {stage !== 'revealed' ? (
            <div className="space-y-5">
              {/* Mechanical Containment Chamber */}
              <div className="relative aspect-[16/10] w-full bg-[#060608] border border-[#24242C] rounded-[2px] overflow-hidden flex items-center justify-center">
                {!imgFailed ? (
                  <img
                    src={crateImage}
                    alt={crate.name}
                    onError={() => setImgFailed(true)}
                    className={`w-full h-full object-cover transition-transform duration-500 ${
                      !reducedMotion && stage === 'locking' ? 'animate-crate-latch' : ''
                    } ${stage === 'unsealing' ? 'scale-[1.04] brightness-110' : 'scale-100'}`}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-2 text-[#71717A]">
                    <Box className="w-10 h-10" />
                    <span className="font-mono text-xs uppercase">{crate.name}</span>
                  </div>
                )}

                {/* Subtle industrial corner framing marks */}
                <div className="pointer-events-none absolute inset-3 border border-[#FAFAFA]/10" />

                {/* Controlled Red Light Seam on Unseal */}
                {stage === 'unsealing' && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div
                      className={`h-[2px] w-full ${accent.seam} shadow-[0_0_24px_rgba(220,38,38,0.9)] ${
                        !reducedMotion ? 'animate-crate-seam' : ''
                      }`}
                    />
                  </div>
                )}

                {/* Mechanical Shutter Bars */}
                <div
                  className={`pointer-events-none absolute inset-x-0 top-0 bg-[#060608]/60 border-b border-[#24242C] transition-transform duration-300 ${
                    stage === 'unsealing' ? '-translate-y-full' : 'h-4 translate-y-0'
                  }`}
                />
                <div
                  className={`pointer-events-none absolute inset-x-0 bottom-0 bg-[#060608]/60 border-t border-[#24242C] transition-transform duration-300 ${
                    stage === 'unsealing' ? 'translate-y-full' : 'h-4 translate-y-0'
                  }`}
                />
              </div>

              {/* Mechanical Step Readout */}
              <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-4 flex items-center justify-between gap-4 font-mono">
                <div className="space-y-1">
                  <div className="text-[11px] uppercase tracking-[0.14em] text-[#FAFAFA] font-semibold">
                    {stage === 'locking'
                      ? 'Verifying Ownership & Disengaging Latches'
                      : 'Releasing Containment Seal'}
                  </div>
                  <div className="text-[11px] text-[#71717A]">
                    {crate.materialSpec}
                  </div>
                </div>
                <div className="text-right text-[11px] text-[#DC2626] font-semibold uppercase tracking-wider shrink-0 tabular-nums">
                  {stage === 'locking' ? '01 / 02' : '02 / 02'}
                </div>
              </div>
            </div>
          ) : (
            <div className={`space-y-5 ${!reducedMotion ? 'animate-reward-reveal' : ''}`}>
              {/* Primary Reward Showcase */}
              <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#71717A] flex items-center gap-2">
                      <span className="text-[#DC2626] font-semibold">
                        {loot?.rewardCategory || 'Allocation'}
                      </span>
                      <span>·</span>
                      <span className="uppercase">{loot?.rewardRarity || crate.rarity}</span>
                    </div>
                    <h4 className="font-display text-lg sm:text-xl text-[#FAFAFA] tracking-tight break-words">
                      {loot?.rewardItem || 'Operational Allocation'}
                    </h4>
                  </div>

                  {unlockedFrameMeta ? (
                    <div className="shrink-0">
                      <IdentityFrame
                        frameId={unlockedFrameMeta.id}
                        src={characterAvatar || DEFAULT_ARISE_AVATAR}
                        alt={unlockedFrameMeta.name}
                        size="md"
                      />
                    </div>
                  ) : (
                    <div className="w-11 h-11 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626]/50 flex items-center justify-center shrink-0 text-[#DC2626]">
                      <RewardIcon className="w-5 h-5" />
                    </div>
                  )}
                </div>

                {loot?.rewardDescription && (
                  <p className="text-xs text-[#A1A1AA] leading-relaxed border-t border-[#24242C] pt-3">
                    {loot.rewardDescription}
                  </p>
                )}
              </div>

              {/* Guaranteed Allocations */}
              <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
                <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-4">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
                    <Coins className="w-3.5 h-3.5 text-[#DC2626]" />
                    <span>ARISE Coins</span>
                  </div>
                  <div className="text-xl font-bold text-[#FAFAFA] mt-1">
                    +{(loot?.coins ?? 0).toLocaleString()}
                  </div>
                </div>

                <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-4">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
                    <Zap className="w-3.5 h-3.5 text-[#DC2626]" />
                    <span>Operative XP</span>
                  </div>
                  <div className="text-xl font-bold text-[#FAFAFA] mt-1">
                    +{(loot?.xp ?? 0).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Discovered System Fragment Notice */}
              {loot?.fragment && (
                <div className="bg-[#08080A] border border-[#DC2626]/60 rounded-[2px] p-4 flex items-start gap-3">
                  <Key className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#DC2626] font-semibold">
                      System Fragment Discovered · #{loot.fragment.number}
                    </div>
                    <div className="text-xs font-semibold text-[#FAFAFA]">
                      {loot.fragment.name}
                    </div>
                    <div className="text-xs text-[#A1A1AA]">
                      {loot.fragment.description}
                    </div>
                  </div>
                </div>
              )}

              {/* Collect Reward CTA */}
              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={onCollect}
                  className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] font-mono text-xs font-semibold uppercase tracking-[0.12em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Collect Reward</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
