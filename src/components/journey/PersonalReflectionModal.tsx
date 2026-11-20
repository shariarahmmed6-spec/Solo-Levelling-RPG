import React, { useEffect, useState } from 'react';
import { DailyReflection } from '../../types';
import { BookOpen, Check, Lock, X } from 'lucide-react';

interface PersonalReflectionModalProps {
  date: string;
  existingReflection?: DailyReflection;
  onSave: (reflection: DailyReflection) => void;
  onSkip: () => void;
  onClose: () => void;
}

export const PersonalReflectionModal: React.FC<PersonalReflectionModalProps> = ({
  date,
  existingReflection,
  onSave,
  onSkip,
  onClose
}) => {
  const [gratefulFor, setGratefulFor] = useState(existingReflection?.gratefulFor || '');
  const [proudOf, setProudOf] = useState(existingReflection?.proudOf || '');
  const [learned, setLearned] = useState(existingReflection?.learned || '');
  const [whatWasDifficult, setWhatWasDifficult] = useState(existingReflection?.whatWasDifficult || '');
  const [tomorrowIntention, setTomorrowIntention] = useState(existingReflection?.tomorrowIntention || '');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const hasContent = Boolean(
    gratefulFor.trim() ||
      proudOf.trim() ||
      learned.trim() ||
      whatWasDifficult.trim() ||
      tomorrowIntention.trim()
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasContent) return;
    onSave({
      id: existingReflection?.id || `ref_${date}_${Date.now()}`,
      date,
      gratefulFor: gratefulFor.trim() || undefined,
      proudOf: proudOf.trim() || undefined,
      learned: learned.trim() || undefined,
      whatWasDifficult: whatWasDifficult.trim() || undefined,
      tomorrowIntention: tomorrowIntention.trim() || undefined,
      savedAt: new Date().toISOString()
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reflection-modal-title"
    >
      <div className="w-full max-w-2xl bg-[#0B0B0E] border border-[#24242C] rounded-[2px] overflow-hidden my-auto">
        <div className="h-[2px] w-full bg-[#DC2626]" />

        {/* Header */}
        <div className="px-5 py-4 bg-[#121216] border-b border-[#24242C] flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="font-mono text-[11px] text-[#71717A] flex items-center gap-2">
              <BookOpen className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>Optional Reflection</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{date}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#A1A1AA]">
                <Lock className="w-3 h-3" />
                Private
              </span>
            </div>
            <h2
              id="reflection-modal-title"
              className="font-display text-lg text-[#FAFAFA] tracking-tight"
            >
              Pause and Notice Today
            </h2>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Answer whichever prompt feels useful right now, or skip without any penalty. Everything written here stays private to your account.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close reflection"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-[2px] border border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#FAFAFA]">
              What am I grateful for today?
            </label>
            <textarea
              rows={2}
              value={gratefulFor}
              onChange={(e) => setGratefulFor(e.target.value)}
              placeholder="A person, a quiet moment, health, or something small that went right..."
              className="w-full bg-[#121216] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none resize-y"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#FAFAFA]">
              What did I do today that I am proud of?
            </label>
            <textarea
              rows={2}
              value={proudOf}
              onChange={(e) => setProudOf(e.target.value)}
              placeholder="Even a small promise kept or a hard hour you stayed steady through..."
              className="w-full bg-[#121216] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#FAFAFA]">
                What did I learn?
              </label>
              <textarea
                rows={2}
                value={learned}
                onChange={(e) => setLearned(e.target.value)}
                placeholder="An insight, skill, or lesson from today..."
                className="w-full bg-[#121216] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#FAFAFA]">
                What was difficult?
              </label>
              <textarea
                rows={2}
                value={whatWasDifficult}
                onChange={(e) => setWhatWasDifficult(e.target.value)}
                placeholder="Honest space for what felt heavy or draining..."
                className="w-full bg-[#121216] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none resize-y"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#FAFAFA]">
              What do I want to carry into tomorrow?
            </label>
            <input
              type="text"
              value={tomorrowIntention}
              onChange={(e) => setTomorrowIntention(e.target.value)}
              placeholder="One gentle intention or focus for tomorrow..."
              className="w-full min-h-[42px] bg-[#121216] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
            />
          </div>

          {/* Actions */}
          <div className="pt-3 border-t border-[#24242C] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={onSkip}
              className="min-h-[42px] px-4 py-2 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] hover:bg-[#19191F] text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer transition-colors"
            >
              Skip for Today (No Penalty)
            </button>

            <button
              type="submit"
              disabled={!hasContent}
              className="min-h-[42px] px-5 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-40 text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Save Private Reflection</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
