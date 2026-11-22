import React, { useEffect, useState } from 'react';
import { Check, RotateCcw, ShieldAlert, X } from 'lucide-react';
import { Quest } from '../types';
import { QUEST_UNDO_WINDOW_MS, QuestCompletionReceipt } from '../utils/state';

function formatCleanMissionTitle(raw: string): string {
  const withoutEmoji = raw.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '').trim() || raw;
  const bannerMatch = withoutEmoji.match(/^=+\s*(.+?)\s*=+\s*(.+)$/);
  const candidate = bannerMatch ? bannerMatch[1].trim() : withoutEmoji;
  const colonIdx = candidate.indexOf(':');
  const title = colonIdx > 2 && colonIdx < 56 ? candidate.slice(0, colonIdx).trim() : candidate;
  const lettersOnly = title.replace(/[^A-Za-z]/g, '');
  if (lettersOnly.length > 3 && lettersOnly === lettersOnly.toUpperCase()) {
    const acronyms = new Set(['HSC', 'GPA', 'CTR', 'SEO', 'AI', 'HIIT', 'XP', 'PBUH']);
    const minorWords = new Set(['of', 'and', 'on', 'in', 'to', 'for', 'the', 'a', 'an', 'with', 'at', 'by', 'or']);
    return title
      .toLowerCase()
      .split(/\s+/)
      .map((word, idx) => {
        const upper = word.toUpperCase().replace(/[^A-Z]/g, '');
        if (acronyms.has(upper)) return word.toUpperCase();
        if (idx > 0 && minorWords.has(word)) return word;
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(' ');
  }
  return title;
}

interface QuestCompletionConfirmModalProps {
  quest: Quest | null;
  isSubmitting?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const QuestCompletionConfirmModal: React.FC<QuestCompletionConfirmModalProps> = ({
  quest,
  isSubmitting = false,
  onCancel,
  onConfirm
}) => {
  useEffect(() => {
    if (!quest) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [quest, isSubmitting, onCancel]);

  if (!quest) return null;

  const displayTitle = formatCleanMissionTitle(quest.text);

  return (
    <div
      id="quest-completion-confirm-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quest-confirm-title"
      aria-describedby="quest-confirm-description"
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 animate-fadeIn"
      onClick={() => {
        if (!isSubmitting) onCancel();
      }}
    >
      <div
        id="quest-completion-confirm-dialog"
        className="relative w-full max-w-sm bg-[#121216] border border-[#383844] rounded-[2px] p-5 space-y-4 shadow-[0_20px_48px_rgba(0,0,0,0.92)] animate-scaleUp overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-[2px] w-full bg-[#DC2626] absolute top-0 left-0" />

        <div className="flex items-start justify-between gap-3 pt-0.5">
          <div className="space-y-1.5 min-w-0">
            <h2
              id="quest-confirm-title"
              className="font-display text-sm sm:text-base text-[#FAFAFA] tracking-wide uppercase"
            >
              MARK MISSION AS COMPLETED?
            </h2>
            <p id="quest-confirm-description" className="text-xs text-[#A1A1AA] leading-relaxed">
              Have you actually completed this commitment in real life?
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="w-8 h-8 -mt-1 -mr-1 flex items-center justify-center rounded-[2px] text-[#71717A] hover:text-[#FAFAFA] hover:bg-[#19191F] transition-colors cursor-pointer shrink-0 disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Selected Mission Context */}
        <div className="px-3 py-2.5 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] space-y-1">
          <p className="text-xs font-semibold text-[#FAFAFA] leading-snug line-clamp-2">
            {displayTitle}
          </p>
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums text-[#71717A]">
            <span className="uppercase tracking-wider">{quest.category}</span>
            <span className="whitespace-nowrap">
              <span className="text-[#DC2626] font-semibold">+{quest.xpReward} XP</span>
              <span className="mx-1 text-[#383844]">/</span>
              <span className="text-[#FAFAFA] font-semibold">+{quest.coinReward} CR</span>
            </span>
          </div>
        </div>

        {/* Explicit Two-Step Decision Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          <button
            id="quest-confirm-cancel-btn"
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="min-h-[44px] px-3.5 py-2.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#383844] text-[#D4D4D8] hover:text-[#FAFAFA] font-mono text-[11px] font-semibold uppercase tracking-wider rounded-[2px] transition-colors cursor-pointer disabled:opacity-40"
          >
            CANCEL
          </button>
          <button
            id="quest-confirm-submit-btn"
            type="button"
            data-important-action="true"
            disabled={isSubmitting}
            onClick={onConfirm}
            className="min-h-[44px] px-3.5 py-2.5 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] font-mono text-[11px] font-semibold uppercase tracking-wider rounded-[2px] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'RECORDING...' : 'YES, COMPLETE MISSION'}
          </button>
        </div>
      </div>
    </div>
  );
};

export interface QuestCompletionFeedback {
  type: 'reverted' | 'error';
  title: string;
  message: string;
}

interface QuestCompletionUndoToastProps {
  receipt: QuestCompletionReceipt | null;
  feedback: QuestCompletionFeedback | null;
  isUndoing?: boolean;
  onUndo: () => void;
  onDismiss: () => void;
}

export const QuestCompletionUndoToast: React.FC<QuestCompletionUndoToastProps> = ({
  receipt,
  feedback,
  isUndoing = false,
  onUndo,
  onDismiss
}) => {
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    receipt ? Math.max(0, receipt.expiresAt - Date.now()) : 0
  );

  useEffect(() => {
    if (!receipt) {
      setRemainingMs(0);
      return;
    }

    const update = () => {
      setRemainingMs(Math.max(0, receipt.expiresAt - Date.now()));
    };
    update();

    const interval = window.setInterval(update, 100);
    return () => window.clearInterval(interval);
  }, [receipt]);

  if (!receipt && !feedback) return null;

  if (feedback && !receipt) {
    const isError = feedback.type === 'error';
    return (
      <div
        id="quest-completion-feedback-toast"
        role="status"
        aria-live="polite"
        className="fixed bottom-[calc(var(--mobile-nav-height,3.5rem)+env(safe-area-inset-bottom,0px)+0.75rem)] md:bottom-6 left-4 right-4 md:left-auto md:right-6 md:w-96 z-40 bg-[#121216] border border-[#383844] rounded-[2px] p-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.9)] animate-scaleUp"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className={`w-7 h-7 rounded-[2px] border flex items-center justify-center shrink-0 ${
                isError
                  ? 'bg-[#450A0A]/40 border-[#DC2626] text-[#EF4444]'
                  : 'bg-[#08080A] border-[#383844] text-[#FAFAFA]'
              }`}
            >
              {isError ? <ShieldAlert className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="font-display text-xs text-[#FAFAFA] tracking-wide uppercase">
                {feedback.title}
              </div>
              <p className="text-[11px] text-[#A1A1AA] leading-snug">{feedback.message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss message"
            className="p-1 text-[#71717A] hover:text-[#FAFAFA] cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (!receipt) return null;

  const totalWindow = Math.max(1, receipt.expiresAt - receipt.completedAt || QUEST_UNDO_WINDOW_MS);
  const progressPct = Math.max(0, Math.min(100, (remainingMs / totalWindow) * 100));
  const secondsLeft = Math.max(1, Math.ceil(remainingMs / 1000));
  const displayTitle = formatCleanMissionTitle(receipt.questTitle);

  return (
    <div
      id="quest-completion-undo-toast"
      role="status"
      aria-live="polite"
      className="fixed bottom-[calc(var(--mobile-nav-height,3.5rem)+env(safe-area-inset-bottom,0px)+0.75rem)] md:bottom-6 left-4 right-4 md:left-auto md:right-6 md:w-96 z-40 bg-[#121216] border border-[#383844] rounded-[2px] shadow-[0_12px_32px_rgba(0,0,0,0.92)] overflow-hidden animate-scaleUp"
    >
      <div className="p-3.5 flex items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-[2px] bg-[#DC2626]/15 border border-[#DC2626] text-[#DC2626] flex items-center justify-center shrink-0 mt-0.5">
            <Check className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="font-display text-xs text-[#FAFAFA] tracking-wide uppercase">
                MISSION COMPLETED
              </span>
              <span className="text-[10px] font-mono text-[#71717A] tabular-nums">
                {secondsLeft}s
              </span>
            </div>
            <p className="text-[11px] text-[#A1A1AA] truncate">{displayTitle}</p>
            <div className="text-[10px] font-mono tabular-nums">
              <span className="text-[#DC2626] font-semibold">+{receipt.xpAwarded} XP</span>
              <span className="mx-1 text-[#383844]">/</span>
              <span className="text-[#FAFAFA] font-semibold">+{receipt.coinsAwarded} CR</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            id="quest-completion-undo-btn"
            type="button"
            disabled={isUndoing}
            onClick={onUndo}
            className="min-h-[38px] px-3 py-1.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#383844] hover:border-[#DC2626] text-[#FAFAFA] font-mono text-[11px] font-semibold uppercase tracking-wider rounded-[2px] flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-3 h-3 text-[#DC2626]" />
            <span>{isUndoing ? '...' : 'UNDO'}</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss completion notice"
            className="w-8 h-8 flex items-center justify-center text-[#71717A] hover:text-[#FAFAFA] cursor-pointer rounded-[2px]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Subtle 10s Undo Countdown Bar */}
      <div className="h-[2px] w-full bg-[#08080A]">
        <div
          className="h-full bg-[#DC2626] transition-[width] duration-100 ease-linear"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </div>
  );
};
