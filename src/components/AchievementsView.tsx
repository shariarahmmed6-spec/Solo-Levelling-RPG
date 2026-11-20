import React from 'react';
import { Achievement } from '../types';
import { Trophy, Award, Zap, Shield, Flame, BookOpen, Coins, Compass, Activity, Check } from 'lucide-react';

interface AchievementsViewProps {
  achievements: Achievement[];
  soundEnabled: boolean;
}

export default function AchievementsView({ achievements }: AchievementsViewProps) {
  const getIcon = (iconName: string, unlocked: boolean) => {
    const cls = `w-5 h-5 ${unlocked ? 'text-[#DC2626]' : 'text-[#71717A]'}`;
    switch (iconName) {
      case 'Zap':
        return <Zap className={cls} />;
      case 'Flame':
        return <Flame className={cls} />;
      case 'ShieldAlert':
        return <Shield className={cls} />;
      case 'Sword':
        return <Award className={cls} />;
      case 'BookOpen':
        return <BookOpen className={cls} />;
      case 'Coins':
        return <Coins className={cls} />;
      case 'Compass':
        return <Compass className={cls} />;
      case 'Activity':
        return <Activity className={cls} />;
      default:
        return <Trophy className={cls} />;
    }
  };

  const unlockedCount = achievements.filter(a => a.unlocked).length;

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-lg text-[#FAFAFA] tracking-tight">
            Achievements Codex
          </h2>
          <p className="text-xs text-[#A1A1AA]">
            Clear structural milestones to claim coin bounties, system titles, and progression records.
          </p>
        </div>

        <div className="bg-[#0B0B0E] border border-[#24242C] px-4 py-2.5 rounded-[2px] flex items-center gap-3 shrink-0">
          <Trophy className="w-4.5 h-4.5 text-[#DC2626]" />
          <div className="tabular-nums">
            <span className="text-[#71717A] uppercase text-[10px] block tracking-wider font-mono">
              Unlocked
            </span>
            <span className="text-sm font-bold text-[#FAFAFA] font-mono">
              {unlockedCount} <span className="text-[#71717A]">/ {achievements.length}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {achievements.map((ach) => {
          const pct = Math.min(100, (ach.progressCurrent / Math.max(1, ach.progressGoal)) * 100);

          return (
            <div
              key={ach.id}
              className={`border p-5 rounded-[2px] flex flex-col justify-between transition-colors ${
                ach.unlocked
                  ? 'bg-[#121216] border-[#DC2626]/50'
                  : 'bg-[#0B0B0E] border-[#24242C]'
              }`}
            >
              <div className="flex gap-3.5">
                <div
                  className={`w-10 h-10 rounded-[2px] border shrink-0 flex items-center justify-center ${
                    ach.unlocked
                      ? 'bg-[#0B0B0E] border-[#DC2626]/40'
                      : 'bg-[#08080A] border-[#24242C]'
                  }`}
                >
                  {getIcon(ach.icon, ach.unlocked)}
                </div>

                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4
                      className={`text-xs font-semibold font-mono uppercase tracking-wider truncate ${
                        ach.unlocked ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'
                      }`}
                    >
                      {ach.name}
                    </h4>
                    {ach.unlocked && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono tracking-wider text-[#DC2626] uppercase font-semibold shrink-0">
                        <Check className="w-3 h-3" />
                        <span>Unlocked</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#A1A1AA] leading-relaxed">
                    {ach.description}
                  </p>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-[#24242C] flex flex-col gap-2">
                <div className="flex justify-between items-center text-[10px] font-mono text-[#71717A] uppercase tracking-wider tabular-nums">
                  <span>Progress ({Math.round(pct)}%)</span>
                  <span className="text-[#A1A1AA]">
                    {ach.progressCurrent} / {ach.progressGoal}
                  </span>
                </div>

                <div className="w-full h-1.5 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      ach.unlocked ? 'bg-[#DC2626]' : 'bg-[#383844]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex justify-between items-center mt-1 text-[10px] font-mono uppercase tracking-wider">
                  <span className="text-[#71717A]">{ach.category}</span>
                  <span className="text-[#FAFAFA] font-semibold flex items-center gap-1 tabular-nums">
                    <Coins className="w-3 h-3 text-[#DC2626]" />
                    +{ach.rewardCoins} Coins
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
