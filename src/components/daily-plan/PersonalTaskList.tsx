import React, { useMemo, useState } from 'react';
import {
  FocusSessionRecord,
  PersonalTask,
  PersonalTaskPriority,
  UserGoal
} from '../../types';
import {
  PersonalTaskDraft,
  PersonalTaskFilter,
  filterDailyPlanTasks,
  getCarryOverCandidateTasks,
  getDailyTaskHistoryByDate,
  getTaskAccumulatedFocusMinutes,
  getTodayPlanTasks,
  getUpcomingPersonalTasks
} from '../../data/dailyPlanData';
import { formatDurationHuman } from '../../data/focusCommandData';
import { PersonalTaskComposer } from './PersonalTaskComposer';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bell,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Edit3,
  GripVertical,
  History,
  Play,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  X
} from 'lucide-react';

export interface PersonalTaskListProps {
  tasks: PersonalTask[];
  todayStr: string;
  availableCategories: string[];
  activeGoals: UserGoal[];
  focusSessions: FocusSessionRecord[];
  activeFocusTaskId?: string | null;
  undoBannerTask?: { id: string; title: string } | null;
  onCreateTask: (draft: PersonalTaskDraft) => void;
  onUpdateTask: (taskId: string, updates: PersonalTaskDraft) => void;
  onDeleteTask: (taskId: string) => void;
  onToggleTaskComplete: (taskId: string, nextCompleted: boolean) => void;
  onUndoComplete?: (taskId: string) => void;
  onDismissUndo?: () => void;
  onDuplicateTask: (taskId: string) => void;
  onMoveTaskToTomorrow: (taskId: string) => void;
  onMoveTaskToToday: (taskId: string) => void;
  onCarryOverTask?: (taskId: string) => void;
  onCarryOverAll?: () => void;
  onDismissCarryOver?: (taskId: string) => void;
  onReorderTasks: (sourceTaskId: string, targetTaskId: string) => void;
  onMoveTaskStep: (taskId: string, direction: 'up' | 'down', visibleIds: string[]) => void;
  onStartFocusForTask?: (task: PersonalTask) => void;
  initialExpandedTaskIds?: string[];
  initialFilter?: PersonalTaskFilter;
  initialComposerOpen?: boolean;
}

const FILTER_TABS: { id: PersonalTaskFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'completed', label: 'Completed' },
  { id: 'high', label: 'High Priority' }
];

export const PersonalTaskList: React.FC<PersonalTaskListProps> = ({
  tasks,
  todayStr,
  availableCategories,
  activeGoals,
  focusSessions,
  activeFocusTaskId = null,
  undoBannerTask = null,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onToggleTaskComplete,
  onUndoComplete,
  onDismissUndo,
  onDuplicateTask,
  onMoveTaskToTomorrow,
  onMoveTaskToToday,
  onCarryOverTask,
  onCarryOverAll,
  onDismissCarryOver,
  onReorderTasks,
  onMoveTaskStep,
  onStartFocusForTask,
  initialExpandedTaskIds = [],
  initialFilter = 'all',
  initialComposerOpen = true
}) => {
  const [filter, setFilter] = useState<PersonalTaskFilter>(initialFilter);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [showComposer, setShowComposer] = useState<boolean>(initialComposerOpen);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set(initialExpandedTaskIds));
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverTaskId, setDragOverTaskId] = useState<string | null>(null);
  const [showCompletedSection, setShowCompletedSection] = useState<boolean>(true);
  const [showUpcoming, setShowUpcoming] = useState<boolean>(false);
  const [showHistory, setShowHistory] = useState<boolean>(false);

  const todayTasks = useMemo(() => getTodayPlanTasks(tasks, todayStr), [tasks, todayStr]);
  const carryOverCandidates = useMemo(
    () => getCarryOverCandidateTasks(tasks, todayStr),
    [tasks, todayStr]
  );
  const upcomingTasks = useMemo(() => getUpcomingPersonalTasks(tasks, todayStr), [tasks, todayStr]);
  const dailyHistoryGroups = useMemo(
    () => getDailyTaskHistoryByDate(tasks, todayStr),
    [tasks, todayStr]
  );

  const filteredTasks = useMemo(
    () => filterDailyPlanTasks(todayTasks, filter, categoryFilter),
    [todayTasks, filter, categoryFilter]
  );

  const pendingTasks = useMemo(
    () => filteredTasks.filter((t) => !t.completed),
    [filteredTasks]
  );
  const completedTodayTasks = useMemo(
    () => filteredTasks.filter((t) => t.completed),
    [filteredTasks]
  );

  const pendingVisibleIds = useMemo(() => pendingTasks.map((t) => t.id), [pendingTasks]);

  const toggleExpand = (taskId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const priorityTextClass = (priority: PersonalTaskPriority) => {
    if (priority === 'high') return 'text-[#DC2626] font-semibold';
    if (priority === 'medium') return 'text-[#FAFAFA]';
    return 'text-[#71717A]';
  };

  const priorityLabel = (priority: PersonalTaskPriority) =>
    priority === 'high' ? 'High' : priority === 'medium' ? 'Medium' : 'Low';

  const handleSubmitComposer = (draft: PersonalTaskDraft, targetEditId?: string) => {
    if (targetEditId) {
      onUpdateTask(targetEditId, draft);
      setEditingTaskId(null);
    } else {
      onCreateTask(draft);
    }
  };

  const renderTaskRow = (
    task: PersonalTask,
    idx: number,
    listLength: number,
    reorderVisibleIds: string[],
    allowReorder: boolean
  ) => {
    const isExpanded = expandedIds.has(task.id);
    const isEditing = editingTaskId === task.id;
    const focusedMinutes = getTaskAccumulatedFocusMinutes(task.id, focusSessions);
    const isActiveFocusTarget = activeFocusTaskId === task.id;
    const detailsId = `personal-task-details-${task.id}`;
    const isDragTarget = allowReorder && dragOverTaskId === task.id && draggedTaskId !== task.id;

    if (isEditing) {
      return (
        <div key={task.id} className="py-3">
          <PersonalTaskComposer
            availableCategories={availableCategories}
            activeGoals={activeGoals}
            editingTask={task}
            onSubmitTask={handleSubmitComposer}
            onCancelEdit={() => setEditingTaskId(null)}
          />
        </div>
      );
    }

    return (
      <div
        key={task.id}
        id={`personal-task-row-${task.id}`}
        draggable={allowReorder}
        onDragStart={(e) => {
          if (!allowReorder) return;
          setDraggedTaskId(task.id);
          e.dataTransfer.effectAllowed = 'move';
          try {
            e.dataTransfer.setData('text/plain', task.id);
          } catch {
            // Non-fatal in restricted environments
          }
        }}
        onDragOver={(e) => {
          if (!allowReorder) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (dragOverTaskId !== task.id) setDragOverTaskId(task.id);
        }}
        onDragLeave={() => {
          if (dragOverTaskId === task.id) setDragOverTaskId(null);
        }}
        onDrop={(e) => {
          if (!allowReorder) return;
          e.preventDefault();
          const sourceId = draggedTaskId || e.dataTransfer.getData('text/plain');
          if (sourceId && sourceId !== task.id) {
            onReorderTasks(sourceId, task.id);
          }
          setDraggedTaskId(null);
          setDragOverTaskId(null);
        }}
        onDragEnd={() => {
          setDraggedTaskId(null);
          setDragOverTaskId(null);
        }}
        className={`transition-colors ${
          isDragTarget
            ? 'border-t-2 border-t-[#DC2626] bg-[#19191F]'
            : isExpanded
              ? 'bg-[#0B0B0E]'
              : 'hover:bg-[#19191F]'
        }`}
      >
        {/* Compact Row: Checkbox | Title | Priority | Optional Time | Focus / Edit / More */}
        <div className="flex items-stretch gap-1">
          {allowReorder && (
            <div
              aria-hidden="true"
              title="Drag to reorder"
              className="hidden sm:flex w-5 shrink-0 items-center justify-center text-[#383844] hover:text-[#A1A1AA] cursor-grab active:cursor-grabbing"
            >
              <GripVertical className="w-3.5 h-3.5" />
            </div>
          )}

          {/* Dedicated Completion Checkbox (ONLY control that marks complete) */}
          <button
            type="button"
            id={`personal-task-checkbox-${task.id}`}
            aria-label={
              task.completed ? `Reopen task ${task.title}` : `Complete task ${task.title}`
            }
            aria-pressed={task.completed}
            onClick={() => onToggleTaskComplete(task.id, !task.completed)}
            className="w-10 sm:w-11 shrink-0 flex items-center justify-center cursor-pointer group"
          >
            <span
              className={`w-5 h-5 rounded-[2px] border flex items-center justify-center transition-colors ${
                task.completed
                  ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA]'
                  : 'bg-[#08080A] border-[#383844] group-hover:border-[#DC2626]'
              }`}
            >
              {task.completed ? (
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              ) : (
                <span className="w-2 h-2 bg-[#DC2626] scale-0 group-hover:scale-100 transition-transform" />
              )}
            </span>
          </button>

          {/* Row Trigger — Click ONLY Expands/Collapses Details (NEVER Completes) */}
          <button
            type="button"
            id={`personal-task-expand-${task.id}`}
            aria-expanded={isExpanded}
            aria-controls={detailsId}
            onClick={() => toggleExpand(task.id)}
            className="flex-1 min-w-0 text-left py-2.5 sm:py-3 pr-2 cursor-pointer flex items-center justify-between gap-2"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <p
                className={`text-[13px] sm:text-sm font-semibold leading-snug break-words ${
                  task.completed ? 'line-through text-[#71717A]' : 'text-[#FAFAFA]'
                }`}
              >
                {task.title}
              </p>

              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-mono tabular-nums text-[#71717A]">
                <span className={priorityTextClass(task.priority)}>
                  {priorityLabel(task.priority)}
                </span>
                <span className="text-[#383844]" aria-hidden="true">·</span>
                <span className="text-[#A1A1AA]">{task.category}</span>
                {task.estimatedMinutes && (
                  <>
                    <span className="text-[#383844]" aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <Clock className="w-3 h-3 opacity-75" />
                      {formatDurationHuman(task.estimatedMinutes)}
                    </span>
                  </>
                )}
                {focusedMinutes > 0 && (
                  <>
                    <span className="text-[#383844]" aria-hidden="true">·</span>
                    <span className="text-[#FAFAFA] whitespace-nowrap">
                      Focused {formatDurationHuman(focusedMinutes)}
                      {task.estimatedMinutes
                        ? ` / ${formatDurationHuman(task.estimatedMinutes)}`
                        : ''}
                    </span>
                  </>
                )}
                {task.deadline && (
                  <>
                    <span className="text-[#383844]" aria-hidden="true">·</span>
                    <span className="whitespace-nowrap">Due {task.deadline}</span>
                  </>
                )}
              </div>
            </div>
          </button>

          {/* Right Compact Controls: Focus + Edit + Expand/More */}
          <div className="flex items-center gap-1 pr-1 sm:pr-2 shrink-0">
            {!task.completed && onStartFocusForTask && (
              <button
                type="button"
                id={`personal-task-focus-${task.id}`}
                onClick={() => onStartFocusForTask(task)}
                aria-label={`Start Focus on ${task.title}`}
                className={`min-h-[32px] px-2.5 text-[10px] font-mono font-semibold uppercase tracking-wider rounded-[2px] border inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                  isActiveFocusTarget
                    ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA]'
                    : 'bg-[#0B0B0E] border-[#24242C] hover:border-[#383844] text-[#FAFAFA] hover:bg-[#19191F]'
                }`}
              >
                <Play className="w-3 h-3 fill-current shrink-0" />
                <span className="hidden sm:inline">Focus</span>
              </button>
            )}

            <button
              type="button"
              aria-label={`Edit ${task.title}`}
              onClick={() => setEditingTaskId(task.id)}
              className="w-8 h-8 flex items-center justify-center text-[#71717A] hover:text-[#FAFAFA] cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              aria-label={isExpanded ? `Collapse ${task.title}` : `More actions for ${task.title}`}
              aria-expanded={isExpanded}
              onClick={() => toggleExpand(task.id)}
              className="w-8 h-8 flex items-center justify-center text-[#71717A] hover:text-[#FAFAFA] cursor-pointer"
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  isExpanded ? 'rotate-180 text-[#FAFAFA]' : ''
                }`}
              />
            </button>
          </div>
        </div>

        {/* Expandable Details & Actions Drawer */}
        {isExpanded && (
          <div
            id={detailsId}
            className="bg-[#08080A] border-t border-[#24242C] pl-10 sm:pl-16 pr-3 sm:pr-4 py-3.5 space-y-3 text-xs"
          >
            {task.description && (
              <div className="space-y-0.5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#71717A] block">
                  Description
                </span>
                <p className="text-xs text-[#FAFAFA] leading-relaxed break-words whitespace-pre-line">
                  {task.description}
                </p>
              </div>
            )}

            {(task.reminder || task.deadline || task.linkedGoalTitle || focusedMinutes > 0 || task.completedAt) && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-mono text-[#A1A1AA]">
                {task.deadline && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3 h-3 text-[#71717A]" />
                    Deadline: {task.deadline}
                  </span>
                )}
                {task.reminder && (
                  <span className="inline-flex items-center gap-1.5">
                    <Bell className="w-3 h-3 text-[#71717A]" />
                    Reminder: {task.reminder}
                  </span>
                )}
                {task.linkedGoalTitle && (
                  <span className="inline-flex items-center gap-1.5">
                    <Target className="w-3 h-3 text-[#DC2626]" />
                    Goal: {task.linkedGoalTitle}
                  </span>
                )}
                {focusedMinutes > 0 && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Clock className="w-3 h-3 text-[#DC2626]" />
                    Focus logged: {formatDurationHuman(focusedMinutes)}
                    {task.estimatedMinutes
                      ? ` of ${formatDurationHuman(task.estimatedMinutes)}`
                      : ''}
                  </span>
                )}
                {task.completed && task.completedAt && (
                  <span className="text-[#71717A] tabular-nums">
                    Completed: {task.completedAt.slice(0, 16).replace('T', ' ')}
                  </span>
                )}
              </div>
            )}

            <div className="pt-2.5 border-t border-[#24242C] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {!task.completed && onStartFocusForTask && (
                  <button
                    type="button"
                    onClick={() => onStartFocusForTask(task)}
                    className="min-h-[34px] px-3 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] font-mono text-[10px] font-semibold uppercase tracking-wider rounded-[2px] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Start Focus</span>
                  </button>
                )}

                {task.completed && (
                  <button
                    type="button"
                    onClick={() => onToggleTaskComplete(task.id, false)}
                    className="min-h-[34px] px-3 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#383844] text-[#FAFAFA] font-mono text-[10px] font-semibold uppercase tracking-wider rounded-[2px] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Undo / Reopen</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setEditingTaskId(task.id)}
                  className="min-h-[34px] px-2.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-[10px] uppercase tracking-wider rounded-[2px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  onClick={() => onDuplicateTask(task.id)}
                  className="min-h-[34px] px-2.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-[10px] uppercase tracking-wider rounded-[2px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Copy className="w-3 h-3" />
                  <span>Duplicate</span>
                </button>

                {!task.completed && (
                  <button
                    type="button"
                    onClick={() => onMoveTaskToTomorrow(task.id)}
                    className="min-h-[34px] px-2.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-[10px] uppercase tracking-wider rounded-[2px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <ArrowRight className="w-3 h-3" />
                    <span>Move to Tomorrow</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1">
                {allowReorder && (
                  <>
                    <button
                      type="button"
                      aria-label={`Move ${task.title} up`}
                      disabled={idx === 0}
                      onClick={() => onMoveTaskStep(task.id, 'up', reorderVisibleIds)}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA] rounded-[2px] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${task.title} down`}
                      disabled={idx === listLength - 1}
                      onClick={() => onMoveTaskStep(task.id, 'down', reorderVisibleIds)}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA] rounded-[2px] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  aria-label={`Delete ${task.title}`}
                  onClick={() => onDeleteTask(task.id)}
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] text-[#71717A] hover:text-[#DC2626] rounded-[2px] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <section
      id="personal-tasks-section"
      aria-label="My Tasks"
      className="bg-[#121216] border border-[#24242C] rounded-[2px] p-3.5 sm:p-5 space-y-4"
    >
      {/* Top Action Strip + Toggleable Composer */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h2 className="font-display text-base sm:text-lg text-[#FAFAFA] tracking-tight">
            MY TASKS
          </h2>
          <p className="text-[11px] font-mono text-[#71717A]">
            Personal daily to-do list · Separate from ARISE XP &amp; Coins
          </p>
        </div>

        <button
          type="button"
          id="personal-tasks-toggle-composer"
          onClick={() => setShowComposer((prev) => !prev)}
          className="min-h-[38px] px-3.5 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] rounded-[2px] text-[11px] font-mono font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{showComposer ? 'Hide Form' : 'Add Task'}</span>
        </button>
      </div>

      {/* Quick Task Composer */}
      {showComposer && (
        <PersonalTaskComposer
          availableCategories={availableCategories}
          activeGoals={activeGoals}
          onSubmitTask={(draft) => handleSubmitComposer(draft)}
        />
      )}

      {/* Explicit Carry-Over Offer for Unfinished Tasks from Previous Days */}
      {carryOverCandidates.length > 0 && (
        <div
          id="personal-tasks-carryover-offer"
          className="bg-[#0B0B0E] border border-[#383844] rounded-[2px] p-3.5 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-[#FAFAFA]">
                Unfinished From Previous Days ({carryOverCandidates.length})
              </p>
              <p className="text-[11px] text-[#A1A1AA]">
                Choose what still matters today. Dismissed items remain saved in history.
              </p>
            </div>
            {onCarryOverAll && (
              <button
                type="button"
                id="personal-tasks-carryover-all"
                onClick={onCarryOverAll}
                className="min-h-[32px] px-3 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] font-mono text-[10px] font-semibold uppercase tracking-wider rounded-[2px] cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                Carry Over All
              </button>
            )}
          </div>

          <div className="divide-y divide-[#24242C] border-t border-[#24242C]">
            {carryOverCandidates.map((task) => (
              <div
                key={task.id}
                id={`carryover-task-${task.id}`}
                className="py-2 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#FAFAFA] truncate">{task.title}</p>
                  <p className="text-[10px] font-mono text-[#71717A]">
                    From {task.scheduledDate} · {priorityLabel(task.priority)} · {task.category}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {onCarryOverTask && (
                    <button
                      type="button"
                      onClick={() => onCarryOverTask(task.id)}
                      className="min-h-[30px] px-2.5 bg-[#121216] hover:bg-[#19191F] border border-[#383844] text-[#FAFAFA] font-mono text-[10px] uppercase tracking-wider rounded-[2px] cursor-pointer whitespace-nowrap"
                    >
                      Carry Over
                    </button>
                  )}
                  {onDismissCarryOver && (
                    <button
                      type="button"
                      aria-label={`Dismiss ${task.title}`}
                      onClick={() => onDismissCarryOver(task.id)}
                      className="w-7 h-7 flex items-center justify-center text-[#71717A] hover:text-[#FAFAFA] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Short Reversible Undo Toast for Personal Task Completion */}
      {undoBannerTask && onUndoComplete && (
        <div
          id="personal-task-undo-banner"
          role="status"
          className="px-3.5 py-2.5 bg-[#0B0B0E] border border-[#383844] rounded-[2px] flex items-center justify-between gap-3 text-xs"
        >
          <span className="text-[#FAFAFA] min-w-0 truncate">
            Completed: <span className="font-semibold">{undoBannerTask.title}</span>
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onUndoComplete(undoBannerTask.id)}
              className="min-h-[32px] px-2.5 bg-[#19191F] hover:bg-[#DC2626] border border-[#383844] text-[#FAFAFA] font-mono text-[10px] font-semibold uppercase tracking-wider rounded-[2px] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Undo</span>
            </button>
            {onDismissUndo && (
              <button
                type="button"
                onClick={onDismissUndo}
                className="text-[10px] font-mono uppercase tracking-wider text-[#71717A] hover:text-[#FAFAFA] cursor-pointer"
              >
                Dismiss
              </button>
            )}
          </div>
        </div>
      )}

      {/* Compact Filter & History Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#24242C]">
        <div
          role="tablist"
          aria-label="Filter personal tasks"
          className="flex items-center gap-1 overflow-x-auto max-w-full"
        >
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`min-h-[34px] px-2.5 text-[11px] font-mono rounded-[2px] border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#19191F] border-[#383844] text-[#FAFAFA] font-semibold'
                    : 'bg-[#0B0B0E] border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="min-h-[34px] bg-[#0B0B0E] border border-[#24242C] rounded-[2px] px-2.5 text-[11px] font-mono text-[#A1A1AA] focus:text-[#FAFAFA] outline-none cursor-pointer"
          >
            <option value="All">All Categories</option>
            {availableCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          {dailyHistoryGroups.length > 0 && (
            <button
              type="button"
              aria-expanded={showHistory}
              onClick={() => setShowHistory((prev) => !prev)}
              className={`min-h-[34px] px-2.5 text-[11px] font-mono rounded-[2px] border inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                showHistory
                  ? 'bg-[#19191F] border-[#383844] text-[#FAFAFA]'
                  : 'bg-[#0B0B0E] border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>History ({dailyHistoryGroups.length}d)</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Personal Tasks Content: Pending Separate From Collapsible Completed */}
      {todayTasks.length === 0 ? (
        <div
          id="personal-tasks-empty"
          className="py-10 px-4 text-center border border-dashed border-[#24242C] rounded-[2px] space-y-1.5"
        >
          <p className="text-sm font-medium text-[#FAFAFA]">
            Your day is yours to design.
          </p>
          <p className="text-xs text-[#A1A1AA]">
            Add the commitments that matter today.
          </p>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="py-8 px-4 text-center border border-dashed border-[#24242C] rounded-[2px] text-xs text-[#71717A]">
          No personal tasks match this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Pending Tasks List */}
          {filter !== 'completed' && (
            <div id="personal-tasks-pending-section" className="space-y-0">
              {pendingTasks.length === 0 ? (
                <div className="py-6 px-4 text-center border border-dashed border-[#24242C] rounded-[2px] text-xs text-[#A1A1AA]">
                  All pending tasks for today are complete.
                </div>
              ) : (
                <div id="personal-tasks-list" className="divide-y divide-[#24242C]">
                  {pendingTasks.map((task, idx) =>
                    renderTaskRow(task, idx, pendingTasks.length, pendingVisibleIds, true)
                  )}
                </div>
              )}
            </div>
          )}

          {/* Separate Expandable / Collapsible Completed Tasks Section */}
          {completedTodayTasks.length > 0 && filter !== 'pending' && filter !== 'high' && (
            <div
              id="personal-tasks-completed-section"
              className="pt-2 border-t border-[#24242C] space-y-0"
            >
              <button
                type="button"
                id="personal-tasks-completed-toggle"
                aria-expanded={showCompletedSection}
                onClick={() => setShowCompletedSection((prev) => !prev)}
                className="w-full min-h-[34px] py-1.5 px-1 flex items-center justify-between gap-2 text-left cursor-pointer group"
              >
                <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[#71717A] group-hover:text-[#FAFAFA]">
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      showCompletedSection ? '' : '-rotate-90'
                    }`}
                  />
                  <span>Completed Today</span>
                  <span className="tabular-nums">{completedTodayTasks.length}</span>
                </div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                  {showCompletedSection ? 'Hide' : 'Show'}
                </span>
              </button>

              {showCompletedSection && (
                <div
                  id="personal-tasks-completed-list"
                  className="divide-y divide-[#24242C] border-t border-[#24242C]"
                >
                  {completedTodayTasks.map((task, idx) =>
                    renderTaskRow(task, idx, completedTodayTasks.length, [], false)
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Scheduled for Tomorrow / Upcoming Tasks (Collapsible Strip) */}
      {upcomingTasks.length > 0 && (
        <div id="upcoming-personal-tasks" className="pt-2 border-t border-[#24242C] space-y-2">
          <button
            type="button"
            aria-expanded={showUpcoming}
            onClick={() => setShowUpcoming((prev) => !prev)}
            className="w-full py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer group"
          >
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[#A1A1AA] group-hover:text-[#FAFAFA]">
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                  showUpcoming ? '' : '-rotate-90'
                }`}
              />
              <span>Scheduled for Tomorrow / Upcoming</span>
              <span className="tabular-nums text-[#71717A]">{upcomingTasks.length}</span>
            </div>
          </button>

          {showUpcoming && (
            <div className="divide-y divide-[#24242C] bg-[#0B0B0E] border border-[#24242C] rounded-[2px]">
              {upcomingTasks.map((task) => (
                <div
                  key={task.id}
                  className="px-3 py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[#FAFAFA] truncate">{task.title}</p>
                    <p className="text-[10px] font-mono text-[#71717A]">
                      {task.scheduledDate} · {task.category} · {priorityLabel(task.priority)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onMoveTaskToToday(task.id)}
                      className="min-h-[30px] px-2.5 bg-[#121216] hover:bg-[#19191F] border border-[#24242C] text-[10px] font-mono uppercase tracking-wider text-[#FAFAFA] rounded-[2px] cursor-pointer"
                    >
                      Move to Today
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${task.title}`}
                      onClick={() => onDeleteTask(task.id)}
                      className="w-7 h-7 flex items-center justify-center text-[#71717A] hover:text-[#DC2626] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Previous Days Daily Task History (Preserved By Date) */}
      {showHistory && dailyHistoryGroups.length > 0 && (
        <div
          id="personal-tasks-history"
          className="pt-2 border-t border-[#24242C] space-y-2.5"
        >
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.12em] text-[#71717A]">
            <span>Previous Days&apos; Task History</span>
            <span className="tabular-nums">{dailyHistoryGroups.length} days recorded</span>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {dailyHistoryGroups.map((group) => (
              <div
                key={group.date}
                className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] overflow-hidden"
              >
                <div className="px-3 py-1.5 bg-[#08080A] border-b border-[#24242C] flex items-center justify-between text-[10px] font-mono text-[#A1A1AA] tabular-nums">
                  <span>{group.date}</span>
                  <span>
                    {group.completedCount}/{group.tasks.length} completed
                  </span>
                </div>
                <div className="divide-y divide-[#24242C]">
                  {group.tasks.map((task) => (
                    <div
                      key={task.id}
                      className="px-3 py-2 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p
                          className={`truncate ${
                            task.completed ? 'text-[#71717A] line-through' : 'text-[#A1A1AA]'
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="text-[10px] font-mono text-[#71717A]">
                          {task.category} · {priorityLabel(task.priority)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          task.completed
                            ? onToggleTaskComplete(task.id, false)
                            : onMoveTaskToToday(task.id)
                        }
                        className="min-h-[28px] px-2 bg-[#121216] hover:bg-[#19191F] border border-[#24242C] text-[10px] font-mono uppercase tracking-wider text-[#A1A1AA] hover:text-[#FAFAFA] rounded-[2px] cursor-pointer shrink-0"
                      >
                        {task.completed ? 'Reopen' : 'Bring to Today'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
