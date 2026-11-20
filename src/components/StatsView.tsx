import React, { useState } from 'react';
import { Character } from '../types';
import { playSound } from '../utils/sound';
import {
  Activity,
  Zap,
  Shield,
  Brain,
  Flame,
  User,
  BookOpen,
  Compass,
  Heart,
  TrendingUp,
  Info
} from 'lucide-react';

interface StatsViewProps {
  character: Character;
  soundEnabled: boolean;
}

const STAT_INFO: {
  [key in keyof Character['stats']]: {
    label: string;
    description: string;
    habits: string[];
    icon: any;
  };
} = {
  Strength: {
    label: 'Strength',
    description: 'Governs physical force output, resistance progression, and structural power.',
    habits: ['Pushups, pullups, squats', 'Structured resistance sessions', 'High-protein nutrition'],
    icon: Activity
  },
  Agility: {
    label: 'Agility',
    description: 'Measures aerobic pace, reaction speed, and sustained mobility.',
    habits: ['Outdoor running & sprints', 'Interval conditioning', 'Mobility & joint work'],
    icon: Zap
  },
  Endurance: {
    label: 'Endurance',
    description: 'Tracks VO2 capacity, sustained workload tolerance, and stamina.',
    habits: ['Core & plank stability', 'High-intensity conditioning', 'Long-duration training'],
    icon: Shield
  },
  Intelligence: {
    label: 'Intelligence',
    description: 'Reflects analytical reasoning, quantitative synthesis, and technical fluency.',
    habits: ['Technical literature', 'Problem-set drilling', 'Systems & software engineering'],
    icon: Brain
  },
  Discipline: {
    label: 'Discipline',
    description: 'Quantifies routine adherence, timed focus intervals, and impulse control.',
    habits: ['Scheduled deep-work blocks', 'Consistent wake times', 'Distraction elimination'],
    icon: Flame
  },
  Charisma: {
    label: 'Charisma',
    description: 'Captures articulation, presence, leadership delivery, and interpersonal clarity.',
    habits: ['Public speaking & delivery', 'Collaborative guild leadership', 'Structured communication'],
    icon: User
  },
  Knowledge: {
    label: 'Knowledge',
    description: 'Represents domain mastery, formal certifications, and applied study.',
    habits: ['Coursework completion', 'Language & scripture study', 'Reference documentation'],
    icon: BookOpen
  },
  Faith: {
    label: 'Faith',
    description: 'Monitors spiritual alignment, prayer consistency, and ethical discipline.',
    habits: ['Five daily prayers on time', 'Quran reading with reflection', 'Morning and evening adhkar'],
    icon: Compass
  },
  Vitality: {
    label: 'Vitality',
    description: 'Governs biological recovery, restorative sleep, and hydration balance.',
    habits: ['3L daily hydration', 'Consistent 8-hour sleep window', 'Whole-food recovery'],
    icon: Heart
  },
  Business: {
    label: 'Business',
    description: 'Tracks production pipeline delivery, client execution, and revenue creation.',
    habits: ['Shipped creative milestones', 'Client outreach & delivery', 'Focused deep-work output'],
    icon: TrendingUp
  }
};

export default function StatsView({ character, soundEnabled }: StatsViewProps) {
  const [selectedStat, setSelectedStat] = useState<keyof Character['stats'] | null>(null);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6">
        <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
          <div className="space-y-1">
            <h2 className="font-display text-lg text-[#FAFAFA] tracking-tight">
              Attributes Matrix
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              Inspect physiological and cognitive parameters. Select any module to view supporting routines.
            </p>
          </div>
          <div className="px-3.5 py-2 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] text-[11px] font-mono text-[#A1A1AA] flex items-center gap-2 uppercase tracking-wider shrink-0">
            <Info className="w-3.5 h-3.5 text-[#DC2626]" />
            <span>Select attribute to inspect</span>
          </div>
        </div>
      </div>

      {/* Attributes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(Object.keys(character.stats) as Array<keyof Character['stats']>).map((statKey) => {
          const info = STAT_INFO[statKey];
          const statProgress = character.stats[statKey];
          const IconComponent = info.icon;
          const pct = Math.min(100, (statProgress.xp / Math.max(1, statProgress.xpNeeded)) * 100);
          const isSelected = selectedStat === statKey;

          return (
            <button
              type="button"
              key={statKey}
              onClick={() => {
                setSelectedStat(isSelected ? null : statKey);
                playSound('click', soundEnabled);
              }}
              className={`w-full text-left bg-[#121216] border rounded-[2px] p-5 hover:bg-[#19191F] cursor-pointer transition-colors ${
                isSelected ? 'border-[#DC2626]' : 'border-[#24242C] hover:border-[#383844]'
              }`}
            >
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`p-2 rounded-[2px] border shrink-0 ${
                      isSelected
                        ? 'bg-[#DC2626]/10 border-[#DC2626] text-[#DC2626]'
                        : 'bg-[#0B0B0E] border-[#24242C] text-[#FAFAFA]'
                    }`}
                  >
                    <IconComponent className="w-4 h-4" />
                  </div>
                  <span className="font-mono font-semibold text-[#FAFAFA] tracking-wider text-xs uppercase">
                    {info.label}
                  </span>
                </div>
                <div className="text-right tabular-nums">
                  <span className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider block">
                    Rating
                  </span>
                  <span className="text-xs font-mono font-bold text-[#FAFAFA]">
                    LVL {statProgress.level}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="w-full h-1.5 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
                  <div
                    className="h-full bg-[#DC2626] transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] font-mono text-[#71717A] uppercase tracking-wider tabular-nums">
                  <span>Next Threshold</span>
                  <span className="text-[#A1A1AA]">
                    {statProgress.xp} / {statProgress.xpNeeded} XP
                  </span>
                </div>
              </div>

              {isSelected && (
                <div className="mt-4 pt-4 border-t border-[#24242C] space-y-3">
                  <p className="text-xs text-[#A1A1AA] leading-relaxed">
                    {info.description}
                  </p>
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-mono text-[#DC2626] uppercase tracking-[0.14em] block font-semibold">
                      Supporting Triggers
                    </span>
                    <ul className="space-y-1">
                      {info.habits.map((habit, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-[#FAFAFA]">
                          <span className="text-[#DC2626] font-mono shrink-0">-</span>
                          <span>{habit}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
