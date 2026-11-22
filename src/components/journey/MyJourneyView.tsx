import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  DailyReflection,
  DashboardProgressCategory,
  JourneyMemory,
  JourneyMemoryCategory,
  PersonalAccomplishment,
  PersonalAmbition,
  PersonalJourneyData
} from '../../types';
import {
  MEMORY_CATEGORY_META,
  buildAccomplishmentsTimeline,
  computeGrowthComparisons,
  normalizePersonalJourney
} from '../../data/journeyData';
import {
  compressMemoryPhotoFile,
  getMemoryPhoto,
  removeMemoryPhoto,
  saveMemoryPhoto
} from '../../utils/journeyPhotoStorage';
import { getTodayDateString } from '../../utils/state';
import {
  PROGRESSION_MILESTONES,
  calculateXpNeeded,
  getNextProgressionMilestone
} from '../../data/progressionData';
import { computeJourneyFocusSummary } from '../../data/focusCommandData';
import { playSound } from '../../utils/sound';
import { PersonalReflectionModal } from './PersonalReflectionModal';
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Edit3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Lock,
  Pause,
  Play,
  Plus,
  Search,
  Star,
  Target,
  Trash2,
  TrendingUp,
  Trophy,
  X
} from 'lucide-react';
import {
  getActiveUserGoals,
  getArchivedUserGoals,
  getPausedUserGoals,
  getPrimaryUserGoal
} from '../../data/goalManagementData';

export type JourneyDimensionTab = 'built' | 'grown' | 'moments' | 'becoming';

interface MyJourneyViewProps {
  state: AppState;
  onUpdateJourney: (updater: (prev: PersonalJourneyData) => PersonalJourneyData) => void;
  onNavigateTab: (tab: string) => void;
  soundEnabled: boolean;
  initialTab?: JourneyDimensionTab;
}

export const MyJourneyView: React.FC<MyJourneyViewProps> = ({
  state,
  onUpdateJourney,
  onNavigateTab,
  soundEnabled,
  initialTab = 'built'
}) => {
  const todayStr = getTodayDateString();
  const journey = useMemo(
    () => normalizePersonalJourney(state.personalJourney, state),
    [state]
  );

  const [activeTab, setActiveTab] = useState<JourneyDimensionTab>(initialTab);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  // Dimension A: What I've Built state
  const [builtFilter, setBuiltFilter] = useState<string>('all');
  const [builtSearch, setBuiltSearch] = useState<string>('');
  const [showAddAccomplishment, setShowAddAccomplishment] = useState(false);
  const [accTitle, setAccTitle] = useState('');
  const [accCategory, setAccCategory] = useState('Personal');
  const [accDate, setAccDate] = useState(todayStr);
  const [accNote, setAccNote] = useState('');

  // Dimension C: Moments Worth Remembering state
  const [momentFilter, setMomentFilter] = useState<JourneyMemoryCategory | 'all' | 'reflections'>('all');
  const [momentSearch, setMomentSearch] = useState('');
  const [showMemoryEditor, setShowMemoryEditor] = useState(false);
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [memTitle, setMemTitle] = useState('');
  const [memDate, setMemDate] = useState(todayStr);
  const [memCategory, setMemCategory] = useState<JourneyMemoryCategory>('proud');
  const [memContent, setMemContent] = useState('');
  const [memLesson, setMemLesson] = useState('');
  const [memPinLegacy, setMemPinLegacy] = useState(true);
  const [memPhotoPreview, setMemPhotoPreview] = useState<string | null>(null);
  const [memPhotoId, setMemPhotoId] = useState<string | undefined>(undefined);
  const [photoMap, setPhotoMap] = useState<Record<string, string>>({});
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Optional Daily Reflection modal
  const [showReflectionModal, setShowReflectionModal] = useState(false);

  // Dimension D: Who I'm Becoming state
  const [isEditingIdentity, setIsEditingIdentity] = useState(false);
  const [draftFutureTitle, setDraftFutureTitle] = useState(journey.identity.futureSelfTitle);
  const [draftFutureVision, setDraftFutureVision] = useState(journey.identity.futureSelfVision);
  const [draftWhyStarted, setDraftWhyStarted] = useState(journey.identity.whyIStarted);
  const [newValueText, setNewValueText] = useState('');
  const [showAddAmbition, setShowAddAmbition] = useState(false);
  const [ambTitle, setAmbTitle] = useState('');
  const [ambWhy, setAmbWhy] = useState('');
  const [ambHabits, setAmbHabits] = useState('');

  // Keep draft fields synced when journey identity changes externally
  useEffect(() => {
    if (!isEditingIdentity) {
      setDraftFutureTitle(journey.identity.futureSelfTitle);
      setDraftFutureVision(journey.identity.futureSelfVision);
      setDraftWhyStarted(journey.identity.whyIStarted);
    }
  }, [journey.identity, isEditingIdentity]);

  // Hydrate locally-stored memory photographs cleanly
  useEffect(() => {
    let active = true;
    const neededIds = journey.memories
      .map((m) => m.photoId)
      .filter((id): id is string => Boolean(id) && !photoMap[id!]);

    if (neededIds.length === 0) return;

    Promise.all(
      neededIds.map(async (id) => ({ id, data: await getMemoryPhoto(id) }))
    ).then((loaded) => {
      if (!active) return;
      const updates: Record<string, string> = {};
      loaded.forEach(({ id, data }) => {
        if (data) updates[id] = data;
      });
      if (Object.keys(updates).length > 0) {
        setPhotoMap((prev) => ({ ...prev, ...updates }));
      }
    });

    return () => {
      active = false;
    };
  }, [journey.memories, photoMap]);

  const timeline = useMemo(() => buildAccomplishmentsTimeline(state), [state]);
  const growthDimensions = useMemo(() => computeGrowthComparisons(state), [state]);

  const timelineCategories = useMemo(() => {
    const set = new Set<string>(['all']);
    timeline.forEach((item) => set.add(item.category));
    return Array.from(set);
  }, [timeline]);

  const filteredTimeline = useMemo(() => {
    const q = builtSearch.trim().toLowerCase();
    return timeline.filter((item) => {
      if (builtFilter !== 'all' && item.category !== builtFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [timeline, builtFilter, builtSearch]);

  const filteredMemories = useMemo(() => {
    const q = momentSearch.trim().toLowerCase();
    return [...journey.memories]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
      .filter((m) => {
        if (momentFilter === 'reflections') return false;
        if (momentFilter !== 'all' && m.category !== momentFilter) return false;
        if (!q) return true;
        return (
          m.title.toLowerCase().includes(q) ||
          m.content.toLowerCase().includes(q) ||
          (m.lessonLearned || '').toLowerCase().includes(q)
        );
      });
  }, [journey.memories, momentFilter, momentSearch]);

  const filteredReflections = useMemo(() => {
    const q = momentSearch.trim().toLowerCase();
    return [...journey.reflections]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((r) => {
        if (momentFilter !== 'all' && momentFilter !== 'reflections') return false;
        if (!q) return true;
        const combined = [
          r.gratefulFor,
          r.proudOf,
          r.learned,
          r.whatWasDifficult,
          r.tomorrowIntention
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return combined.includes(q);
      });
  }, [journey.reflections, momentFilter, momentSearch]);

  const activeDaysCount = Object.keys(state.xpHistory || {}).length;
  const totalCompletedTasks = (state.quests || []).filter((q) => q.completed).length;
  const totalStudyHours = Number(
    ((state.learningLogs || []).reduce((sum, l) => sum + l.durationMinutes, 0) / 60).toFixed(1)
  );
  const todayReflection = journey.reflections.find((r) => r.date === todayStr);

  const flashNote = (msg: string) => {
    setStatusNote(msg);
  };

  // --- Handlers: Dimension A (What I've Built) ---
  const handleAddAccomplishment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accTitle.trim()) return;
    const entry: PersonalAccomplishment = {
      id: `acc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date: accDate || todayStr,
      title: accTitle.trim(),
      category: accCategory,
      note: accNote.trim() || undefined,
      highlighted: true,
      createdAt: new Date().toISOString()
    };

    onUpdateJourney((prev) => ({
      ...prev,
      customAccomplishments: [entry, ...prev.customAccomplishments]
    }));
    playSound('click', soundEnabled);
    setAccTitle('');
    setAccNote('');
    setShowAddAccomplishment(false);
    flashNote(`Added "${entry.title}" to your personal timeline.`);
  };

  const handleToggleHighlight = (timelineId: string, customId?: string) => {
    playSound('click', soundEnabled);
    onUpdateJourney((prev) => {
      const existing = new Set(prev.dashboardPreferences.highlightedAchievementIds);
      if (existing.has(timelineId)) {
        existing.delete(timelineId);
      } else {
        existing.add(timelineId);
      }

      const updatedCustom = customId
        ? prev.customAccomplishments.map((c) =>
            c.id === customId ? { ...c, highlighted: !c.highlighted } : c
          )
        : prev.customAccomplishments;

      return {
        ...prev,
        customAccomplishments: updatedCustom,
        dashboardPreferences: {
          ...prev.dashboardPreferences,
          highlightedAchievementIds: Array.from(existing)
        }
      };
    });
  };

  const handleDeleteAccomplishment = (customId: string) => {
    playSound('click', soundEnabled);
    onUpdateJourney((prev) => ({
      ...prev,
      customAccomplishments: prev.customAccomplishments.filter((a) => a.id !== customId)
    }));
  };

  // --- Handlers: Dimension B (How I've Grown) ---
  const handleToggleDashboardCategory = (catId: DashboardProgressCategory) => {
    playSound('click', soundEnabled);
    onUpdateJourney((prev) => {
      const set = new Set(prev.dashboardPreferences.visibleCategories);
      if (set.has(catId) && set.size > 1) {
        set.delete(catId);
      } else {
        set.add(catId);
      }
      return {
        ...prev,
        dashboardPreferences: {
          ...prev.dashboardPreferences,
          visibleCategories: Array.from(set)
        }
      };
    });
  };

  // --- Handlers: Dimension C (Moments Worth Remembering) ---
  const resetMemoryForm = () => {
    setEditingMemoryId(null);
    setMemTitle('');
    setMemDate(todayStr);
    setMemCategory('proud');
    setMemContent('');
    setMemLesson('');
    setMemPinLegacy(true);
    setMemPhotoPreview(null);
    setMemPhotoId(undefined);
    setShowMemoryEditor(false);
  };

  const handleOpenEditMemory = async (mem: JourneyMemory) => {
    setEditingMemoryId(mem.id);
    setMemTitle(mem.title);
    setMemDate(mem.date);
    setMemCategory(mem.category);
    setMemContent(mem.content);
    setMemLesson(mem.lessonLearned || '');
    setMemPinLegacy(Boolean(mem.pinnedToLegacy));
    setMemPhotoId(mem.photoId);
    if (mem.photoId) {
      const existingPhoto = photoMap[mem.photoId] || (await getMemoryPhoto(mem.photoId));
      setMemPhotoPreview(existingPhoto);
    } else {
      setMemPhotoPreview(null);
    }
    setShowMemoryEditor(true);
  };

  const handleSelectPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressMemoryPhotoFile(file);
      setMemPhotoPreview(dataUrl);
      if (!memPhotoId) {
        setMemPhotoId(`photo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      }
    } catch {
      flashNote('Could not load that image. Please try another JPEG or PNG file.');
    }
  };

  const handleSaveMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memTitle.trim() || !memContent.trim()) return;

    let finalPhotoId = memPhotoId;
    if (memPhotoPreview && finalPhotoId) {
      try {
        await saveMemoryPhoto(finalPhotoId, memPhotoPreview);
        setPhotoMap((prev) => ({ ...prev, [finalPhotoId!]: memPhotoPreview }));
      } catch {
        finalPhotoId = undefined;
      }
    } else if (!memPhotoPreview) {
      finalPhotoId = undefined;
    }

    const nowIso = new Date().toISOString();
    onUpdateJourney((prev) => {
      if (editingMemoryId) {
        return {
          ...prev,
          memories: prev.memories.map((m) =>
            m.id === editingMemoryId
              ? {
                  ...m,
                  title: memTitle.trim(),
                  date: memDate || todayStr,
                  category: memCategory,
                  content: memContent.trim(),
                  lessonLearned: memLesson.trim() || undefined,
                  photoId: finalPhotoId,
                  pinnedToLegacy: memPinLegacy,
                  updatedAt: nowIso
                }
              : m
          )
        };
      }

      const created: JourneyMemory = {
        id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        date: memDate || todayStr,
        title: memTitle.trim(),
        content: memContent.trim(),
        category: memCategory,
        lessonLearned: memLesson.trim() || undefined,
        photoId: finalPhotoId,
        pinnedToLegacy: memPinLegacy,
        createdAt: nowIso,
        updatedAt: nowIso
      };
      return {
        ...prev,
        memories: [created, ...prev.memories]
      };
    });

    playSound('click', soundEnabled);
    flashNote(editingMemoryId ? 'Memory updated privately.' : 'Memory preserved in your private archive.');
    resetMemoryForm();
  };

  const handleDeleteMemory = (mem: JourneyMemory) => {
    playSound('click', soundEnabled);
    if (mem.photoId) {
      void removeMemoryPhoto(mem.photoId);
    }
    onUpdateJourney((prev) => ({
      ...prev,
      memories: prev.memories.filter((m) => m.id !== mem.id)
    }));
  };

  const handleSaveReflection = (ref: DailyReflection) => {
    onUpdateJourney((prev) => {
      const others = prev.reflections.filter((r) => r.date !== ref.date);
      return {
        ...prev,
        reflections: [ref, ...others]
      };
    });
    playSound('click', soundEnabled);
    setShowReflectionModal(false);
    flashNote('Private reflection saved.');
  };

  const handleDeleteReflection = (id: string) => {
    playSound('click', soundEnabled);
    onUpdateJourney((prev) => ({
      ...prev,
      reflections: prev.reflections.filter((r) => r.id !== id)
    }));
  };

  // --- Handlers: Dimension D (Who I'm Becoming) ---
  const handleSaveIdentity = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateJourney((prev) => ({
      ...prev,
      identity: {
        ...prev.identity,
        futureSelfTitle: draftFutureTitle.trim(),
        futureSelfVision: draftFutureVision.trim(),
        whyIStarted: draftWhyStarted.trim(),
        updatedAt: new Date().toISOString()
      }
    }));
    playSound('click', soundEnabled);
    setIsEditingIdentity(false);
    flashNote('Personal identity updated.');
  };

  const handleAddValue = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newValueText.trim();
    if (!cleaned) return;
    onUpdateJourney((prev) => {
      const values = prev.identity.personalValues;
      if (values.some((v) => v.toLowerCase() === cleaned.toLowerCase())) return prev;
      return {
        ...prev,
        identity: {
          ...prev.identity,
          personalValues: [...values, cleaned],
          updatedAt: new Date().toISOString()
        }
      };
    });
    setNewValueText('');
    playSound('click', soundEnabled);
  };

  const handleRemoveValue = (val: string) => {
    playSound('click', soundEnabled);
    onUpdateJourney((prev) => ({
      ...prev,
      identity: {
        ...prev.identity,
        personalValues: prev.identity.personalValues.filter((v) => v !== val),
        updatedAt: new Date().toISOString()
      }
    }));
  };

  const handleAddAmbition = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ambTitle.trim()) return;
    const habits = ambHabits
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const newAmb: PersonalAmbition = {
      id: `amb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: ambTitle.trim(),
      whyItMatters: ambWhy.trim(),
      supportingHabits: habits,
      status: 'active',
      createdAt: todayStr
    };

    onUpdateJourney((prev) => ({
      ...prev,
      identity: {
        ...prev.identity,
        longTermAmbitions: [newAmb, ...prev.identity.longTermAmbitions],
        updatedAt: new Date().toISOString()
      }
    }));

    setAmbTitle('');
    setAmbWhy('');
    setAmbHabits('');
    setShowAddAmbition(false);
    playSound('click', soundEnabled);
    flashNote(`Added "${newAmb.title}" to your long-term ambitions.`);
  };

  const handleUpdateAmbitionStatus = (id: string, status: PersonalAmbition['status']) => {
    playSound('click', soundEnabled);
    onUpdateJourney((prev) => ({
      ...prev,
      identity: {
        ...prev.identity,
        longTermAmbitions: prev.identity.longTermAmbitions.map((a) =>
          a.id === id
            ? {
                ...a,
                status,
                completedAt: status === 'completed' ? todayStr : undefined
              }
            : a
        ),
        updatedAt: new Date().toISOString()
      }
    }));
    if (status === 'completed') {
      flashNote('Ambition marked completed and added to What I’ve Built.');
    }
  };

  const handleRemoveAmbition = (id: string) => {
    playSound('click', soundEnabled);
    onUpdateJourney((prev) => ({
      ...prev,
      identity: {
        ...prev.identity,
        longTermAmbitions: prev.identity.longTermAmbitions.filter((a) => a.id !== id)
      }
    }));
  };

  const tabs: { id: JourneyDimensionTab; label: string; count?: number; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'built', label: "What I've Built", count: timeline.length, icon: Trophy },
    { id: 'grown', label: "How I've Grown", icon: TrendingUp },
    {
      id: 'moments',
      label: 'Moments Worth Remembering',
      count: journey.memories.length + journey.reflections.length,
      icon: Bookmark
    },
    { id: 'becoming', label: "Who I'm Becoming", icon: Compass }
  ];

  return (
    <div className="space-y-6 pb-8">
      {/* Personal Archive Header */}
      <section className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="font-mono text-[11px] text-[#DC2626] uppercase tracking-[0.14em] font-semibold">
              Personal Life Archive · Private to You
            </div>
            <h1 className="font-display text-2xl sm:text-3xl text-[#FAFAFA] tracking-tight">
              My Journey
            </h1>
            <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
              A quiet record of what you have genuinely built, how you have grown over time, the moments worth keeping, and the person you are choosing to become.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onNavigateTab('goals');
                playSound('click', soundEnabled);
              }}
              className="min-h-[42px] px-4 py-2 rounded-[2px] border border-[#24242C] hover:border-[#383844] bg-[#0B0B0E] hover:bg-[#19191F] text-xs font-mono text-[#FAFAFA] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Target className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>Manage Goals</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowReflectionModal(true);
                playSound('click', soundEnabled);
              }}
              className="min-h-[42px] px-4 py-2 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] hover:border-[#383844] text-xs font-mono text-[#FAFAFA] uppercase tracking-wider cursor-pointer transition-colors"
            >
              {todayReflection ? 'Edit Today’s Reflection' : 'Optional Reflection'}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('moments');
                resetMemoryForm();
                setShowMemoryEditor(true);
                playSound('click', soundEnabled);
              }}
              className="min-h-[42px] px-4 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Preserve a Moment</span>
            </button>
          </div>
        </div>

        {/* Real Accumulated Evidence Strip (No fabricated data) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-4 border-t border-[#24242C] font-mono tabular-nums">
          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3.5">
            <div className="text-[10px] text-[#71717A] uppercase tracking-wider">Days You Showed Up</div>
            <div className="text-lg font-bold text-[#FAFAFA] mt-1">{activeDaysCount}</div>
          </div>
          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3.5">
            <div className="text-[10px] text-[#71717A] uppercase tracking-wider">Commitments Kept</div>
            <div className="text-lg font-bold text-[#FAFAFA] mt-1">{totalCompletedTasks}</div>
          </div>
          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3.5">
            <div className="text-[10px] text-[#71717A] uppercase tracking-wider">Study Invested</div>
            <div className="text-lg font-bold text-[#FAFAFA] mt-1">{totalStudyHours}h</div>
          </div>
          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3.5">
            <div className="text-[10px] text-[#71717A] uppercase tracking-wider">Memories & Notes</div>
            <div className="text-lg font-bold text-[#DC2626] mt-1">
              {journey.memories.length + journey.reflections.length}
            </div>
          </div>
        </div>
      </section>

      {statusNote && (
        <div className="bg-[#121216] border border-[#DC2626]/50 rounded-[2px] px-4 py-3 flex items-center justify-between gap-3 text-xs font-mono text-[#FAFAFA]">
          <span>{statusNote}</span>
          <button
            type="button"
            onClick={() => setStatusNote(null)}
            className="text-[10px] uppercase tracking-wider text-[#71717A] hover:text-[#FAFAFA] cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Four Connected Dimensions Navigation */}
      <div className="flex items-center gap-1 border-b border-[#24242C] overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              type="button"
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                playSound('click', soundEnabled);
              }}
              className={`min-h-[44px] px-4 py-2.5 border-b-2 font-mono text-xs font-semibold uppercase tracking-wider whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer transition-colors tabular-nums ${
                isActive
                  ? 'border-[#DC2626] text-[#FAFAFA]'
                  : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#DC2626]' : ''}`} />
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span className={`text-[10px] ${isActive ? 'text-[#DC2626]' : 'text-[#71717A]'}`}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* =========================================================
          DIMENSION A: WHAT I'VE BUILT
          ========================================================= */}
      {activeTab === 'built' && (
        <section className="space-y-5" aria-label="What I have built">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={builtSearch}
                  onChange={(e) => setBuiltSearch(e.target.value)}
                  placeholder="Search accomplishments..."
                  className="w-full min-h-[40px] pl-9 pr-3 bg-[#121216] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1 overflow-x-auto">
                {timelineCategories.slice(0, 6).map((cat) => (
                  <button
                    type="button"
                    key={cat}
                    onClick={() => setBuiltFilter(cat)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-[2px] border font-mono text-[11px] uppercase tracking-wider whitespace-nowrap cursor-pointer transition-colors ${
                      builtFilter === cat
                        ? 'bg-[#19191F] border-[#DC2626] text-[#FAFAFA]'
                        : 'bg-[#0B0B0E] border-[#24242C] text-[#71717A] hover:text-[#FAFAFA]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAddAccomplishment(!showAddAccomplishment)}
              className="min-h-[40px] px-4 py-2 rounded-[2px] border border-[#24242C] bg-[#121216] hover:border-[#DC2626] text-xs font-mono text-[#FAFAFA] uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>Record Accomplishment</span>
            </button>
          </div>

          {showAddAccomplishment && (
            <form
              onSubmit={handleAddAccomplishment}
              className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-mono text-xs uppercase tracking-wider text-[#FAFAFA] font-semibold">
                  Add a Personal Accomplishment
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddAccomplishment(false)}
                  className="text-xs font-mono text-[#71717A] hover:text-[#FAFAFA] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={accTitle}
                  onChange={(e) => setAccTitle(e.target.value)}
                  placeholder="What did you build or accomplish?"
                  className="md:col-span-2 min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
                />
                <input
                  type="date"
                  value={accDate}
                  onChange={(e) => setAccDate(e.target.value)}
                  className="min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs font-mono text-[#FAFAFA] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <select
                  value={accCategory}
                  onChange={(e) => setAccCategory(e.target.value)}
                  className="min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] focus:outline-none"
                >
                  <option value="Personal">Personal</option>
                  <option value="Study">Study & Knowledge</option>
                  <option value="Fitness">Physical Development</option>
                  <option value="Goals">Goals & Career</option>
                  <option value="Faith">Spiritual</option>
                  <option value="Discipline">Habits & Discipline</option>
                </select>
                <input
                  type="text"
                  value={accNote}
                  onChange={(e) => setAccNote(e.target.value)}
                  placeholder="Why does this matter to you? (Optional)"
                  className="md:col-span-2 min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="min-h-[40px] px-5 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer"
                >
                  Save to Timeline
                </button>
              </div>
            </form>
          )}

          {filteredTimeline.length === 0 ? (
            <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-8 text-center space-y-3">
              <p className="text-sm text-[#FAFAFA] font-medium">
                Your accomplishments timeline starts with your first recorded step.
              </p>
              <p className="text-xs text-[#A1A1AA] max-w-md mx-auto leading-relaxed">
                As you complete goals, unlock achievements, log study or training, or add personal milestones here, every genuine piece of progress is archived chronologically.
              </p>
              <button
                type="button"
                onClick={() => setShowAddAccomplishment(true)}
                className="min-h-[40px] px-4 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer"
              >
                Record Your First Accomplishment
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#24242C] border border-[#24242C] bg-[#121216] rounded-[2px]">
              {filteredTimeline.map((item) => (
                <div
                  key={item.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="font-mono text-[11px] text-[#71717A] flex flex-wrap items-center gap-2 tabular-nums">
                      <span className="text-[#FAFAFA]">{item.date || 'Recorded'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#A1A1AA]">{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className={item.source === 'personal' ? 'text-[#DC2626]' : 'text-[#71717A]'}>
                        {item.sourceLabel}
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-[#FAFAFA] leading-snug">
                      {item.title}
                    </h4>
                    <p className="text-xs text-[#A1A1AA] leading-relaxed">{item.detail}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleHighlight(item.id, item.customId)}
                      title={item.highlighted ? 'Remove from Dashboard Highlights' : 'Pin to Dashboard Highlights'}
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-[2px] border font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors ${
                        item.highlighted
                          ? 'bg-[#0B0B0E] border-[#DC2626] text-[#DC2626]'
                          : 'bg-[#0B0B0E] border-[#24242C] text-[#71717A] hover:text-[#FAFAFA]'
                      }`}
                    >
                      <Star className="w-3 h-3" />
                      <span>{item.highlighted ? 'Highlighted' : 'Highlight'}</span>
                    </button>

                    {item.customId && (
                      <button
                        type="button"
                        onClick={() => handleDeleteAccomplishment(item.customId!)}
                        aria-label={`Remove ${item.title}`}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[2px] border border-[#24242C] bg-[#0B0B0E] text-[#71717A] hover:text-[#EF4444] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* =========================================================
          DIMENSION B: HOW I'VE GROWN
          ========================================================= */}
      {activeTab === 'grown' && (
        <section className="space-y-5" aria-label="How I have grown">
          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-[#FAFAFA]">
                Honest Progress Over Time
              </div>
              <p className="text-xs text-[#A1A1AA]">
                Every comparison below comes directly from your recorded sessions and history. Toggle the eye icon on any category to show or hide it on your Dashboard.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('trackers')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-[2px] border border-[#24242C] bg-[#121216] hover:border-[#383844] text-xs font-mono text-[#FAFAFA] uppercase tracking-wider cursor-pointer shrink-0"
            >
              Open Activity Logs
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {growthDimensions.map((dim) => {
              const isVisibleOnDashboard = journey.dashboardPreferences.visibleCategories.includes(dim.id);
              const maxSeriesVal = Math.max(1, ...dim.series.map((s) => s.value));

              return (
                <div
                  key={dim.id}
                  className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
                          {dim.deltaLabel}
                        </div>
                        <h3 className="font-display text-base text-[#FAFAFA] tracking-tight">
                          {dim.title}
                        </h3>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleDashboardCategory(dim.id)}
                        title={
                          isVisibleOnDashboard
                            ? 'Shown on Dashboard (click to hide)'
                            : 'Hidden from Dashboard (click to show)'
                        }
                        className={`min-h-[34px] px-2.5 py-1 rounded-[2px] border font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors ${
                          isVisibleOnDashboard
                            ? 'bg-[#0B0B0E] border-[#383844] text-[#FAFAFA]'
                            : 'bg-[#08080A] border-[#24242C] text-[#71717A]'
                        }`}
                      >
                        {isVisibleOnDashboard ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        <span>{isVisibleOnDashboard ? 'On Dashboard' : 'Hidden'}</span>
                      </button>
                    </div>

                    {/* Starting Point vs Current Comparison */}
                    <div className="grid grid-cols-2 gap-2.5 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3 font-mono">
                      <div>
                        <div className="text-[10px] text-[#71717A] uppercase">Starting Point</div>
                        <div className="text-xs text-[#A1A1AA] mt-1">{dim.startLabel}</div>
                      </div>
                      <div className="border-l border-[#24242C] pl-3">
                        <div className="text-[10px] text-[#71717A] uppercase">Where You Are</div>
                        <div className="text-xs font-semibold text-[#FAFAFA] mt-1 tabular-nums">
                          {dim.currentLabel}
                        </div>
                      </div>
                    </div>

                    {/* Real Data Bar Sparkline */}
                    {dim.series.length > 0 ? (
                      <div className="space-y-1.5">
                        <div className="flex items-end gap-1.5 h-16 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-2.5">
                          {dim.series.map((point, idx) => {
                            const heightPct = Math.max(12, Math.round((point.value / maxSeriesVal) * 100));
                            return (
                              <div
                                key={`${dim.id}_${idx}`}
                                className="flex-1 flex flex-col items-center justify-end h-full gap-1"
                                title={`${point.label}: ${point.value}`}
                              >
                                <div
                                  className={`w-full rounded-[1px] ${
                                    idx === dim.series.length - 1 ? 'bg-[#DC2626]' : 'bg-[#52525B]'
                                  }`}
                                  style={{ height: `${heightPct}%` }}
                                />
                              </div>
                            );
                          })}
                        </div>
                        <div className="flex justify-between text-[10px] font-mono text-[#71717A] tabular-nums">
                          <span>{dim.series[0]?.label}</span>
                          <span>{dim.series[dim.series.length - 1]?.label}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="h-16 bg-[#0B0B0E] border border-dashed border-[#24242C] rounded-[2px] flex items-center justify-center px-3 text-center text-[11px] font-mono text-[#71717A]">
                        No recorded sessions yet — nothing fabricated.
                      </div>
                    )}

                    <p className="text-xs text-[#A1A1AA] leading-relaxed">{dim.evidenceSummary}</p>
                  </div>

                  <div className="pt-2 border-t border-[#24242C] flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        if (dim.actionTab === 'journey') {
                          setActiveTab('becoming');
                        } else {
                          onNavigateTab(dim.actionTab);
                        }
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] hover:border-[#383844] text-[11px] font-mono text-[#FAFAFA] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{dim.actionLabel}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Progression History & High-Level Milestones */}
          <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#24242C] pb-4">
              <div className="space-y-1">
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#DC2626] font-semibold">
                  Progression Chronicle
                </div>
                <h3 className="font-display text-base text-[#FAFAFA] tracking-tight">
                  Level History &amp; Long-Term Milestones
                </h3>
                <p className="text-xs text-[#A1A1AA] max-w-2xl leading-relaxed">
                  Levels are one quiet record of sustained discipline over months—never the only measure of your life. Every level advancement is archived below as you earn it.
                </p>
              </div>

              {state.character && (
                <div className="px-3.5 py-2.5 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] font-mono tabular-nums shrink-0 text-right">
                  <div className="text-[10px] text-[#71717A] uppercase">Current Standing</div>
                  <div className="text-sm font-bold text-[#FAFAFA]">
                    LVL {state.character.level} · {state.character.rank}
                  </div>
                  <div className="text-[10px] text-[#A1A1AA]">
                    {state.character.xp.toLocaleString()} / {calculateXpNeeded(state.character.level).toLocaleString()} XP
                  </div>
                </div>
              )}
            </div>

            {/* Prestige Milestone Track */}
            {state.character && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {PROGRESSION_MILESTONES.map((ms) => {
                  const reached = state.character!.level >= ms.level;
                  const nextMs = getNextProgressionMilestone(state.character!.level);
                  const isNext = nextMs?.level === ms.level;
                  return (
                    <div
                      key={ms.level}
                      className={`p-3 rounded-[2px] border space-y-1 ${
                        reached
                          ? 'bg-[#0B0B0E] border-[#DC2626]/70'
                          : isNext
                          ? 'bg-[#0B0B0E] border-[#383844]'
                          : 'bg-[#08080A] border-[#1E1E26]'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] uppercase tabular-nums">
                        <span className={reached ? 'text-[#DC2626] font-semibold' : 'text-[#71717A]'}>
                          LV {ms.level}
                        </span>
                        <span className={reached ? 'text-[#FAFAFA]' : isNext ? 'text-[#A1A1AA]' : 'text-[#52525B]'}>
                          {reached ? 'Earned' : isNext ? 'Next' : 'Future'}
                        </span>
                      </div>
                      <div className={`text-[11px] font-semibold leading-snug ${reached ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'}`}>
                        {ms.title}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Recorded Level-Up Events */}
            {journey.levelHistory && journey.levelHistory.length > 0 ? (
              <div className="divide-y divide-[#24242C] border border-[#24242C] bg-[#0B0B0E] rounded-[2px]">
                {journey.levelHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider tabular-nums">
                        <span className="text-[#FAFAFA] font-semibold">{entry.date}</span>
                        <span className="text-[#383844]" aria-hidden="true">·</span>
                        <span className={entry.isMajorMilestone ? 'text-[#DC2626] font-semibold' : 'text-[#A1A1AA]'}>
                          LVL {entry.previousLevel} → LVL {entry.levelReached}
                        </span>
                        <span className="text-[#383844]" aria-hidden="true">·</span>
                        <span className="text-[#71717A]">{entry.rank}</span>
                        <span className="text-[#383844]" aria-hidden="true">·</span>
                        <span className="text-[#71717A]">
                          {entry.xpMilestone.toLocaleString()} XP Threshold
                        </span>
                      </div>

                      <div className="text-xs font-semibold text-[#FAFAFA]">
                        {entry.milestoneTitle
                          ? `${entry.milestoneTitle} — Level ${entry.levelReached}`
                          : `Advanced to Level ${entry.levelReached}`}
                      </div>

                      {entry.unlockedRewards && entry.unlockedRewards.length > 0 && (
                        <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                          {entry.unlockedRewards.join(' · ')}
                        </p>
                      )}

                      {entry.relevantAchievements && entry.relevantAchievements.length > 0 && (
                        <p className="text-[11px] font-mono text-[#DC2626]">
                          Achievements unlocked: {entry.relevantAchievements.join(', ')}
                        </p>
                      )}
                    </div>

                    {entry.isMajorMilestone && (
                      <span className="self-start px-2 py-0.5 rounded-[2px] border border-[#DC2626]/60 bg-[#121216] font-mono text-[10px] uppercase tracking-wider text-[#DC2626] shrink-0">
                        Milestone
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-[#0B0B0E] border border-dashed border-[#24242C] rounded-[2px] p-5 text-center space-y-1.5">
                <p className="text-xs font-medium text-[#FAFAFA]">
                  Your level progression history will record here automatically.
                </p>
                <p className="text-[11px] text-[#71717A] max-w-md mx-auto">
                  Each time sustained missions and logs carry you across an XP threshold, ARISE archives the level reached, date, XP milestone, and earned unlocks permanently.
                </p>
              </div>
            )}
          </div>

          {/* Focused Effort & Deep Work Archive */}
          {(() => {
            const focusSummary = computeJourneyFocusSummary(state.focusCommand?.sessions || []);
            return (
              <div
                aria-label="Focused Effort Archive"
                className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#24242C] pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#DC2626] font-semibold">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Focus Command Archive</span>
                    </div>
                    <h3 className="font-display text-base text-[#FAFAFA] tracking-tight">
                      Verified Deep Work &amp; Focused Effort
                    </h3>
                    <p className="text-xs text-[#A1A1AA] max-w-2xl leading-relaxed">
                      Every completed and partial session from Focus Command builds a permanent record of real attention invested in studying, building, and personal growth.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigateTab('focus')}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] hover:border-[#383844] text-xs font-mono text-[#FAFAFA] uppercase tracking-wider cursor-pointer shrink-0 flex items-center gap-1.5"
                  >
                    <span>Open Focus Command</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#A1A1AA]" />
                  </button>
                </div>

                {/* Accumulated Focus Effort Stats */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono tabular-nums">
                  <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
                    <span className="block text-[10px] uppercase text-[#71717A]">Total Focused</span>
                    <span className="block font-display text-xl text-[#FAFAFA] mt-1">
                      {focusSummary.totalFocusedHours}h
                    </span>
                    <span className="block text-[10px] text-[#71717A] mt-0.5">
                      {focusSummary.activeFocusDays} active {focusSummary.activeFocusDays === 1 ? 'day' : 'days'}
                    </span>
                  </div>

                  <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
                    <span className="block text-[10px] uppercase text-[#71717A]">Hours Studying</span>
                    <span className="block font-display text-xl text-[#FAFAFA] mt-1">
                      {focusSummary.studyHours}h
                    </span>
                    <span className="block text-[10px] text-[#71717A] mt-0.5">
                      Academic &amp; study focus
                    </span>
                  </div>

                  <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
                    <span className="block text-[10px] uppercase text-[#71717A]">Hours Building</span>
                    <span className="block font-display text-xl text-[#FAFAFA] mt-1">
                      {focusSummary.buildingHours}h
                    </span>
                    <span className="block text-[10px] text-[#71717A] mt-0.5">
                      Projects, code &amp; income
                    </span>
                  </div>

                  <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3">
                    <span className="block text-[10px] uppercase text-[#71717A]">Completed Blocks</span>
                    <span className="block font-display text-xl text-[#FAFAFA] mt-1">
                      {focusSummary.completedSessions}
                    </span>
                    <span className="block text-[10px] text-[#71717A] mt-0.5">
                      {focusSummary.topCategory ? `Top: ${focusSummary.topCategory}` : 'Awaiting first session'}
                    </span>
                  </div>
                </div>

                {/* Focus Milestones */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {focusSummary.milestones.map((ms) => (
                    <div
                      key={ms.id}
                      className={`p-3 rounded-[2px] border space-y-1 ${
                        ms.achieved
                          ? 'bg-[#0B0B0E] border-[#DC2626]/70'
                          : 'bg-[#08080A] border-[#1E1E26]'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] uppercase tabular-nums">
                        <span className={ms.achieved ? 'text-[#DC2626] font-semibold' : 'text-[#71717A]'}>
                          {ms.achieved ? 'Achieved' : 'In Progress'}
                        </span>
                        <span className="text-[#A1A1AA]">{ms.progressLabel}</span>
                      </div>
                      <div className={`text-xs font-semibold ${ms.achieved ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'}`}>
                        {ms.title}
                      </div>
                      <p className="text-[11px] text-[#71717A] leading-snug">{ms.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </section>
      )}

      {/* =========================================================
          DIMENSION C: MOMENTS WORTH REMEMBERING
          ========================================================= */}
      {activeTab === 'moments' && (
        <section className="space-y-5" aria-label="Moments worth remembering">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={momentSearch}
                  onChange={(e) => setMomentSearch(e.target.value)}
                  placeholder="Search memories & reflections..."
                  className="w-full min-h-[40px] pl-9 pr-3 bg-[#121216] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1 overflow-x-auto">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'victory', label: 'Victories' },
                    { id: 'proud', label: 'Proud' },
                    { id: 'perseverance', label: 'Did Not Quit' },
                    { id: 'difficulty', label: 'Difficult' },
                    { id: 'lesson', label: 'Lessons' },
                    { id: 'reflections', label: 'Reflections' }
                  ] as const
                ).map((f) => (
                  <button
                    type="button"
                    key={f.id}
                    onClick={() => setMomentFilter(f.id)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-[2px] border font-mono text-[11px] uppercase tracking-wider whitespace-nowrap cursor-pointer transition-colors ${
                      momentFilter === f.id
                        ? 'bg-[#19191F] border-[#DC2626] text-[#FAFAFA]'
                        : 'bg-[#0B0B0E] border-[#24242C] text-[#71717A] hover:text-[#FAFAFA]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                resetMemoryForm();
                setShowMemoryEditor(true);
              }}
              className="min-h-[40px] px-4 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Write Entry</span>
            </button>
          </div>

          {/* Private Memory Composer */}
          {showMemoryEditor && (
            <form
              onSubmit={handleSaveMemory}
              className="bg-[#121216] border border-[#383844] rounded-[2px] p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="font-mono text-xs text-[#FAFAFA] uppercase tracking-wider font-semibold flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-[#DC2626]" />
                  <span>{editingMemoryId ? 'Edit Private Memory' : 'Preserve a Moment Worth Remembering'}</span>
                </div>
                <button
                  type="button"
                  onClick={resetMemoryForm}
                  className="text-xs font-mono text-[#71717A] hover:text-[#FAFAFA] cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={memTitle}
                  onChange={(e) => setMemTitle(e.target.value)}
                  placeholder="Give this moment a title..."
                  className="md:col-span-2 min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
                />
                <input
                  type="date"
                  value={memDate}
                  onChange={(e) => setMemDate(e.target.value)}
                  className="min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs font-mono text-[#FAFAFA] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <select
                  value={memCategory}
                  onChange={(e) => setMemCategory(e.target.value as JourneyMemoryCategory)}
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
                  value={memLesson}
                  onChange={(e) => setMemLesson(e.target.value)}
                  placeholder="Lesson learned or takeaway (optional)"
                  className="min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
                />
              </div>

              <textarea
                required
                rows={4}
                value={memContent}
                onChange={(e) => setMemContent(e.target.value)}
                placeholder="Write honestly about what happened, what you overcame, or why you want your future self to remember this day..."
                className="w-full bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none resize-y"
              />

              {/* Optional Photo Attachment + Legacy Tree Inclusion */}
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
                    <span>{memPhotoPreview ? 'Replace Photo' : 'Attach Photo (Optional)'}</span>
                  </button>

                  {memPhotoPreview && (
                    <button
                      type="button"
                      onClick={() => {
                        setMemPhotoPreview(null);
                        setMemPhotoId(undefined);
                      }}
                      className="text-[11px] font-mono text-[#EF4444] hover:underline cursor-pointer"
                    >
                      Remove Photo
                    </button>
                  )}

                  <label className="inline-flex items-center gap-2 text-xs text-[#A1A1AA] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={memPinLegacy}
                      onChange={(e) => setMemPinLegacy(e.target.checked)}
                      className="accent-[#DC2626]"
                    />
                    <span>Include in Legacy Tree history</span>
                  </label>
                </div>

                <button
                  type="submit"
                  className="min-h-[40px] px-5 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer"
                >
                  {editingMemoryId ? 'Update Memory' : 'Save Privately'}
                </button>
              </div>

              {memPhotoPreview && (
                <div className="w-44 h-32 rounded-[2px] border border-[#24242C] overflow-hidden bg-[#060608]">
                  <img
                    src={memPhotoPreview}
                    alt="Memory preview"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </form>
          )}

          {/* Chronological Archive of Private Memories & Reflections */}
          {filteredMemories.length === 0 && filteredReflections.length === 0 ? (
            <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-8 text-center space-y-3">
              <p className="text-sm text-[#FAFAFA] font-medium">
                Your private memory archive is ready whenever you want to keep a moment.
              </p>
              <p className="text-xs text-[#A1A1AA] max-w-lg mx-auto leading-relaxed">
                Record victories, difficult days you endured, lessons learned, or moments you chose not to give up. Everything remains private to your account — never shared publicly.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowMemoryEditor(true)}
                  className="min-h-[40px] px-4 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer"
                >
                  Write First Memory
                </button>
                <button
                  type="button"
                  onClick={() => setShowReflectionModal(true)}
                  className="min-h-[40px] px-4 py-2 rounded-[2px] border border-[#24242C] bg-[#121216] text-[#FAFAFA] text-xs font-mono uppercase tracking-wider cursor-pointer"
                >
                  Write Optional Reflection
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredMemories.map((mem) => {
                const catMeta = MEMORY_CATEGORY_META[mem.category];
                const photoUrl = mem.photoId ? photoMap[mem.photoId] : undefined;

                return (
                  <article
                    key={mem.id}
                    className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-3.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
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
                        <h4 className="font-display text-base text-[#FAFAFA] tracking-tight">
                          {mem.title}
                        </h4>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleOpenEditMemory(mem)}
                          aria-label={`Edit ${mem.title}`}
                          className="min-h-[36px] px-2.5 py-1.5 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-[10px] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMemory(mem)}
                          aria-label={`Delete ${mem.title}`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[2px] border border-[#24242C] bg-[#0B0B0E] text-[#71717A] hover:text-[#EF4444] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                      <div className={photoUrl ? 'md:col-span-8 space-y-3' : 'md:col-span-12 space-y-3'}>
                        <p className="text-xs sm:text-sm text-[#D4D4D8] leading-relaxed whitespace-pre-wrap">
                          {mem.content}
                        </p>

                        {mem.lessonLearned && (
                          <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-3 text-xs text-[#A1A1AA]">
                            <span className="font-mono text-[10px] uppercase tracking-wider text-[#DC2626] block mb-1">
                              Lesson Carried Forward
                            </span>
                            {mem.lessonLearned}
                          </div>
                        )}
                      </div>

                      {photoUrl && (
                        <div className="md:col-span-4 aspect-[4/3] rounded-[2px] overflow-hidden border border-[#24242C] bg-[#060608]">
                          <img
                            src={photoUrl}
                            alt={mem.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}

              {filteredReflections.map((ref) => (
                <article
                  key={ref.id}
                  className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="font-mono text-[11px] text-[#71717A] flex flex-wrap items-center gap-2 tabular-nums">
                      <span className="text-[#FAFAFA]">{ref.date}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#A1A1AA]">Daily Reflection</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Lock className="w-3 h-3" />
                        Private
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteReflection(ref.id)}
                      aria-label={`Delete reflection from ${ref.date}`}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-[2px] border border-[#24242C] bg-[#121216] text-[#71717A] hover:text-[#EF4444] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    {ref.gratefulFor && (
                      <div className="space-y-1">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                          Grateful For
                        </div>
                        <p className="text-[#FAFAFA] leading-relaxed">{ref.gratefulFor}</p>
                      </div>
                    )}
                    {ref.proudOf && (
                      <div className="space-y-1">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                          Proud Of
                        </div>
                        <p className="text-[#FAFAFA] leading-relaxed">{ref.proudOf}</p>
                      </div>
                    )}
                    {ref.learned && (
                      <div className="space-y-1">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                          Learned
                        </div>
                        <p className="text-[#D4D4D8] leading-relaxed">{ref.learned}</p>
                      </div>
                    )}
                    {ref.whatWasDifficult && (
                      <div className="space-y-1">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                          What Was Difficult
                        </div>
                        <p className="text-[#A1A1AA] leading-relaxed">{ref.whatWasDifficult}</p>
                      </div>
                    )}
                  </div>

                  {ref.tomorrowIntention && (
                    <div className="pt-2 border-t border-[#24242C] text-xs text-[#A1A1AA]">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#DC2626] mr-2">
                        Next Intention
                      </span>
                      {ref.tomorrowIntention}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* =========================================================
          DIMENSION D: WHO I'M BECOMING
          ========================================================= */}
      {activeTab === 'becoming' && (
        <section className="space-y-6" aria-label="Who I am becoming">
          {/* Chosen Future Identity Panel */}
          <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#DC2626] font-semibold">
                  Your Chosen Future Identity
                </div>
                <p className="text-xs text-[#A1A1AA]">
                  Define who you are becoming in your own words. Update it anytime as you grow.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingIdentity(!isEditingIdentity)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] hover:border-[#383844] text-xs font-mono text-[#FAFAFA] uppercase tracking-wider cursor-pointer shrink-0"
              >
                {isEditingIdentity ? 'Close Editor' : 'Edit Identity'}
              </button>
            </div>

            {isEditingIdentity ? (
              <form onSubmit={handleSaveIdentity} className="space-y-4 pt-2 border-t border-[#24242C]">
                <div className="space-y-1.5">
                  <label className="block font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                    Who are you becoming? (Short Identity Statement)
                  </label>
                  <input
                    type="text"
                    value={draftFutureTitle}
                    onChange={(e) => setDraftFutureTitle(e.target.value)}
                    placeholder="e.g., A steady scholar, devoted builder, and reliable person for my family"
                    className="w-full min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                    The life you are gradually building
                  </label>
                  <textarea
                    rows={3}
                    value={draftFutureVision}
                    onChange={(e) => setDraftFutureVision(e.target.value)}
                    placeholder="Describe the kind of daily life, character, and peace you are working toward..."
                    className="w-full bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none resize-y"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                    Why you started (Your reminder for difficult days)
                  </label>
                  <textarea
                    rows={2}
                    value={draftWhyStarted}
                    onChange={(e) => setDraftWhyStarted(e.target.value)}
                    placeholder="When motivation fades, what truth do you want to remember?"
                    className="w-full bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none resize-y"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingIdentity(false)}
                    className="min-h-[40px] px-4 py-2 text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[40px] px-5 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer"
                  >
                    Save Identity
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4 pt-2 border-t border-[#24242C]">
                {journey.identity.futureSelfTitle ? (
                  <div className="space-y-2">
                    <h3 className="font-display text-lg sm:text-xl text-[#FAFAFA] tracking-tight">
                      {journey.identity.futureSelfTitle}
                    </h3>
                    {journey.identity.futureSelfVision && (
                      <p className="text-xs sm:text-sm text-[#D4D4D8] leading-relaxed max-w-3xl">
                        {journey.identity.futureSelfVision}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="bg-[#0B0B0E] border border-dashed border-[#24242C] rounded-[2px] p-4 space-y-2">
                    <p className="text-xs text-[#A1A1AA]">
                      You have not defined your future identity yet. ARISE will never impose a generic personality — write the version of yourself you genuinely want to grow into.
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsEditingIdentity(true)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer"
                    >
                      Define Who I’m Becoming
                    </button>
                  </div>
                )}

                {journey.identity.whyIStarted && (
                  <div className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4 space-y-1">
                    <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
                      Why I Started
                    </div>
                    <p className="text-xs text-[#D4D4D8] leading-relaxed">
                      {journey.identity.whyIStarted}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Personal Values */}
          <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#FAFAFA] font-semibold">
                Personal Values
              </h3>
              <p className="text-xs text-[#A1A1AA]">
                The principles you choose to live by — regardless of external scores or noise.
              </p>
            </div>

            {journey.identity.personalValues.length > 0 && (
              <div className="divide-y divide-[#24242C] border border-[#24242C] bg-[#0B0B0E] rounded-[2px]">
                {journey.identity.personalValues.map((val, idx) => (
                  <div
                    key={val}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-[10px] text-[#71717A] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-[#FAFAFA] font-medium truncate">{val}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveValue(val)}
                      aria-label={`Remove value ${val}`}
                      className="text-[#71717A] hover:text-[#EF4444] p-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddValue} className="flex gap-2">
              <input
                type="text"
                value={newValueText}
                onChange={(e) => setNewValueText(e.target.value)}
                placeholder="Add a personal value (e.g., Integrity, Patience, Curiosity, Presence)"
                className="flex-1 min-h-[42px] bg-[#0B0B0E] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3.5 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
              />
              <button
                type="submit"
                className="min-h-[42px] px-4 py-2 rounded-[2px] border border-[#24242C] bg-[#0B0B0E] hover:border-[#DC2626] text-xs font-mono text-[#FAFAFA] uppercase tracking-wider cursor-pointer shrink-0"
              >
                Add Value
              </button>
            </form>
          </div>

          {/* Active Personal Goals Overview (Unified Goal System Entry) */}
          {(() => {
            const activeUserGoals = getActiveUserGoals(state.character?.goals);
            const pausedUserGoals = getPausedUserGoals(state.character?.goals);
            const archivedUserGoals = getArchivedUserGoals(state.character?.goals);
            const primaryGoal = getPrimaryUserGoal(state.character?.goals);
            return (
              <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#FAFAFA] font-semibold flex items-center gap-2">
                      <Target className="w-3.5 h-3.5 text-[#DC2626]" />
                      <span>Active Personal Goals</span>
                    </h3>
                    <p className="text-xs text-[#A1A1AA]">
                      Your active goals drive Daily Quests and Focus Command. Edit, reprioritize, pause, or archive goals anytime without losing completed history.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateTab('goals');
                      playSound('click', soundEnabled);
                    }}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Target className="w-3.5 h-3.5" />
                    <span>Manage Goals</span>
                  </button>
                </div>

                {activeUserGoals.length === 0 ? (
                  <div className="bg-[#0B0B0E] border border-dashed border-[#24242C] rounded-[2px] p-4 text-xs text-[#A1A1AA]">
                    No active personal goals configured. Open Manage Goals to add or resume a goal.
                  </div>
                ) : (
                  <div className="divide-y divide-[#24242C] border border-[#24242C] bg-[#0B0B0E] rounded-[2px]">
                    {activeUserGoals.map((goal) => (
                      <div
                        key={goal.id}
                        className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-wider">
                            {primaryGoal?.id === goal.id && (
                              <span className="text-[#DC2626] font-semibold flex items-center gap-1">
                                <Star className="w-3 h-3 fill-[#DC2626]" />
                                Primary Goal
                              </span>
                            )}
                            <span className="text-[#71717A]">Priority #{goal.priority}</span>
                            <span className="text-[#383844]">·</span>
                            <span className="text-[#A1A1AA]">{goal.category}</span>
                          </div>
                          <p className="text-xs font-semibold text-[#FAFAFA] truncate">{goal.text}</p>
                        </div>
                        {goal.target && (
                          <span className="text-[11px] font-mono text-[#71717A] truncate max-w-xs">
                            Target: {goal.target}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {(pausedUserGoals.length > 0 || archivedUserGoals.length > 0) && (
                  <div className="text-[11px] font-mono text-[#71717A] tabular-nums">
                    {pausedUserGoals.length} paused · {archivedUserGoals.length} archived in history
                  </div>
                )}
              </div>
            );
          })()}

          {/* Long-Term Ambitions & Supporting Habits */}
          <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#FAFAFA] font-semibold">
                  Long-Term Ambitions & Supporting Habits
                </h3>
                <p className="text-xs text-[#A1A1AA]">
                  Connect your daily commitments to real ambitions. You can pause an ambition anytime without losing what you built.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddAmbition(!showAddAmbition)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Ambition</span>
              </button>
            </div>

            {showAddAmbition && (
              <form
                onSubmit={handleAddAmbition}
                className="bg-[#0B0B0E] border border-[#24242C] rounded-[2px] p-4 space-y-3"
              >
                <input
                  type="text"
                  required
                  value={ambTitle}
                  onChange={(e) => setAmbTitle(e.target.value)}
                  placeholder="Long-term ambition (e.g., Master university entrance exams)"
                  className="w-full min-h-[40px] bg-[#121216] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
                />
                <input
                  type="text"
                  value={ambWhy}
                  onChange={(e) => setAmbWhy(e.target.value)}
                  placeholder="Why it matters to you (used to give your daily missions real meaning)"
                  className="w-full min-h-[40px] bg-[#121216] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
                />
                <input
                  type="text"
                  value={ambHabits}
                  onChange={(e) => setAmbHabits(e.target.value)}
                  placeholder="Supporting habits, comma separated (e.g., 2h focused study, daily review)"
                  className="w-full min-h-[40px] bg-[#121216] border border-[#24242C] focus:border-[#DC2626] rounded-[2px] px-3 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddAmbition(false)}
                    className="min-h-[38px] px-3 py-1.5 text-xs font-mono text-[#A1A1AA] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[38px] px-4 py-1.5 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer"
                  >
                    Save Ambition
                  </button>
                </div>
              </form>
            )}

            {journey.identity.longTermAmbitions.length === 0 ? (
              <div className="bg-[#0B0B0E] border border-dashed border-[#24242C] rounded-[2px] p-5 text-xs text-[#A1A1AA]">
                No long-term ambitions added yet. Add one above so your daily missions and Dashboard reflect what matters most to you.
              </div>
            ) : (
              <div className="space-y-3">
                {journey.identity.longTermAmbitions.map((amb) => (
                  <div
                    key={amb.id}
                    className={`bg-[#0B0B0E] border rounded-[2px] p-4 space-y-2.5 ${
                      amb.status === 'completed'
                        ? 'border-[#DC2626]/50'
                        : amb.status === 'paused'
                        ? 'border-[#24242C] opacity-75'
                        : 'border-[#24242C]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="font-mono text-[10px] uppercase tracking-[0.14em] flex items-center gap-2">
                          <span
                            className={
                              amb.status === 'completed'
                                ? 'text-[#DC2626] font-semibold'
                                : amb.status === 'paused'
                                ? 'text-[#71717A]'
                                : 'text-[#FAFAFA]'
                            }
                          >
                            {amb.status === 'completed'
                              ? 'Completed'
                              : amb.status === 'paused'
                              ? 'Paused Intentionally'
                              : 'Active Direction'}
                          </span>
                          <span className="text-[#3F3F46]">·</span>
                          <span className="text-[#71717A] tabular-nums">
                            {amb.completedAt ? `Completed ${amb.completedAt}` : `Since ${amb.createdAt}`}
                          </span>
                        </div>
                        <h4 className="text-sm font-semibold text-[#FAFAFA]">{amb.title}</h4>
                        {amb.whyItMatters && (
                          <p className="text-xs text-[#A1A1AA] leading-relaxed">{amb.whyItMatters}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {amb.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateAmbitionStatus(amb.id, 'completed')}
                            className="min-h-[34px] px-2.5 py-1 rounded-[2px] border border-[#24242C] bg-[#121216] hover:border-[#DC2626] text-[10px] font-mono text-[#FAFAFA] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3 h-3 text-[#DC2626]" />
                            <span>Complete</span>
                          </button>
                        )}

                        {amb.status === 'active' ? (
                          <button
                            type="button"
                            onClick={() => handleUpdateAmbitionStatus(amb.id, 'paused')}
                            className="min-h-[34px] px-2.5 py-1 rounded-[2px] border border-[#24242C] bg-[#121216] text-[10px] font-mono text-[#A1A1AA] hover:text-[#FAFAFA] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                          >
                            <Pause className="w-3 h-3" />
                            <span>Pause</span>
                          </button>
                        ) : amb.status === 'paused' ? (
                          <button
                            type="button"
                            onClick={() => handleUpdateAmbitionStatus(amb.id, 'active')}
                            className="min-h-[34px] px-2.5 py-1 rounded-[2px] border border-[#24242C] bg-[#121216] text-[10px] font-mono text-[#FAFAFA] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                          >
                            <Play className="w-3 h-3 text-[#DC2626]" />
                            <span>Resume</span>
                          </button>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => handleRemoveAmbition(amb.id)}
                          aria-label={`Remove ${amb.title}`}
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-[2px] border border-[#24242C] bg-[#121216] text-[#71717A] hover:text-[#EF4444] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {amb.supportingHabits.length > 0 && (
                      <div className="pt-2 border-t border-[#24242C] font-mono text-[11px] text-[#71717A] flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="uppercase text-[10px] text-[#A1A1AA]">Supporting habits:</span>
                        <span>{amb.supportingHabits.join(' · ')}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Optional Daily Reflection Modal */}
      {showReflectionModal && (
        <PersonalReflectionModal
          date={todayStr}
          existingReflection={todayReflection}
          onSave={handleSaveReflection}
          onSkip={() => setShowReflectionModal(false)}
          onClose={() => setShowReflectionModal(false)}
        />
      )}
    </div>
  );
};
