import React, { useState } from 'react';
import { Character } from '../types';
import { playSound } from '../utils/sound';
import { Sparkles, Trophy, Shield, Brain, Heart, TrendingUp } from 'lucide-react';

interface CharacterCreatorProps {
  onAwaken: (character: Character) => void;
  soundEnabled: boolean;
}

const AVATAR_CLASSES = [
  {
    id: 'creator',
    name: 'Digital Creator',
    color: '#DC2626',
    description: 'Blueprint tailored for product creators, software builders, designers, and video authors.',
    icon: Sparkles
  },
  {
    id: 'sentry',
    name: 'Disciplined Professional',
    color: '#DC2626',
    description: 'Blueprint emphasizing daily routine execution, physical endurance, and consistency logs.',
    icon: Shield
  },
  {
    id: 'mage',
    name: 'Strategic Engineer',
    color: '#DC2626',
    description: 'Blueprint maximizing technical reading, computer code building, logic, and research tasks.',
    icon: Brain
  },
  {
    id: 'paladin',
    name: 'Mindful Practitioner',
    color: '#DC2626',
    description: 'Blueprint for core spiritual balance, regular prayers, meditation, and mental health.',
    icon: Heart
  },
  {
    id: 'assassin',
    name: 'Agile Scholar',
    color: '#DC2626',
    description: 'Blueprint optimized for rapid academic study, sports stamina, and workflow speed.',
    icon: Trophy
  },
  {
    id: 'merchant',
    name: 'Business Strategist',
    color: '#DC2626',
    description: 'Blueprint prioritizing revenue projects, client prospecting, and commercial growth.',
    icon: TrendingUp
  }
];

export default function CharacterCreator({ onAwaken, soundEnabled }: CharacterCreatorProps) {
  const [name, setName] = useState('');
  const [selectedClass, setSelectedClass] = useState(AVATAR_CLASSES[0]);
  const [error, setError] = useState('');

  const handleAwakening = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please provide a name to initialize your profile.');
      playSound('failure', soundEnabled);
      return;
    }

    const initialCharacter: Character = {
      name: name.trim(),
      avatar: selectedClass.id,
      level: 1,
      rank: 'Rank E',
      xp: 0,
      xpNeeded: 100,
      hp: 100,
      maxHp: 100,
      energy: 50,
      maxEnergy: 50,
      coins: 200,
      activeTitle: 'The Practitioner',
      titles: ['The Practitioner', 'Novice Builder'],
      stats: {
        Strength: { level: 1, xp: 0, xpNeeded: 50 },
        Agility: { level: 1, xp: 0, xpNeeded: 50 },
        Endurance: { level: 1, xp: 0, xpNeeded: 50 },
        Intelligence: { level: 1, xp: 0, xpNeeded: 50 },
        Discipline: { level: 1, xp: 0, xpNeeded: 50 },
        Charisma: { level: 1, xp: 0, xpNeeded: 50 },
        Knowledge: { level: 1, xp: 0, xpNeeded: 50 },
        Faith: { level: 1, xp: 0, xpNeeded: 50 },
        Vitality: { level: 1, xp: 0, xpNeeded: 50 },
        Business: { level: 1, xp: 0, xpNeeded: 50 }
      }
    };

    playSound('levelUp', soundEnabled);
    onAwaken(initialCharacter);
  };

  const SelectedIcon = selectedClass.icon;

  return (
    <div className="min-h-screen bg-[#060608] text-[#FAFAFA] flex flex-col justify-center items-center px-4 py-8 relative overflow-hidden">
      <div className="relative w-full max-w-xl bg-[#121216] border border-[#24242C] rounded-[2px] p-6 md:p-8">
        {/* Header Bar */}
        <div className="flex justify-between items-center text-[10px] font-mono tracking-widest text-[#71717A] mb-6 border-b border-[#24242C] pb-4">
          <span>WORKSPACE SETUP</span>
          <span className="text-[#DC2626] font-bold uppercase">SYSTEM READY</span>
        </div>

        <div className="text-center mb-8">
          <h1 className="text-base md:text-lg font-display font-bold tracking-wider text-[#FAFAFA] uppercase">
            Profile Initialization
          </h1>
          <p className="text-[#A1A1AA] text-xs mt-2 max-w-sm mx-auto leading-relaxed">
            Set your identifier and select a primary operating focus to initialize your workspace.
          </p>
        </div>

        <form onSubmit={handleAwakening} className="space-y-6">
          {/* Name input */}
          <div className="space-y-2">
            <label className="block text-[11px] font-mono uppercase text-[#A1A1AA] tracking-wider font-bold">
              Operator Name / Callsign
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value.slice(0, 16));
                setError('');
              }}
              placeholder="ENTER IDENTIFIER"
              className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-4 py-3 text-[#FAFAFA] placeholder-[#52525B] focus:outline-none focus:border-[#DC2626] font-mono text-xs transition-colors uppercase tracking-widest"
            />
            {error && <p className="text-[#DC2626] text-xs font-mono uppercase tracking-wider">{error}</p>}
          </div>

          {/* Class Select */}
          <div className="space-y-3">
            <label className="block text-[11px] font-mono uppercase text-[#A1A1AA] tracking-wider font-bold">
              Primary Focus Blueprint
            </label>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
              {AVATAR_CLASSES.map((cls) => {
                const isSelected = selectedClass.id === cls.id;
                const ClsIcon = cls.icon;

                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => {
                      setSelectedClass(cls);
                      playSound('click', soundEnabled);
                    }}
                    className={`flex flex-col items-center justify-center p-4 border rounded-[2px] cursor-pointer transition-colors ${
                      isSelected
                        ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA]'
                        : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:border-[#383844]'
                    }`}
                  >
                    <div className={`mb-2 ${isSelected ? 'text-[#DC2626]' : 'text-[#71717A]'}`}>
                      <ClsIcon className="w-5 h-5" />
                    </div>
                    <span className={`text-[11px] font-mono uppercase tracking-wider ${isSelected ? 'text-[#FAFAFA] font-bold' : 'text-[#A1A1AA]'}`}>
                      {cls.name.split(' ')[1] || cls.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Blueprint Card */}
          <div className="p-4 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] flex gap-4 items-center">
            <div className="p-2.5 rounded-[2px] bg-[#121216] border border-[#24242C] text-[#DC2626] shrink-0">
              <SelectedIcon className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold font-mono uppercase text-[#FAFAFA] tracking-wider">
                {selectedClass.name}
              </h4>
              <p className="text-xs text-[#A1A1AA] mt-1 leading-relaxed">
                {selectedClass.description}
              </p>
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            className="w-full py-3.5 min-h-[44px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono font-bold text-xs tracking-wider uppercase rounded-[2px] cursor-pointer text-center transition-colors"
          >
            Initialize Environment
          </button>
        </form>
      </div>
    </div>
  );
}
