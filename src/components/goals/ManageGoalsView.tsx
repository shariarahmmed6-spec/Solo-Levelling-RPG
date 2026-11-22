import React, { useMemo, useState } from 'react';
import { AppState, UserGoal, UserGoalStatus } from '../../types';
import {
  GOAL_CATEGORIES,
  GOAL_LIMITS,
  GoalDraftInput,
  getActiveUserGoals,
  getArchivedUserGoals,
  getGoalProgressStats,
  getGoalStatus,
  getPausedUserGoals,
  getPrimaryUserGoal,
  normalizeUserGoals
} from '../../data/goalManagementData';
import { detectCategory } from '../../utils/aiMissions';
import { playSound } from '../../utils/sound';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Compass,
  Edit3,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Star,
  Target,
  Trash2,
  X
} from 'lucide-react';

export interface ManageGoalsViewProps {
  state: AppState;
  soundEnabled: boolean;
  onAddGoal: (draft: GoalDraftInput) => { success: boolean; error?: string };
  onEditGoal: (goalId: string, updates: GoalDraftInput) => { success: boolean; error?: string };
  onPauseGoal: (goalId: string) => { success: boolean; error?: string; affectedActiveQuestsCount?: number };
  onResumeGoal: (goalId: string) => { success: boolean; error?: string };
  onArchiveGoal: (goalId: string) => { success: boolean; error?: string; affectedActiveQuestsCount?: number };
  onRestoreGoal: (goalId: string) => { success: boolean; error?: string };
  onDeleteGoal: (goalId: string) => { success: boolean; error?: string; affectedActiveQuestsCount?: number };
  onSetPrimaryGoal: (goalId: string) => { success: boolean; error?: string };
  onReorderGoal: (goalId: string, direction: 'up' | 'down') => { success: boolean; error?: string };
  onSyncQuests: () =>
    | Promise<{ success: boolean; message: string }>
    | { success: boolean; message: string }
    | void;
  onNavigateTab: (tab: string) => void;
}

type GoalFilterTab = 'all' | 'active' | 'paused' | 'archived';

const STATUS_LABEL: Record<UserGoalStatus, string> = {
  active: 'Active',
  paused: 'Paused',
  archived: 'Archived'
};

export const ManageGoalsView: React.FC<ManageGoalsViewProps> = ({
  state,
  soundEnabled,
  onAddGoal,
  onEditGoal,
  onPauseGoal,
  onResumeGoal,
  onArchiveGoal,
  onRestoreGoal,
  onDeleteGoal,
  onSetPrimaryGoal,
  onReorderGoal,
  onSyncQuests,
  onNavigateTab
}) => {
  const allGoals = useMemo(
    () => normalizeUserGoals(state.character?.goals),
    [state.character?.goals]
  );
  const activeGoals = useMemo(() => getActiveUserGoals(allGoals), [allGoals]);
  const pausedGoals = useMemo(() => getPausedUserGoals(allGoals), [allGoals]);
  const archivedGoals = useMemo(() => getArchivedUserGoals(allGoals), [allGoals]);
  const primaryGoal = useMemo(() => getPrimaryUserGoal(allGoals), [allGoals]);

  const [filterTab, setFilterTab] = useState<GoalFilterTab>('all');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add / Edit Form State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCategory, setDraftCategory] = useState<UserGoal['category']>('Personal Growth');
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [draftDescription, setDraftDescription] = useState('');
  const [draftTarget, setDraftTarget] = useState('');
  const [draftPriority, setDraftPriority] = useState<number>(activeGoals.length + 1);
  const [draftStatus, setDraftStatus] = useState<UserGoalStatus>('active');
  const [draftIsPrimary, setDraftIsPrimary] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Explicit Delete Confirmation Dialog & Sync State
  const [goalPendingDelete, setGoalPendingDelete] = useState<UserGoal | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const visibleGoals = useMemo(() => {
    switch (filterTab) {
      case 'active':
        return activeGoals;
      case 'paused':
        return pausedGoals;
      case 'archived':
        return archivedGoals;
      default:
        return allGoals;
    }
  }, [filterTab, allGoals, activeGoals, pausedGoals, archivedGoals]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
  };

  const resetForm = () => {
    setIsFormOpen(false);
    setEditingGoalId(null);
    setDraftTitle('');
    setDraftCategory('Personal Growth');
    setCategoryTouched(false);
    setDraftDescription('');
    setDraftTarget('');
    setDraftPriority(activeGoals.length + 1);
    setDraftStatus('active');
    setDraftIsPrimary(activeGoals.length === 0);
    setFormError(null);
  };

  const openAddForm = () => {
    playSound('click', soundEnabled);
    setEditingGoalId(null);
    setDraftTitle('');
    setDraftCategory('Personal Growth');
    setCategoryTouched(false);
    setDraftDescription('');
    setDraftTarget('');
    setDraftPriority(activeGoals.length + 1);
    setDraftStatus('active');
    setDraftIsPrimary(activeGoals.length === 0);
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (goal: UserGoal) => {
    playSound('click', soundEnabled);
    setEditingGoalId(goal.id);
    setDraftTitle(goal.text);
    setDraftCategory(goal.category);
    setCategoryTouched(true);
    setDraftDescription(goal.description || '');
    setDraftTarget(goal.target || '');
    setDraftPriority(goal.priority);
    setDraftStatus(getGoalStatus(goal));
    setDraftIsPrimary(Boolean(goal.isPrimary));
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleTitleChange = (value: string) => {
    setDraftTitle(value);
    if (!categoryTouched && value.trim().length >= 3) {
      setDraftCategory(detectCategory(value));
    }
    if (formError) setFormError(null);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: GoalDraftInput = {
      text: draftTitle.trim(),
      category: draftCategory,
      description: draftDescription.trim() || undefined,
      target: draftTarget.trim() || undefined,
      priority: draftPriority,
      status: editingGoalId ? draftStatus : draftStatus === 'archived' ? 'active' : draftStatus,
      isPrimary: draftStatus === 'active' ? draftIsPrimary : false
    };

    const res = editingGoalId ? onEditGoal(editingGoalId, payload) : onAddGoal(payload);
    if (!res.success) {
      setFormError(res.error || 'Could not save goal.');
      playSound('failure', soundEnabled);
      return;
    }

    playSound('click', soundEnabled);
    showToast(
      'success',
      editingGoalId
        ? `Updated "${payload.text}". Completed mission history remains untouched.`
        : `Added "${payload.text}". ${
            payload.status === 'active'
              ? 'Active goal is now eligible for Daily Quests and Focus Command.'
              : 'Saved in Paused Goals until you resume it.'
          }`
    );
    resetForm();
  };

  const handlePause = (goal: UserGoal) => {
    const res = onPauseGoal(goal.id);
    if (!res.success) {
      showToast('error', res.error || 'Unable to pause goal.');
      playSound('failure', soundEnabled);
      return;
    }
    playSound('click', soundEnabled);
    const activeNote =
      res.affectedActiveQuestsCount && res.affectedActiveQuestsCount > 0
        ? ` ${res.affectedActiveQuestsCount} unfinished linked mission${res.affectedActiveQuestsCount === 1 ? ' was' : 's were'} withdrawn from Daily Quests and Focus Command Center.`
        : '';
    showToast(
      'success',
      `Paused "${goal.text}". Future quest generation paused; completed history preserved.${activeNote}`
    );
  };

  const handleResume = (goal: UserGoal) => {
    const res = onResumeGoal(goal.id);
    if (!res.success) {
      showToast('error', res.error || 'Unable to resume goal.');
      playSound('failure', soundEnabled);
      return;
    }
    playSound('click', soundEnabled);
    showToast(
      'success',
      `Resumed "${goal.text}". Daily Quests and Focus Command Center have been updated automatically with zero duplicate or backdated quests.`
    );
  };

  const handleArchive = (goal: UserGoal) => {
    const res = onArchiveGoal(goal.id);
    if (!res.success) {
      showToast('error', res.error || 'Unable to archive goal.');
      playSound('failure', soundEnabled);
      return;
    }
    playSound('click', soundEnabled);
    const activeNote =
      res.affectedActiveQuestsCount && res.affectedActiveQuestsCount > 0
        ? ` ${res.affectedActiveQuestsCount} unfinished linked mission${res.affectedActiveQuestsCount === 1 ? '' : 's'} withdrawn from active lists.`
        : '';
    showToast(
      'success',
      `Archived "${goal.text}". Historical completed quests and earned rewards remain permanently intact.${activeNote}`
    );
  };

  const handleRestore = (goal: UserGoal) => {
    const res = onRestoreGoal(goal.id);
    if (!res.success) {
      showToast('error', res.error || 'Unable to restore goal.');
      playSound('failure', soundEnabled);
      return;
    }
    playSound('click', soundEnabled);
    showToast(
      'success',
      `Restored "${goal.text}" to Active Goals and synced eligible Daily Quests & Focus Command Center.`
    );
  };

  const handleSetPrimary = (goal: UserGoal) => {
    const res = onSetPrimaryGoal(goal.id);
    if (!res.success) {
      showToast('error', res.error || 'Unable to set Primary Goal.');
      playSound('failure', soundEnabled);
      return;
    }
    playSound('click', soundEnabled);
    showToast(
      'success',
      `"${goal.text}" is now your Primary Goal. All other active goals remain active.`
    );
  };

  const handleReorder = (goal: UserGoal, direction: 'up' | 'down') => {
    const res = onReorderGoal(goal.id, direction);
    if (!res.success) {
      showToast('error', res.error || 'Unable to change priority.');
      return;
    }
    playSound('click', soundEnabled);
  };

  const handleConfirmDelete = () => {
    if (!goalPendingDelete) return;
    const deletedTitle = goalPendingDelete.text;
    const res = onDeleteGoal(goalPendingDelete.id);
    setGoalPendingDelete(null);

    if (!res.success) {
      showToast('error', res.error || 'Unable to delete goal.');
      playSound('failure', soundEnabled);
      return;
    }
    playSound('click', soundEnabled);
    const withdrawnNote =
      res.affectedActiveQuestsCount && res.affectedActiveQuestsCount > 0
        ? ` ${res.affectedActiveQuestsCount} unfinished linked mission${res.affectedActiveQuestsCount === 1 ? ' was' : 's were'} withdrawn from Daily Quests and Focus Command Center.`
        : '';
    showToast(
      'success',
      `Removed "${deletedTitle}".${withdrawnNote} Completed mission history, XP, coins, and archives remain intact.`
    );
  };

  const handleSyncDailyQuests = async () => {
    if (isSyncing) return;
    playSound('click', soundEnabled);
    setIsSyncing(true);
    try {
      const result = await onSyncQuests();
      if (result && typeof result === 'object' && 'success' in result) {
        if (result.success) {
          showToast('success', result.message);
        } else {
          playSound('failure', soundEnabled);
          showToast('error', result.message);
        }
      } else {
        showToast(
          'success',
          'Reconciled Daily Quests and Focus Command Center with your active goals. Completed missions were preserved.'
        );
      }
    } catch (err: any) {
      playSound('failure', soundEnabled);
      showToast('error', err?.message || 'Unable to synchronize goals right now.');
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div id="manage-goals-root" className="space-y-6 pb-8">
      {/* Header & Summary */}
      <section className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#DC2626] font-semibold">
              <Target className="w-3.5 h-3.5 shrink-0" />
              <span>Unified Goal Command</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl text-[#FAFAFA] tracking-tight">
              Manage Goals
            </h1>
            <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
              Add, refine, prioritize, pause, or archive your goals as your circumstances evolve. Active goals drive Daily Quests and Focus Command without ever erasing your completed history.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={isSyncing}
              onClick={handleSyncDailyQuests}
              className="min-h-[42px] px-3.5 py-2 rounded-[2px] border border-[#24242C] hover:border-[#383844] bg-[#0B0B0E] hover:bg-[#19191F] text-xs font-mono text-[#FAFAFA] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-wait"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#DC2626] ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : 'Sync Daily Quests'}</span>
            </button>
            <button
              type="button"
              onClick={openAddForm}
              className="min-h-[42px] px-4 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add New Goal</span>
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-[#24242C] font-mono tabular-nums">
          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3.5">
            <span className="text-[10px] text-[#71717A] uppercase tracking-wider block">
              Active Goals
            </span>
            <span className="text-lg font-bold text-[#FAFAFA] mt-0.5 block">
              {activeGoals.length}
            </span>
          </div>
          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3.5">
            <span className="text-[10px] text-[#71717A] uppercase tracking-wider block">
              Paused
            </span>
            <span className="text-lg font-bold text-[#A1A1AA] mt-0.5 block">
              {pausedGoals.length}
            </span>
          </div>
          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3.5">
            <span className="text-[10px] text-[#71717A] uppercase tracking-wider block">
              Archived History
            </span>
            <span className="text-lg font-bold text-[#A1A1AA] mt-0.5 block">
              {archivedGoals.length}
            </span>
          </div>
          <div className="bg-[#0B0B0E] border border-[#DC2626]/50 rounded-[2px] p-3.5">
            <span className="text-[10px] text-[#DC2626] uppercase tracking-wider font-semibold block">
              Primary Goal
            </span>
            <span className="text-xs font-sans font-semibold text-[#FAFAFA] mt-1 block truncate">
              {primaryGoal ? primaryGoal.text : 'None active'}
            </span>
          </div>
        </div>
      </section>

      {/* Inline Feedback Notice */}
      {feedback && (
        <div
          role="status"
          className={`px-4 py-3 rounded-[2px] border flex items-center justify-between gap-3 text-xs font-mono ${
            feedback.type === 'error'
              ? 'bg-[#121216] border-[#DC2626] text-[#FAFAFA]'
              : 'bg-[#121216] border-[#383844] text-[#FAFAFA]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {feedback.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#DC2626] shrink-0" />
            )}
            <span className="leading-snug">{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[10px] uppercase tracking-wider text-[#71717A] hover:text-[#FAFAFA] cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Add / Edit Goal Form Panel */}
      {isFormOpen && (
        <form
          id="goal-editor-form"
          onSubmit={handleSubmitForm}
          className="bg-[#121216] border border-[#DC2626]/50 rounded-[2px] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-3 border-b border-[#24242C] pb-3">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#DC2626] font-semibold block">
                {editingGoalId ? 'Update Goal Specification' : 'New Goal Specification'}
              </span>
              <h2 className="font-display text-base text-[#FAFAFA] mt-0.5">
                {editingGoalId ? 'Edit Existing Goal' : 'Add New Goal'}
              </h2>
            </div>
            <button
              type="button"
              onClick={resetForm}
              aria-label="Close goal editor"
              className="w-8 h-8 flex items-center justify-center rounded-[2px] border border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {formError && (
            <div className="px-3.5 py-2.5 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626] text-xs font-mono text-[#FAFAFA] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-7 space-y-1.5">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA]">
                Goal Name *
              </label>
              <input
                type="text"
                required
                maxLength={GOAL_LIMITS.maxTitleLength}
                value={draftTitle}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="e.g., Achieve 95%+ on Final Exams, Run a Half Marathon, Launch SaaS MVP"
                className="w-full min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
              />
            </div>

            <div className="md:col-span-5 space-y-1.5">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA]">
                Category *
              </label>
              <select
                value={draftCategory}
                onChange={(e) => {
                  setDraftCategory(e.target.value as UserGoal['category']);
                  setCategoryTouched(true);
                }}
                className="w-full min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] focus:outline-none"
              >
                {GOAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-6 space-y-1.5">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA]">
                Target / Measurable Outcome (Optional)
              </label>
              <input
                type="text"
                maxLength={GOAL_LIMITS.maxTargetLength}
                value={draftTarget}
                onChange={(e) => setDraftTarget(e.target.value)}
                placeholder="e.g., 200 focused study hours by November, 5km under 24 minutes"
                className="w-full min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
              />
            </div>

            <div className="md:col-span-3 space-y-1.5">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA]">
                Priority Rank
              </label>
              <input
                type="number"
                min={1}
                max={GOAL_LIMITS.maxGoalsPerUser}
                value={draftPriority}
                onChange={(e) => setDraftPriority(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-full min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs font-mono tabular-nums text-[#FAFAFA] focus:outline-none"
              />
            </div>

            <div className="md:col-span-3 space-y-1.5">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA]">
                Status
              </label>
              <select
                value={draftStatus}
                onChange={(e) => {
                  const nextStatus = e.target.value as UserGoalStatus;
                  setDraftStatus(nextStatus);
                  if (nextStatus !== 'active') {
                    setDraftIsPrimary(false);
                  }
                }}
                className="w-full min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] focus:outline-none"
              >
                <option value="active">Active (Generates Daily Quests)</option>
                <option value="paused">Paused (No New Quests)</option>
                {editingGoalId && <option value="archived">Archived (History Only)</option>}
              </select>
            </div>

            <div className="md:col-span-12 space-y-1.5">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA]">
                Description / Why This Matters (Optional)
              </label>
              <textarea
                rows={2}
                maxLength={GOAL_LIMITS.maxDescriptionLength}
                value={draftDescription}
                onChange={(e) => setDraftDescription(e.target.value)}
                placeholder="Context, milestones, or personal motivation for this goal..."
                className="w-full bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none resize-y"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#24242C] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label
              className={`flex items-center gap-2 text-xs select-none ${
                draftStatus !== 'active'
                  ? 'opacity-45 cursor-not-allowed text-[#71717A]'
                  : 'cursor-pointer text-[#FAFAFA]'
              }`}
            >
              <input
                type="checkbox"
                disabled={draftStatus !== 'active'}
                checked={draftIsPrimary && draftStatus === 'active'}
                onChange={(e) => setDraftIsPrimary(e.target.checked)}
                className="rounded-[2px] accent-[#DC2626]"
              />
              <span className="font-mono text-[11px] uppercase tracking-wider">
                Designate as Primary Goal
              </span>
            </label>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[40px] px-4 py-2 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] uppercase tracking-wider cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-5 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer"
              >
                {editingGoalId ? 'Save Changes' : 'Create Goal'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#24242C]">
        <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Filter goals by status">
          {(
            [
              { id: 'all', label: 'All Goals', count: allGoals.length },
              { id: 'active', label: 'Active', count: activeGoals.length },
              { id: 'paused', label: 'Paused', count: pausedGoals.length },
              { id: 'archived', label: 'Archived', count: archivedGoals.length }
            ] as const
          ).map((tab) => {
            const isActive = filterTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setFilterTab(tab.id);
                  playSound('click', soundEnabled);
                }}
                className={`min-h-[42px] px-3.5 py-2 border-b-2 font-mono text-xs font-semibold uppercase tracking-wider whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer transition-colors tabular-nums ${
                  isActive
                    ? 'border-[#DC2626] text-[#FAFAFA]'
                    : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
                }`}
              >
                <span>{tab.label}</span>
                <span className={`text-[10px] ${isActive ? 'text-[#DC2626]' : 'text-[#71717A]'}`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            playSound('click', soundEnabled);
            onNavigateTab('quests');
          }}
          className="mb-1.5 min-h-[34px] px-3 py-1 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] hover:bg-[#19191F] text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Compass className="w-3.5 h-3.5 text-[#DC2626]" />
          <span>View Daily Quests</span>
        </button>
      </div>

      {/* Goals List */}
      {visibleGoals.length === 0 ? (
        <div className="bg-[#121216] border border-dashed border-[#24242C] rounded-[2px] p-8 text-center space-y-3">
          <p className="text-sm font-medium text-[#FAFAFA]">
            {filterTab === 'all'
              ? 'No personal goals defined yet.'
              : filterTab === 'active'
                ? 'No active goals right now.'
                : filterTab === 'paused'
                  ? 'No paused goals.'
                  : 'No archived goals yet.'}
          </p>
          <p className="text-xs text-[#A1A1AA] max-w-md mx-auto leading-relaxed">
            {filterTab === 'archived'
              ? 'Goals you archive stay visible here along with their completed mission records and earned progress.'
              : 'Add a goal to guide your Daily Quests, Focus Command Center sessions, and Dashboard direction.'}
          </p>
          {filterTab !== 'archived' && (
            <button
              type="button"
              onClick={openAddForm}
              className="min-h-[40px] px-4 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Your First Goal</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {visibleGoals.map((goal) => {
            const status = getGoalStatus(goal);
            const isPrimary = status === 'active' && Boolean(goal.isPrimary);
            const activeIdx = activeGoals.findIndex((g) => g.id === goal.id);
            const stats = getGoalProgressStats(goal, state);

            return (
              <article
                key={goal.id}
                id={`goal-card-${goal.id}`}
                data-goal-status={status}
                data-goal-primary={isPrimary ? 'true' : 'false'}
                className={`bg-[#121216] border rounded-[2px] p-4 sm:p-5 space-y-4 transition-colors ${
                  isPrimary
                    ? 'border-[#DC2626]/50'
                    : status === 'archived'
                      ? 'border-[#24242C] opacity-80'
                      : 'border-[#24242C]'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  {/* Left Info Block */}
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono uppercase tracking-wider tabular-nums">
                      {isPrimary && (
                        <span className="inline-flex items-center gap-1 text-[#DC2626] font-semibold">
                          <Star className="w-3 h-3 fill-[#DC2626]" />
                          <span>Primary Goal</span>
                        </span>
                      )}
                      {status === 'active' && (
                        <>
                          {isPrimary && <span className="text-[#383844]">·</span>}
                          <span className="text-[#FAFAFA]">Priority #{goal.priority}</span>
                        </>
                      )}
                      <span className="text-[#383844]">·</span>
                      <span className="text-[#A1A1AA]">{goal.category}</span>
                      <span className="text-[#383844]">·</span>
                      <span
                        className={
                          status === 'active'
                            ? 'text-[#FAFAFA]'
                            : status === 'paused'
                              ? 'text-[#A1A1AA]'
                              : 'text-[#71717A]'
                        }
                      >
                        {STATUS_LABEL[status]}
                      </span>
                    </div>

                    <h3 className="text-base font-semibold text-[#FAFAFA] leading-snug break-words">
                      {goal.text}
                    </h3>

                    {goal.description && (
                      <p className="text-xs text-[#A1A1AA] leading-relaxed max-w-3xl break-words">
                        {goal.description}
                      </p>
                    )}

                    {goal.target && (
                      <div className="inline-flex items-center gap-2 text-xs text-[#FAFAFA] bg-[#0B0B0E] border border-[#24242C] rounded-[2px] px-3 py-1.5">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                          Target
                        </span>
                        <span className="break-words">{goal.target}</span>
                      </div>
                    )}
                  </div>

                  {/* Right Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {status === 'active' && (
                      <>
                        {!isPrimary && (
                          <button
                            type="button"
                            onClick={() => handleSetPrimary(goal)}
                            className="min-h-[36px] px-2.5 py-1.5 rounded-[2px] border border-[#24242C] hover:border-[#DC2626] bg-[#0B0B0E] hover:bg-[#19191F] text-[10px] font-mono uppercase tracking-wider text-[#FAFAFA] flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Star className="w-3 h-3 text-[#DC2626]" />
                            <span>Set Primary</span>
                          </button>
                        )}
                        {activeGoals.length > 1 && (
                          <div className="inline-flex items-center border border-[#24242C] bg-[#0B0B0E] rounded-[2px] divide-x divide-[#24242C]">
                            <button
                              type="button"
                              disabled={activeIdx <= 0}
                              onClick={() => handleReorder(goal, 'up')}
                              aria-label={`Raise priority of ${goal.text}`}
                              title="Higher Priority"
                              className="min-h-[36px] min-w-[34px] flex items-center justify-center text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#19191F] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed transition-colors"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={activeIdx < 0 || activeIdx >= activeGoals.length - 1}
                              onClick={() => handleReorder(goal, 'down')}
                              aria-label={`Lower priority of ${goal.text}`}
                              title="Lower Priority"
                              className="min-h-[36px] min-w-[34px] flex items-center justify-center text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#19191F] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed transition-colors"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </>
                    )}

                    {status !== 'archived' && (
                      <button
                        type="button"
                        onClick={() => openEditForm(goal)}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-[2px] border border-[#24242C] hover:border-[#383844] bg-[#0B0B0E] hover:bg-[#19191F] text-[10px] font-mono uppercase tracking-wider text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                    )}

                    {status === 'active' && (
                      <button
                        type="button"
                        onClick={() => handlePause(goal)}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-[2px] border border-[#24242C] hover:border-[#383844] bg-[#0B0B0E] hover:bg-[#19191F] text-[10px] font-mono uppercase tracking-wider text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Pause className="w-3 h-3" />
                        <span>Pause</span>
                      </button>
                    )}

                    {status === 'paused' && (
                      <button
                        type="button"
                        onClick={() => handleResume(goal)}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-[2px] border border-[#DC2626] bg-[#0B0B0E] hover:bg-[#19191F] text-[10px] font-mono uppercase tracking-wider text-[#FAFAFA] flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Play className="w-3 h-3 text-[#DC2626]" />
                        <span>Resume</span>
                      </button>
                    )}

                    {status !== 'archived' ? (
                      <button
                        type="button"
                        onClick={() => handleArchive(goal)}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-[2px] border border-[#24242C] hover:border-[#383844] bg-[#0B0B0E] hover:bg-[#19191F] text-[10px] font-mono uppercase tracking-wider text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Archive className="w-3 h-3" />
                        <span>Archive</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRestore(goal)}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-[2px] border border-[#383844] hover:border-[#DC2626] bg-[#0B0B0E] hover:bg-[#19191F] text-[10px] font-mono uppercase tracking-wider text-[#FAFAFA] flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <RotateCcw className="w-3 h-3 text-[#DC2626]" />
                        <span>Restore</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        playSound('click', soundEnabled);
                        setGoalPendingDelete(goal);
                      }}
                      aria-label={`Delete ${goal.text}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[2px] border border-[#24242C] hover:border-[#DC2626] bg-[#0B0B0E] hover:bg-[#19191F] text-[#71717A] hover:text-[#DC2626] cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Progress & Quest Linkage Footer */}
                <div className="pt-3 border-t border-[#24242C] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#71717A] tabular-nums">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>
                      Track: <strong className="text-[#A1A1AA] font-normal">{goal.missionName}</strong>
                    </span>
                    <span className="text-[#383844]">·</span>
                    <span>{stats.openQuestsCount} open today</span>
                    <span className="text-[#383844]">·</span>
                    <span className="text-[#FAFAFA]">{stats.completedQuestsCount} completed</span>
                    {stats.focusedMinutes > 0 && (
                      <>
                        <span className="text-[#383844]">·</span>
                        <span className="inline-flex items-center gap-1 text-[#A1A1AA]">
                          <Clock className="w-3 h-3" />
                          {stats.focusedMinutes}m focused
                        </span>
                      </>
                    )}
                  </div>

                  <span className="text-[10px] uppercase tracking-wider text-[#71717A]">
                    {status === 'active'
                      ? 'Eligible for Daily Quests'
                      : status === 'paused'
                        ? 'Quest Generation Paused'
                        : 'Preserved in History'}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Explicit Delete Confirmation Modal */}
      {goalPendingDelete && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-goal-dialog-title"
          onClick={() => setGoalPendingDelete(null)}
        >
          <div
            className="w-full max-w-md bg-[#121216] border border-[#DC2626]/50 rounded-[2px] p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
              </div>
              <div className="space-y-1 min-w-0">
                <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#DC2626] font-semibold block">
                  Confirm Goal Removal
                </span>
                <h2
                  id="delete-goal-dialog-title"
                  className="font-display text-base text-[#FAFAFA]"
                >
                  Remove &ldquo;{goalPendingDelete.text}&rdquo;?
                </h2>
              </div>
            </div>

            <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3.5 space-y-2 text-xs text-[#A1A1AA] leading-relaxed">
              <p>
                Removing this goal immediately withdraws its unfinished linked missions from Daily Quests and Focus Command Center, and stops future quest generation for it.
              </p>
              <p className="text-[#FAFAFA]">
                Protected History: Your completed missions, earned XP, coins, level progression, and Focus session logs will NOT be deleted.
              </p>
              <p className="text-[11px] text-[#71717A]">
                Tip: If you want to keep this goal visible for later reflection, choose Archive instead.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setGoalPendingDelete(null)}
                className="min-h-[40px] px-3.5 py-2 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] uppercase tracking-wider cursor-pointer"
              >
                Cancel
              </button>
              {getGoalStatus(goalPendingDelete) !== 'archived' && (
                <button
                  type="button"
                  onClick={() => {
                    const target = goalPendingDelete;
                    setGoalPendingDelete(null);
                    handleArchive(target);
                  }}
                  className="min-h-[40px] px-3.5 py-2 rounded-[2px] border border-[#383844] bg-[#0B0B0E] hover:bg-[#19191F] text-xs font-mono text-[#FAFAFA] uppercase tracking-wider cursor-pointer"
                >
                  Archive Instead
                </button>
              )}
              <button
                type="button"
                data-important-action="true"
                onClick={handleConfirmDelete}
                className="min-h-[40px] px-4 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer"
              >
                Remove Goal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageGoalsView;
