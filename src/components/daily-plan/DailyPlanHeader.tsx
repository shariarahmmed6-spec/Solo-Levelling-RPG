import React from 'react';
import { DayContextMode } from '../../types';
import { DAY_CONTEXT_META } from '../../data/journeyData';
import { DailyPlanProgress, formatTodayPlanDate } from '../../data/dailyPlanData';
import { Calendar, Target } from 'lucide-react';

export interface DailyPlanHeaderProps {
  todayStr: string;
  progress: DailyPlanProgress;
  paceMode: DayContextMode;
  onChangePaceMode?: (mode: DayContextMode) => void;
  onOpenManageGoals?: () => void;
}

const DAILY_PACE_OPTIONS: { mode: DayContextMode; label: string; shortLabel: string }[] = [
  { mode: 'active', label: 'Focused', shortLabel: 'Focus' },
  { mode: 'difficult', label: 'Difficult Day', shortLabel: 'Difficult' },
  { mode: 'rest', label: 'Rest Day', shortLabel: 'Rest' },
  { mode: 'paused_goals', label: 'Paused', shortLabel: 'Paused' }
];

export const DailyPlanHeader: React.FC<DailyPlanHeaderProps> = ({
  todayStr,
  progress,
  paceMode,
  onChangePaceMode,
  onOpenManageGoals
}) => {
  const { fullLabel } = formatTodayPlanDate(todayStr);

  return (
    <header
      id="daily-plan-header"
      className="bg-[#121216] border border-[#24242C] rounded-[2px] p-4 sm:p-5 space-y-4"
    >
      {/* Top Identity & Date Row */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-mono uppercase tracking-[0.14em] text-[#71717A]">
            <span className="inline-flex items-center gap-1.5 text-[#DC2626] font-semibold">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>{fullLabel}</span>
            </span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl text-[#FAFAFA] tracking-tight">
            TODAY&apos;S PLAN
          </h1>
          <p className="text-xs text-[#A1A1AA] leading-relaxed">
            Your day. Your priorities. Your direction.
          </p>
        </div>

        {onOpenManageGoals && (
          <button
            type="button"
            onClick={onOpenManageGoals}
            className="min-h-[38px] self-start px-3 py-1.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] rounded-[2px] text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] hover:text-[#FAFAFA] inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
          >
            <Target className="w-3.5 h-3.5 text-[#DC2626]" />
            <span>Manage Goals</span>
          </button>
        )}
      </div>

      {/* Separate Personal Task Progress Strip (Strictly Independent of Daily Quests) */}
      <div
        id="daily-plan-progress"
        className="pt-3 border-t border-[#24242C] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="space-y-1.5 flex-1 min-w-0 max-w-md">
          <div className="flex items-baseline justify-between gap-2 text-[11px] font-mono tabular-nums">
            <span className="text-[#71717A] uppercase tracking-[0.12em]">
              TODAY&apos;S PROGRESS
            </span>
            <span
              id="daily-plan-progress-count"
              className="text-[#FAFAFA] font-semibold whitespace-nowrap"
            >
              {progress.completed} / {progress.total} TASKS COMPLETED
            </span>
          </div>
          <div className="w-full h-1.5 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
            <div
              className="h-full bg-[#DC2626] transition-all duration-300"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>

        {/* Daily Pace Selector (Non-destructive: never deletes or alters personal tasks) */}
        {onChangePaceMode && (
          <div className="space-y-1 shrink-0 sm:text-right">
            <div className="flex items-center sm:justify-end gap-1.5 text-[10px] font-mono uppercase tracking-[0.12em] text-[#71717A]">
              <span>Daily Pace</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#FAFAFA] font-semibold">
                {DAY_CONTEXT_META[paceMode].label}
              </span>
            </div>
            <div
              role="group"
              aria-label="Daily Pace"
              className="grid grid-cols-4 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-0.5 gap-0.5 w-full sm:w-auto"
            >
              {DAILY_PACE_OPTIONS.map((opt) => {
                const isSelected = paceMode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onChangePaceMode(opt.mode)}
                    className={`min-h-[34px] px-2.5 text-[10px] font-mono uppercase tracking-wider rounded-[2px] cursor-pointer transition-colors whitespace-nowrap truncate ${
                      isSelected
                        ? 'bg-[#DC2626] text-[#FAFAFA] font-semibold'
                        : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                    }`}
                  >
                    <span className="sm:hidden">{opt.shortLabel}</span>
                    <span className="hidden sm:inline">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Calm, Non-Punitive Pace Guidance (Only when not in standard Focused mode) */}
      {paceMode !== 'active' && (
        <p
          id="daily-plan-pace-guidance"
          className="text-[11px] text-[#A1A1AA] bg-[#0B0B0E] border border-[#24242C] rounded-[2px] px-3 py-2 leading-snug"
        >
          {DAY_CONTEXT_META[paceMode].guidance} Your personal tasks remain intact and under your control.
        </p>
      )}
    </header>
  );
};
