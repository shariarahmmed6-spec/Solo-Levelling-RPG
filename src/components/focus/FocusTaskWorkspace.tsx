import React, { useMemo, useState } from 'react';
import {
  FocusRunningAggregates,
  FocusSessionRecord,
  FocusTargetSelection,
  FocusTask,
  FocusTaskCategory,
  FocusTaskPriority,
  Mission,
  PersonalAmbition,
  PersonalTask,
  Quest,
  UserGoal
} from '../../types';
import {
  FOCUS_TASK_CATEGORIES,
  getLocalDateStringFromMs,
  mapQuestOrGoalCategoryToFocusCategory
} from '../../data/focusCommandData';
import {
  buildFocusTargetFromPersonalTask,
  getTaskAccumulatedFocusMinutes,
  getTodayPlanTasks
} from '../../data/dailyPlanData';
import {
  getConnectedGoalLabel,
  groupQuestsByCategory,
  parseQuestDisplay
} from '../../utils/questDisplay';
import {
  getEligibleDailyQuests,
  getVisibleCompletedQuests,
  isMissionActiveForGoals
} from '../../data/goalManagementData';
import {
  Check,
  ChevronDown,
  Edit3,
  Plus,
  Target,
  Trash2,
  X
} from 'lucide-react';

interface GoalOption {
  id: string;
  title: string;
  category: string;
  missionId?: string;
  isPrimary?: boolean;
}

interface FocusTaskWorkspaceProps {
  tasks: FocusTask[];
  personalTasks?: PersonalTask[];
  focusSessions?: FocusSessionRecord[];
  focusAggregates?: FocusRunningAggregates | null;
  todayStr?: string;
  selectedTarget: FocusTargetSelection | null;
  todayQuests: Quest[];
  userGoals: UserGoal[];
  ambitions: PersonalAmbition[];
  missions: Mission[];
  timerLocked: boolean;
  onSelectTarget: (target: FocusTargetSelection) => void;
  onCreateTask: (task: Omit<FocusTask, 'id' | 'createdAt' | 'updatedAt' | 'completed' | 'totalFocusedMinutes'>) => void;
  onUpdateTask: (taskId: string, updates: Partial<FocusTask>) => void;
  onDeleteTask: (taskId: string) => void;
  onToggleTaskComplete: (taskId: string) => void;
  onOpenManageGoals?: () => void;
  /** Optional initial active queue tab (useful for deep links & testing) */
  initialQueueTab?: QueueTab;
}

type QueueTab = 'tasks' | 'quests' | 'goals';

export const FocusTaskWorkspace: React.FC<FocusTaskWorkspaceProps> = ({
  tasks,
  personalTasks = [],
  focusSessions = [],
  focusAggregates = null,
  todayStr,
  selectedTarget,
  todayQuests,
  userGoals,
  ambitions,
  missions,
  timerLocked: _timerLocked,
  onSelectTarget,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onToggleTaskComplete,
  onOpenManageGoals,
  initialQueueTab = 'tasks'
}) => {
  const resolvedTodayStr = todayStr || getLocalDateStringFromMs(Date.now());
  const [queueTab, setQueueTab] = useState<QueueTab>(initialQueueTab);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [collapsedQuestCategories, setCollapsedQuestCategories] = useState<Set<string>>(
    () => new Set(['__completed_quests__'])
  );

  // Task Form State
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<FocusTaskCategory>('Academic');
  const [priority, setPriority] = useState<FocusTaskPriority>('medium');
  const [estimatedMinutes, setEstimatedMinutes] = useState<number>(25);
  const [linkedGoalKey, setLinkedGoalKey] = useState<string>('');

  // Unified existing ARISE Goals (active only, Primary Goal prioritized first)
  const goalOptions = useMemo<GoalOption[]>(() => {
    const list: GoalOption[] = [];
    const seenTitles = new Set<string>();

    const activeSortedUserGoals = [...userGoals]
      .filter((g) => (g.status ?? 'active') === 'active' && Boolean(g.text?.trim()))
      .sort((a, b) => {
        if (Boolean(a.isPrimary) !== Boolean(b.isPrimary)) {
          return a.isPrimary ? -1 : 1;
        }
        return (a.priority || 99) - (b.priority || 99);
      });

    activeSortedUserGoals.forEach((g) => {
      const normalized = g.text.trim().toLowerCase();
      if (!normalized || seenTitles.has(normalized)) return;
      seenTitles.add(normalized);
      list.push({
        id: g.id,
        title: g.text,
        category: mapQuestOrGoalCategoryToFocusCategory(g.category),
        isPrimary: Boolean(g.isPrimary)
      });
    });

    ambitions
      .filter((a) => a.status === 'active')
      .forEach((a) => {
        const normalized = a.title.trim().toLowerCase();
        if (!normalized || seenTitles.has(normalized)) return;
        seenTitles.add(normalized);
        list.push({
          id: a.id,
          title: a.title,
          category: 'Personal Development'
        });
      });

    missions
      .filter((m) => isMissionActiveForGoals(m, userGoals))
      .forEach((m) => {
        const normalized = m.name.trim().toLowerCase();
        if (!normalized || seenTitles.has(normalized)) return;
        seenTitles.add(normalized);
        list.push({
          id: `mission_${m.id}`,
          title: m.name,
          category: mapQuestOrGoalCategoryToFocusCategory(m.goalCategory || m.name),
          missionId: m.id
        });
      });

    return list;
  }, [userGoals, ambitions, missions]);

  const allTodayPersonalTasks = useMemo(() => {
    const filtered = getTodayPlanTasks(personalTasks, resolvedTodayStr).filter(
      (t) => categoryFilter === 'All' || t.category === categoryFilter
    );
    return [...filtered].sort((a, b) => Number(Boolean(a.completed)) - Number(Boolean(b.completed)));
  }, [personalTasks, resolvedTodayStr, categoryFilter]);

  const openPersonalTasksCount = useMemo(
    () => allTodayPersonalTasks.filter((t) => !t.completed).length,
    [allTodayPersonalTasks]
  );

  const completedPersonalTasksCount = useMemo(
    () => allTodayPersonalTasks.filter((t) => t.completed).length,
    [allTodayPersonalTasks]
  );

  const totalOpenTasksCount = useMemo(
    () =>
      getTodayPlanTasks(personalTasks, resolvedTodayStr).filter((t) => !t.completed).length +
      tasks.filter((t) => !t.completed).length,
    [personalTasks, resolvedTodayStr, tasks]
  );

  const sortedTasks = useMemo(() => {
    const priorityRank: Record<FocusTaskPriority, number> = { high: 0, medium: 1, low: 2 };
    return [...tasks]
      .filter((t) => categoryFilter === 'All' || t.category === categoryFilter)
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (priorityRank[a.priority] !== priorityRank[b.priority]) {
          return priorityRank[a.priority] - priorityRank[b.priority];
        }
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [tasks, categoryFilter]);

  const activeQuests = useMemo(
    () => getEligibleDailyQuests(todayQuests, userGoals),
    [todayQuests, userGoals]
  );

  const completedQuests = useMemo(
    () => getVisibleCompletedQuests(todayQuests, userGoals),
    [todayQuests, userGoals]
  );

  const groupedActiveQuests = useMemo(
    () => groupQuestsByCategory(activeQuests),
    [activeQuests]
  );

  const toggleQuestCategory = (groupName: string) => {
    setCollapsedQuestCategories((prev) => {
      const next = new Set(prev);
      if (next.has(groupName)) {
        next.delete(groupName);
      } else {
        next.add(groupName);
      }
      return next;
    });
  };

  const resetForm = () => {
    setTitle('');
    setCategory('Academic');
    setPriority('medium');
    setEstimatedMinutes(25);
    setLinkedGoalKey('');
    setEditingTaskId(null);
    setShowTaskForm(false);
  };

  const openEditForm = (task: FocusTask) => {
    setEditingTaskId(task.id);
    setTitle(task.title);
    setCategory(task.category);
    setPriority(task.priority);
    setEstimatedMinutes(task.estimatedMinutes);
    setLinkedGoalKey(task.linkedGoalId || '');
    setShowTaskForm(true);
  };

  const handleSubmitTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    const matchedGoal = goalOptions.find((g) => g.id === linkedGoalKey);
    const payload = {
      title: trimmed,
      category,
      priority,
      estimatedMinutes: Math.max(5, Math.min(240, Math.round(estimatedMinutes) || 25)),
      linkedGoalId: matchedGoal?.id,
      linkedGoalTitle: matchedGoal?.title,
      linkedMissionId: matchedGoal?.missionId
    };

    if (editingTaskId) {
      onUpdateTask(editingTaskId, payload);
    } else {
      onCreateTask(payload);
    }
    resetForm();
  };

  const priorityLabel = (p: FocusTaskPriority) =>
    p === 'high' ? 'High' : p === 'medium' ? 'Medium' : 'Low';

  const priorityColorClass = (p: FocusTaskPriority) =>
    p === 'high' ? 'text-[#DC2626]' : p === 'medium' ? 'text-[#FAFAFA]' : 'text-[#71717A]';

  const difficultyColorClass = (diff: Quest['difficulty']) => {
    switch (diff) {
      case 'easy':
        return 'text-[#A1A1AA]';
      case 'medium':
        return 'text-[#FAFAFA]';
      case 'hard':
        return 'text-[#DC2626]';
      case 'extreme':
        return 'text-[#EF4444] font-semibold';
    }
  };

  return (
    <section
      aria-label="Focus Task & Goal Queue"
      className="bg-[#121216] border border-[#24242C] rounded-[2px] flex flex-col h-full"
    >
      {/* Header & Source Tabs */}
      <div className="px-4 py-3.5 border-b border-[#24242C] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1" role="tablist" aria-label="Focus target source">
          {(
            [
              { id: 'tasks', label: `Tasks (${totalOpenTasksCount})` },
              { id: 'quests', label: `Quests (${activeQuests.length})` },
              { id: 'goals', label: `Goals (${goalOptions.length})` }
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={queueTab === tab.id}
              onClick={() => setQueueTab(tab.id)}
              className={`min-h-[36px] px-2.5 py-1.5 text-[11px] font-mono font-semibold rounded-[2px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                queueTab === tab.id
                  ? 'bg-[#FAFAFA] text-[#08080A]'
                  : 'bg-[#0B0B0E] text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#24242C]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {queueTab === 'tasks' && (
          <button
            type="button"
            onClick={() => {
              if (showTaskForm && !editingTaskId) {
                resetForm();
              } else {
                setEditingTaskId(null);
                setShowTaskForm(true);
              }
            }}
            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-[11px] font-mono font-semibold rounded-[2px] cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Task</span>
          </button>
        )}
      </div>

      {/* Add / Edit Task Form */}
      {queueTab === 'tasks' && showTaskForm && (
        <form
          onSubmit={handleSubmitTask}
          className="p-4 border-b border-[#24242C] bg-[#0B0B0E] space-y-3"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-[#FAFAFA]">
              {editingTaskId ? 'Edit Focus Task' : 'Add Focus Task'}
            </h4>
            <button
              type="button"
              onClick={resetForm}
              aria-label="Close task form"
              className="w-7 h-7 flex items-center justify-center text-[#71717A] hover:text-[#FAFAFA] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Task title (e.g. Mathematics revision)"
            maxLength={140}
            required
            className="w-full min-h-[40px] px-3 py-2 bg-[#121216] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] text-xs text-[#FAFAFA] placeholder-[#71717A] outline-none"
          />

          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="block text-[10px] font-mono text-[#71717A]">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FocusTaskCategory)}
                className="w-full min-h-[38px] px-2 bg-[#121216] border border-[#24242C] rounded-[2px] text-xs text-[#FAFAFA] outline-none"
              >
                {FOCUS_TASK_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="block text-[10px] font-mono text-[#71717A]">Priority</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as FocusTaskPriority)}
                className="w-full min-h-[38px] px-2 bg-[#121216] border border-[#24242C] rounded-[2px] text-xs text-[#FAFAFA] outline-none"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="block text-[10px] font-mono text-[#71717A]">Est. Min</span>
              <input
                type="number"
                min={5}
                max={240}
                step={5}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                className="w-full min-h-[38px] px-2 bg-[#121216] border border-[#24242C] rounded-[2px] text-xs font-mono tabular-nums text-[#FAFAFA] outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="block text-[10px] font-mono text-[#71717A]">
              Connect to Existing ARISE Goal (Optional)
            </span>
            <select
              value={linkedGoalKey}
              onChange={(e) => setLinkedGoalKey(e.target.value)}
              className="w-full min-h-[38px] px-2.5 bg-[#121216] border border-[#24242C] rounded-[2px] text-xs text-[#FAFAFA] outline-none"
            >
              <option value="">No linked goal</option>
              {goalOptions.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </label>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[38px] px-3.5 py-1.5 bg-[#121216] border border-[#24242C] text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] rounded-[2px] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[38px] px-4 py-1.5 bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-mono font-semibold text-[#FAFAFA] rounded-[2px] cursor-pointer"
            >
              {editingTaskId ? 'Save Changes' : 'Add Task'}
            </button>
          </div>
        </form>
      )}

      {/* Tasks List View */}
      {queueTab === 'tasks' && (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Category Filter */}
          {tasks.length > 0 && (
            <div className="px-4 py-2 border-b border-[#24242C] flex items-center gap-1.5 overflow-x-auto">
              {['All', ...FOCUS_TASK_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2 py-1 text-[11px] font-mono rounded-[2px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    categoryFilter === cat
                      ? 'bg-[#19191F] text-[#FAFAFA] border border-[#383844]'
                      : 'text-[#71717A] hover:text-[#FAFAFA]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          <div className="divide-y divide-[#24242C] max-h-[440px] overflow-y-auto">
            {/* Today's Personal Tasks from MY TASKS (open + completed selectable for extra focus) */}
            {allTodayPersonalTasks.length > 0 && (
              <div id="focus-personal-tasks-group">
                <div className="px-4 py-2 bg-[#0B0B0E] flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-[#A1A1AA]">
                    My Tasks · Today
                  </span>
                  <span className="text-[10px] font-mono text-[#71717A] tabular-nums">
                    {openPersonalTasksCount} open
                    {completedPersonalTasksCount > 0 ? ` · ${completedPersonalTasksCount} completed` : ''}
                  </span>
                </div>
                <div className="divide-y divide-[#24242C]">
                  {allTodayPersonalTasks.map((ptask) => {
                    const isSelected =
                      selectedTarget?.source === 'task' && selectedTarget.taskId === ptask.id;
                    const loggedMins = getTaskAccumulatedFocusMinutes(
                      ptask.id,
                      focusSessions,
                      focusAggregates
                    );

                    return (
                      <div
                        key={ptask.id}
                        id={`focus-personal-task-row-${ptask.id}`}
                        data-selected={isSelected ? 'true' : 'false'}
                        className={`px-4 py-2.5 flex items-start sm:items-center justify-between gap-3 transition-colors ${
                          isSelected
                            ? 'bg-[#19191F] border border-[#DC2626]/50'
                            : 'hover:bg-[#19191F]'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p
                              className={`text-xs font-semibold leading-snug break-words ${
                                ptask.completed
                                  ? 'text-[#A1A1AA]'
                                  : 'text-[#FAFAFA]'
                              } ${isSelected ? 'whitespace-normal' : 'line-clamp-2'}`}
                            >
                              {ptask.title}
                            </p>
                            {ptask.completed && (
                              <span className="text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 border border-[#383844] text-[#A1A1AA] rounded-[2px] shrink-0">
                                Completed
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-mono text-[#71717A]">
                            <span className={priorityColorClass(ptask.priority)}>
                              {priorityLabel(ptask.priority)}
                            </span>
                            <span className="text-[#383844]" aria-hidden="true">·</span>
                            <span className="text-[#A1A1AA]">{ptask.category}</span>
                            {ptask.estimatedMinutes && (
                              <>
                                <span className="text-[#383844]" aria-hidden="true">·</span>
                                <span className="tabular-nums">{ptask.estimatedMinutes}m</span>
                              </>
                            )}
                            {loggedMins > 0 && (
                              <>
                                <span className="text-[#383844]" aria-hidden="true">·</span>
                                <span className="text-[#FAFAFA] tabular-nums">{loggedMins}m focused</span>
                              </>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          aria-pressed={isSelected}
                          aria-label={
                            isSelected ? `${ptask.title} selected` : `Select ${ptask.title}`
                          }
                          onClick={() => onSelectTarget(buildFocusTargetFromPersonalTask(ptask))}
                          className={`min-h-[34px] px-3 py-1 text-[10px] font-mono font-semibold uppercase tracking-wider rounded-[2px] border whitespace-nowrap shrink-0 inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA]'
                              : 'bg-[#0B0B0E] border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#383844]'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3 shrink-0" />}
                          <span>{isSelected ? 'SELECTED' : 'SELECT'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {allTodayPersonalTasks.length === 0 && sortedTasks.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-xs text-[#A1A1AA]">
                  No focus tasks queued yet. Create a task or select an existing daily quest or goal.
                </p>
                <button
                  type="button"
                  onClick={() => setShowTaskForm(true)}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#383844] text-xs font-mono text-[#FAFAFA] rounded-[2px] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create First Task</span>
                </button>
              </div>
            ) : (
              sortedTasks.map((task) => {
                const isSelected =
                  selectedTarget?.source === 'task' && selectedTarget.taskId === task.id;
                const loggedMins = Math.max(
                  task.totalFocusedMinutes || 0,
                  getTaskAccumulatedFocusMinutes(task.id, focusSessions, focusAggregates)
                );
                return (
                  <div
                    key={task.id}
                    className={`px-4 py-3 flex items-start gap-2.5 transition-colors ${
                      isSelected ? 'bg-[#19191F] border border-[#DC2626]/50' : 'hover:bg-[#19191F]'
                    }`}
                  >
                    <button
                      type="button"
                      aria-label={task.completed ? `Mark ${task.title} incomplete` : `Mark ${task.title} complete`}
                      onClick={() => onToggleTaskComplete(task.id)}
                      className={`mt-0.5 w-5 h-5 shrink-0 rounded-[2px] border flex items-center justify-center cursor-pointer transition-colors ${
                        task.completed
                          ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#08080A]'
                          : 'bg-[#0B0B0E] border-[#383844] hover:border-[#DC2626]'
                      }`}
                    >
                      {task.completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                    </button>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p
                            className={`text-xs font-semibold truncate ${
                              task.completed ? 'line-through text-[#71717A]' : 'text-[#FAFAFA]'
                            }`}
                          >
                            {task.title}
                          </p>
                          {task.completed && (
                            <span className="text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 border border-[#383844] text-[#A1A1AA] rounded-[2px] shrink-0">
                              Completed
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-mono text-[#71717A] tabular-nums shrink-0">
                          {task.estimatedMinutes}m
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-[#71717A]">
                        <span>{task.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className={priorityColorClass(task.priority)}>
                          {priorityLabel(task.priority)}
                        </span>
                        {loggedMins > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums text-[#A1A1AA]">
                              {loggedMins}m logged
                            </span>
                          </>
                        )}
                      </div>

                      {task.linkedGoalTitle && (
                        <p className="text-[11px] text-[#A1A1AA] truncate">
                          Goal: {task.linkedGoalTitle}
                        </p>
                      )}

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() =>
                            onSelectTarget({
                              source: 'task',
                              taskId: task.id,
                              title: task.title,
                              category: task.category,
                              goalId: task.linkedGoalId,
                              connectedGoalTitle: task.linkedGoalTitle,
                              missionId: task.linkedMissionId,
                              estimatedMinutes: task.estimatedMinutes,
                              activityKey: `task:${task.id}`
                            })
                          }
                          className={`min-h-[32px] px-2.5 py-1 text-[11px] font-mono font-semibold rounded-[2px] border transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA]'
                              : 'bg-[#0B0B0E] border-[#24242C] text-[#FAFAFA] hover:border-[#383844]'
                          }`}
                        >
                          {isSelected ? 'Selected' : 'Focus This'}
                        </button>
                        <button
                          type="button"
                          aria-label={`Edit ${task.title}`}
                          onClick={() => openEditForm(task)}
                          className="min-h-[32px] px-2 text-[#71717A] hover:text-[#FAFAFA] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${task.title}`}
                          onClick={() => onDeleteTask(task.id)}
                          className="min-h-[32px] px-2 text-[#71717A] hover:text-[#EF4444] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Existing Daily Quests Selector (Compact · Categorized · Zero Long Descriptions) */}
      {queueTab === 'quests' && (
        <div id="focus-quest-selector" className="flex-1 flex flex-col min-h-0">
          <div className="max-h-[440px] overflow-y-auto divide-y divide-[#24242C]">
            {activeQuests.length === 0 && completedQuests.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#71717A]">
                All daily quests for today are completed or none are scheduled.
              </div>
            ) : (
              <>
                {groupedActiveQuests.map(({ category: groupTitle, quests: groupQuests }) => {
                  const isGroupCollapsed = collapsedQuestCategories.has(groupTitle);
                  const groupSlug = groupTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-');

                  return (
                    <div key={groupTitle} id={`focus-quest-group-${groupSlug}`}>
                      <button
                        type="button"
                        aria-expanded={!isGroupCollapsed}
                        onClick={() => toggleQuestCategory(groupTitle)}
                        className="w-full px-4 py-2 bg-[#0B0B0E] flex items-center justify-between gap-2 text-left cursor-pointer group hover:text-[#FAFAFA] transition-colors"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <ChevronDown
                            className={`w-3 h-3 text-[#71717A] group-hover:text-[#FAFAFA] shrink-0 transition-transform duration-150 ${
                              isGroupCollapsed ? '-rotate-90' : ''
                            }`}
                          />
                          <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-[#A1A1AA] group-hover:text-[#FAFAFA] truncate">
                            {groupTitle}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-[#71717A] tabular-nums shrink-0">
                          {groupQuests.length} open
                        </span>
                      </button>

                      {!isGroupCollapsed && (
                        <div className="divide-y divide-[#24242C] animate-quest-reveal">
                          {groupQuests.map((quest, idx) => {
                            const isSelected =
                              selectedTarget?.source === 'quest' && selectedTarget.questId === quest.id;
                            const parsed = parseQuestDisplay(quest, idx);
                            const connectedGoal = getConnectedGoalLabel(
                              quest,
                              missions,
                              userGoals,
                              ambitions
                            );
                            const showConnectedGoal =
                              Boolean(connectedGoal) &&
                              connectedGoal!.toLowerCase() !== parsed.title.toLowerCase();

                            const handleSelectQuest = () => {
                              onSelectTarget({
                                source: 'quest',
                                questId: quest.id,
                                title: parsed.title,
                                category: mapQuestOrGoalCategoryToFocusCategory(quest.category),
                                missionId: quest.missionId,
                                connectedGoalTitle: connectedGoal,
                                activityKey: `quest:${quest.id}`
                              });
                            };

                            return (
                              <div
                                key={quest.id}
                                id={`focus-quest-row-${quest.id}`}
                                data-selected={isSelected ? 'true' : 'false'}
                                className={`px-4 py-2.5 flex items-start sm:items-center justify-between gap-3 transition-colors ${
                                  isSelected
                                    ? 'bg-[#19191F] border border-[#DC2626]/50'
                                    : 'hover:bg-[#19191F]'
                                }`}
                              >
                                <div className="min-w-0 flex-1 space-y-1">
                                  <p
                                    className={`text-xs font-semibold leading-snug break-words ${
                                      isSelected
                                        ? 'text-[#FAFAFA] whitespace-normal'
                                        : 'text-[#FAFAFA] line-clamp-2'
                                    }`}
                                  >
                                    {parsed.title}
                                  </p>

                                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-mono text-[#71717A]">
                                    <span className={`capitalize ${difficultyColorClass(quest.difficulty)}`}>
                                      {quest.difficulty}
                                    </span>
                                    <span className="text-[#383844]" aria-hidden="true">·</span>
                                    <span className="text-[#A1A1AA]">{quest.category}</span>
                                    {showConnectedGoal && (
                                      <>
                                        <span className="text-[#383844]" aria-hidden="true">·</span>
                                        <span className="text-[#71717A] truncate max-w-[180px]">
                                          {connectedGoal}
                                        </span>
                                      </>
                                    )}
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  aria-pressed={isSelected}
                                  aria-label={isSelected ? `${parsed.title} selected` : `Select ${parsed.title}`}
                                  onClick={handleSelectQuest}
                                  className={`min-h-[34px] px-3 py-1 text-[10px] font-mono font-semibold uppercase tracking-wider rounded-[2px] border whitespace-nowrap shrink-0 inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                    isSelected
                                      ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA]'
                                      : 'bg-[#0B0B0E] border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#383844]'
                                  }`}
                                >
                                  {isSelected && <Check className="w-3 h-3 shrink-0" />}
                                  <span>{isSelected ? 'SELECTED' : 'SELECT'}</span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}

                {completedQuests.length > 0 && (
                  <div id="focus-quest-group-completed-today">
                    <button
                      type="button"
                      aria-expanded={!collapsedQuestCategories.has('__completed_quests__')}
                      onClick={() => toggleQuestCategory('__completed_quests__')}
                      className="w-full px-4 py-2 bg-[#0B0B0E] flex items-center justify-between gap-2 text-left cursor-pointer group hover:text-[#FAFAFA] transition-colors"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <ChevronDown
                          className={`w-3 h-3 text-[#71717A] group-hover:text-[#FAFAFA] shrink-0 transition-transform duration-150 ${
                            collapsedQuestCategories.has('__completed_quests__') ? '-rotate-90' : ''
                          }`}
                        />
                        <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-[#71717A] group-hover:text-[#FAFAFA] truncate">
                          Completed Today
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-[#71717A] tabular-nums shrink-0">
                        {completedQuests.length} done
                      </span>
                    </button>

                    {!collapsedQuestCategories.has('__completed_quests__') && (
                      <div className="divide-y divide-[#24242C]">
                        {completedQuests.map((quest, idx) => {
                          const isSelected =
                            selectedTarget?.source === 'quest' && selectedTarget.questId === quest.id;
                          const parsed = parseQuestDisplay(quest, idx);
                          const connectedGoal = getConnectedGoalLabel(
                            quest,
                            missions,
                            userGoals,
                            ambitions
                          );

                          return (
                            <div
                              key={quest.id}
                              id={`focus-quest-row-${quest.id}`}
                              data-selected={isSelected ? 'true' : 'false'}
                              className={`px-4 py-2.5 flex items-start sm:items-center justify-between gap-3 transition-colors ${
                                isSelected
                                  ? 'bg-[#19191F] border border-[#DC2626]/50'
                                  : 'hover:bg-[#19191F]'
                              }`}
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="text-xs font-semibold text-[#A1A1AA] leading-snug break-words">
                                    {parsed.title}
                                  </p>
                                  <span className="text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 border border-[#383844] text-[#A1A1AA] rounded-[2px] shrink-0">
                                    Completed
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-mono text-[#71717A]">
                                  <span>{quest.category}</span>
                                </div>
                              </div>

                              <button
                                type="button"
                                aria-pressed={isSelected}
                                aria-label={isSelected ? `${parsed.title} selected` : `Select ${parsed.title}`}
                                onClick={() =>
                                  onSelectTarget({
                                    source: 'quest',
                                    questId: quest.id,
                                    title: parsed.title,
                                    category: mapQuestOrGoalCategoryToFocusCategory(quest.category),
                                    missionId: quest.missionId,
                                    connectedGoalTitle: connectedGoal,
                                    activityKey: `quest:${quest.id}`
                                  })
                                }
                                className={`min-h-[34px] px-3 py-1 text-[10px] font-mono font-semibold uppercase tracking-wider rounded-[2px] border whitespace-nowrap shrink-0 inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                  isSelected
                                    ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA]'
                                    : 'bg-[#0B0B0E] border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#383844]'
                                }`}
                              >
                                {isSelected && <Check className="w-3 h-3 shrink-0" />}
                                <span>{isSelected ? 'SELECTED' : 'SELECT'}</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Existing ARISE Goals & Missions Picker */}
      {queueTab === 'goals' && (
        <div className="divide-y divide-[#24242C] max-h-[420px] overflow-y-auto">
          {onOpenManageGoals && (
            <div className="px-4 py-2 bg-[#0B0B0E] flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#71717A]">
                Active Goals
              </span>
              <button
                type="button"
                onClick={onOpenManageGoals}
                className="text-[10px] font-mono uppercase tracking-wider text-[#DC2626] hover:text-[#FAFAFA] cursor-pointer transition-colors"
              >
                Manage Goals
              </button>
            </div>
          )}
          {goalOptions.length === 0 ? (
            <div className="p-6 text-center space-y-2.5 text-xs text-[#71717A]">
              <p>No active ARISE goals found yet. Add or resume a goal to connect it here.</p>
              {onOpenManageGoals && (
                <button
                  type="button"
                  onClick={onOpenManageGoals}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-[2px] border border-[#383844] bg-[#0B0B0E] hover:bg-[#19191F] text-[#FAFAFA] text-[11px] font-mono uppercase tracking-wider cursor-pointer"
                >
                  Open Manage Goals
                </button>
              )}
            </div>
          ) : (
            goalOptions.map((goal) => {
              const isSelected =
                selectedTarget?.source === 'goal' && selectedTarget.goalId === goal.id;
              return (
                <div
                  key={goal.id}
                  className={`px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                    isSelected
                      ? 'bg-[#19191F]'
                      : goal.isPrimary
                        ? 'bg-[#0B0B0E] hover:bg-[#19191F]'
                        : 'hover:bg-[#19191F]'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                      <p className="text-xs font-semibold text-[#FAFAFA] truncate">{goal.title}</p>
                    </div>
                    <p className="text-[11px] font-mono text-[#71717A]">
                      {goal.isPrimary && (
                        <>
                          <span className="text-[#DC2626] font-semibold">Primary</span>
                          <span className="text-[#383844] mx-1.5">·</span>
                        </>
                      )}
                      <span>{goal.category}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      onSelectTarget({
                        source: 'goal',
                        goalId: goal.id,
                        missionId: goal.missionId,
                        title: goal.title,
                        category: goal.category,
                        connectedGoalTitle: goal.title,
                        activityKey: `goal:${goal.id}`
                      })
                    }
                    className={`min-h-[36px] px-3 py-1.5 text-[11px] font-mono font-semibold rounded-[2px] border whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA]'
                        : 'bg-[#0B0B0E] border-[#24242C] text-[#FAFAFA] hover:border-[#383844]'
                    }`}
                  >
                    {isSelected ? 'Selected' : 'Select'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
};
