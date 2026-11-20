import React from 'react';
import { LegacyRelic } from '../../types';
import {
  Gem,
  Coins,
  Sparkles,
  Flower2,
  Zap,
  X,
  Lock,
  CheckCircle2,
  Shield,
  Layers
} from 'lucide-react';

interface LegacyRelicsModalProps {
  relics: LegacyRelic[];
  selectedRelic: LegacyRelic | null;
  onClose: () => void;
  onSelectRelic: (relic: LegacyRelic) => void;
}

export const LegacyRelicsModal: React.FC<LegacyRelicsModalProps> = ({
  relics,
  selectedRelic,
  onClose,
  onSelectRelic
}) => {
  const getRelicIcon = (id: string) => {
    switch (id) {
      case 'crystal_fruit':
        return Gem;
      case 'golden_leaf':
        return Coins;
      case 'ancient_rune':
        return Sparkles;
      case 'eternal_bloom':
        return Flower2;
      case 'shadow_seed':
        return Zap;
      default:
        return Shield;
    }
  };

  const unlockedCount = relics.filter(r => r.unlocked).length;

  return (
    <div className="fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-4 animate-fadeIn">
      <div className="bg-[#121216] border border-[#24242C] rounded-[2px] w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#24242C] pb-4 gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Gem className="w-5 h-5 text-[#DC2626]" />
              <h2 className="text-base font-display font-bold text-[#FAFAFA] tracking-wide uppercase">
                Hidden Legacy Relics
              </h2>
            </div>
            <p className="text-xs text-[#A1A1AA] mt-1 font-mono tabular-nums">
              Artifacts anchored within core branches. Discovered: {unlockedCount} / {relics.length}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close relics modal"
            className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-[2px] bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Relics Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {relics.map(relic => {
            const Icon = getRelicIcon(relic.id);
            const isSelected = selectedRelic?.id === relic.id;

            return (
              <button
                type="button"
                key={relic.id}
                onClick={() => onSelectRelic(relic)}
                className={`p-4 rounded-[2px] border text-left transition-colors cursor-pointer space-y-3 ${
                  relic.unlocked
                    ? isSelected
                      ? 'bg-[#19191F] border-[#DC2626]'
                      : 'bg-[#0B0B0E] border-[#383844] hover:border-[#FAFAFA]'
                    : 'bg-[#08080A] border-[#24242C] opacity-65 hover:opacity-85'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-[2px] flex items-center justify-center border shrink-0 ${
                        relic.unlocked
                          ? 'bg-[#121216] border-[#DC2626] text-[#DC2626]'
                          : 'bg-[#0B0B0E] border-[#24242C] text-[#71717A]'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-[#FAFAFA] tracking-tight">
                        {relic.name}
                      </h4>
                      <div className="text-[11px] font-mono text-[#71717A]">
                        {relic.branchTarget}
                      </div>
                    </div>
                  </div>

                  {relic.unlocked ? (
                    <span className="text-[10px] font-mono text-[#DC2626] font-bold flex items-center gap-1 shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>FOUND</span>
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono text-[#71717A] flex items-center gap-1 shrink-0">
                      <Lock className="w-3.5 h-3.5" />
                      <span>CONCEALED</span>
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  &ldquo;{relic.unlocked ? relic.lore : 'Earned through sustained mastery in its corresponding branch.'}&rdquo;
                </p>

                {relic.unlocked && relic.unlockedAt && (
                  <div className="text-[10px] font-mono tabular-nums text-[#71717A] border-t border-[#24242C] pt-2 flex justify-between">
                    <span>Discovered On</span>
                    <span className="text-[#FAFAFA]">{relic.unlockedAt}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Relic Focus Panel */}
        {selectedRelic && (
          <div className="p-4 bg-[#08080A] border border-[#24242C] rounded-[2px] space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold font-mono text-[#DC2626] uppercase">
              <Layers className="w-3.5 h-3.5" />
              <span>Relic Specification · {selectedRelic.name}</span>
            </div>
            <p className="text-xs text-[#D4D4D8] leading-relaxed">
              {selectedRelic.description}
            </p>
            <div className="text-[11px] text-[#71717A]">
              Permanently anchored upon your Legacy Tree and archived in your Vault.
            </div>
          </div>
        )}

        <div className="flex justify-end pt-3 border-t border-[#24242C]">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 min-h-[44px] bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded-[2px] text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer"
          >
            Return to Tree
          </button>
        </div>
      </div>
    </div>
  );
};
