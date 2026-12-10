import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AppState, SystemFragment, Character } from '../../types';
import { playSound } from '../../utils/sound';
import {
  FRAGMENT_CATEGORIES,
  FragmentStatusFilter,
  filterSystemFragments,
  getFragmentProgressInfo,
  getSystemFragmentStats,
  isFragmentDiscovered
} from '../../data/systemFragmentsData';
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
  X,
  RotateCcw
} from 'lucide-react';

interface SystemFragmentsViewProps {
  fragments: SystemFragment[];
  character: Character;
  fullState?: AppState;
  soundEnabled: boolean;
  onActivateOriginProtocol?: () => void;
}

export const SystemFragmentsView: React.FC<SystemFragmentsViewProps> = ({
  fragments,
  fullState,
  soundEnabled,
  onActivateOriginProtocol
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<FragmentStatusFilter>('all');
  const [selectedFragmentNumber, setSelectedFragmentNumber] = useState<number | null>(null);

  // Single source of truth for all fragment counts, synthesis %, and normalized canonical entries
  const stats = useMemo(() => getSystemFragmentStats(fragments), [fragments]);

  const filteredFragments = useMemo(
    () =>
      filterSystemFragments(stats.fragments, {
        status: filterStatus,
        category: selectedCategory,
        searchQuery
      }),
    [stats.fragments, filterStatus, selectedCategory, searchQuery]
  );

  const selectedFragment = useMemo(() => {
    if (selectedFragmentNumber === null) return null;
    return stats.fragments.find((f) => f.number === selectedFragmentNumber) || null;
  }, [stats.fragments, selectedFragmentNumber]);

  const selectedProgress = useMemo(() => {
    if (!selectedFragment || isFragmentDiscovered(selectedFragment)) return null;
    return getFragmentProgressInfo(fullState, selectedFragment.number);
  }, [fullState, selectedFragment]);

  useEffect(() => {
    if (selectedFragmentNumber === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedFragmentNumber(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedFragmentNumber]);

  const handleSelectFragment = (frag: SystemFragment) => {
    playSound('click', soundEnabled);
    setSelectedFragmentNumber(frag.number);
  };

  const handleCloseModal = () => {
    playSound('click', soundEnabled);
    setSelectedFragmentNumber(null);
  };

  const handleStatusChange = (nextStatus: FragmentStatusFilter) => {
    playSound('click', soundEnabled);
    setFilterStatus(nextStatus);
  };

  const handleCategoryChange = (cat: string) => {
    playSound('click', soundEnabled);
    setSelectedCategory(cat);
  };

  const handleResetFilters = () => {
    playSound('click', soundEnabled);
    setSearchQuery('');
    setSelectedCategory('All');
    setFilterStatus('all');
  };

  const hasActiveFilters =
    searchQuery.trim().length > 0 || selectedCategory !== 'All' || filterStatus !== 'all';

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

  const selectedIsUnlocked = isFragmentDiscovered(selectedFragment);

  const detailModal = selectedFragment ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fragment-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleCloseModal();
      }}
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-[#060608]/85"
    >
      <div className="max-w-md w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 rounded-[2px] bg-[#121216] border border-[#24242C] space-y-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#24242C] pb-3 gap-2">
          <div className="flex items-center gap-2 text-[#DC2626] font-mono text-xs tracking-[0.14em] uppercase font-semibold tabular-nums min-w-0">
            <Key className="w-4 h-4 shrink-0" />
            <span className="truncate">
              Fragment #{selectedFragment.number.toString().padStart(3, '0')}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            aria-label="Close fragment details"
            className="text-[#A1A1AA] hover:text-[#FAFAFA] p-1.5 rounded-[2px] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-start gap-4">
          <div
            className={`w-12 h-12 rounded-[2px] flex items-center justify-center shrink-0 border ${
              selectedIsUnlocked
                ? 'border-[#DC2626] bg-[#0B0B0E] text-[#DC2626]'
                : 'border-[#24242C] bg-[#08080A] text-[#71717A]'
            }`}
          >
            {selectedIsUnlocked ? <Key className="w-6 h-6" /> : <Lock className="w-5 h-5" />}
          </div>

          <div className="min-w-0 flex-1">
            <h3 id="fragment-modal-title" className="font-display text-base text-[#FAFAFA] mb-1 break-words">
              {selectedIsUnlocked
                ? selectedFragment.name
                : `Encrypted Fragment #${selectedFragment.number.toString().padStart(3, '0')}`}
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#A1A1AA]">
              <span>{selectedFragment.category}</span>
              <span className="text-[#383844]">·</span>
              <span className="text-[#DC2626] uppercase">{selectedFragment.rarity}</span>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] space-y-2">
          <div className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider">
            {selectedIsUnlocked ? 'Archive Entry' : 'Decryption Clue · How to Unlock'}
          </div>
          <p className="text-xs text-[#FAFAFA] leading-relaxed break-words">
            {selectedIsUnlocked ? selectedFragment.description : selectedFragment.hint}
          </p>
          {selectedIsUnlocked && selectedFragment.hint && (
            <div className="pt-2.5 mt-2.5 border-t border-[#24242C] space-y-1">
              <div className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider">
                Unlock Condition
              </div>
              <p className="text-xs text-[#A1A1AA] leading-relaxed break-words">
                {selectedFragment.hint}
              </p>
            </div>
          )}
        </div>

        {!selectedIsUnlocked && selectedProgress && (
          <div className="p-3.5 rounded-[2px] bg-[#08080A] border border-[#24242C] space-y-2 tabular-nums">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
              <span className="text-[#71717A] uppercase">Current Progress</span>
              <span className="text-[#FAFAFA] font-semibold">{selectedProgress.label}</span>
            </div>
            <div className="w-full h-1.5 bg-[#060608] border border-[#24242C] rounded-[1px] overflow-hidden">
              <div
                className="h-full bg-[#DC2626] transition-all duration-300"
                style={{ width: `${selectedProgress.percent}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 text-xs font-mono p-3 rounded-[2px] bg-[#08080A] border border-[#24242C] tabular-nums">
          <span className="text-[#71717A]">Status</span>
          {selectedIsUnlocked ? (
            <span className="text-[#FAFAFA] font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
              <span>Found {selectedFragment.discoveryDate}</span>
            </span>
          ) : (
            <span className="text-[#A1A1AA] font-semibold flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Encrypted</span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleCloseModal}
          className="w-full min-h-[44px] py-2.5 px-4 rounded-[2px] text-xs font-mono font-semibold uppercase tracking-wider bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] text-[#FAFAFA] transition-colors cursor-pointer"
        >
          Close Codex
        </button>
      </div>
    </div>
  ) : null;

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      {/* Header */}
      <div className="p-4 sm:p-6 rounded-[2px] bg-[#121216] border border-[#24242C]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 lg:gap-6">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 text-[#DC2626] font-mono text-[11px] tracking-[0.14em] uppercase font-semibold">
              <Key className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">System Codex · {stats.totalCount} Archive Fragments</span>
            </div>
            <h2 className="font-display text-lg text-[#FAFAFA] tracking-tight flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
              <span>Origin Protocol Matrix</span>
              <span className="text-xs font-mono text-[#A1A1AA] font-normal">
                {stats.foundCount} / {stats.totalCount} Discovered
              </span>
            </h2>
            <p className="text-xs text-[#A1A1AA] max-w-2xl leading-relaxed">
              Discovered across consistent execution, training logs, focus &amp; study blocks, and devotion records. Gathering all {stats.totalCount} synthesizes the Origin Sovereign frame and title.
            </p>
          </div>

          <div className="w-full lg:w-72 p-4 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] shrink-0 space-y-2.5 tabular-nums">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-[#71717A] uppercase">Synthesis</span>
              <span className="text-[#FAFAFA] font-bold">{stats.synthesisPercent}%</span>
            </div>
            <div className="w-full h-2 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
              <div
                className="h-full bg-[#DC2626] transition-all duration-300"
                style={{ width: `${stats.synthesisPercent}%` }}
              />
            </div>
            <div className="flex justify-between items-center text-[10px] font-mono text-[#71717A] uppercase">
              <span>{stats.lockedCount} Encrypted</span>
              <span className="text-[#DC2626] font-semibold">
                {stats.foundCount >= stats.totalCount ? 'Ready' : 'Sealed'}
              </span>
            </div>
          </div>
        </div>

        {stats.foundCount >= stats.totalCount && (
          <div className="mt-5 p-4 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <Sparkles className="w-5 h-5 text-[#DC2626] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-mono font-bold uppercase tracking-wider text-[#FAFAFA]">
                  Origin Protocol Synthesized
                </div>
                <div className="text-xs text-[#A1A1AA]">
                  All {stats.totalCount} fragments unlocked. Origin theme and sovereign frame are available.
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
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, #number, or keyword..."
            aria-label="Search fragments"
            className="w-full min-h-[40px] pl-9 pr-9 py-2 rounded-[2px] bg-[#08080A] border border-[#24242C] text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#DC2626] font-mono"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#71717A] hover:text-[#FAFAFA] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Filter fragments by status"
          className="grid grid-cols-3 md:flex items-center gap-1 p-1 rounded-[2px] bg-[#08080A] border border-[#24242C] w-full md:w-auto font-mono text-[11px] sm:text-xs tabular-nums shrink-0"
        >
          {(
            [
              { id: 'all', label: `All (${stats.totalCount})` },
              { id: 'unlocked', label: `Found (${stats.foundCount})` },
              { id: 'locked', label: `Locked (${stats.lockedCount})` }
            ] as const
          ).map((btn) => (
            <button
              type="button"
              key={btn.id}
              aria-pressed={filterStatus === btn.id}
              onClick={() => handleStatusChange(btn.id)}
              className={`min-h-[36px] px-2 sm:px-3 py-1 rounded-[2px] transition-colors cursor-pointer whitespace-nowrap text-center ${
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
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full min-w-0">
        {FRAGMENT_CATEGORIES.map((cat) => {
          const isSelected = selectedCategory === cat;
          const Icon = getCategoryIcon(cat);
          const catCount =
            cat === 'All'
              ? `${stats.foundCount}/${stats.totalCount}`
              : `${stats.byCategory[cat].found}/${stats.byCategory[cat].total}`;

          return (
            <button
              type="button"
              key={cat}
              aria-pressed={isSelected}
              onClick={() => handleCategoryChange(cat)}
              className={`min-h-[40px] flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-[2px] text-xs font-mono whitespace-nowrap border transition-colors cursor-pointer shrink-0 tabular-nums ${
                isSelected
                  ? 'border-[#DC2626] bg-[#DC2626] text-[#FAFAFA] font-semibold'
                  : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#383844]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{cat}</span>
              <span className={`text-[10px] ${isSelected ? 'text-[#FAFAFA]/85' : 'text-[#71717A]'}`}>
                {catCount}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Results Summary when filtered */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#A1A1AA] tabular-nums">
          <span>
            Showing <span className="text-[#FAFAFA] font-semibold">{filteredFragments.length}</span> of {stats.totalCount} fragments
            {selectedCategory !== 'All' ? ` · ${selectedCategory}` : ''}
            {filterStatus !== 'all' ? ` · ${filterStatus === 'unlocked' ? 'Found' : 'Locked'}` : ''}
            {searchQuery.trim() ? ` · "${searchQuery.trim()}"` : ''}
          </span>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1.5 text-[#DC2626] hover:text-[#EF4444] uppercase tracking-wider font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>
      )}

      {/* Fragments Matrix */}
      {filteredFragments.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
          {filteredFragments.map((frag) => {
            const isUnlocked = isFragmentDiscovered(frag);
            const numStr = `#${frag.number.toString().padStart(3, '0')}`;
            const CatIcon = getCategoryIcon(frag.category);

            return (
              <button
                type="button"
                key={frag.id}
                onClick={() => handleSelectFragment(frag)}
                className={`min-w-0 w-full text-left p-3 rounded-[2px] border transition-colors cursor-pointer flex flex-col justify-between select-none ${
                  isUnlocked
                    ? 'border-[#DC2626]/50 bg-[#121216] hover:border-[#DC2626]'
                    : 'border-[#24242C] bg-[#08080A] hover:border-[#383844]'
                }`}
              >
                <div className="flex items-center justify-between w-full mb-2 tabular-nums">
                  <span className={`text-[10px] font-mono font-bold ${isUnlocked ? 'text-[#DC2626]' : 'text-[#71717A]'}`}>
                    {numStr}
                  </span>
                  <CatIcon className={`w-3.5 h-3.5 shrink-0 ${isUnlocked ? 'text-[#FAFAFA]' : 'text-[#383844]'}`} />
                </div>

                <div className="py-2 text-center flex flex-col items-center w-full min-w-0">
                  <div
                    className={`w-9 h-9 rounded-[2px] flex items-center justify-center mb-2 border ${
                      isUnlocked
                        ? 'border-[#DC2626] bg-[#0B0B0E] text-[#DC2626]'
                        : 'border-[#24242C] bg-[#0B0B0E] text-[#71717A]'
                    }`}
                  >
                    {isUnlocked ? <Key className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  </div>

                  <div className="w-full min-w-0">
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
                    <span className="text-[#A1A1AA]">Inspect Hint</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-12 px-4 space-y-3 border border-dashed border-[#24242C] rounded-[2px] bg-[#0B0B0E]">
          <div className="w-10 h-10 mx-auto rounded-[2px] border border-[#24242C] bg-[#08080A] flex items-center justify-center text-[#71717A]">
            <Search className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[#FAFAFA]">
              No Matching Fragments
            </div>
            <p className="text-xs text-[#71717A] max-w-md mx-auto">
              {filterStatus === 'unlocked' && stats.foundCount === 0
                ? 'No fragments have been discovered yet. Switch to All or Locked to inspect unlock clues.'
                : 'No archive fragments match the active search query, status, and category filters.'}
            </p>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-2 min-h-[38px] px-4 py-2 rounded-[2px] bg-[#121216] hover:bg-[#19191F] border border-[#24242C] text-xs font-mono font-semibold uppercase tracking-wider text-[#FAFAFA] cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>
      )}

      {detailModal && (typeof document !== 'undefined' ? createPortal(detailModal, document.body) : detailModal)}
    </div>
  );
};
