import React, { useEffect, useState } from 'react';
import { PersonalTask, PersonalTaskPriority, UserGoal } from '../../types';
import { PersonalTaskDraft } from '../../data/dailyPlanData';
import { Plus, SlidersHorizontal, X } from 'lucide-react';

export interface PersonalTaskComposerProps {
  availableCategories: string[];
  activeGoals: UserGoal[];
  editingTask?: PersonalTask | null;
  onSubmitTask: (draft: PersonalTaskDraft, editingTaskId?: string) => void;
  onCancelEdit?: () => void;
  initialExpanded?: boolean;
}

const DURATION_PRESETS = [15, 25, 30, 45, 60, 90, 120];

export const PersonalTaskComposer: React.FC<PersonalTaskComposerProps> = ({
  availableCategories,
  activeGoals,
  editingTask = null,
  onSubmitTask,
  onCancelEdit,
  initialExpanded = false
}) => {
  const [title, setTitle] = useState(editingTask?.title || '');
  const [description, setDescription] = useState(editingTask?.description || '');
  const [category, setCategory] = useState(editingTask?.category || 'Personal');
  const [customCategoryInput, setCustomCategoryInput] = useState('');
  const [useCustomCategory, setUseCustomCategory] = useState(false);
  const [priority, setPriority] = useState<PersonalTaskPriority>(editingTask?.priority || 'medium');
  const [estimatedMinutes, setEstimatedMinutes] = useState<string>(
    editingTask?.estimatedMinutes ? String(editingTask.estimatedMinutes) : ''
  );
  const [deadline, setDeadline] = useState(editingTask?.deadline || '');
  const [reminder, setReminder] = useState(editingTask?.reminder || '');
  const [linkedGoalId, setLinkedGoalId] = useState(editingTask?.linkedGoalId || '');
  const [showOptions, setShowOptions] = useState<boolean>(Boolean(editingTask) || initialExpanded);

  useEffect(() => {
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description || '');
      setCategory(editingTask.category || 'Personal');
      setUseCustomCategory(false);
      setCustomCategoryInput('');
      setPriority(editingTask.priority);
      setEstimatedMinutes(editingTask.estimatedMinutes ? String(editingTask.estimatedMinutes) : '');
      setDeadline(editingTask.deadline || '');
      setReminder(editingTask.reminder || '');
      setLinkedGoalId(editingTask.linkedGoalId || '');
      setShowOptions(true);
    }
  }, [editingTask]);

  const resetFields = () => {
    setTitle('');
    setDescription('');
    setCategory('Personal');
    setCustomCategoryInput('');
    setUseCustomCategory(false);
    setPriority('medium');
    setEstimatedMinutes('');
    setDeadline('');
    setReminder('');
    setLinkedGoalId('');
    setShowOptions(false);
  };

  const lastSubmitRef = React.useRef<{ key: string; at: number } | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    const now = Date.now();
    const dedupeKey = `${editingTask?.id || 'new'}::${trimmed.toLowerCase()}`;
    if (
      lastSubmitRef.current &&
      lastSubmitRef.current.key === dedupeKey &&
      now - lastSubmitRef.current.at < 600
    ) {
      return;
    }
    lastSubmitRef.current = { key: dedupeKey, at: now };

    const resolvedCategory =
      useCustomCategory && customCategoryInput.trim().length > 0
        ? customCategoryInput.trim()
        : category;

    const matchedGoal = activeGoals.find((g) => g.id === linkedGoalId);
    const parsedMinutes =
      estimatedMinutes.trim().length > 0 ? Number(estimatedMinutes) : undefined;

    onSubmitTask(
      {
        title: trimmed,
        description: description.trim() || undefined,
        category: resolvedCategory,
        priority,
        estimatedMinutes:
          parsedMinutes && Number.isFinite(parsedMinutes) && parsedMinutes > 0
            ? parsedMinutes
            : undefined,
        deadline: deadline.trim() || undefined,
        reminder: reminder.trim() || undefined,
        linkedGoalId: matchedGoal?.id || undefined,
        linkedGoalTitle: matchedGoal?.text || undefined
      },
      editingTask?.id
    );

    if (editingTask) {
      onCancelEdit?.();
    } else {
      resetFields();
    }
  };

  return (
    <form
      id={editingTask ? `personal-task-edit-form-${editingTask.id}` : 'personal-task-composer'}
      onSubmit={handleSubmit}
      className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3 sm:p-3.5 space-y-3"
    >
      {editingTask && (
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#24242C]">
          <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#FAFAFA] font-semibold">
            Edit Task
          </span>
          {onCancelEdit && (
            <button
              type="button"
              onClick={onCancelEdit}
              aria-label="Cancel editing task"
              className="w-7 h-7 flex items-center justify-center text-[#71717A] hover:text-[#FAFAFA] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Primary Quick-Add Row */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a personal task for today..."
          maxLength={160}
          required
          aria-label="Personal task title"
          className="flex-1 min-w-0 min-h-[42px] bg-[#08080A] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs sm:text-[13px] text-[#FAFAFA] placeholder:text-[#71717A] outline-none"
        />

        <div className="flex items-center gap-1.5 shrink-0">
          <select
            aria-label="Task priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as PersonalTaskPriority)}
            className="min-h-[42px] bg-[#08080A] border border-[#24242C] focus:border-[#383844] rounded-[2px] px-2.5 text-[11px] font-mono text-[#FAFAFA] outline-none cursor-pointer"
          >
            <option value="high">High Priority</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          {!editingTask && (
            <button
              type="button"
              aria-expanded={showOptions}
              onClick={() => setShowOptions((prev) => !prev)}
              title="Task details & options"
              className={`min-h-[42px] px-2.5 border rounded-[2px] text-[11px] font-mono uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                showOptions
                  ? 'border-[#383844] bg-[#19191F] text-[#FAFAFA]'
                  : 'border-[#24242C] bg-[#08080A] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#383844]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Details</span>
            </button>
          )}

          <button
            type="submit"
            className="min-h-[42px] flex-1 sm:flex-initial px-4 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] rounded-[2px] text-[11px] font-mono font-semibold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{editingTask ? 'Save Task' : 'Add Task'}</span>
          </button>
        </div>
      </div>

      {/* Expandable Full Task Fields */}
      {showOptions && (
        <div className="pt-3 border-t border-[#24242C] space-y-3">
          <div className="space-y-1">
            <label className="block text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
              Description (Optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notes, steps, or context for this task..."
              maxLength={800}
              className="w-full bg-[#08080A] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] outline-none resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {/* Category + Custom Category Option */}
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                  Category
                </label>
                <button
                  type="button"
                  onClick={() => setUseCustomCategory((prev) => !prev)}
                  className="text-[10px] font-mono text-[#DC2626] hover:text-[#FAFAFA] cursor-pointer"
                >
                  {useCustomCategory ? 'Use list' : '+ Custom'}
                </button>
              </div>
              {useCustomCategory ? (
                <input
                  type="text"
                  value={customCategoryInput}
                  onChange={(e) => setCustomCategoryInput(e.target.value)}
                  placeholder="e.g. Research"
                  maxLength={40}
                  className="w-full min-h-[38px] bg-[#08080A] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] outline-none"
                />
              ) : (
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[38px] bg-[#08080A] border border-[#24242C] rounded-[2px] px-2.5 text-xs text-[#FAFAFA] outline-none"
                >
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Estimated Duration */}
            <div className="space-y-1">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                Est. Duration (Min)
              </label>
              <input
                type="number"
                min={5}
                max={720}
                step={5}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
                placeholder="e.g. 45"
                className="w-full min-h-[38px] bg-[#08080A] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-2.5 text-xs font-mono tabular-nums text-[#FAFAFA] placeholder:text-[#71717A] outline-none"
              />
              <div className="flex flex-wrap gap-1 pt-0.5">
                {DURATION_PRESETS.slice(0, 5).map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setEstimatedMinutes(String(mins))}
                    className={`px-1.5 py-0.5 text-[10px] font-mono rounded-[2px] border cursor-pointer transition-colors ${
                      estimatedMinutes === String(mins)
                        ? 'border-[#DC2626] text-[#FAFAFA] bg-[#19191F]'
                        : 'border-[#24242C] text-[#71717A] hover:text-[#FAFAFA]'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Deadline */}
            <div className="space-y-1">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                Deadline (Optional)
              </label>
              <input
                type="text"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                placeholder="e.g. 18:00 or Friday"
                maxLength={40}
                className="w-full min-h-[38px] bg-[#08080A] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] outline-none"
              />
            </div>

            {/* Optional Reminder */}
            <div className="space-y-1">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                Reminder (Optional)
              </label>
              <input
                type="text"
                value={reminder}
                onChange={(e) => setReminder(e.target.value)}
                placeholder="e.g. 09:30 AM"
                maxLength={80}
                className="w-full min-h-[38px] bg-[#08080A] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] outline-none"
              />
            </div>
          </div>

          {/* Optional Goal Link */}
          {activeGoals.length > 0 && (
            <div className="space-y-1">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                Link to Active Goal (Optional — Tasks Stay Independent)
              </label>
              <select
                value={linkedGoalId}
                onChange={(e) => setLinkedGoalId(e.target.value)}
                className="w-full min-h-[38px] bg-[#08080A] border border-[#24242C] rounded-[2px] px-2.5 text-xs text-[#FAFAFA] outline-none"
              >
                <option value="">No linked goal</option>
                {activeGoals.map((goal) => (
                  <option key={goal.id} value={goal.id}>
                    {goal.text}
                  </option>
                ))}
              </select>
            </div>
          )}

          {editingTask && onCancelEdit && (
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onCancelEdit}
                className="min-h-[36px] px-3.5 text-xs font-mono uppercase tracking-wider text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[36px] px-4 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] rounded-[2px] text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          )}
        </div>
      )}
    </form>
  );
};
