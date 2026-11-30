import React, { useEffect, useState } from 'react';
import { AppState, PersonalAmbition, PersonalJourneyData } from '../../types';
import { IdentityProgressBridge } from '../../data/livingJourneyData';
import {
  getActiveUserGoals,
  getArchivedUserGoals,
  getPausedUserGoals,
  getPrimaryUserGoal
} from '../../data/goalManagementData';
import {
  ArrowRight,
  Check,
  Edit3,
  Pause,
  Play,
  Plus,
  Star,
  Target,
  Trash2,
  X
} from 'lucide-react';

interface IdentityBecomingSectionProps {
  state: AppState;
  journey: PersonalJourneyData;
  bridge: IdentityProgressBridge;
  todayStr: string;
  onSaveIdentity: (payload: {
    futureSelfTitle: string;
    futureSelfVision: string;
    whyIStarted: string;
  }) => void;
  onAddValue: (val: string) => void;
  onRemoveValue: (val: string) => void;
  onAddAmbition: (amb: PersonalAmbition) => void;
  onUpdateAmbitionStatus: (id: string, status: PersonalAmbition['status']) => void;
  onRemoveAmbition: (id: string) => void;
  onManageGoals: () => void;
  onPlayClick: () => void;
}

export const IdentityBecomingSection: React.FC<IdentityBecomingSectionProps> = ({
  state,
  journey,
  bridge,
  todayStr,
  onSaveIdentity,
  onAddValue,
  onRemoveValue,
  onAddAmbition,
  onUpdateAmbitionStatus,
  onRemoveAmbition,
  onManageGoals,
  onPlayClick
}) => {
  const [isEditingIdentity, setIsEditingIdentity] = useState(false);
  const [draftFutureTitle, setDraftFutureTitle] = useState(journey.identity.futureSelfTitle);
  const [draftFutureVision, setDraftFutureVision] = useState(journey.identity.futureSelfVision);
  const [draftWhyStarted, setDraftWhyStarted] = useState(journey.identity.whyIStarted);

  const [newValueText, setNewValueText] = useState('');
  const [showAddAmbition, setShowAddAmbition] = useState(false);
  const [ambTitle, setAmbTitle] = useState('');
  const [ambWhy, setAmbWhy] = useState('');
  const [ambHabits, setAmbHabits] = useState('');

  useEffect(() => {
    if (!isEditingIdentity) {
      setDraftFutureTitle(journey.identity.futureSelfTitle);
      setDraftFutureVision(journey.identity.futureSelfVision);
      setDraftWhyStarted(journey.identity.whyIStarted);
    }
  }, [journey.identity, isEditingIdentity]);

  const activeUserGoals = getActiveUserGoals(state.character?.goals);
  const pausedUserGoals = getPausedUserGoals(state.character?.goals);
  const archivedUserGoals = getArchivedUserGoals(state.character?.goals);
  const primaryGoal = getPrimaryUserGoal(state.character?.goals);
  const supportingGoals = activeUserGoals.filter((g) => g.id !== primaryGoal?.id);

  const handleSubmitIdentity = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveIdentity({
      futureSelfTitle: draftFutureTitle.trim(),
      futureSelfVision: draftFutureVision.trim(),
      whyIStarted: draftWhyStarted.trim()
    });
    setIsEditingIdentity(false);
  };

  const handleSubmitValue = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newValueText.trim();
    if (!cleaned) return;
    onAddValue(cleaned);
    setNewValueText('');
  };

  const handleSubmitAmbition = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ambTitle.trim()) return;
    const habits = ambHabits
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    onAddAmbition({
      id: `amb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: ambTitle.trim(),
      whyItMatters: ambWhy.trim(),
      supportingHabits: habits,
      status: 'active',
      createdAt: todayStr
    });

    setAmbTitle('');
    setAmbWhy('');
    setAmbHabits('');
    setShowAddAmbition(false);
  };

  return (
    <section
      id="journey-identity-becoming"
      aria-label="Who I am becoming"
      className="space-y-8 animate-journey-enter"
    >
      {/* =========================================================
          1. PERSONAL STATEMENT & CHOSEN FUTURE IDENTITY
          ========================================================= */}
      <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#24242C]">
          <div className="space-y-1.5 max-w-2xl">
            <span className="font-mono text-[11px] text-[#DC2626] font-semibold block">
              Personal Manifesto · Who I&apos;m Becoming
            </span>
            <h2 className="font-display text-xl sm:text-2xl text-[#FAFAFA] tracking-tight">
              Your Chosen Future Identity
            </h2>
            <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
              Define the person you are quietly building in your own words. Revise it whenever your clarity deepens.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              onPlayClick();
              setIsEditingIdentity((v) => !v);
            }}
            className="min-h-[40px] px-4 py-2 rounded-[2px] border border-[#24242C] hover:border-[#383844] bg-[#0B0B0E] hover:bg-[#19191F] text-xs font-mono text-[#FAFAFA] flex items-center gap-1.5 cursor-pointer shrink-0 self-start whitespace-nowrap"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>{isEditingIdentity ? 'Close Editor' : 'Edit Identity'}</span>
          </button>
        </div>

        {isEditingIdentity ? (
          <form onSubmit={handleSubmitIdentity} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#FAFAFA]">
                Who are you becoming? (Identity Statement)
              </label>
              <input
                type="text"
                value={draftFutureTitle}
                onChange={(e) => setDraftFutureTitle(e.target.value)}
                placeholder="e.g., A steady scholar, devoted builder, and reliable person for the people I love"
                className="w-full min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#FAFAFA]">
                Long-Term Direction (The life you are gradually building)
              </label>
              <textarea
                rows={3}
                value={draftFutureVision}
                onChange={(e) => setDraftFutureVision(e.target.value)}
                placeholder="Describe the kind of craft, character, and peace you are working toward..."
                className="w-full bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#FAFAFA]">
                Why You Started (Your anchor on difficult days)
              </label>
              <textarea
                rows={2}
                value={draftWhyStarted}
                onChange={(e) => setDraftWhyStarted(e.target.value)}
                placeholder="When motivation fades, what truth do you want to remember?"
                className="w-full bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none resize-y"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsEditingIdentity(false)}
                className="min-h-[40px] px-4 py-2 text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-5 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save Identity</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-6">
            {journey.identity.futureSelfTitle ? (
              <div className="space-y-3 max-w-3xl">
                <h3 className="font-display text-2xl sm:text-3xl text-[#FAFAFA] tracking-tight leading-snug [text-wrap:balance]">
                  {journey.identity.futureSelfTitle}
                </h3>
                {journey.identity.futureSelfVision && (
                  <p className="text-sm text-[#D4D4D8] leading-relaxed">
                    {journey.identity.futureSelfVision}
                  </p>
                )}
              </div>
            ) : (
              <div className="bg-[#0B0B0E] border border-dashed border-[#24242C] rounded-[2px] p-5 space-y-3">
                <p className="text-sm text-[#FAFAFA] font-medium">
                  Who are you choosing to become?
                </p>
                <p className="text-xs text-[#A1A1AA] max-w-xl leading-relaxed">
                  ARISE will never assign you a generic identity. Take a quiet minute to articulate the version of yourself you want your daily habits to prove true.
                </p>
                <button
                  type="button"
                  onClick={() => setIsEditingIdentity(true)}
                  className="min-h-[40px] px-4 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold cursor-pointer"
                >
                  Define Who I&apos;m Becoming
                </button>
              </div>
            )}

            {journey.identity.whyIStarted && (
              <div className="pt-5 border-t border-[#24242C] space-y-1.5 max-w-3xl">
                <span className="font-mono text-[11px] text-[#71717A] block">
                  Why I Started
                </span>
                <p className="text-xs sm:text-sm text-[#D4D4D8] leading-relaxed">
                  {journey.identity.whyIStarted}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Subtle Visual Bridge: Current Progress -> Future Identity */}
        <div
          aria-label="Connection between current progress and future identity"
          className="pt-6 border-t border-[#24242C] grid grid-cols-1 lg:grid-cols-12 gap-5 items-center"
        >
          <div className="lg:col-span-5 space-y-2">
            <span className="font-mono text-[10px] text-[#71717A] block">
              Evidence You Are Building Today
            </span>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-xs text-[#FAFAFA] tabular-nums">
              <span>{bridge.activeDaysCount} active days</span>
              <span className="text-[#383844]" aria-hidden="true">·</span>
              <span>{bridge.completedMissionsCount} missions kept</span>
              {bridge.focusHours > 0 && (
                <>
                  <span className="text-[#383844]" aria-hidden="true">·</span>
                  <span>{bridge.focusHours}h focused</span>
                </>
              )}
            </div>
            {bridge.topStrengths.length > 0 && (
              <p className="text-xs text-[#A1A1AA]">
                Strongest foundations:{' '}
                {bridge.topStrengths.map((s) => `${s.name} Lv.${s.level}`).join(' · ')}
              </p>
            )}
          </div>

          <div className="lg:col-span-2 flex items-center justify-start lg:justify-center">
            <div className="flex items-center gap-2 text-[#DC2626] font-mono text-[11px]">
              <span className="hidden lg:inline-block w-8 h-px bg-[#383844]" aria-hidden="true" />
              <ArrowRight className="w-4 h-4 shrink-0" />
              <span className="hidden lg:inline-block w-8 h-px bg-[#383844]" aria-hidden="true" />
            </div>
          </div>

          <div className="lg:col-span-5 space-y-1">
            <span className="font-mono text-[10px] text-[#DC2626] font-semibold block">
              Horizon You Are Growing Into
            </span>
            <p className="text-xs sm:text-sm text-[#FAFAFA] font-medium leading-snug">
              {journey.identity.futureSelfTitle ||
                bridge.primaryGoalTitle ||
                'Define your future identity or primary goal to anchor your direction.'}
            </p>
            {bridge.activeGoalsCount > 0 && (
              <p className="text-xs text-[#71717A] tabular-nums">
                Guided by {bridge.activeGoalsCount} active{' '}
                {bridge.activeGoalsCount === 1 ? 'goal' : 'goals'}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* =========================================================
          2. PERSONAL VALUES & ACTIVE GOALS (2-Column Editorial Split)
          ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Personal Values (5 cols) */}
        <div className="lg:col-span-5 bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <span className="font-mono text-[11px] text-[#71717A] block">
              Guiding Principles
            </span>
            <h3 className="font-display text-lg text-[#FAFAFA] tracking-tight">
              Personal Values
            </h3>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              The standards you choose to live by regardless of noise or external scores.
            </p>
          </div>

          {journey.identity.personalValues.length > 0 ? (
            <div className="divide-y divide-[#24242C] border-y border-[#24242C]">
              {journey.identity.personalValues.map((val, idx) => (
                <div
                  key={val}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-[#FAFAFA] font-medium truncate">{val}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveValue(val)}
                    aria-label={`Remove value ${val}`}
                    className="text-[#71717A] hover:text-[#DC2626] p-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#71717A] py-2">
              No personal values added yet.
            </p>
          )}

          <form onSubmit={handleSubmitValue} className="flex gap-2">
            <input
              type="text"
              value={newValueText}
              onChange={(e) => setNewValueText(e.target.value)}
              placeholder="Add a principle (e.g., Integrity, Patience)..."
              className="flex-1 min-h-[40px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[40px] px-3.5 py-2 rounded-[2px] border border-[#24242C] hover:border-[#DC2626] bg-[#0B0B0E] text-xs font-mono text-[#FAFAFA] cursor-pointer shrink-0 whitespace-nowrap"
            >
              Add Value
            </button>
          </form>
        </div>

        {/* Active Personal Goals — Single Source of Truth (7 cols) */}
        <div className="lg:col-span-7 bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1">
              <span className="font-mono text-[11px] text-[#DC2626] font-semibold flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5" />
                <span>Synchronized with Daily Quests &amp; Focus Command</span>
              </span>
              <h3 className="font-display text-lg text-[#FAFAFA] tracking-tight">
                Active Direction &amp; Goals
              </h3>
            </div>

            <button
              type="button"
              onClick={onManageGoals}
              className="min-h-[38px] px-3.5 py-1.5 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 self-start whitespace-nowrap"
            >
              <Target className="w-3.5 h-3.5" />
              <span>Manage Goals</span>
            </button>
          </div>

          {activeUserGoals.length === 0 ? (
            <div className="bg-[#0B0B0E] border border-dashed border-[#24242C] rounded-[2px] p-5 text-xs text-[#A1A1AA] leading-relaxed">
              No active personal goals configured. Open Manage Goals to add or resume a goal — your Daily Quests and Focus targets will synchronize automatically.
            </div>
          ) : (
            <div className="space-y-4">
              {/* Primary Goal Spotlight */}
              {primaryGoal && (
                <div className="bg-[#0B0B0E] border border-[#383844] rounded-[2px] p-4 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                    <span className="text-[#DC2626] font-semibold inline-flex items-center gap-1">
                      <Star className="w-3 h-3 fill-[#DC2626]" />
                      Primary Goal
                    </span>
                    <span className="text-[#383844]" aria-hidden="true">·</span>
                    <span className="text-[#A1A1AA]">{primaryGoal.category}</span>
                    <span className="text-[#383844]" aria-hidden="true">·</span>
                    <span className="text-[#71717A] tabular-nums">Priority #{primaryGoal.priority}</span>
                  </div>
                  <p className="font-display text-base text-[#FAFAFA] leading-snug">
                    {primaryGoal.text}
                  </p>
                  {primaryGoal.target && (
                    <p className="text-xs font-mono text-[#71717A]">
                      Target: {primaryGoal.target}
                    </p>
                  )}
                </div>
              )}

              {/* Supporting Goals */}
              {supportingGoals.length > 0 && (
                <div className="space-y-1">
                  <span className="font-mono text-[10px] text-[#71717A] block pb-1">
                    Supporting Goals
                  </span>
                  <div className="divide-y divide-[#24242C] border-t border-[#24242C]">
                    {supportingGoals.map((goal) => (
                      <div
                        key={goal.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 text-[11px] font-mono text-[#71717A] tabular-nums">
                            <span>Priority #{goal.priority}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#A1A1AA]">{goal.category}</span>
                          </div>
                          <p className="text-xs sm:text-sm font-medium text-[#FAFAFA] break-words">
                            {goal.text}
                          </p>
                        </div>
                        {goal.target && (
                          <span className="text-[11px] font-mono text-[#71717A] shrink-0">
                            Target: {goal.target}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {(pausedUserGoals.length > 0 || archivedUserGoals.length > 0) && (
            <div className="pt-2 border-t border-[#24242C] text-[11px] font-mono text-[#71717A] tabular-nums">
              {pausedUserGoals.length} paused · {archivedUserGoals.length} archived in history
            </div>
          )}
        </div>
      </div>

      {/* =========================================================
          3. LONG-TERM AMBITIONS & SUPPORTING HABITS
          ========================================================= */}
      <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#24242C]">
          <div className="space-y-1">
            <span className="font-mono text-[11px] text-[#71717A] block">
              Long-Horizon Commitments
            </span>
            <h3 className="font-display text-lg text-[#FAFAFA] tracking-tight">
              Long-Term Ambitions
            </h3>
            <p className="text-xs text-[#A1A1AA] max-w-2xl leading-relaxed">
              Multi-month or multi-year ambitions connected to the person you are becoming. Completed ambitions enter your Journey Map permanently.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              onPlayClick();
              setShowAddAmbition((v) => !v);
            }}
            className="min-h-[38px] px-3.5 py-1.5 rounded-[2px] border border-[#24242C] hover:border-[#DC2626] bg-[#0B0B0E] text-xs font-mono text-[#FAFAFA] flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-auto whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-[#DC2626]" />
            <span>Add Ambition</span>
          </button>
        </div>

        {showAddAmbition && (
          <form
            onSubmit={handleSubmitAmbition}
            className="bg-[#0B0B0E] border border-[#383844] rounded-[2px] p-4 sm:p-5 space-y-3"
          >
            <input
              type="text"
              required
              value={ambTitle}
              onChange={(e) => setAmbTitle(e.target.value)}
              placeholder="Ambition title (e.g., Master organic chemistry, Launch an independent studio)"
              className="w-full min-h-[42px] bg-[#121216] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
            />
            <input
              type="text"
              value={ambWhy}
              onChange={(e) => setAmbWhy(e.target.value)}
              placeholder="Why does this matter to your future self?"
              className="w-full min-h-[42px] bg-[#121216] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
            />
            <input
              type="text"
              value={ambHabits}
              onChange={(e) => setAmbHabits(e.target.value)}
              placeholder="Supporting daily habits (comma separated, optional)"
              className="w-full min-h-[42px] bg-[#121216] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddAmbition(false)}
                className="min-h-[38px] px-3.5 py-1.5 text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[38px] px-4 py-1.5 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold cursor-pointer"
              >
                Save Ambition
              </button>
            </div>
          </form>
        )}

        {journey.identity.longTermAmbitions.length === 0 ? (
          <p className="text-xs text-[#71717A]">
            No long-term ambitions recorded yet. Add one whenever you want to articulate a multi-month direction.
          </p>
        ) : (
          <div className="divide-y divide-[#24242C]">
            {journey.identity.longTermAmbitions.map((amb) => (
              <div
                key={amb.id}
                className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
                    <span
                      className={
                        amb.status === 'completed'
                          ? 'text-[#DC2626] font-semibold'
                          : amb.status === 'paused'
                            ? 'text-[#71717A]'
                            : 'text-[#FAFAFA] font-semibold'
                      }
                    >
                      {amb.status === 'completed'
                        ? 'Completed'
                        : amb.status === 'paused'
                          ? 'Paused'
                          : 'Active'}
                    </span>
                    <span className="text-[#383844]" aria-hidden="true">·</span>
                    <span className="text-[#71717A]">
                      {amb.completedAt ? `Completed ${amb.completedAt}` : `Started ${amb.createdAt}`}
                    </span>
                  </div>

                  <h4
                    className={`text-sm font-semibold leading-snug ${
                      amb.status === 'completed' ? 'text-[#A1A1AA]' : 'text-[#FAFAFA]'
                    }`}
                  >
                    {amb.title}
                  </h4>

                  {amb.whyItMatters && (
                    <p className="text-xs text-[#A1A1AA] leading-relaxed">{amb.whyItMatters}</p>
                  )}

                  {amb.supportingHabits.length > 0 && (
                    <p className="text-[11px] font-mono text-[#71717A]">
                      Supporting habits: {amb.supportingHabits.join(' · ')}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {amb.status !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => onUpdateAmbitionStatus(amb.id, 'completed')}
                      className="min-h-[34px] px-2.5 py-1 rounded-[2px] border border-[#24242C] hover:border-[#DC2626] bg-[#0B0B0E] text-[11px] font-mono text-[#FAFAFA] flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3 h-3 text-[#DC2626]" />
                      <span>Complete</span>
                    </button>
                  )}

                  {amb.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => onUpdateAmbitionStatus(amb.id, 'paused')}
                      className="min-h-[34px] px-2.5 py-1 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] text-[11px] font-mono text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1 cursor-pointer"
                    >
                      <Pause className="w-3 h-3" />
                      <span>Pause</span>
                    </button>
                  )}

                  {amb.status === 'paused' && (
                    <button
                      type="button"
                      onClick={() => onUpdateAmbitionStatus(amb.id, 'active')}
                      className="min-h-[34px] px-2.5 py-1 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] text-[11px] font-mono text-[#FAFAFA] flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3 h-3 text-[#DC2626]" />
                      <span>Resume</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onRemoveAmbition(amb.id)}
                    aria-label={`Remove ambition ${amb.title}`}
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-[2px] border border-[#24242C] bg-[#0B0B0E] text-[#71717A] hover:text-[#DC2626] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
