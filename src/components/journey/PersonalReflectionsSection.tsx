import React, { useMemo, useState } from 'react';
import { DailyReflection } from '../../types';
import { REFLECTION_PROMPTS, ReflectionPromptOption } from '../../data/livingJourneyData';
import { formatFullHumanDate } from '../../data/overviewJourneyData';
import {
  BookOpen,
  Check,
  Edit3,
  Lock,
  Plus,
  Search,
  Trash2
} from 'lucide-react';

interface PersonalReflectionsSectionProps {
  reflections: DailyReflection[];
  todayStr: string;
  onSaveReflection: (reflection: DailyReflection) => void;
  onDeleteReflection: (id: string) => void;
  onPlayClick: () => void;
}

export const PersonalReflectionsSection: React.FC<PersonalReflectionsSectionProps> = ({
  reflections,
  todayStr,
  onSaveReflection,
  onDeleteReflection,
  onPlayClick
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showComposer, setShowComposer] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Reflection draft state
  const [date, setDate] = useState(todayStr);
  const [title, setTitle] = useState('');
  const [promptUsed, setPromptUsed] = useState<string | undefined>(undefined);
  const [proudOf, setProudOf] = useState('');
  const [learned, setLearned] = useState('');
  const [whatWasDifficult, setWhatWasDifficult] = useState('');
  const [whyStarted, setWhyStarted] = useState('');
  const [wantToRemember, setWantToRemember] = useState('');
  const [wantToImprove, setWantToImprove] = useState('');
  const [gratefulFor, setGratefulFor] = useState('');

  const sortedReflections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...reflections]
      .sort((a, b) => b.date.localeCompare(a.date) || b.savedAt.localeCompare(a.savedAt))
      .filter((r) => {
        if (!q) return true;
        const haystack = [
          r.title,
          r.promptUsed,
          r.proudOf,
          r.learned,
          r.whatWasDifficult,
          r.whyStarted,
          r.wantToRemember,
          r.wantToImprove,
          r.gratefulFor,
          r.tomorrowIntention
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
  }, [reflections, searchQuery]);

  const resetForm = () => {
    setEditingId(null);
    setDate(todayStr);
    setTitle('');
    setPromptUsed(undefined);
    setProudOf('');
    setLearned('');
    setWhatWasDifficult('');
    setWhyStarted('');
    setWantToRemember('');
    setWantToImprove('');
    setGratefulFor('');
    setShowComposer(false);
  };

  const handleSelectPrompt = (prompt: ReflectionPromptOption) => {
    onPlayClick();
    setEditingId(null);
    setDate(todayStr);
    setTitle(prompt.shortTag);
    setPromptUsed(prompt.question);
    setShowComposer(true);
  };

  const handleOpenEdit = (ref: DailyReflection) => {
    onPlayClick();
    setEditingId(ref.id);
    setDate(ref.date);
    setTitle(ref.title || '');
    setPromptUsed(ref.promptUsed);
    setProudOf(ref.proudOf || '');
    setLearned(ref.learned || '');
    setWhatWasDifficult(ref.whatWasDifficult || '');
    setWhyStarted(ref.whyStarted || '');
    setWantToRemember(ref.wantToRemember || '');
    setWantToImprove(ref.wantToImprove || ref.tomorrowIntention || '');
    setGratefulFor(ref.gratefulFor || '');
    setShowComposer(true);
  };

  const hasContent = Boolean(
    proudOf.trim() ||
      learned.trim() ||
      whatWasDifficult.trim() ||
      whyStarted.trim() ||
      wantToRemember.trim() ||
      wantToImprove.trim() ||
      gratefulFor.trim()
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasContent) return;

    const nowIso = new Date().toISOString();
    const existing = editingId ? reflections.find((r) => r.id === editingId) : undefined;

    const record: DailyReflection = {
      id: existing?.id || `ref_${date}_${Date.now()}`,
      date: date || todayStr,
      title: title.trim() || undefined,
      promptUsed: promptUsed || undefined,
      proudOf: proudOf.trim() || undefined,
      learned: learned.trim() || undefined,
      whatWasDifficult: whatWasDifficult.trim() || undefined,
      whyStarted: whyStarted.trim() || undefined,
      wantToRemember: wantToRemember.trim() || undefined,
      wantToImprove: wantToImprove.trim() || undefined,
      tomorrowIntention: wantToImprove.trim() || undefined,
      gratefulFor: gratefulFor.trim() || undefined,
      savedAt: existing?.savedAt || nowIso,
      updatedAt: nowIso
    };

    onSaveReflection(record);
    resetForm();
  };

  return (
    <section
      id="journey-reflections"
      aria-label="Personal Reflections"
      className="space-y-8 animate-journey-enter"
    >
      {/* Editorial Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#24242C]">
        <div className="space-y-1.5 max-w-2xl">
          <span className="font-mono text-[11px] text-[#71717A] flex items-center gap-1.5 tabular-nums">
            <Lock className="w-3 h-3 text-[#DC2626]" />
            <span>Private to Your Account · {reflections.length} saved</span>
          </span>
          <h2 className="font-display text-xl sm:text-2xl text-[#FAFAFA] tracking-tight">
            Personal Reflections
          </h2>
          <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
            A quiet space to think honestly about your journey. Write only when something feels worth capturing — never out of guilt or obligation.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            onPlayClick();
            if (showComposer && !editingId) {
              resetForm();
            } else {
              resetForm();
              setShowComposer(true);
            }
          }}
          className="min-h-[42px] px-4 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Reflection</span>
        </button>
      </div>

      {/* Optional Reflection Prompts Shelf */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] text-[#71717A]">
            Optional Reflection Prompts — click any question to begin
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {REFLECTION_PROMPTS.map((prompt) => {
            const isSelected = showComposer && promptUsed === prompt.question;
            return (
              <button
                key={prompt.id}
                type="button"
                onClick={() => handleSelectPrompt(prompt)}
                className={`text-left p-4 rounded-[2px] border transition-colors cursor-pointer space-y-2 ${
                  isSelected
                    ? 'bg-[#19191F] border-[#DC2626]'
                    : 'bg-[#121216] border-[#24242C] hover:border-[#383844] hover:bg-[#19191F]'
                }`}
              >
                <span className="font-mono text-[10px] text-[#DC2626] font-semibold block">
                  {prompt.shortTag}
                </span>
                <p className="text-xs sm:text-sm text-[#FAFAFA] leading-snug">
                  &ldquo;{prompt.question}&rdquo;
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Structured Optional Reflection Composer */}
      {showComposer && (
        <form
          onSubmit={handleSubmit}
          aria-label="Personal reflection editor"
          className="bg-[#121216] border border-[#383844] rounded-[2px] p-5 sm:p-7 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#24242C]">
            <div className="space-y-1">
              <div className="font-mono text-[11px] text-[#DC2626] font-semibold flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                <span>{editingId ? 'Edit Private Reflection' : 'Record a Private Reflection'}</span>
              </div>
              {promptUsed && (
                <p className="text-sm text-[#FAFAFA] font-medium pt-0.5">
                  Prompt: &ldquo;{promptUsed}&rdquo;
                </p>
              )}
              <p className="text-xs text-[#A1A1AA]">
                Fill in whichever fields speak to you today — leave the rest blank.
              </p>
            </div>

            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-mono text-[#71717A] hover:text-[#FAFAFA] cursor-pointer self-start"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Optional title (e.g., Quiet turning point, End of exam week)"
              className="md:col-span-2 min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
            />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs font-mono text-[#FAFAFA] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#FAFAFA]">
                What I am proud of
              </label>
              <textarea
                rows={3}
                value={proudOf}
                onChange={(e) => setProudOf(e.target.value)}
                placeholder="A promise kept, restraint shown, or steady effort..."
                className="w-full bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#FAFAFA]">
                What I learned
              </label>
              <textarea
                rows={3}
                value={learned}
                onChange={(e) => setLearned(e.target.value)}
                placeholder="An insight about your habits, work, or yourself..."
                className="w-full bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#FAFAFA]">
                What challenged me
              </label>
              <textarea
                rows={3}
                value={whatWasDifficult}
                onChange={(e) => setWhatWasDifficult(e.target.value)}
                placeholder="What felt heavy, uncertain, or hard to push through..."
                className="w-full bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#FAFAFA]">
                Why I started
              </label>
              <textarea
                rows={3}
                value={whyStarted}
                onChange={(e) => setWhyStarted(e.target.value)}
                placeholder="The deeper reason this path matters to you..."
                className="w-full bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#FAFAFA]">
                What I want to remember
              </label>
              <textarea
                rows={2}
                value={wantToRemember}
                onChange={(e) => setWantToRemember(e.target.value)}
                placeholder="A truth or feeling to revisit months from now..."
                className="w-full bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#FAFAFA]">
                What I want to improve
              </label>
              <textarea
                rows={2}
                value={wantToImprove}
                onChange={(e) => setWantToImprove(e.target.value)}
                placeholder="One honest adjustment for the days ahead..."
                className="w-full bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none resize-y"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#A1A1AA]">
              Grateful for (optional)
            </label>
            <input
              type="text"
              value={gratefulFor}
              onChange={(e) => setGratefulFor(e.target.value)}
              placeholder="A person, health, or quiet blessing..."
              className="w-full min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
            />
          </div>

          <div className="pt-3 border-t border-[#24242C] flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] font-mono text-[#71717A] inline-flex items-center gap-1.5">
              <Lock className="w-3 h-3" />
              <span>Stored privately for your account only</span>
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[40px] px-4 py-2 text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!hasContent}
                className="min-h-[40px] px-5 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-40 text-[#FAFAFA] text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{editingId ? 'Save Changes' : 'Save Reflection'}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Search & Revisit Reflections Archive */}
      {reflections.length > 0 && (
        <div className="relative max-w-sm">
          <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search your reflections..."
            className="w-full min-h-[40px] pl-9 pr-3 bg-[#121216] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
          />
        </div>
      )}

      {sortedReflections.length === 0 ? (
        <div className="bg-[#121216] border border-dashed border-[#24242C] rounded-[2px] p-8 text-center space-y-3">
          <p className="text-sm text-[#FAFAFA] font-medium">
            {reflections.length === 0
              ? 'No reflections recorded yet — start whenever you feel ready.'
              : 'No saved reflections match your search.'}
          </p>
          <p className="text-xs text-[#A1A1AA] max-w-lg mx-auto leading-relaxed">
            Even a single sentence about what challenged you or what you learned becomes deeply meaningful when you read it back months from now.
          </p>
          {reflections.length === 0 && (
            <button
              type="button"
              onClick={() => {
                onPlayClick();
                setShowComposer(true);
              }}
              className="min-h-[40px] px-4 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold cursor-pointer"
            >
              Write Your First Reflection
            </button>
          )}
        </div>
      ) : (
        <div className="bg-[#121216] border border-[#24242C] rounded-[2px] divide-y divide-[#24242C]">
          {sortedReflections.map((ref) => {
            const improveText = ref.wantToImprove || ref.tomorrowIntention;
            return (
              <article key={ref.id} className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="font-mono text-[11px] text-[#71717A] flex flex-wrap items-center gap-2 tabular-nums">
                      <span className="text-[#FAFAFA] font-semibold">
                        {formatFullHumanDate(ref.date)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Private Reflection</span>
                      {ref.updatedAt && ref.updatedAt !== ref.savedAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Edited</span>
                        </>
                      )}
                    </div>
                    {ref.title && (
                      <h3 className="font-display text-base sm:text-lg text-[#FAFAFA] tracking-tight">
                        {ref.title}
                      </h3>
                    )}
                    {ref.promptUsed && (
                      <p className="text-xs text-[#71717A] italic">
                        &ldquo;{ref.promptUsed}&rdquo;
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(ref)}
                      aria-label={`Edit reflection from ${ref.date}`}
                      className="min-h-[36px] px-2.5 py-1.5 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReflection(ref.id)}
                      aria-label={`Delete reflection from ${ref.date}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[2px] border border-[#24242C] bg-[#0B0B0E] text-[#71717A] hover:text-[#DC2626] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 text-xs sm:text-sm max-w-4xl">
                  {ref.proudOf && (
                    <div className="space-y-1">
                      <span className="font-mono text-[10px] text-[#DC2626] font-semibold block">
                        Proud Of
                      </span>
                      <p className="text-[#FAFAFA] leading-relaxed whitespace-pre-wrap">
                        {ref.proudOf}
                      </p>
                    </div>
                  )}

                  {ref.learned && (
                    <div className="space-y-1">
                      <span className="font-mono text-[10px] text-[#71717A] block">
                        What I Learned
                      </span>
                      <p className="text-[#D4D4D8] leading-relaxed whitespace-pre-wrap">
                        {ref.learned}
                      </p>
                    </div>
                  )}

                  {ref.whatWasDifficult && (
                    <div className="space-y-1">
                      <span className="font-mono text-[10px] text-[#71717A] block">
                        What Challenged Me
                      </span>
                      <p className="text-[#A1A1AA] leading-relaxed whitespace-pre-wrap">
                        {ref.whatWasDifficult}
                      </p>
                    </div>
                  )}

                  {ref.whyStarted && (
                    <div className="space-y-1">
                      <span className="font-mono text-[10px] text-[#71717A] block">
                        Why I Started
                      </span>
                      <p className="text-[#D4D4D8] leading-relaxed whitespace-pre-wrap">
                        {ref.whyStarted}
                      </p>
                    </div>
                  )}

                  {ref.wantToRemember && (
                    <div className="space-y-1">
                      <span className="font-mono text-[10px] text-[#71717A] block">
                        Want to Remember
                      </span>
                      <p className="text-[#FAFAFA] leading-relaxed whitespace-pre-wrap">
                        {ref.wantToRemember}
                      </p>
                    </div>
                  )}

                  {ref.gratefulFor && (
                    <div className="space-y-1">
                      <span className="font-mono text-[10px] text-[#71717A] block">
                        Grateful For
                      </span>
                      <p className="text-[#D4D4D8] leading-relaxed whitespace-pre-wrap">
                        {ref.gratefulFor}
                      </p>
                    </div>
                  )}
                </div>

                {improveText && (
                  <div className="pt-3 border-t border-[#24242C] text-xs sm:text-sm text-[#A1A1AA]">
                    <span className="font-mono text-[10px] text-[#DC2626] font-semibold mr-2">
                      Carrying Forward:
                    </span>
                    <span className="text-[#FAFAFA]">{improveText}</span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
