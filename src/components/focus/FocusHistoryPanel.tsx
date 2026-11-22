import React, { useMemo, useState } from 'react';
import { FocusSessionRecord } from '../../types';
import {
  FocusHistoryFilter,
  filterFocusSessions,
  formatDurationHuman
} from '../../data/focusCommandData';
import { CheckCircle2, Clock, History, PauseCircle } from 'lucide-react';

interface FocusHistoryPanelProps {
  sessions: FocusSessionRecord[];
  todayKey: string;
}

const FILTER_OPTIONS: { id: FocusHistoryFilter; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
  { id: 'all', label: 'All Time' }
];

function formatTimeRange(startIso: string, endIso: string): string {
  try {
    const start = new Date(startIso);
    const end = new Date(endIso);
    const fmt = (d: Date) =>
      `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    return `${fmt(start)} – ${fmt(end)}`;
  } catch {
    return '';
  }
}

function formatSessionMode(mode: FocusSessionRecord['sessionType']): string {
  switch (mode) {
    case 'pomodoro':
      return 'Pomodoro';
    case 'deep':
      return 'Deep Focus';
    case 'extended':
      return 'Extended Focus';
    default:
      return 'Custom';
  }
}

export const FocusHistoryPanel: React.FC<FocusHistoryPanelProps> = ({
  sessions,
  todayKey
}) => {
  const [filter, setFilter] = useState<FocusHistoryFilter>('today');

  const filtered = useMemo(
    () => filterFocusSessions(sessions, filter, todayKey),
    [sessions, filter, todayKey]
  );

  const summary = useMemo(() => {
    const totalSeconds = filtered.reduce((sum, s) => sum + s.actualFocusedSeconds, 0);
    const completedCount = filtered.filter((s) => s.status === 'completed').length;
    const partialCount = filtered.filter((s) => s.status === 'interrupted').length;
    return {
      totalMinutes: Math.round(totalSeconds / 60),
      completedCount,
      partialCount
    };
  }, [filtered]);

  return (
    <section
      aria-label="Focus Session History"
      className="bg-[#121216] border border-[#24242C] rounded-[2px]"
    >
      {/* Header & Filter Controls */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#24242C] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[#DC2626]" />
          <h3 className="text-sm font-semibold text-[#FAFAFA]">Focus History</h3>
          <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
            · {formatDurationHuman(summary.totalMinutes)} ({summary.completedCount} completed
            {summary.partialCount > 0 ? `, ${summary.partialCount} partial` : ''})
          </span>
        </div>

        <div className="flex items-center gap-1" role="group" aria-label="History timeframe filter">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`min-h-[34px] px-2.5 py-1 text-[11px] font-mono font-semibold rounded-[2px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === opt.id
                  ? 'bg-[#FAFAFA] text-[#08080A]'
                  : 'bg-[#0B0B0E] text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#24242C]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Session Records List */}
      <div className="divide-y divide-[#24242C] max-h-[380px] overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="p-6 text-center space-y-1">
            <p className="text-xs text-[#A1A1AA]">
              No focus sessions recorded for this period yet.
            </p>
            <p className="text-[11px] text-[#71717A]">
              Completed sessions and verified partial focus blocks (&ge;1 min) appear here automatically.
            </p>
          </div>
        ) : (
          filtered.map((session) => {
            const isCompleted = session.status === 'completed';
            return (
              <div
                key={session.id}
                className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#15151B] transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    {isCompleted ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                    ) : (
                      <PauseCircle className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                    )}
                    <p className="text-xs font-semibold text-[#FAFAFA] truncate">
                      {session.taskTitle}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-[#71717A] tabular-nums">
                    <span>{session.date}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatTimeRange(session.startedAt, session.endedAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatSessionMode(session.sessionType)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{session.category}</span>
                    {session.linkedGoalTitle && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#A1A1AA] truncate">
                          Goal: {session.linkedGoalTitle}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs font-mono tabular-nums shrink-0">
                  <span className="inline-flex items-center gap-1 text-[#FAFAFA] font-semibold">
                    <Clock className="w-3 h-3 text-[#71717A]" />
                    {session.actualFocusedMinutes}m
                    {!isCompleted && (
                      <span className="text-[#71717A] font-normal">
                        / {session.plannedMinutes}m
                      </span>
                    )}
                  </span>

                  <span
                    className={
                      isCompleted ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'
                    }
                  >
                    {isCompleted ? 'Completed' : 'Partial / Interrupted'}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
