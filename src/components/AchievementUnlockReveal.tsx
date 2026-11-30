import React from 'react';
import { Achievement } from '../types';
import {
  RARITY_META,
  formatAchievementTriggerFallback,
  getAchievementRarity
} from '../data/achievementsData';
import { playSound } from '../utils/sound';
import { Award, Coins, Sparkles, Trophy, X } from 'lucide-react';

interface AchievementUnlockRevealProps {
  achievements: Achievement[];
  soundEnabled: boolean;
  onDismiss: () => void;
  onOpenCodex?: () => void;
}

export const AchievementUnlockReveal: React.FC<AchievementUnlockRevealProps> = ({
  achievements,
  soundEnabled,
  onDismiss,
  onOpenCodex
}) => {
  if (!achievements || achievements.length === 0) return null;

  const primary = achievements[0];
  const extraCount = achievements.length - 1;
  const rarity = getAchievementRarity(primary);
  const rarityStyle = RARITY_META[rarity];
  const triggerText = formatAchievementTriggerFallback(primary);

  return (
    <div
      id="achievement-unlock-reveal"
      role="status"
      aria-live="polite"
      className="fixed top-4 right-4 left-4 sm:left-auto sm:w-[400px] z-50 pointer-events-auto animate-fadeIn motion-reduce:animate-none"
    >
      <div
        className={`relative overflow-hidden bg-[#0B0B0E] border rounded-[2px] shadow-[0_18px_40px_rgba(0,0,0,0.85)] ${rarityStyle.cardBorderUnlocked}`}
      >
        <div className={`h-[2px] w-full ${rarityStyle.topRuleClass}`} />

        <div className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`w-10 h-10 shrink-0 rounded-[2px] bg-[#121216] border flex items-center justify-center ${rarityStyle.iconBorderUnlocked}`}
              >
                <Trophy className={`w-4 h-4 ${rarity === 'Legendary' || rarity === 'Epic' ? 'text-[#DC2626]' : 'text-[#FAFAFA]'}`} />
              </div>

              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-mono uppercase tracking-[0.14em]">
                  <span className="text-[#DC2626] font-semibold">Proof of Growth</span>
                  <span className="text-[#383844]" aria-hidden="true">·</span>
                  <span className={rarityStyle.accentText}>{rarity}</span>
                  {extraCount > 0 && (
                    <>
                      <span className="text-[#383844]" aria-hidden="true">·</span>
                      <span className="text-[#A1A1AA]">+{extraCount} more</span>
                    </>
                  )}
                </div>

                <h3 className="font-display text-sm text-[#FAFAFA] tracking-wide truncate">
                  {primary.name}
                </h3>

                <p className="text-xs text-[#A1A1AA] leading-snug line-clamp-2">
                  {triggerText}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playSound('click', soundEnabled);
                onDismiss();
              }}
              aria-label="Dismiss achievement notification"
              className="p-1.5 rounded-[2px] text-[#71717A] hover:text-[#FAFAFA] hover:bg-[#19191F] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="pt-2.5 border-t border-[#24242C] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#A1A1AA]">
              {primary.rewardCoins > 0 && (
                <span className="inline-flex items-center gap-1 text-[#FAFAFA]">
                  <Coins className="w-3.5 h-3.5 text-[#A1A1AA]" />
                  +{primary.rewardCoins.toLocaleString()}
                </span>
              )}
              {primary.rewardXp && primary.rewardXp > 0 && (
                <span className="inline-flex items-center gap-1 text-[#FAFAFA]">
                  <Sparkles className="w-3.5 h-3.5 text-[#DC2626]" />
                  +{primary.rewardXp} XP
                </span>
              )}
              {primary.rewardTitle && (
                <span className="inline-flex items-center gap-1 text-[#DC2626]">
                  <Award className="w-3.5 h-3.5" />
                  {primary.rewardTitle}
                </span>
              )}
            </div>

            {onOpenCodex && (
              <button
                type="button"
                onClick={() => {
                  playSound('click', soundEnabled);
                  onOpenCodex();
                  onDismiss();
                }}
                className="text-[11px] font-mono text-[#FAFAFA] hover:text-[#DC2626] underline underline-offset-4 transition-colors cursor-pointer"
              >
                Open Codex
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AchievementUnlockReveal;
