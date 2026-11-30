import React, { useState } from 'react';
import { AppState, Quest } from '../../types';
import { deriveMissionPurpose } from '../../data/journeyData';
import {
  getConnectedGoalLabel,
  parseQuestDisplay
} from '../../utils/questDisplay';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Clock
} from 'lucide-react';

interface TodaysCommitmentsSectionProps {
  featuredQuests: Quest[];
  activeCount: number;
  completedCount: number;
  totalCount: number;
  completionPercent: number;
  effectiveState: AppState;
  onToggleQuest?: (id: string) => void;
  onViewAllCommitments: () => void;
  onPlayClick: () => void;
}

export const TodaysCommitmentsSection: React.FC<TodaysCommitmentsSectionProps> = ({
  featuredQuests,
  activeCount,
  completedCount,
  totalCount,
  completionPercent,
  effectiveState,
  onToggleQuest,
  onViewAllCommitments,
  onPlayClick
}) => {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const toggleExpand = (questId: string) => {
    onPlayClick();
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(questId)) next.delete(questId);
      else next.add(questId);
      return next;
    });
  };

  const missions = effectiveState.missions || [];
  const userGoals = effectiveState.character?.goals || [];
  const ambitions = effectiveState.personalJourney?.identity?.longTermAmbitions || [];

  return (
    <section
      id="overview-todays-commitments"
      aria-labelledby="todays-commitments-heading"
      className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 flex flex-col justify-between gap-4"
    >
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em] block">
              Daily Follow-Through
            </span>
            <h2
              id="todays-commitments-heading"
              className="font-display text-lg text-[#FAFAFA] tracking-tight"
            >
              Today&apos;s Commitments
            </h2>
            <p className="text-xs text-[#A1A1AA] tabular-nums">
              {totalCount === 0
                ? 'No commitments scheduled today.'
                : activeCount === 0
                  ? `All ${completedCount} commitments completed today.`
                  : `${completedCount} completed · ${activeCount} remaining (${completionPercent}%)`}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              onPlayClick();
              onViewAllCommitments();
            }}
            className="min-h-[38px] px-3.5 py-1.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#FAFAFA] font-mono text-xs rounded-[2px] flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <span>View All Commitments</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Daily Progress Bar */}
        {totalCount > 0 && (
          <div
            role="progressbar"
            aria-valuenow={completionPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Today's commitment progress"
            className="w-full h-1.5 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden"
          >
            <div
              className="h-full bg-[#DC2626] transition-all duration-300"
              style={{ width: `${completionPercent}%` }}
            />
          </div>
        )}

        {/* Commitments List — Explicit Checkbox ONLY Triggers Completion Confirmation; Row Click Expands Details */}
        {featuredQuests.length === 0 ? (
          <div className="py-6 px-4 bg-[#0B0B0E] border border-dashed border-[#24242C] rounded-[2px] space-y-2">
            <p className="text-sm text-[#FAFAFA] font-medium">
              No commitments scheduled for today.
            </p>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Visit Daily Quests to add a commitment or sync your active personal goals.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#24242C] border-t border-b border-[#24242C]">
            {featuredQuests.map((quest, idx) => {
              const parsed = parseQuestDisplay(quest, idx);
              const purpose = deriveMissionPurpose(quest, effectiveState);
              const connectedGoal = getConnectedGoalLabel(quest, missions, userGoals, ambitions);
              const isExpanded = expandedIds.has(quest.id);
              const detailsId = `overview-commitment-details-${quest.id}`;

              return (
                <div
                  key={quest.id}
                  id={`overview-commitment-row-${quest.id}`}
                  className={`transition-colors ${
                    quest.completed ? 'opacity-80' : 'hover:bg-[#19191F]'
                  }`}
                >
                  <div className="flex items-start gap-3 py-3 px-1">
                    {/* Explicit Completion Checkbox — ONLY control that invokes onToggleQuest (opens confirmation dialog) */}
                    <button
                      type="button"
                      disabled={!onToggleQuest || quest.completed}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!quest.completed && onToggleQuest) {
                          onToggleQuest(quest.id);
                        }
                      }}
                      aria-label={
                        quest.completed
                          ? `${parsed.title} completed`
                          : `Mark "${parsed.title}" as completed`
                      }
                      aria-pressed={quest.completed}
                      className={`mt-0.5 w-8 h-8 -ml-1 flex items-center justify-center shrink-0 rounded-[2px] transition-colors ${
                        quest.completed
                          ? 'cursor-default'
                          : 'cursor-pointer hover:bg-[#0B0B0E] disabled:cursor-default'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-[2px] border flex items-center justify-center transition-colors ${
                          quest.completed
                            ? 'border-[#DC2626] bg-[#DC2626] text-[#FAFAFA]'
                            : 'border-[#383844] bg-[#08080A] hover:border-[#DC2626]'
                        }`}
                      >
                        {quest.completed && <Check className="w-3 h-3" strokeWidth={2.75} />}
                      </span>
                    </button>

                    {/* Row Content — Clicking expands/collapses purpose & goal detail, NEVER marks completed */}
                    <button
                      type="button"
                      onClick={() => toggleExpand(quest.id)}
                      aria-expanded={isExpanded}
                      aria-controls={detailsId}
                      className="flex-1 min-w-0 text-left flex items-start justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <h3
                          className={`text-sm font-medium leading-snug break-words ${
                            quest.completed
                              ? 'line-through text-[#71717A]'
                              : 'text-[#FAFAFA]'
                          }`}
                        >
                          {parsed.title}
                        </h3>

                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-mono text-[#71717A] tabular-nums">
                          <span className="text-[#A1A1AA]">{quest.category}</span>
                          <span className="text-[#383844]" aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 whitespace-nowrap">
                            <Clock className="w-3 h-3 opacity-75" />
                            {parsed.estimatedDuration}
                          </span>
                          {quest.isPrimaryGoal && (
                            <>
                              <span className="text-[#383844]" aria-hidden="true">·</span>
                              <span className="text-[#DC2626] font-semibold whitespace-nowrap">
                                Primary Goal
                              </span>
                            </>
                          )}
                          {connectedGoal && (
                            <>
                              <span className="text-[#383844]" aria-hidden="true">·</span>
                              <span className="truncate max-w-[220px]">{connectedGoal}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0 pt-0.5">
                        <div className="text-right text-[11px] font-mono tabular-nums whitespace-nowrap">
                          <span className={quest.completed ? 'text-[#71717A]' : 'text-[#DC2626] font-semibold'}>
                            +{quest.xpReward} XP
                          </span>
                          <span className="text-[#383844] mx-1">/</span>
                          <span className={quest.completed ? 'text-[#71717A]' : 'text-[#FAFAFA]'}>
                            +{quest.coinReward} CR
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-[#71717A] transition-transform duration-150 ${
                            isExpanded ? 'rotate-180 text-[#FAFAFA]' : ''
                          }`}
                        />
                      </div>
                    </button>
                  </div>

                  {isExpanded && (
                    <div
                      id={detailsId}
                      className="pl-10 pr-3 pb-3.5 space-y-1.5 text-xs animate-quest-reveal"
                    >
                      <p className="text-[#A1A1AA] leading-relaxed">
                        {parsed.fullInstructions}
                      </p>
                      <p className="text-[11px] text-[#71717A] leading-relaxed">
                        <span className="font-mono text-[#A1A1AA]">Direction:</span> {purpose.direction} — {purpose.whyItMatters}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {totalCount > featuredQuests.length && (
        <div className="flex items-center justify-between text-xs text-[#71717A] tabular-nums">
          <span>
            Showing {featuredQuests.length} of {totalCount} commitments for today
          </span>
          <button
            type="button"
            onClick={() => {
              onPlayClick();
              onViewAllCommitments();
            }}
            className="font-mono text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
          >
            <span>Open Daily Quests</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </section>
  );
};
