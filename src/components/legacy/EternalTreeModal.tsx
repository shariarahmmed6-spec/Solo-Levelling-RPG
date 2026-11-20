import React from 'react';
import { LegacyTreeData } from '../../types';
import {
  Sparkles,
  Shield,
  Trophy,
  CheckCircle2,
  Lock,
  X,
  Zap,
  Award
} from 'lucide-react';

interface EternalTreeModalProps {
  treeData: LegacyTreeData;
  onClose: () => void;
  onClaimEternal: () => void;
  isEternalClaimed: boolean;
}

export const EternalTreeModal: React.FC<EternalTreeModalProps> = ({
  treeData,
  onClose,
  onClaimEternal,
  isEternalClaimed
}) => {
  const unlockedMilestones = treeData.milestones.filter(m => m.unlocked).length;
  const unlockedRelics = treeData.relics.filter(r => r.unlocked).length;

  const milestonesMet = unlockedMilestones >= 24;
  const relicsMet = unlockedRelics === 5;
  const canAwaken = milestonesMet && relicsMet;

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4 animate-fadeIn">
      <div className="bg-[#121216] border border-[#DC2626] rounded-[2px] w-full max-w-xl p-6 sm:p-8 space-y-6 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-[2px] bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Title */}
        <div className="text-center space-y-2 pt-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-[2px] bg-[#08080A] border border-[#DC2626] mb-1">
            <Sparkles className="w-7 h-7 text-[#DC2626]" />
          </div>
          <h2 className="text-xl sm:text-2xl font-display font-bold text-[#FAFAFA] tracking-wide uppercase">
            The Eternal Tree
          </h2>
          <p className="text-[11px] text-[#DC2626] font-mono tracking-widest uppercase font-semibold">
            Supreme Milestone of ARISE Progression
          </p>
        </div>

        <p className="text-xs text-[#A1A1AA] text-center max-w-md mx-auto leading-relaxed">
          Reserved for operators who have mastered the core life pillars and recovered all five Legacy Relics.
        </p>

        {/* Requirements Checklist */}
        <div className="p-4 bg-[#08080A] rounded-[2px] border border-[#24242C] space-y-3">
          <h4 className="text-[11px] font-mono text-[#71717A] font-bold uppercase tracking-wider">
            Awakening Requirements
          </h4>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C]">
              <div className="flex items-center gap-2.5">
                {milestonesMet ? (
                  <CheckCircle2 className="w-4 h-4 text-[#DC2626] shrink-0" />
                ) : (
                  <Lock className="w-4 h-4 text-[#71717A] shrink-0" />
                )}
                <span className={milestonesMet ? 'text-[#FAFAFA] font-medium' : 'text-[#71717A]'}>
                  Master Core Branches (24+ Milestones)
                </span>
              </div>
              <span className="text-xs font-mono font-bold tabular-nums text-[#FAFAFA]">
                {unlockedMilestones} / 28
              </span>
            </div>

            <div className="flex items-center justify-between text-xs p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C]">
              <div className="flex items-center gap-2.5">
                {relicsMet ? (
                  <CheckCircle2 className="w-4 h-4 text-[#DC2626] shrink-0" />
                ) : (
                  <Lock className="w-4 h-4 text-[#71717A] shrink-0" />
                )}
                <span className={relicsMet ? 'text-[#FAFAFA] font-medium' : 'text-[#71717A]'}>
                  Uncover All 5 Hidden Legacy Relics
                </span>
              </div>
              <span className="text-xs font-mono font-bold tabular-nums text-[#DC2626]">
                {unlockedRelics} / 5
              </span>
            </div>
          </div>
        </div>

        {/* Permanent Rewards Preview */}
        <div className="space-y-2">
          <div className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider">
            Eternal Awakening Rewards
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#D4D4D8] flex items-center gap-2.5">
              <Shield className="w-4 h-4 text-[#DC2626] shrink-0" />
              <span>Mythic Eternal Frame</span>
            </div>
            <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#D4D4D8] flex items-center gap-2.5">
              <Award className="w-4 h-4 text-[#DC2626] shrink-0" />
              <span>&ldquo;Eternal Sovereign&rdquo; Title</span>
            </div>
            <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#D4D4D8] flex items-center gap-2.5">
              <Zap className="w-4 h-4 text-[#FAFAFA] shrink-0" />
              <span>Dashboard Sovereign Aura</span>
            </div>
            <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#D4D4D8] flex items-center gap-2.5">
              <Trophy className="w-4 h-4 text-[#FAFAFA] shrink-0" />
              <span>Transcendent Living Tree</span>
            </div>
          </div>
        </div>

        {/* Action Button */}
        <div>
          {isEternalClaimed ? (
            <div className="w-full py-3.5 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626] text-center text-xs font-mono text-[#FAFAFA] font-bold uppercase tracking-wider">
              Eternal Tree Awakened
            </div>
          ) : canAwaken ? (
            <button
              type="button"
              onClick={onClaimEternal}
              className="w-full py-3.5 min-h-[44px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold rounded-[2px] text-xs font-mono tracking-widest uppercase transition-colors cursor-pointer"
            >
              Awaken The Eternal Tree
            </button>
          ) : (
            <button
              type="button"
              disabled
              className="w-full py-3.5 min-h-[44px] bg-[#0B0B0E] border border-[#24242C] text-[#71717A] rounded-[2px] text-xs font-mono tracking-widest uppercase cursor-not-allowed"
            >
              Locked · Complete Requirements
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
