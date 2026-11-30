import React, { useState } from 'react';
import { Character, InventoryItem } from '../../types';
import { CapacityMilestoneSummary } from '../../data/overviewJourneyData';
import {
  ChevronDown,
  ChevronRight,
  Heart,
  HeartPulse,
  Zap
} from 'lucide-react';

interface CapacityGrowthPanelProps {
  character: Character;
  capacity: CapacityMilestoneSummary;
  inventory: InventoryItem[];
  onConsumeItem: (id: string) => void;
  onNavigateStats: () => void;
  onPlayClick: () => void;
}

export const CapacityGrowthPanel: React.FC<CapacityGrowthPanelProps> = ({
  character,
  capacity,
  inventory,
  onConsumeItem,
  onNavigateStats,
  onPlayClick
}) => {
  const [showAllAttributes, setShowAllAttributes] = useState(false);

  const hpPercent = Math.min(100, Math.round(((character.hp ?? 0) / Math.max(1, character.maxHp ?? 100)) * 100));
  const energyPercent = Math.min(100, Math.round(((character.energy ?? 0) / Math.max(1, character.maxEnergy ?? 50)) * 100));

  const hpPotion = inventory.find((i) => i.id === 'potion_hp');
  const energyDrink = inventory.find((i) => i.id === 'energy_drink');
  const displayedAttributes = showAllAttributes ? capacity.attributes : capacity.topAttributes;

  return (
    <section
      id="overview-capacity-growth"
      aria-labelledby="capacity-growth-heading"
      className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 flex flex-col justify-between gap-5"
    >
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em] block">
              Capacity &amp; Growth
            </span>
            <div className="flex items-baseline gap-2.5 tabular-nums">
              <h2
                id="capacity-growth-heading"
                className="font-display text-2xl text-[#FAFAFA] tracking-tight"
              >
                Level {capacity.level}
              </h2>
              <span className="text-xs font-mono text-[#A1A1AA]">
                {capacity.rank}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onPlayClick();
              onNavigateStats();
            }}
            className="text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
          >
            <span>All Stats</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Visually Prominent Level XP Progression */}
        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-2 text-xs font-mono tabular-nums">
            <span className="text-[#FAFAFA] font-semibold">
              {capacity.currentXp.toLocaleString()} / {capacity.xpNeeded.toLocaleString()} XP
            </span>
            <span className="text-[#DC2626] font-semibold">
              {capacity.levelProgressPercent}%
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={capacity.levelProgressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Level XP progress"
            className="w-full h-2.5 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden"
          >
            <div
              className="h-full bg-[#DC2626] transition-all duration-300"
              style={{ width: `${capacity.levelProgressPercent}%` }}
            />
          </div>

          {/* Next Milestone Indicators (Strictly Derived From Real Rules) */}
          <div className="space-y-1 pt-0.5 text-xs">
            <p className="text-[#FAFAFA] font-mono text-[11px] tabular-nums">
              {capacity.nextLevelLabel}
            </p>
            {capacity.nextMilestoneLabel && (
              <p className="text-[#A1A1AA] text-[11px] leading-relaxed tabular-nums">
                {capacity.nextMilestoneLabel}
              </p>
            )}
            {capacity.recentProgressionNote && (
              <p className="text-[#71717A] text-[11px] font-mono tabular-nums">
                Recent: {capacity.recentProgressionNote}
              </p>
            )}
          </div>
        </div>

        {/* Attributes Development */}
        <div className="pt-4 border-t border-[#24242C] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em]">
              Attributes
            </span>
            {capacity.attributes.length > 6 && (
              <button
                type="button"
                onClick={() => {
                  onPlayClick();
                  setShowAllAttributes((prev) => !prev);
                }}
                className="text-[11px] font-mono text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>{showAllAttributes ? 'Top 6' : `All ${capacity.attributes.length}`}</span>
                <ChevronDown
                  className={`w-3 h-3 transition-transform duration-150 ${
                    showAllAttributes ? 'rotate-180' : ''
                  }`}
                />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
            {displayedAttributes.map((attr) => (
              <div key={attr.name} className="space-y-1 min-w-0">
                <div className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums">
                  <span className="text-[#A1A1AA] truncate">{attr.name}</span>
                  <span className="text-[#FAFAFA] shrink-0">Lv.{attr.level}</span>
                </div>
                <div className="w-full h-1 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
                  <div
                    className="h-full bg-[#A1A1AA] transition-all duration-300"
                    style={{ width: `${Math.max(attr.progressPercent, attr.xp > 0 ? 6 : 0)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Compact Supportive Vitals & Recovery Supplies Strip */}
      <div className="pt-4 border-t border-[#24242C] space-y-3">
        <div className="grid grid-cols-2 gap-3 text-[11px] font-mono tabular-nums">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[#71717A] flex items-center gap-1">
                <Heart className="w-3 h-3 text-[#DC2626]" />
                <span>HP</span>
              </span>
              <span className="text-[#FAFAFA]">
                {character.hp}/{character.maxHp}
              </span>
            </div>
            <div className="w-full h-1 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
              <div
                className="h-full bg-[#DC2626] transition-all duration-300"
                style={{ width: `${hpPercent}%` }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[#71717A] flex items-center gap-1">
                <Zap className="w-3 h-3 text-[#FAFAFA]" />
                <span>EP</span>
              </span>
              <span className="text-[#FAFAFA]">
                {character.energy}/{character.maxEnergy}
              </span>
            </div>
            <div className="w-full h-1 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
              <div
                className="h-full bg-[#FAFAFA] transition-all duration-300"
                style={{ width: `${energyPercent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-[0.14em]">
            Recovery Supplies
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!hpPotion || hpPotion.quantity <= 0 || character.hp >= character.maxHp}
              onClick={() => onConsumeItem('potion_hp')}
              className="min-h-[36px] px-2.5 py-1.5 bg-[#0B0B0E] hover:bg-[#19191F] disabled:opacity-40 border border-[#24242C] hover:border-[#DC2626] rounded-[2px] cursor-pointer disabled:cursor-not-allowed text-[11px] font-mono text-[#FAFAFA] flex items-center gap-1.5 transition-colors tabular-nums whitespace-nowrap"
            >
              <HeartPulse className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>Restore HP</span>
              <span className="text-[#71717A]">({hpPotion?.quantity || 0})</span>
            </button>

            <button
              type="button"
              disabled={!energyDrink || energyDrink.quantity <= 0 || character.energy >= character.maxEnergy}
              onClick={() => onConsumeItem('energy_drink')}
              className="min-h-[36px] px-2.5 py-1.5 bg-[#0B0B0E] hover:bg-[#19191F] disabled:opacity-40 border border-[#24242C] hover:border-[#383844] rounded-[2px] cursor-pointer disabled:cursor-not-allowed text-[11px] font-mono text-[#FAFAFA] flex items-center gap-1.5 transition-colors tabular-nums whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5 text-[#FAFAFA]" />
              <span>Recharge EP</span>
              <span className="text-[#71717A]">({energyDrink?.quantity || 0})</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
