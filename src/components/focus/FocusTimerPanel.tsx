import React from 'react';
import {
  FocusActiveTimerState,
  FocusCommandSettings,
  FocusSelectionUnavailableState,
  FocusSessionMode,
  FocusTargetSelection
} from '../../types';
import {
  FOCUS_BREAK_SUGGESTIONS,
  FOCUS_MODE_PRESETS,
  FocusSelectionResolution,
  computeFocusSessionRewards,
  deriveFocusSelectionActivityKey,
  formatCountdownMMSS,
  getNextBreakPhase,
  getPhaseLabel
} from '../../data/focusCommandData';
import {
  AlertTriangle,
  CheckCircle2,
  FastForward,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Square,
  Target,
  X
} from 'lucide-react';

interface FocusTimerPanelProps {
  settings: FocusCommandSettings;
  activeTimer: FocusActiveTimerState | null;
  selectedTarget: FocusTargetSelection | null;
  remainingSeconds: number;
  onSelectPreset: (mode: Exclude<FocusSessionMode, 'custom'>) => void;
  onStartFocus: () => void;
  onPause: () => void;
  onResume: () => void;
  onEndSession: () => void;
  onStartBreak: () => void;
  onSkipBreak: () => void;
  onExtendBreak: (extraMinutes: number) => void;
  onStartNextFocus: () => void;
  onDismissNotification: () => void;
  onOpenSettings: () => void;
  selectedTaskFocusedMinutes?: number;
  selectionResolution?: FocusSelectionResolution;
  selectionUnavailableState?: FocusSelectionUnavailableState | null;
  onClearUnavailableSelection?: () => void;
}

export const FocusTimerPanel: React.FC<FocusTimerPanelProps> = ({
  settings,
  activeTimer,
  selectedTarget,
  remainingSeconds,
  onSelectPreset,
  onStartFocus,
  onPause,
  onResume,
  onEndSession,
  onStartBreak,
  onSkipBreak,
  onExtendBreak,
  onStartNextFocus,
  onDismissNotification,
  onOpenSettings,
  selectedTaskFocusedMinutes = 0,
  selectionResolution,
  selectionUnavailableState,
  onClearUnavailableSelection
}) => {
  const phase = activeTimer?.phase || 'focus';
  const status = activeTimer?.status || 'idle';
  const isBreakPhase = phase === 'short_break' || phase === 'long_break';
  const isRunning = status === 'running';
  const isPaused = status === 'paused';
  const isAwaitingBreak = status === 'awaiting_break';
  const isAwaitingFocus = status === 'awaiting_focus';
  const isLocked = isRunning || isPaused;

  const totalPhaseSeconds = activeTimer
    ? Math.max(1, activeTimer.plannedDurationSeconds)
    : Math.max(1, settings.focusMinutes * 60);
  const progressRatio = Math.max(
    0,
    Math.min(1, (totalPhaseSeconds - remainingSeconds) / totalPhaseSeconds)
  );
  const progressPercent = Math.round(progressRatio * 100);

  const cyclesCompleted = activeTimer?.completedFocusCyclesInStreak ?? 0;
  const totalCyclesBeforeLong = settings.sessionsBeforeLongBreak;
  const nextScheduledBreak = getNextBreakPhase(cyclesCompleted + 1, settings);

  const nextPhaseLabel = isBreakPhase
    ? `Focus (${settings.focusMinutes}m)`
    : nextScheduledBreak.phase === 'long_break'
      ? `Long Break (${settings.longBreakMinutes}m)`
      : `Short Break (${settings.shortBreakMinutes}m)`;

  // Single source of truth: read from live selectionResolution / selectedTarget (never stale break/finished snapshots)
  const isUnavailable = Boolean(
    selectionResolution?.isUnavailable || (!selectedTarget && selectionUnavailableState)
  );
  const unavailableReason =
    selectionResolution?.unavailableReason || selectionUnavailableState?.reason || null;
  const unavailableTitle =
    selectionResolution?.unavailableTitle || selectionUnavailableState?.title || null;
  const activeTarget = isUnavailable
    ? null
    : selectionResolution
      ? selectionResolution.displayTarget
      : selectedTarget;
  const isCompletedTarget = Boolean(selectionResolution?.isCompleted);

  const startedTarget = isLocked && !isBreakPhase ? activeTimer?.targetSnapshot || null : null;
  const startedDiffersFromSelection = Boolean(
    startedTarget &&
      activeTarget &&
      deriveFocusSelectionActivityKey(startedTarget) !== deriveFocusSelectionActivityKey(activeTarget)
  );

  const projectedRewards = computeFocusSessionRewards(settings.focusMinutes);
  const pendingNotif = activeTimer?.pendingNotification || null;

  const ringRadius = 46;
  const circumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  const statusText =
    status === 'running'
      ? isBreakPhase
        ? 'Recovery Active'
        : 'Focus Active'
      : status === 'paused'
        ? 'Paused'
        : status === 'awaiting_break'
          ? 'Break Ready'
          : status === 'awaiting_focus'
            ? 'Next Focus Ready'
            : 'Standby';

  return (
    <section
      aria-label="Focus Command Timer"
      className={`bg-[#121216] border rounded-[2px] transition-colors ${
        isBreakPhase
          ? 'border-[#383844]'
          : isRunning
            ? 'border-[#DC2626]'
            : 'border-[#24242C]'
      }`}
    >
      {/* Top Mode & Session Bar */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-[#24242C] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-mono">
          <span className={isBreakPhase ? 'text-[#FAFAFA] font-semibold' : 'text-[#DC2626] font-semibold'}>
            {getPhaseLabel(phase)}
          </span>
          <span className="text-[#383844]" aria-hidden="true">·</span>
          <span className="text-[#A1A1AA]">{statusText}</span>
          <span className="text-[#383844]" aria-hidden="true">·</span>
          <span className="text-[#71717A] tabular-nums">
            {Math.round(totalPhaseSeconds / 60)}m block
          </span>
        </div>

        {/* Mode Presets */}
        <div
          role="group"
          aria-label="Focus session modes"
          className="flex items-center gap-1 overflow-x-auto max-w-full"
        >
          {(['pomodoro', 'deep', 'extended'] as const).map((presetKey) => {
            const preset = FOCUS_MODE_PRESETS[presetKey];
            const active = settings.mode === presetKey;
            return (
              <button
                key={presetKey}
                type="button"
                disabled={isLocked}
                onClick={() => onSelectPreset(presetKey)}
                className={`min-h-[36px] px-2.5 sm:px-3 py-1.5 text-[11px] font-mono font-semibold rounded-[2px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  active
                    ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA]'
                    : 'bg-[#0B0B0E] border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#383844]'
                }`}
              >
                {preset.label} <span className="opacity-80 tabular-nums">{preset.shortLabel}</span>
              </button>
            );
          })}
          <button
            type="button"
            disabled={isLocked}
            onClick={onOpenSettings}
            className={`min-h-[36px] px-2.5 py-1.5 text-[11px] font-mono font-semibold rounded-[2px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              settings.mode === 'custom'
                ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#08080A]'
                : 'bg-[#0B0B0E] border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#383844]'
            }`}
          >
            Custom
          </button>
        </div>
      </div>

      {/* Transition / Completion Banner */}
      {pendingNotif && (
        <div className="mx-4 sm:mx-6 mt-4 p-3.5 bg-[#0B0B0E] border border-[#383844] rounded-[2px] flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <CheckCircle2
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                pendingNotif.type === 'focus_complete' ? 'text-[#DC2626]' : 'text-[#FAFAFA]'
              }`}
            />
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-semibold text-[#FAFAFA]">{pendingNotif.title}</p>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">{pendingNotif.message}</p>
              {pendingNotif.type === 'focus_complete' &&
                ((pendingNotif.xpAwarded || 0) > 0 || (pendingNotif.coinsAwarded || 0) > 0) && (
                  <p className="text-[11px] font-mono text-[#DC2626] tabular-nums pt-0.5">
                    Recorded +{pendingNotif.xpAwarded} XP · +{pendingNotif.coinsAwarded} Coins
                  </p>
                )}
            </div>
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={onDismissNotification}
            className="w-8 h-8 flex items-center justify-center text-[#71717A] hover:text-[#FAFAFA] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Selected Task & Connected Goal Strip */}
      <div className="px-4 sm:px-6 pt-4">
        {isUnavailable ? (
          <div
            id="focus-active-target-strip"
            role="status"
            className="bg-[#0B0B0E] border border-[#DC2626]/50 rounded-[2px] px-3.5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#EF4444]">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Current Task ·{' '}
                  {unavailableReason === 'paused'
                    ? 'Paused'
                    : unavailableReason === 'archived'
                      ? 'Archived'
                      : 'Deleted'}
                </span>
              </div>
              <p
                id="focus-active-target-title"
                className="text-sm font-semibold text-[#FAFAFA] leading-snug break-words"
              >
                {unavailableTitle && selectionUnavailableState?.source === 'task'
                  ? `"${unavailableTitle}" is no longer available (${unavailableReason}).`
                  : `Selected ${selectionUnavailableState?.source || 'task'} is no longer available (${unavailableReason}).`}
              </p>
              <p className="text-[11px] text-[#A1A1AA]">
                Choose another task, quest, or goal from the queue, or clear this notice to run an unlinked focus block.
              </p>
            </div>
            {onClearUnavailableSelection && (
              <button
                type="button"
                onClick={onClearUnavailableSelection}
                className="min-h-[34px] px-3 py-1.5 bg-[#121216] hover:bg-[#19191F] border border-[#383844] text-[11px] font-mono text-[#FAFAFA] rounded-[2px] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Clear Selection
              </button>
            )}
          </div>
        ) : (
          <div
            id="focus-active-target-strip"
            className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] px-3.5 py-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                <Target className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                <span>{activeTarget?.source === 'quest' ? 'Selected Quest' : 'Current Task'}</span>
                {activeTarget?.source && activeTarget.source !== 'free' && activeTarget.source !== 'quest' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{activeTarget.source}</span>
                  </>
                )}
                {isCompletedTarget && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#FAFAFA] border border-[#383844] px-1.5 py-0.5 rounded-[2px]">
                      Completed
                    </span>
                  </>
                )}
              </div>
              <p
                id="focus-active-target-title"
                className="text-sm font-semibold text-[#FAFAFA] leading-snug break-words"
              >
                {activeTarget?.title || 'Select a task, quest, or goal — or start a focused block'}
              </p>
              {activeTarget?.connectedGoalTitle && (
                <p className="text-xs text-[#A1A1AA] leading-snug break-words">
                  Goal: <span className="text-[#FAFAFA]">{activeTarget.connectedGoalTitle}</span>
                </p>
              )}
              {startedDiffersFromSelection && startedTarget && (
                <p className="text-[11px] font-mono text-[#A1A1AA] pt-0.5">
                  Active timer logs to started task: <span className="text-[#FAFAFA]">{startedTarget.title}</span>
                </p>
              )}
            </div>
            <div className="text-[11px] font-mono text-[#A1A1AA] tabular-nums shrink-0 flex flex-wrap items-center gap-x-2 gap-y-0.5 sm:flex-col sm:items-end sm:gap-0.5 pt-0.5">
              <span>{activeTarget?.category || 'Personal Development'}</span>
              {activeTarget?.source === 'task' && (activeTarget.estimatedMinutes || selectedTaskFocusedMinutes > 0) && (
                <span className="text-[#FAFAFA] whitespace-nowrap">
                  {selectedTaskFocusedMinutes > 0 ? `${selectedTaskFocusedMinutes}m focused` : '0m focused'}
                  {activeTarget.estimatedMinutes ? ` / ${activeTarget.estimatedMinutes}m est.` : ''}
                </span>
              )}
              {!isBreakPhase && (
                <span className="text-[#71717A] whitespace-nowrap">
                  Est. +{projectedRewards.xp} XP · +{projectedRewards.coins} CR
                </span>
              )}
            </div>
          </div>
        )}
        {activeTarget?.source === 'quest' && (
          <p className="mt-1.5 text-[11px] text-[#71717A] leading-snug">
            Focus time logs to your history and goal progress. Daily quests still require your explicit confirmation in Quests.
          </p>
        )}
        {activeTarget?.source === 'task' && (
          <p className="mt-1.5 text-[11px] text-[#71717A] leading-snug">
            Focus time logs to your history. Finishing a focus timer never automatically completes your personal task.
          </p>
        )}
      </div>

      {/* Primary Countdown Display */}
      <div className="px-4 sm:px-6 py-6 sm:py-8 flex flex-col items-center">
        <div className="relative w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center select-none">
          <svg
            className="absolute inset-0 w-full h-full -rotate-90"
            viewBox="0 0 100 100"
            aria-hidden="true"
          >
            <circle
              cx="50"
              cy="50"
              r={ringRadius}
              fill="none"
              stroke="var(--theme-border-default, #24242C)"
              strokeWidth="2.2"
            />
            <circle
              cx="50"
              cy="50"
              r={ringRadius}
              fill="none"
              stroke={
                isBreakPhase
                  ? 'var(--theme-text-primary, #FAFAFA)'
                  : 'var(--theme-accent-primary, #DC2626)'
              }
              strokeWidth="2.8"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="butt"
              className="transition-all duration-300"
            />
          </svg>

          <div className="relative z-10 text-center space-y-1">
            <span className="block text-[11px] font-mono text-[#71717A] tracking-wider">
              {getPhaseLabel(phase)}
            </span>
            <div
              data-testid="focus-countdown"
              className="font-display text-5xl sm:text-6xl text-[#FAFAFA] tracking-tight tabular-nums leading-none"
            >
              {formatCountdownMMSS(remainingSeconds)}
            </div>
            <span className="block text-[11px] font-mono text-[#A1A1AA] tabular-nums pt-1">
              {progressPercent}% elapsed · Next: {nextPhaseLabel}
            </span>
          </div>
        </div>

        {/* Linear Session Progress & Cycle Cadence */}
        <div className="w-full max-w-md mt-5 space-y-2">
          <div className="w-full h-1.5 bg-[#0B0B0E] border border-[#24242C] overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                isBreakPhase ? 'bg-[#FAFAFA]' : 'bg-[#DC2626]'
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono text-[#71717A] tabular-nums">
            <span>
              Cycle {Math.min(totalCyclesBeforeLong, cyclesCompleted + (isBreakPhase ? 0 : 1))} of{' '}
              {totalCyclesBeforeLong}
            </span>
            <span>
              {settings.autoStartBreak ? 'Auto-break on' : 'Manual break'} ·{' '}
              {settings.autoStartNextFocus ? 'Auto-next on' : 'Manual next focus'}
            </span>
          </div>
        </div>

        {/* Primary Action Controls */}
        <div className="w-full max-w-md mt-6 flex flex-wrap items-center justify-center gap-2.5">
          {/* Standby / Awaiting Focus */}
          {(!activeTimer || isAwaitingFocus) && (
            <button
              type="button"
              data-important-action="true"
              onClick={isAwaitingFocus ? onStartNextFocus : onStartFocus}
              className="min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-7 py-2.5 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] font-mono font-semibold text-xs rounded-[2px] cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{isAwaitingFocus ? 'Start Next Focus' : 'Start Focus'}</span>
            </button>
          )}

          {/* Awaiting Break */}
          {isAwaitingBreak && (
            <>
              <button
                type="button"
                onClick={onStartBreak}
                className="min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#08080A] font-mono font-semibold text-xs rounded-[2px] cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start {phase === 'long_break' ? 'Long Break' : 'Break'}</span>
              </button>
              <button
                type="button"
                onClick={() => onExtendBreak(5)}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#0B0B0E] hover:bg-[#19191F] text-[#FAFAFA] border border-[#24242C] font-mono font-semibold text-xs rounded-[2px] cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Extend +5m</span>
              </button>
              <button
                type="button"
                onClick={onSkipBreak}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#0B0B0E] hover:bg-[#19191F] text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#24242C] font-mono font-semibold text-xs rounded-[2px] cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>Skip Break</span>
              </button>
            </>
          )}

          {/* Running Focus or Running Break */}
          {isRunning && (
            <>
              <button
                type="button"
                onClick={onPause}
                className="min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-[#0B0B0E] hover:bg-[#19191F] text-[#FAFAFA] border border-[#383844] font-mono font-semibold text-xs rounded-[2px] cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <Pause className="w-4 h-4" />
                <span>{isBreakPhase ? 'Pause Break' : 'Pause'}</span>
              </button>

              {isBreakPhase ? (
                <>
                  <button
                    type="button"
                    onClick={() => onExtendBreak(5)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#0B0B0E] hover:bg-[#19191F] text-[#FAFAFA] border border-[#24242C] font-mono font-semibold text-xs rounded-[2px] cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+5m</span>
                  </button>
                  <button
                    type="button"
                    onClick={onSkipBreak}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#0B0B0E] hover:bg-[#19191F] text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#24242C] font-mono font-semibold text-xs rounded-[2px] cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  >
                    <FastForward className="w-3.5 h-3.5" />
                    <span>Skip Break</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onEndSession}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0B0B0E] hover:bg-[#19191F] text-[#EF4444] border border-[#DC2626]/50 font-mono font-semibold text-xs rounded-[2px] cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>End Session</span>
                </button>
              )}
            </>
          )}

          {/* Paused Focus or Paused Break */}
          {isPaused && (
            <>
              <button
                type="button"
                onClick={onResume}
                className="min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] font-mono font-semibold text-xs rounded-[2px] cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Resume</span>
              </button>

              {isBreakPhase ? (
                <>
                  <button
                    type="button"
                    onClick={() => onExtendBreak(5)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#0B0B0E] hover:bg-[#19191F] text-[#FAFAFA] border border-[#24242C] font-mono font-semibold text-xs rounded-[2px] cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+5m</span>
                  </button>
                  <button
                    type="button"
                    onClick={onSkipBreak}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#0B0B0E] hover:bg-[#19191F] text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#24242C] font-mono font-semibold text-xs rounded-[2px] cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  >
                    <FastForward className="w-3.5 h-3.5" />
                    <span>Skip Break</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onEndSession}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0B0B0E] hover:bg-[#19191F] text-[#EF4444] border border-[#DC2626]/50 font-mono font-semibold text-xs rounded-[2px] cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>End Session</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Calm Break Experience Panel (Optional recovery prompts — never mandatory missions) */}
      {isBreakPhase && (
        <div className="px-4 sm:px-6 pb-5 pt-3 border-t border-[#24242C] bg-[#0B0B0E]/60">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h3 className="text-xs font-semibold text-[#FAFAFA]">
              Intentional Recovery · Optional Suggestions
            </h3>
            <span className="text-[11px] font-mono text-[#71717A]">
              Break time is never counted as focus time
            </span>
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-1.5 text-xs text-[#A1A1AA]">
            {FOCUS_BREAK_SUGGESTIONS.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <span className="w-1 h-1 bg-[#71717A] shrink-0" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
