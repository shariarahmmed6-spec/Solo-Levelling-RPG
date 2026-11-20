import React, { useState, useMemo } from 'react';
import { SystemFragment, Character } from '../../types';
import { playSound } from '../../utils/sound';
import {
  Sparkles,
  Lock,
  CheckCircle2,
  Search,
  Key,
  Flame,
  Dumbbell,
  BookOpen,
  Compass,
  Crown,
  Layers,
  X
} from 'lucide-react';

interface SystemFragmentsViewProps {
  fragments: SystemFragment[];
  character: Character;
  soundEnabled: boolean;
  onActivateOriginProtocol?: () => void;
}

export const SystemFragmentsView: React.FC<SystemFragmentsViewProps> = ({
  fragments,
  soundEnabled,
  onActivateOriginProtocol
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [selectedFragment, setSelectedFragment] = useState<SystemFragment | null>(null);

  const unlockedCount = useMemo(() => fragments.filter(f => f.discoveryDate !== null).length, [fragments]);
  const progressPercent = Math.round((unlockedCount / 100) * 100);
  const categories = ['All', 'Discipline', 'Strength', 'Knowledge', 'Spirit', 'Mastery', 'Legacy'];

  const filteredFragments = useMemo(() => {
    return fragments.filter(f => {
      const isUnlocked = f.discoveryDate !== null;
      if (filterStatus === 'unlocked' && !isUnlocked) return false;
      if (filterStatus === 'locked' && isUnlocked) return false;
      if (selectedCategory !== 'All' && f.category !== selectedCategory) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const numStr = `#${f.number.toString().padStart(3, '0')}`;
        return (
          f.name.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q) ||
          f.hint.toLowerCase().includes(q) ||
          numStr.includes(q) ||
          f.number.toString() === q
        );
      }

      return true;
    });
  }, [fragments, filterStatus, selectedCategory, searchQuery]);

  const handleSelectFragment = (frag: SystemFragment) => {
    playSound('click', soundEnabled);
    setSelectedFragment(frag);
  };

  const getCategoryIcon = (cat: string) => {
    switch (cat) {
      case 'Discipline':
        return Flame;
      case 'Strength':
        return Dumbbell;
      case 'Knowledge':
        return BookOpen;
      case 'Spirit':
        return Compass;
      case 'Mastery':
        return Crown;
      case 'Legacy':
        return Sparkles;
      default:
        return Layers;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-5 sm:p-6 rounded-[2px] bg-[#121216] border border-[#24242C]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#DC2626] font-mono text-[11px] tracking-[0.14em] uppercase font-semibold">
              <Key className="w-3.5 h-3.5" />
              <span>System Codex · 100 Archive Fragments</span>
            </div>
            <h2 className="font-display text-lg text-[#FAFAFA] tracking-tight flex flex-wrap items-center gap-3 tabular-nums">
              <span>Origin Protocol Matrix</span>
              <span className="text-xs font-mono text-[#A1A1AA] font-normal">
                {unlockedCount} / 100 Discovered
              </span>
            </h2>
            <p className="text-xs text-[#A1A1AA] max-w-2xl leading-relaxed">
              Discovered across consistent execution, training logs, study blocks, and devotion records. Gathering all 100 synthesizes the Origin Sovereign frame and title.
            </p>
          </div>

          <div className="w-full lg:w-72 p-4 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] shrink-0 space-y-2.5 tabular-nums">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-[#71717A] uppercase">Synthesis</span>
              <span className="text-[#FAFAFA] font-bold">{progressPercent}%</span>
            </div>
            <div className="w-full h-2 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
              <div className="h-full bg-[#DC2626] transition-all duration-300" style={{ width: `${progressPercent}%` }} />
            </div>
            <div className="flex justify-between items-center text-[10px] font-mono text-[#71717A] uppercase">
              <span>{100 - unlockedCount} Encrypted</span>
              <span className="text-[#DC2626] font-semibold">
                {progressPercent >= 100 ? 'Ready' : 'Sealed'}
              </span>
            </div>
          </div>
        </div>

        {unlockedCount >= 100 && (
          <div className="mt-5 p-4 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Sparkles className="w-5 h-5 text-[#DC2626] shrink-0" />
              <div>
                <div className="text-xs font-mono font-bold uppercase tracking-wider text-[#FAFAFA]">
                  Origin Protocol Synthesized
                </div>
                <div className="text-xs text-[#A1A1AA]">
                  All 100 fragments unlocked. Origin theme and sovereign frame are available.
                </div>
              </div>
            </div>
            {onActivateOriginProtocol && (
              <button
                type="button"
                onClick={onActivateOriginProtocol}
                className="min-h-[40px] py-2 px-4 rounded-[2px] text-xs font-mono font-semibold uppercase bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] cursor-pointer shrink-0"
              >
                Activate Origin
              </button>
            )}
          </div>
        )}
      </div>

      {/* Search & Status Filter */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-3 rounded-[2px] bg-[#121216] border border-[#24242C]">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, #number, or keyword..."
            className="w-full min-h-[40px] pl-9 pr-9 py-2 rounded-[2px] bg-[#08080A] border border-[#24242C] text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#DC2626] font-mono"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#FAFAFA] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-[2px] bg-[#08080A] border border-[#24242C] self-start md:self-auto font-mono text-xs tabular-nums">
          {[
            { id: 'all', label: 'All (100)' },
            { id: 'unlocked', label: `Found (${unlockedCount})` },
            { id: 'locked', label: `Locked (${100 - unlockedCount})` }
          ].map((btn) => (
            <button
              type="button"
              key={btn.id}
              onClick={() => setFilterStatus(btn.id as any)}
              className={`min-h-[36px] px-3 py-1 rounded-[2px] transition-colors cursor-pointer ${
                filterStatus === btn.id
                  ? 'bg-[#DC2626] text-[#FAFAFA] font-semibold'
                  : 'text-[#71717A] hover:text-[#FAFAFA]'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Category Filters */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {categories.map((cat) => {
          const isSelected = selectedCategory === cat;
          const Icon = getCategoryIcon(cat);

          return (
            <button
              type="button"
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[40px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-[2px] text-xs font-mono whitespace-nowrap border transition-colors cursor-pointer ${
                isSelected
                  ? 'border-[#DC2626] bg-[#DC2626] text-[#FAFAFA] font-semibold'
                  : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#383844]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{cat}</span>
            </button>
          );
        })}
      </div>

      {/* Fragments Matrix */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {filteredFragments.map((frag) => {
          const isUnlocked = frag.discoveryDate !== null;
          const numStr = `#${frag.number.toString().padStart(3, '0')}`;
          const CatIcon = getCategoryIcon(frag.category);

          return (
            <button
              type="button"
              key={frag.id}
              onClick={() => handleSelectFragment(frag)}
              className={`text-left p-3 rounded-[2px] border transition-colors cursor-pointer flex flex-col justify-between select-none ${
                isUnlocked
                  ? 'border-[#DC2626]/50 bg-[#121216] hover:border-[#DC2626]'
                  : 'border-[#24242C] bg-[#08080A] hover:border-[#383844]'
              }`}
            >
              <div className="flex items-center justify-between w-full mb-2 tabular-nums">
                <span className={`text-[10px] font-mono font-bold ${isUnlocked ? 'text-[#DC2626]' : 'text-[#71717A]'}`}>
                  {numStr}
                </span>
                <CatIcon className={`w-3.5 h-3.5 ${isUnlocked ? 'text-[#FAFAFA]' : 'text-[#383844]'}`} />
              </div>

              <div className="py-2 text-center flex flex-col items-center w-full">
                <div
                  className={`w-9 h-9 rounded-[2px] flex items-center justify-center mb-2 border ${
                    isUnlocked
                      ? 'border-[#DC2626] bg-[#0B0B0E] text-[#DC2626]'
                      : 'border-[#24242C] bg-[#0B0B0E] text-[#71717A]'
                  }`}
                >
                  {isUnlocked ? <Key className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                </div>

                <div className="w-full">
                  <h4 className={`text-xs font-semibold truncate ${isUnlocked ? 'text-[#FAFAFA]' : 'text-[#71717A] font-mono'}`}>
                    {isUnlocked ? frag.name : `Fragment ${numStr}`}
                  </h4>
                  <div className={`text-[10px] font-mono truncate mt-0.5 uppercase ${isUnlocked ? 'text-[#A1A1AA]' : 'text-[#71717A]'}`}>
                    {isUnlocked ? frag.rarity : 'Encrypted'}
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-[#24242C] text-[10px] font-mono text-center truncate w-full tabular-nums">
                {isUnlocked ? (
                  <span className="text-[#FAFAFA]">{frag.discoveryDate}</span>
                ) : (
                  <span className="text-[#71717A]">Inspect Hint</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {filteredFragments.length === 0 && (
        <div className="text-center py-12 text-[#71717A] font-mono text-xs border border-dashed border-[#24242C] rounded-[2px]">
          No fragments matched your search or filter parameters.
        </div>
      )}

      {selectedFragment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060608]/85">
          <div className="max-w-md w-full p-6 rounded-[2px] bg-[#121216] border border-[#24242C] space-y-5">
            <div className="flex items-center justify-between border-b border-[#24242C] pb-3">
              <div className="flex items-center gap-2 text-[#DC2626] font-mono text-xs tracking-[0.14em] uppercase font-semibold tabular-nums">
                <Key className="w-4 h-4" />
                <span>Fragment #{selectedFragment.number.toString().padStart(3, '0')}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedFragment(null)}
                aria-label="Close fragment details"
                className="text-[#A1A1AA] hover:text-[#FAFAFA] p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-start gap-4">
              <div
                className={`w-12 h-12 rounded-[2px] flex items-center justify-center shrink-0 border ${
                  selectedFragment.discoveryDate
                    ? 'border-[#DC2626] bg-[#0B0B0E] text-[#DC2626]'
                    : 'border-[#24242C] bg-[#08080A] text-[#71717A]'
                }`}
              >
                {selectedFragment.discoveryDate ? <Key className="w-6 h-6" /> : <Lock className="w-5 h-5" />}
              </div>

              <div className="min-w-0">
                <h3 className="font-display text-base text-[#FAFAFA] mb-1">
                  {selectedFragment.discoveryDate
                    ? selectedFragment.name
                    : `Encrypted Fragment #${selectedFragment.number.toString().padStart(3, '0')}`}
                </h3>
                <div className="flex items-center gap-2 text-xs font-mono text-[#A1A1AA]">
                  <span>{selectedFragment.category}</span>
                  <span className="text-[#383844]">·</span>
                  <span className="text-[#DC2626] uppercase">{selectedFragment.rarity}</span>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] space-y-1.5">
              <div className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider">
                {selectedFragment.discoveryDate ? 'Archive Entry' : 'Decryption Clue'}
              </div>
              <p className="text-xs text-[#FAFAFA] leading-relaxed">
                {selectedFragment.discoveryDate ? selectedFragment.description : selectedFragment.hint}
              </p>
            </div>

            <div className="flex items-center justify-between text-xs font-mono p-3 rounded-[2px] bg-[#08080A] border border-[#24242C] tabular-nums">
              <span className="text-[#71717A]">Status</span>
              {selectedFragment.discoveryDate ? (
                <span className="text-[#FAFAFA] font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#DC2626]" /> Found {selectedFragment.discoveryDate}
                </span>
              ) : (
                <span className="text-[#A1A1AA] font-semibold flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" /> Encrypted
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSelectedFragment(null)}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-[2px] text-xs font-mono font-semibold uppercase tracking-wider bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] text-[#FAFAFA] transition-colors cursor-pointer"
            >
              Close Codex
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
