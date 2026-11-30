import React, { useMemo, useRef, useState } from 'react';
import {
  JourneyMemory,
  JourneyMemoryCategory
} from '../../types';
import { AchievementShowcaseItem } from '../../data/livingJourneyData';
import { MEMORY_CATEGORY_META } from '../../data/journeyData';
import { compressMemoryPhotoFile, getMemoryPhoto } from '../../utils/journeyPhotoStorage';
import {
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Crown,
  Dumbbell,
  Edit3,
  Flame,
  Image as ImageIcon,
  Lock,
  Plus,
  Search,
  Shield,
  Star,
  Target,
  Trash2,
  Trophy,
  Zap
} from 'lucide-react';

interface MomentsShowcaseSectionProps {
  achievements: AchievementShowcaseItem[];
  memories: JourneyMemory[];
  photoMap: Record<string, string>;
  todayStr: string;
  showMemoryEditor: boolean;
  editingMemoryId: string | null;
  onOpenNewMemory: () => void;
  onCloseMemoryEditor: () => void;
  onSaveMemory: (payload: {
    editingId: string | null;
    title: string;
    date: string;
    category: JourneyMemoryCategory;
    content: string;
    lessonLearned?: string;
    pinnedToLegacy: boolean;
    photoPreview: string | null;
    photoId?: string;
  }) => Promise<void>;
  onStartEditMemory: (mem: JourneyMemory) => void;
  onDeleteMemory: (mem: JourneyMemory) => void;
  onToggleAchievementHighlight: (highlightKey: string) => void;
  onNotify: (msg: string) => void;
  onPlayClick: () => void;
  // Controlled editor fields passed from parent so Hero "Preserve a Moment" CTA opens cleanly
  editorDraft: {
    title: string;
    date: string;
    category: JourneyMemoryCategory;
    content: string;
    lesson: string;
    pinLegacy: boolean;
    photoPreview: string | null;
    photoId?: string;
  };
  onChangeEditorDraft: React.Dispatch<
    React.SetStateAction<{
      title: string;
      date: string;
      category: JourneyMemoryCategory;
      content: string;
      lesson: string;
      pinLegacy: boolean;
      photoPreview: string | null;
      photoId?: string;
    }>
  >;
}

function getAchievementIcon(
  iconName: string,
  category: string
): React.ComponentType<{ className?: string }> {
  const normalized = (iconName || '').toLowerCase();
  if (normalized.includes('crown')) return Crown;
  if (normalized.includes('flame') || normalized.includes('fire')) return Flame;
  if (normalized.includes('dumbbell') || normalized.includes('fitness')) return Dumbbell;
  if (normalized.includes('book') || normalized.includes('grad')) return BookOpen;
  if (normalized.includes('briefcase') || normalized.includes('dollar')) return Briefcase;
  if (normalized.includes('shield')) return Shield;
  if (normalized.includes('zap') || normalized.includes('bolt')) return Zap;
  if (normalized.includes('target')) return Target;
  if (normalized.includes('award') || normalized.includes('medal')) return Award;
  if (normalized.includes('compass') || normalized.includes('moon')) return Compass;

  switch (category) {
    case 'Streak':
      return Flame;
    case 'Fitness':
      return Dumbbell;
    case 'Learning':
      return BookOpen;
    case 'Business':
      return Briefcase;
    case 'Faith':
      return Compass;
    default:
      return Trophy;
  }
}

export const MomentsShowcaseSection: React.FC<MomentsShowcaseSectionProps> = ({
  achievements,
  memories,
  photoMap,
  showMemoryEditor,
  editingMemoryId,
  onOpenNewMemory,
  onCloseMemoryEditor,
  onSaveMemory,
  onStartEditMemory,
  onDeleteMemory,
  onToggleAchievementHighlight,
  onNotify,
  onPlayClick,
  editorDraft,
  onChangeEditorDraft
}) => {
  const [achFilter, setAchFilter] = useState<string>('all');
  const [showUpcomingAchievements, setShowUpcomingAchievements] = useState(false);

  const [memoryFilter, setMemoryFilter] = useState<JourneyMemoryCategory | 'all'>('all');
  const [memorySearch, setMemorySearch] = useState('');
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const unlockedAchievements = useMemo(
    () =>
      achievements
        .filter((a) => a.achievement.unlocked)
        .sort((a, b) => {
          if (a.highlighted !== b.highlighted) return a.highlighted ? -1 : 1;
          const rankOrder = { signature: 0, notable: 1, foundational: 2 };
          if (rankOrder[a.importance] !== rankOrder[b.importance]) {
            return rankOrder[a.importance] - rankOrder[b.importance];
          }
          return (b.achievement.unlockedAt || '').localeCompare(a.achievement.unlockedAt || '');
        }),
    [achievements]
  );

  const inProgressAchievements = useMemo(
    () =>
      achievements
        .filter((a) => !a.achievement.unlocked)
        .sort((a, b) => b.progressPercent - a.progressPercent),
    [achievements]
  );

  const filteredUnlocked = useMemo(() => {
    return unlockedAchievements.filter((item) => {
      if (achFilter === 'all') return true;
      if (achFilter === 'highlighted') return item.highlighted;
      return item.achievement.category === achFilter;
    });
  }, [unlockedAchievements, achFilter]);

  const signatureUnlocked = filteredUnlocked.filter(
    (item) => item.importance === 'signature' || item.highlighted
  );
  const standardUnlocked = filteredUnlocked.filter(
    (item) => item.importance !== 'signature' && !item.highlighted
  );

  const filteredMemories = useMemo(() => {
    const q = memorySearch.trim().toLowerCase();
    return [...memories]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
      .filter((m) => {
        if (memoryFilter !== 'all' && m.category !== memoryFilter) return false;
        if (!q) return true;
        return (
          m.title.toLowerCase().includes(q) ||
          m.content.toLowerCase().includes(q) ||
          (m.lessonLearned || '').toLowerCase().includes(q)
        );
      });
  }, [memories, memoryFilter, memorySearch]);

  const handleSelectPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressMemoryPhotoFile(file);
      onChangeEditorDraft((prev) => ({
        ...prev,
        photoPreview: dataUrl,
        photoId:
          prev.photoId || `photo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
      }));
    } catch {
      onNotify('Could not load that image. Please try another JPEG or PNG file.');
    }
  };

  const handleEditExistingMemory = async (mem: JourneyMemory) => {
    onStartEditMemory(mem);
    let preview: string | null = null;
    if (mem.photoId) {
      preview = photoMap[mem.photoId] || (await getMemoryPhoto(mem.photoId));
    }
    onChangeEditorDraft({
      title: mem.title,
      date: mem.date,
      category: mem.category,
      content: mem.content,
      lesson: mem.lessonLearned || '',
      pinLegacy: Boolean(mem.pinnedToLegacy),
      photoPreview: preview,
      photoId: mem.photoId
    });
  };

  const handleSubmitMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editorDraft.title.trim() || !editorDraft.content.trim()) return;
    await onSaveMemory({
      editingId: editingMemoryId,
      title: editorDraft.title.trim(),
      date: editorDraft.date,
      category: editorDraft.category,
      content: editorDraft.content.trim(),
      lessonLearned: editorDraft.lesson.trim() || undefined,
      pinnedToLegacy: editorDraft.pinLegacy,
      photoPreview: editorDraft.photoPreview,
      photoId: editorDraft.photoId
    });
  };

  const highlightedCount = unlockedAchievements.filter((a) => a.highlighted).length;

  return (
    <section
      id="journey-moments-showcase"
      aria-label="Moments worth remembering"
      className="space-y-10 animate-journey-enter"
    >
      {/* =========================================================
          PART 1: MILESTONE & ACHIEVEMENT SHOWCASE
          ========================================================= */}
      <div className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#24242C]">
          <div className="space-y-1.5 max-w-2xl">
            <span className="font-mono text-[11px] text-[#71717A] block tabular-nums">
              Milestone Showcase · {unlockedAchievements.length} of {achievements.length} earned
              {highlightedCount > 0 ? ` · ${highlightedCount} highlighted` : ''}
            </span>
            <h2 className="font-display text-xl sm:text-2xl text-[#FAFAFA] tracking-tight">
              Moments Worth Remembering
            </h2>
            <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
              Achievements you have genuinely earned and private memories you chose to keep. Star any milestone to highlight it across your chronicle and Overview.
            </p>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto max-w-full shrink-0">
            {[
              { id: 'all', label: 'All Earned' },
              { id: 'highlighted', label: 'Highlighted' },
              { id: 'Streak', label: 'Consistency' },
              { id: 'Learning', label: 'Learning' },
              { id: 'Fitness', label: 'Physical' },
              { id: 'Faith', label: 'Faith' },
              { id: 'Business', label: 'Craft' }
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  onPlayClick();
                  setAchFilter(f.id);
                }}
                className={`min-h-[36px] px-3 py-1.5 rounded-[2px] border font-mono text-[11px] cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  achFilter === f.id
                    ? 'bg-[#19191F] border-[#DC2626] text-[#FAFAFA]'
                    : 'bg-[#0B0B0E] border-[#24242C] text-[#71717A] hover:text-[#FAFAFA]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredUnlocked.length === 0 ? (
          <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-8 text-center space-y-2.5">
            <p className="text-sm text-[#FAFAFA] font-medium">
              {unlockedAchievements.length === 0
                ? 'Your milestone showcase is waiting for its first earned achievement.'
                : 'No earned milestones match this filter yet.'}
            </p>
            <p className="text-xs text-[#A1A1AA] max-w-md mx-auto leading-relaxed">
              {unlockedAchievements.length === 0
                ? 'Every achievement displayed here is earned through real follow-through — nothing is pre-filled or simulated.'
                : 'Switch back to All Earned or highlight milestones that carry personal meaning to you.'}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Signature & Highlighted Showcase Grid */}
            {signatureUnlocked.length > 0 && (
              <div className="space-y-3">
                <div className="font-mono text-[11px] text-[#DC2626] font-semibold">
                  Featured &amp; Signature Milestones
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {signatureUnlocked.map((item) => {
                    const Icon = getAchievementIcon(
                      item.achievement.icon,
                      item.achievement.category
                    );
                    return (
                      <article
                        key={item.achievement.id}
                        className="bg-[#121216] border border-[#383844] rounded-[2px] p-5 sm:p-6 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="w-10 h-10 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626] flex items-center justify-center shrink-0">
                              <Icon className="w-5 h-5 text-[#DC2626]" />
                            </div>

                            <button
                              type="button"
                              onClick={() => onToggleAchievementHighlight(item.highlightKey)}
                              aria-pressed={item.highlighted}
                              aria-label={
                                item.highlighted
                                  ? `Remove highlight from ${item.achievement.name}`
                                  : `Highlight ${item.achievement.name}`
                              }
                              className={`min-h-[36px] px-3 py-1.5 rounded-[2px] border font-mono text-[11px] flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                                item.highlighted
                                  ? 'bg-[#0B0B0E] border-[#DC2626] text-[#DC2626]'
                                  : 'bg-[#0B0B0E] border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA]'
                              }`}
                            >
                              <Star
                                className={`w-3.5 h-3.5 ${
                                  item.highlighted ? 'fill-[#DC2626]' : ''
                                }`}
                              />
                              <span>{item.highlighted ? 'Highlighted' : 'Highlight'}</span>
                            </button>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-[#71717A] tabular-nums">
                              <span className="text-[#DC2626] font-semibold">
                                {item.importanceLabel}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#A1A1AA]">{item.achievement.category}</span>
                              {item.dateEarnedLabel && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{item.dateEarnedLabel}</span>
                                </>
                              )}
                            </div>

                            <h3 className="font-display text-lg text-[#FAFAFA] tracking-tight">
                              {item.achievement.name}
                            </h3>
                            <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
                              {item.achievement.description}
                            </p>
                          </div>
                        </div>

                        {item.rewardSummary && (
                          <div className="pt-3 border-t border-[#24242C] font-mono text-[11px] text-[#71717A] tabular-nums">
                            {item.rewardSummary}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Earned Milestones Archive List */}
            {standardUnlocked.length > 0 && (
              <div className="space-y-3">
                <div className="font-mono text-[11px] text-[#71717A]">
                  Earned Milestones
                </div>

                <div className="bg-[#121216] border border-[#24242C] rounded-[2px] divide-y divide-[#24242C]">
                  {standardUnlocked.map((item) => {
                    const Icon = getAchievementIcon(
                      item.achievement.icon,
                      item.achievement.category
                    );
                    return (
                      <article
                        key={item.achievement.id}
                        className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div className="w-9 h-9 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] flex items-center justify-center shrink-0 mt-0.5">
                            <Icon className="w-4 h-4 text-[#FAFAFA]" />
                          </div>

                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-[#71717A] tabular-nums">
                              <span className="text-[#A1A1AA]">{item.achievement.category}</span>
                              {item.dateEarnedLabel && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{item.dateEarnedLabel}</span>
                                </>
                              )}
                              {item.rewardSummary && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{item.rewardSummary}</span>
                                </>
                              )}
                            </div>

                            <h3 className="text-sm font-semibold text-[#FAFAFA] leading-snug">
                              {item.achievement.name}
                            </h3>
                            <p className="text-xs text-[#A1A1AA] leading-relaxed">
                              {item.achievement.description}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onToggleAchievementHighlight(item.highlightKey)}
                          aria-pressed={item.highlighted}
                          aria-label={
                            item.highlighted
                              ? `Remove highlight from ${item.achievement.name}`
                              : `Highlight ${item.achievement.name}`
                          }
                          className="min-h-[36px] px-3 py-1.5 rounded-[2px] border border-[#24242C] hover:border-[#383844] bg-[#0B0B0E] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-[11px] flex items-center gap-1.5 cursor-pointer transition-colors self-start sm:self-center shrink-0 whitespace-nowrap"
                        >
                          <Star className="w-3.5 h-3.5" />
                          <span>Highlight</span>
                        </button>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Collapsible In-Progress / Upcoming Achievements */}
        {inProgressAchievements.length > 0 && (
          <div className="border-t border-[#24242C] pt-4">
            <button
              type="button"
              onClick={() => {
                onPlayClick();
                setShowUpcomingAchievements((v) => !v);
              }}
              aria-expanded={showUpcomingAchievements}
              className="min-h-[38px] text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-2 cursor-pointer transition-colors"
            >
              {showUpcomingAchievements ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
              <span>
                {showUpcomingAchievements
                  ? 'Hide achievements still ahead'
                  : `View ${inProgressAchievements.length} achievements still ahead`}
              </span>
            </button>

            {showUpcomingAchievements && (
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                {inProgressAchievements.slice(0, 8).map((item) => {
                  const Icon = getAchievementIcon(
                    item.achievement.icon,
                    item.achievement.category
                  );
                  return (
                    <div
                      key={item.achievement.id}
                      className="bg-[#0B0B0E] border border-dashed border-[#24242C] rounded-[2px] p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <Icon className="w-4 h-4 text-[#71717A] mt-0.5 shrink-0" />
                          <div className="space-y-0.5 min-w-0">
                            <div className="font-mono text-[10px] text-[#71717A]">
                              {item.achievement.category} · {item.importanceLabel}
                            </div>
                            <h4 className="text-xs font-semibold text-[#A1A1AA]">
                              {item.achievement.name}
                            </h4>
                            <p className="text-[11px] text-[#71717A] leading-relaxed">
                              {item.achievement.description}
                            </p>
                          </div>
                        </div>

                        <span className="font-mono text-[11px] text-[#71717A] tabular-nums shrink-0">
                          {item.achievement.progressCurrent}/{item.achievement.progressGoal}
                        </span>
                      </div>

                      <div className="w-full h-1 bg-[#08080A] border border-[#24242C] rounded-[1px] overflow-hidden">
                        <div
                          className="h-full bg-[#383844]"
                          style={{ width: `${item.progressPercent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* =========================================================
          PART 2: PRESERVED PERSONAL MEMORIES ARCHIVE
          ========================================================= */}
      <div className="space-y-5 pt-4 border-t border-[#24242C]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <span className="font-mono text-[11px] text-[#71717A] flex items-center gap-1.5">
              <Lock className="w-3 h-3 text-[#DC2626]" />
              <span>Private Memory Archive · {memories.length} preserved</span>
            </span>
            <h3 className="font-display text-lg sm:text-xl text-[#FAFAFA] tracking-tight">
              Preserved Personal Memories
            </h3>
            <p className="text-xs text-[#A1A1AA] max-w-xl leading-relaxed">
              Victories, difficult days you endured, and moments you refused to quit — kept strictly private to your account.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenNewMemory}
            className="min-h-[40px] px-4 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Preserve a Moment</span>
          </button>
        </div>

        {/* Private Memory Composer */}
        {showMemoryEditor && (
          <form
            onSubmit={handleSubmitMemory}
            className="bg-[#121216] border border-[#383844] rounded-[2px] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="font-mono text-xs text-[#FAFAFA] font-semibold flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-[#DC2626]" />
                <span>
                  {editingMemoryId ? 'Edit Preserved Moment' : 'Preserve a Moment Worth Remembering'}
                </span>
              </div>
              <button
                type="button"
                onClick={onCloseMemoryEditor}
                className="text-xs font-mono text-[#71717A] hover:text-[#FAFAFA] cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={editorDraft.title}
                onChange={(e) =>
                  onChangeEditorDraft((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder="Give this moment a title..."
                className="md:col-span-2 min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
              />
              <input
                type="date"
                value={editorDraft.date}
                onChange={(e) =>
                  onChangeEditorDraft((prev) => ({ ...prev, date: e.target.value }))
                }
                className="min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs font-mono text-[#FAFAFA] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <select
                value={editorDraft.category}
                onChange={(e) =>
                  onChangeEditorDraft((prev) => ({
                    ...prev,
                    category: e.target.value as JourneyMemoryCategory
                  }))
                }
                className="min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] focus:outline-none"
              >
                {(Object.keys(MEMORY_CATEGORY_META) as JourneyMemoryCategory[]).map((key) => (
                  <option key={key} value={key}>
                    {MEMORY_CATEGORY_META[key].label}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={editorDraft.lesson}
                onChange={(e) =>
                  onChangeEditorDraft((prev) => ({ ...prev, lesson: e.target.value }))
                }
                placeholder="Lesson carried forward (optional)"
                className="min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
              />
            </div>

            <textarea
              required
              rows={4}
              value={editorDraft.content}
              onChange={(e) =>
                onChangeEditorDraft((prev) => ({ ...prev, content: e.target.value }))
              }
              placeholder="Write honestly about what happened, what you overcame, or why you want your future self to remember this day..."
              className="w-full bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none resize-y"
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#24242C]">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleSelectPhoto}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="min-h-[38px] px-3 py-1.5 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] hover:border-[#383844] text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1.5 cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>{editorDraft.photoPreview ? 'Replace Photo' : 'Attach Photo'}</span>
                </button>

                {editorDraft.photoPreview && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeEditorDraft((prev) => ({
                        ...prev,
                        photoPreview: null,
                        photoId: undefined
                      }))
                    }
                    className="text-xs font-mono text-[#DC2626] hover:underline cursor-pointer"
                  >
                    Remove Photo
                  </button>
                )}

                <label className="inline-flex items-center gap-2 text-xs text-[#A1A1AA] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editorDraft.pinLegacy}
                    onChange={(e) =>
                      onChangeEditorDraft((prev) => ({
                        ...prev,
                        pinLegacy: e.target.checked
                      }))
                    }
                    className="accent-[#DC2626]"
                  />
                  <span>Pin to Journey Map &amp; Legacy Tree</span>
                </label>
              </div>

              <button
                type="submit"
                className="min-h-[40px] px-5 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{editingMemoryId ? 'Update Moment' : 'Save Privately'}</span>
              </button>
            </div>

            {editorDraft.photoPreview && (
              <div className="w-44 h-32 rounded-[2px] border border-[#24242C] overflow-hidden bg-[#08080A]">
                <img
                  src={editorDraft.photoPreview}
                  alt="Memory preview"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </form>
        )}

        {/* Memory Search & Filter Controls */}
        {memories.length > 0 && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={memorySearch}
                onChange={(e) => setMemorySearch(e.target.value)}
                placeholder="Search preserved memories..."
                className="w-full min-h-[40px] pl-9 pr-3 bg-[#121216] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto max-w-full">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'victory', label: 'Victories' },
                  { id: 'proud', label: 'Proud' },
                  { id: 'perseverance', label: 'Did Not Quit' },
                  { id: 'difficulty', label: 'Difficult' },
                  { id: 'lesson', label: 'Lessons' }
                ] as const
              ).map((f) => (
                <button
                  type="button"
                  key={f.id}
                  onClick={() => setMemoryFilter(f.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-[2px] border font-mono text-[11px] whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                    memoryFilter === f.id
                      ? 'bg-[#19191F] border-[#DC2626] text-[#FAFAFA]'
                      : 'bg-[#0B0B0E] border-[#24242C] text-[#71717A] hover:text-[#FAFAFA]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Preserved Memories Editorial List */}
        {filteredMemories.length === 0 ? (
          <div className="bg-[#0B0B0E] border border-dashed border-[#24242C] rounded-[2px] p-8 text-center space-y-3">
            <p className="text-sm text-[#FAFAFA] font-medium">
              Your private memory archive is ready whenever a moment feels worth keeping.
            </p>
            <p className="text-xs text-[#A1A1AA] max-w-lg mx-auto leading-relaxed">
              Capture quiet victories, difficult days you endured, or turning points you want your future self to look back on. Everything stays private to your account.
            </p>
            <button
              type="button"
              onClick={onOpenNewMemory}
              className="min-h-[40px] px-4 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold cursor-pointer"
            >
              Preserve Your First Moment
            </button>
          </div>
        ) : (
          <div className="bg-[#121216] border border-[#24242C] rounded-[2px] divide-y divide-[#24242C]">
            {filteredMemories.map((mem) => {
              const catMeta = MEMORY_CATEGORY_META[mem.category];
              const photoUrl = mem.photoId ? photoMap[mem.photoId] : undefined;

              return (
                <article key={mem.id} className="p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="font-mono text-[11px] text-[#71717A] flex flex-wrap items-center gap-2 tabular-nums">
                        <span className="text-[#FAFAFA] inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-[#DC2626]" />
                          {mem.date}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#DC2626] font-semibold">{catMeta.label}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          Private
                        </span>
                      </div>
                      <h4 className="font-display text-lg text-[#FAFAFA] tracking-tight">
                        {mem.title}
                      </h4>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleEditExistingMemory(mem)}
                        aria-label={`Edit ${mem.title}`}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMemory(mem)}
                        aria-label={`Delete ${mem.title}`}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[2px] border border-[#24242C] bg-[#0B0B0E] text-[#71717A] hover:text-[#DC2626] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                    <div className={photoUrl ? 'md:col-span-8 space-y-3' : 'md:col-span-12 space-y-3 max-w-3xl'}>
                      <p className="text-xs sm:text-sm text-[#D4D4D8] leading-relaxed whitespace-pre-wrap">
                        {mem.content}
                      </p>

                      {mem.lessonLearned && (
                        <div className="pt-3 border-t border-[#24242C] space-y-1">
                          <span className="font-mono text-[10px] text-[#DC2626] font-semibold block">
                            Lesson Carried Forward
                          </span>
                          <p className="text-xs text-[#A1A1AA] leading-relaxed">
                            {mem.lessonLearned}
                          </p>
                        </div>
                      )}
                    </div>

                    {photoUrl && (
                      <div className="md:col-span-4 aspect-[4/3] rounded-[2px] overflow-hidden border border-[#24242C] bg-[#08080A]">
                        <img
                          src={photoUrl}
                          alt={mem.title}
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
