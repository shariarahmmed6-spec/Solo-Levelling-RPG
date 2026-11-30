import React, { useMemo, useState } from 'react';
import { JourneyMapNode } from '../../data/livingJourneyData';
import { TimelineAccomplishment } from '../../data/journeyData';
import {
  Compass,
  Plus,
  Search,
  Star,
  Trash2
} from 'lucide-react';

interface VisualJourneyMapSectionProps {
  mapNodes: JourneyMapNode[];
  historicalCount: number;
  majorCount: number;
  futureCount: number;
  timeline: TimelineAccomplishment[];
  todayStr: string;
  onAddAccomplishment: (payload: {
    title: string;
    date: string;
    category: string;
    note?: string;
  }) => void;
  onToggleHighlight: (timelineId: string, customId?: string) => void;
  onDeleteAccomplishment: (customId: string) => void;
  onPlayClick: () => void;
}

export const VisualJourneyMapSection: React.FC<VisualJourneyMapSectionProps> = ({
  mapNodes,
  historicalCount,
  majorCount,
  futureCount,
  timeline,
  todayStr,
  onAddAccomplishment,
  onToggleHighlight,
  onDeleteAccomplishment,
  onPlayClick
}) => {
  const [viewMode, setViewMode] = useState<'map' | 'records'>('map');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showOnlyMajor, setShowOnlyMajor] = useState(false);

  // Add personal accomplishment form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [accTitle, setAccTitle] = useState('');
  const [accCategory, setAccCategory] = useState('Personal');
  const [accDate, setAccDate] = useState(todayStr);
  const [accNote, setAccNote] = useState('');

  const availableCategories = useMemo(() => {
    const set = new Set<string>(['all']);
    mapNodes.forEach((n) => {
      if (n.kind !== 'origin' && n.kind !== 'present' && n.kind !== 'future_horizon') {
        set.add(n.category);
      }
    });
    timeline.forEach((t) => set.add(t.category));
    return Array.from(set);
  }, [mapNodes, timeline]);

  const filteredMapNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mapNodes.filter((node) => {
      // Always preserve Origin, Present, and Future Horizon anchors when no search/filter narrows them
      const isStructural =
        node.kind === 'origin' || node.kind === 'present' || node.kind === 'future_horizon';

      if (showOnlyMajor && node.kind === 'progress_event') {
        return false;
      }

      if (categoryFilter !== 'all' && !isStructural && node.category !== categoryFilter) {
        return false;
      }

      if (!q) return true;
      if (node.kind === 'present') return true;
      return (
        node.title.toLowerCase().includes(q) ||
        node.description.toLowerCase().includes(q) ||
        node.category.toLowerCase().includes(q) ||
        node.recordLabel.toLowerCase().includes(q)
      );
    });
  }, [mapNodes, searchQuery, categoryFilter, showOnlyMajor]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return timeline.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [timeline, categoryFilter, searchQuery]);

  const handleSubmitAccomplishment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accTitle.trim()) return;
    onAddAccomplishment({
      title: accTitle.trim(),
      date: accDate || todayStr,
      category: accCategory,
      note: accNote.trim() || undefined
    });
    setAccTitle('');
    setAccNote('');
    setShowAddForm(false);
  };

  return (
    <section
      id="journey-visual-map"
      aria-label="The Journey timeline"
      className="space-y-6 animate-journey-enter"
    >
      {/* Editorial Section Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#24242C]">
        <div className="space-y-1.5 max-w-2xl">
          <span className="font-mono text-[11px] text-[#71717A] block tabular-nums">
            Chronological Story · {historicalCount} recorded {historicalCount === 1 ? 'event' : 'events'} · {majorCount} major · {futureCount} ahead
          </span>
          <h2 className="font-display text-xl sm:text-2xl text-[#FAFAFA] tracking-tight">
            The Journey Map
          </h2>
          <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
            Your genuine history from Day 1 to today, followed by the horizons still ahead. Every marker below comes from real recorded activity — never fabricated.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Segmented View Switch */}
          <div
            role="group"
            aria-label="Choose timeline view"
            className="inline-flex items-center bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-0.5"
          >
            <button
              type="button"
              onClick={() => {
                onPlayClick();
                setViewMode('map');
              }}
              className={`min-h-[36px] px-3 py-1.5 text-xs font-mono rounded-[2px] cursor-pointer transition-colors whitespace-nowrap ${
                viewMode === 'map'
                  ? 'bg-[#DC2626] text-[#FAFAFA] font-semibold'
                  : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              Story Map
            </button>
            <button
              type="button"
              onClick={() => {
                onPlayClick();
                setViewMode('records');
              }}
              className={`min-h-[36px] px-3 py-1.5 text-xs font-mono rounded-[2px] cursor-pointer transition-colors whitespace-nowrap tabular-nums ${
                viewMode === 'records'
                  ? 'bg-[#DC2626] text-[#FAFAFA] font-semibold'
                  : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              All Records ({timeline.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onPlayClick();
              setShowAddForm((prev) => !prev);
            }}
            className="min-h-[40px] px-4 py-2 rounded-[2px] border border-[#24242C] hover:border-[#DC2626] bg-[#121216] hover:bg-[#19191F] text-xs font-mono text-[#FAFAFA] flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-[#DC2626]" />
            <span>Record Milestone</span>
          </button>
        </div>
      </div>

      {/* Add Personal Accomplishment Form */}
      {showAddForm && (
        <form
          onSubmit={handleSubmitAccomplishment}
          className="bg-[#121216] border border-[#383844] rounded-[2px] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base text-[#FAFAFA]">
                Record a Personal Milestone
              </h3>
              <p className="text-xs text-[#A1A1AA]">
                Add a real life win outside tracked tasks — preserved permanently in your timeline.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs font-mono text-[#71717A] hover:text-[#FAFAFA] cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={accTitle}
              onChange={(e) => setAccTitle(e.target.value)}
              placeholder="What did you build, finish, or overcome?"
              className="md:col-span-2 min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
            />
            <input
              type="date"
              value={accDate}
              onChange={(e) => setAccDate(e.target.value)}
              className="min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs font-mono text-[#FAFAFA] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <select
              value={accCategory}
              onChange={(e) => setAccCategory(e.target.value)}
              className="min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] focus:outline-none"
            >
              <option value="Personal">Personal</option>
              <option value="Study">Study &amp; Knowledge</option>
              <option value="Fitness">Physical Development</option>
              <option value="Goals">Goals &amp; Career</option>
              <option value="Faith">Spiritual</option>
              <option value="Discipline">Habits &amp; Discipline</option>
            </select>
            <input
              type="text"
              value={accNote}
              onChange={(e) => setAccNote(e.target.value)}
              placeholder="Why does this milestone matter to you? (Optional)"
              className="md:col-span-2 min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[40px] px-5 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold cursor-pointer transition-colors"
            >
              Save to Journey Map
            </button>
          </div>
        </form>
      )}

      {/* Quiet Search & Category Filter Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search your journey timeline..."
            className="w-full min-h-[40px] pl-9 pr-3 bg-[#121216] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {viewMode === 'map' && (
            <button
              type="button"
              onClick={() => {
                onPlayClick();
                setShowOnlyMajor((v) => !v);
              }}
              aria-pressed={showOnlyMajor}
              className={`min-h-[36px] px-3 py-1.5 rounded-[2px] border font-mono text-[11px] cursor-pointer transition-colors whitespace-nowrap ${
                showOnlyMajor
                  ? 'bg-[#19191F] border-[#DC2626] text-[#FAFAFA]'
                  : 'bg-[#0B0B0E] border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              Major Milestones Only
            </button>
          )}

          <div className="flex items-center gap-1 overflow-x-auto max-w-full">
            {availableCategories.slice(0, 6).map((cat) => (
              <button
                type="button"
                key={cat}
                onClick={() => {
                  onPlayClick();
                  setCategoryFilter(cat);
                }}
                className={`min-h-[36px] px-3 py-1.5 rounded-[2px] border font-mono text-[11px] cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === cat
                    ? 'bg-[#19191F] border-[#DC2626] text-[#FAFAFA]'
                    : 'bg-[#0B0B0E] border-[#24242C] text-[#71717A] hover:text-[#FAFAFA]'
                }`}
              >
                {cat === 'all' ? 'All' : cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* =========================================================
          VIEW 1: THE VISUAL JOURNEY MAP (Chronological Vertical Chronicle)
          ========================================================= */}
      {viewMode === 'map' ? (
        <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-8">
          {/* Quiet Timeline Legend (No Pills) */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pb-6 mb-6 border-b border-[#24242C] text-[11px] font-mono text-[#71717A]">
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rotate-45 bg-[#DC2626] inline-block" aria-hidden="true" />
              <span className="text-[#A1A1AA]">Major Milestone</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#71717A] inline-block" aria-hidden="true" />
              <span>Progress Event</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 rounded-full border-2 border-[#FAFAFA] bg-[#DC2626] inline-block" aria-hidden="true" />
              <span className="text-[#FAFAFA]">Current Position</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full border border-dashed border-[#71717A] inline-block" aria-hidden="true" />
              <span>Future Horizon</span>
            </span>
          </div>

          <ol className="relative space-y-0" aria-label="Chronological journey milestones">
            {filteredMapNodes.map((node, index) => {
              const isLast = index === filteredMapNodes.length - 1;
              const nextNode = filteredMapNodes[index + 1];
              const connectorIsFuture =
                node.kind === 'present' ||
                node.kind === 'future_horizon' ||
                nextNode?.kind === 'future_horizon';

              const isMajor = node.kind === 'major_milestone';
              const isPresent = node.kind === 'present';
              const isOrigin = node.kind === 'origin';
              const isFuture = node.kind === 'future_horizon';

              return (
                <li
                  key={node.id}
                  data-node-kind={node.kind}
                  className="relative pl-8 sm:pl-12 pb-8 last:pb-0"
                >
                  {/* Vertical Connector Line */}
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className={`absolute left-[11px] sm:left-[15px] top-5 bottom-0 w-px ${
                        connectorIsFuture
                          ? 'border-l border-dashed border-[#383844]'
                          : 'bg-[#24242C]'
                      }`}
                    />
                  )}

                  {/* Timeline Node Marker */}
                  <span
                    aria-hidden="true"
                    className="absolute left-0 sm:left-1 top-1.5 w-6 h-6 flex items-center justify-center"
                  >
                    {isOrigin && (
                      <span className="w-3.5 h-3.5 rounded-full border-2 border-[#FAFAFA] bg-[#0B0B0E]" />
                    )}
                    {isMajor && (
                      <span className="w-3.5 h-3.5 rotate-45 bg-[#DC2626] border border-[#FAFAFA]" />
                    )}
                    {node.kind === 'progress_event' && (
                      <span className="w-2.5 h-2.5 rounded-full bg-[#383844] border border-[#71717A]" />
                    )}
                    {isPresent && (
                      <span className="w-4 h-4 rounded-full border-2 border-[#FAFAFA] bg-[#DC2626]" />
                    )}
                    {isFuture && (
                      <span className="w-3 h-3 rounded-full border border-dashed border-[#71717A] bg-[#08080A]" />
                    )}
                  </span>

                  {/* Node Content */}
                  <div
                    className={`rounded-[2px] transition-colors ${
                      isPresent
                        ? 'bg-[#0B0B0E] border border-[#383844] p-4 sm:p-5'
                        : isMajor
                          ? 'bg-[#0B0B0E] border border-[#24242C] p-4 sm:p-5'
                          : isFuture
                            ? 'border border-dashed border-[#24242C] bg-[#08080A] p-4 opacity-85'
                            : 'py-1'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0 max-w-2xl">
                        {/* Unboxed Metadata Line */}
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] tabular-nums">
                          <span
                            className={
                              isPresent || isMajor
                                ? 'text-[#DC2626] font-semibold'
                                : isOrigin
                                  ? 'text-[#FAFAFA] font-semibold'
                                  : 'text-[#71717A]'
                            }
                          >
                            {node.dateLabel}
                          </span>
                          <span className="text-[#383844]" aria-hidden="true">·</span>
                          <span className="text-[#A1A1AA]">{node.category}</span>
                          <span className="text-[#383844]" aria-hidden="true">·</span>
                          <span className="text-[#71717A]">{node.recordLabel}</span>
                        </div>

                        {/* Node Title */}
                        <h3
                          className={`tracking-tight leading-snug ${
                            isPresent
                              ? 'font-display text-lg text-[#FAFAFA]'
                              : isMajor || isOrigin
                                ? 'font-display text-base text-[#FAFAFA]'
                                : isFuture
                                  ? 'text-sm font-medium text-[#A1A1AA]'
                                  : 'text-sm font-semibold text-[#FAFAFA]'
                          }`}
                        >
                          {node.title}
                        </h3>

                        {/* Node Narrative Description */}
                        <p
                          className={`text-xs leading-relaxed ${
                            isFuture ? 'text-[#71717A]' : 'text-[#A1A1AA]'
                          }`}
                        >
                          {node.description}
                        </p>

                        {node.progressHint && (
                          <div className="pt-1 font-mono text-[11px] text-[#71717A] tabular-nums">
                            Current progress: {node.progressHint}
                          </div>
                        )}
                      </div>

                      {/* Highlight & Delete Actions for Real Historical Entries */}
                      {(node.timelineHighlightId || node.customAccomplishmentId) && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {node.timelineHighlightId && (
                            <button
                              type="button"
                              onClick={() =>
                                onToggleHighlight(
                                  node.timelineHighlightId!,
                                  node.customAccomplishmentId
                                )
                              }
                              aria-pressed={Boolean(node.highlighted)}
                              className={`min-h-[34px] px-2.5 py-1 rounded-[2px] border font-mono text-[11px] flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                                node.highlighted
                                  ? 'bg-[#121216] border-[#DC2626] text-[#DC2626]'
                                  : 'bg-[#121216] border-[#24242C] text-[#71717A] hover:text-[#FAFAFA]'
                              }`}
                            >
                              <Star
                                className={`w-3 h-3 ${node.highlighted ? 'fill-[#DC2626]' : ''}`}
                              />
                              <span>{node.highlighted ? 'Highlighted' : 'Highlight'}</span>
                            </button>
                          )}

                          {node.customAccomplishmentId && (
                            <button
                              type="button"
                              onClick={() =>
                                onDeleteAccomplishment(node.customAccomplishmentId!)
                              }
                              aria-label={`Remove ${node.title}`}
                              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-[2px] border border-[#24242C] bg-[#121216] text-[#71717A] hover:text-[#DC2626] cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Calm guidance when a brand-new user has 0 historical events between Origin and Today */}
          {historicalCount === 0 && (
            <div className="mt-6 pt-6 border-t border-[#24242C] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Compass className="w-4 h-4 text-[#DC2626] mt-0.5 shrink-0" />
                <p className="text-xs text-[#A1A1AA] leading-relaxed max-w-xl">
                  Your map is ready for its first chapter. As you complete commitments, unlock achievements, log real sessions, or preserve personal milestones, they will anchor onto this timeline automatically with their real dates.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="min-h-[38px] px-4 py-1.5 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                Add First Milestone
              </button>
            </div>
          )}
        </div>
      ) : (
        /* =========================================================
           VIEW 2: ALL RECORDS ARCHIVE (Preserves full searchable accomplishments list)
           ========================================================= */
        filteredRecords.length === 0 ? (
          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-8 text-center space-y-3">
            <p className="text-sm text-[#FAFAFA] font-medium">
              Your accomplishments chronicle starts with your first recorded step.
            </p>
            <p className="text-xs text-[#A1A1AA] max-w-md mx-auto leading-relaxed">
              As you complete goals, unlock achievements, log study or training, or record personal milestones, every genuine record appears here chronologically.
            </p>
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="min-h-[40px] px-4 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold cursor-pointer"
            >
              Record Your First Milestone
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#24242C] border border-[#24242C] bg-[#121216] rounded-[2px]">
            {filteredRecords.map((item) => (
              <div
                key={item.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="font-mono text-[11px] text-[#71717A] flex flex-wrap items-center gap-2 tabular-nums">
                    <span className="text-[#FAFAFA]">{item.date || 'Recorded'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#A1A1AA]">{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className={item.source === 'personal' ? 'text-[#DC2626]' : 'text-[#71717A]'}>
                      {item.sourceLabel}
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-[#FAFAFA] leading-snug">
                    {item.title}
                  </h4>
                  <p className="text-xs text-[#A1A1AA] leading-relaxed">{item.detail}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleHighlight(item.id, item.customId)}
                    className={`min-h-[36px] px-2.5 py-1.5 rounded-[2px] border font-mono text-[11px] flex items-center gap-1.5 cursor-pointer transition-colors ${
                      item.highlighted
                        ? 'bg-[#0B0B0E] border-[#DC2626] text-[#DC2626]'
                        : 'bg-[#0B0B0E] border-[#24242C] text-[#71717A] hover:text-[#FAFAFA]'
                    }`}
                  >
                    <Star className={`w-3 h-3 ${item.highlighted ? 'fill-[#DC2626]' : ''}`} />
                    <span>{item.highlighted ? 'Highlighted' : 'Highlight'}</span>
                  </button>

                  {item.customId && (
                    <button
                      type="button"
                      onClick={() => onDeleteAccomplishment(item.customId!)}
                      aria-label={`Remove ${item.title}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[2px] border border-[#24242C] bg-[#0B0B0E] text-[#71717A] hover:text-[#DC2626] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </section>
  );
};
