import React, { useEffect, useMemo, useState } from 'react';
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
  buildAccomplishmentsTimeline,
  computeGrowthComparisons,
  normalizePersonalJourney
} from '../../data/journeyData';
import {
  buildAchievementShowcase,
  buildGrowthPortrait,
  buildIdentityProgressBridge,
  buildVisualJourneyMap,
  computeLivingJourneyHero
} from '../../data/livingJourneyData';
import {
  getMemoryPhoto,
  removeMemoryPhoto,
  saveMemoryPhoto
} from '../../utils/journeyPhotoStorage';
import { getTodayDateString } from '../../utils/state';
import { playSound } from '../../utils/sound';
import { JourneyHeroSection } from './JourneyHeroSection';
import { VisualJourneyMapSection } from './VisualJourneyMapSection';
import { GrowthPortraitSection } from './GrowthPortraitSection';
import { MomentsShowcaseSection } from './MomentsShowcaseSection';
import { PersonalReflectionsSection } from './PersonalReflectionsSection';
import { IdentityBecomingSection } from './IdentityBecomingSection';
import { PersonalReflectionModal } from './PersonalReflectionModal';
import {
  Bookmark,
  BookOpen,
  Compass,
  Map as MapIcon,
  TrendingUp
} from 'lucide-react';

export type JourneyDimensionTab =
  | 'built'
  | 'grown'
  | 'moments'
  | 'reflections'
  | 'becoming';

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
  const [showReflectionModal, setShowReflectionModal] = useState(false);

  // Sync activeTab whenever parent opens My Journey with a specific sub-tab
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Memory composer & local photo cache
  const [showMemoryEditor, setShowMemoryEditor] = useState(false);
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [photoMap, setPhotoMap] = useState<Record<string, string>>({});
  const [memoryDraft, setMemoryDraft] = useState<{
    title: string;
    date: string;
    category: JourneyMemoryCategory;
    content: string;
    lesson: string;
    pinLegacy: boolean;
    photoPreview: string | null;
    photoId?: string;
  }>({
    title: '',
    date: todayStr,
    category: 'proud',
    content: '',
    lesson: '',
    pinLegacy: true,
    photoPreview: null,
    photoId: undefined
  });

  // Hydrate locally stored memory photos cleanly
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

  // Real-data computations
  const heroData = useMemo(
    () => computeLivingJourneyHero(state, todayStr),
    [state, todayStr]
  );
  const journeyMap = useMemo(
    () => buildVisualJourneyMap(state, todayStr),
    [state, todayStr]
  );
  const timeline = useMemo(() => buildAccomplishmentsTimeline(state), [state]);
  const growthPortrait = useMemo(() => buildGrowthPortrait(state), [state]);
  const dashboardComparisons = useMemo(() => computeGrowthComparisons(state), [state]);
  const achievementShowcase = useMemo(
    () => buildAchievementShowcase(state, journey),
    [state, journey]
  );
  const identityBridge = useMemo(() => buildIdentityProgressBridge(state), [state]);

  const todayReflection = journey.reflections.find((r) => r.date === todayStr);
  const unlockedAchievementsCount = achievementShowcase.filter((a) => a.achievement.unlocked).length;

  const triggerClick = () => playSound('click', soundEnabled);

  const resetMemoryEditor = () => {
    setEditingMemoryId(null);
    setMemoryDraft({
      title: '',
      date: todayStr,
      category: 'proud',
      content: '',
      lesson: '',
      pinLegacy: true,
      photoPreview: null,
      photoId: undefined
    });
    setShowMemoryEditor(false);
  };

  // --- Handlers: Timeline & Accomplishments ---
  const handleAddAccomplishment = (payload: {
    title: string;
    date: string;
    category: string;
    note?: string;
  }) => {
    const entry: PersonalAccomplishment = {
      id: `acc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date: payload.date || todayStr,
      title: payload.title,
      category: payload.category,
      note: payload.note,
      highlighted: true,
      createdAt: new Date().toISOString()
    };

    onUpdateJourney((prev) => ({
      ...prev,
      customAccomplishments: [entry, ...prev.customAccomplishments]
    }));
    triggerClick();
    setStatusNote(`Added "${entry.title}" to your Journey Map.`);
  };

  const handleToggleHighlight = (highlightKey: string, customId?: string) => {
    triggerClick();
    onUpdateJourney((prev) => {
      const existing = new Set(prev.dashboardPreferences.highlightedAchievementIds);
      if (existing.has(highlightKey)) {
        existing.delete(highlightKey);
      } else {
        existing.add(highlightKey);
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
    triggerClick();
    onUpdateJourney((prev) => ({
      ...prev,
      customAccomplishments: prev.customAccomplishments.filter((a) => a.id !== customId)
    }));
  };

  // --- Handlers: Growth Overview Categories ---
  const handleToggleDashboardCategory = (catId: DashboardProgressCategory) => {
    triggerClick();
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

  // --- Handlers: Moments & Memories ---
  const handleSaveMemory = async (payload: {
    editingId: string | null;
    title: string;
    date: string;
    category: JourneyMemoryCategory;
    content: string;
    lessonLearned?: string;
    pinnedToLegacy: boolean;
    photoPreview: string | null;
    photoId?: string;
  }) => {
    let finalPhotoId = payload.photoId;
    if (payload.photoPreview && finalPhotoId) {
      try {
        await saveMemoryPhoto(finalPhotoId, payload.photoPreview);
        setPhotoMap((prev) => ({ ...prev, [finalPhotoId!]: payload.photoPreview! }));
      } catch {
        finalPhotoId = undefined;
      }
    } else if (!payload.photoPreview) {
      finalPhotoId = undefined;
    }

    const nowIso = new Date().toISOString();
    onUpdateJourney((prev) => {
      if (payload.editingId) {
        return {
          ...prev,
          memories: prev.memories.map((m) =>
            m.id === payload.editingId
              ? {
                  ...m,
                  title: payload.title,
                  date: payload.date || todayStr,
                  category: payload.category,
                  content: payload.content,
                  lessonLearned: payload.lessonLearned,
                  photoId: finalPhotoId,
                  pinnedToLegacy: payload.pinnedToLegacy,
                  updatedAt: nowIso
                }
              : m
          )
        };
      }

      const created: JourneyMemory = {
        id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        date: payload.date || todayStr,
        title: payload.title,
        content: payload.content,
        category: payload.category,
        lessonLearned: payload.lessonLearned,
        photoId: finalPhotoId,
        pinnedToLegacy: payload.pinnedToLegacy,
        createdAt: nowIso,
        updatedAt: nowIso
      };
      return {
        ...prev,
        memories: [created, ...prev.memories]
      };
    });

    triggerClick();
    setStatusNote(
      payload.editingId
        ? 'Preserved moment updated privately.'
        : 'Moment preserved in your private chronicle.'
    );
    resetMemoryEditor();
  };

  const handleDeleteMemory = (mem: JourneyMemory) => {
    triggerClick();
    if (mem.photoId) {
      void removeMemoryPhoto(mem.photoId);
    }
    onUpdateJourney((prev) => ({
      ...prev,
      memories: prev.memories.filter((m) => m.id !== mem.id)
    }));
  };

  // --- Handlers: Personal Reflections ---
  const handleSaveReflection = (ref: DailyReflection) => {
    onUpdateJourney((prev) => {
      const exists = prev.reflections.some((r) => r.id === ref.id);
      const nextList = exists
        ? prev.reflections.map((r) => (r.id === ref.id ? ref : r))
        : [ref, ...prev.reflections];
      return {
        ...prev,
        reflections: nextList
      };
    });
    triggerClick();
    setShowReflectionModal(false);
    setStatusNote('Private reflection saved.');
  };

  const handleDeleteReflection = (id: string) => {
    triggerClick();
    onUpdateJourney((prev) => ({
      ...prev,
      reflections: prev.reflections.filter((r) => r.id !== id)
    }));
  };

  // --- Handlers: Identity & Becoming ---
  const handleSaveIdentity = (payload: {
    futureSelfTitle: string;
    futureSelfVision: string;
    whyIStarted: string;
  }) => {
    onUpdateJourney((prev) => ({
      ...prev,
      identity: {
        ...prev.identity,
        futureSelfTitle: payload.futureSelfTitle,
        futureSelfVision: payload.futureSelfVision,
        whyIStarted: payload.whyIStarted,
        updatedAt: new Date().toISOString()
      }
    }));
    triggerClick();
    setStatusNote('Personal identity updated.');
  };

  const handleAddValue = (val: string) => {
    onUpdateJourney((prev) => {
      const values = prev.identity.personalValues;
      if (values.some((v) => v.toLowerCase() === val.toLowerCase())) return prev;
      return {
        ...prev,
        identity: {
          ...prev.identity,
          personalValues: [...values, val],
          updatedAt: new Date().toISOString()
        }
      };
    });
    triggerClick();
  };

  const handleRemoveValue = (val: string) => {
    triggerClick();
    onUpdateJourney((prev) => ({
      ...prev,
      identity: {
        ...prev.identity,
        personalValues: prev.identity.personalValues.filter((v) => v !== val),
        updatedAt: new Date().toISOString()
      }
    }));
  };

  const handleAddAmbition = (amb: PersonalAmbition) => {
    onUpdateJourney((prev) => ({
      ...prev,
      identity: {
        ...prev.identity,
        longTermAmbitions: [amb, ...prev.identity.longTermAmbitions],
        updatedAt: new Date().toISOString()
      }
    }));
    triggerClick();
    setStatusNote(`Added "${amb.title}" to your long-term ambitions.`);
  };

  const handleUpdateAmbitionStatus = (id: string, status: PersonalAmbition['status']) => {
    triggerClick();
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
      setStatusNote('Ambition marked completed and archived on your Journey Map.');
    }
  };

  const handleRemoveAmbition = (id: string) => {
    triggerClick();
    onUpdateJourney((prev) => ({
      ...prev,
      identity: {
        ...prev.identity,
        longTermAmbitions: prev.identity.longTermAmbitions.filter((a) => a.id !== id)
      }
    }));
  };

  // Reorganized 5-section editorial navigation
  const tabs: {
    id: JourneyDimensionTab;
    label: string;
    count?: number;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'built', label: 'The Journey', count: journeyMap.historicalCount, icon: MapIcon },
    { id: 'grown', label: 'My Growth', icon: TrendingUp },
    {
      id: 'moments',
      label: 'Moments',
      count: unlockedAchievementsCount + journey.memories.length,
      icon: Bookmark
    },
    {
      id: 'reflections',
      label: 'Reflections',
      count: journey.reflections.length,
      icon: BookOpen
    },
    { id: 'becoming', label: 'My Identity', icon: Compass }
  ];

  return (
    <div className="space-y-8 pb-10">
      {/* 1. Editorial Chronicle Hero */}
      <JourneyHeroSection
        hero={heroData}
        hasTodayReflection={Boolean(todayReflection)}
        onPreserveMoment={() => {
          triggerClick();
          setActiveTab('moments');
          resetMemoryEditor();
          setShowMemoryEditor(true);
        }}
        onWriteReflection={() => {
          triggerClick();
          setActiveTab('reflections');
        }}
        onManageGoals={() => {
          triggerClick();
          onNavigateTab('goals');
        }}
        onOpenIdentity={() => {
          triggerClick();
          setActiveTab('becoming');
        }}
      />

      {statusNote && (
        <div
          role="status"
          className="bg-[#121216] border border-[#383844] rounded-[2px] px-4 py-3 flex items-center justify-between gap-3 text-xs font-mono text-[#FAFAFA]"
        >
          <span>{statusNote}</span>
          <button
            type="button"
            onClick={() => setStatusNote(null)}
            className="text-[11px] text-[#71717A] hover:text-[#FAFAFA] cursor-pointer whitespace-nowrap"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 2. Clean Editorial Section Navigation */}
      <nav
        aria-label="My Journey sections"
        className="flex items-center gap-1 border-b border-[#24242C] overflow-x-auto"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              type="button"
              key={tab.id}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                setActiveTab(tab.id);
                triggerClick();
              }}
              className={`min-h-[44px] px-4 py-2.5 border-b-2 font-mono text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer transition-colors tabular-nums ${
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
      </nav>

      {/* 3. Active Section Canvas */}
      {activeTab === 'built' && (
        <VisualJourneyMapSection
          mapNodes={journeyMap.nodes}
          historicalCount={journeyMap.historicalCount}
          majorCount={journeyMap.majorCount}
          futureCount={journeyMap.futureCount}
          timeline={timeline}
          todayStr={todayStr}
          onAddAccomplishment={handleAddAccomplishment}
          onToggleHighlight={handleToggleHighlight}
          onDeleteAccomplishment={handleDeleteAccomplishment}
          onPlayClick={triggerClick}
        />
      )}

      {activeTab === 'grown' && (
        <GrowthPortraitSection
          state={state}
          journey={journey}
          portraitDimensions={growthPortrait}
          dashboardComparisons={dashboardComparisons}
          onToggleDashboardCategory={handleToggleDashboardCategory}
          onNavigateTab={onNavigateTab}
          onSelectJourneyTab={(sub) => {
            triggerClick();
            setActiveTab(sub);
          }}
        />
      )}

      {activeTab === 'moments' && (
        <MomentsShowcaseSection
          achievements={achievementShowcase}
          memories={journey.memories}
          photoMap={photoMap}
          todayStr={todayStr}
          showMemoryEditor={showMemoryEditor}
          editingMemoryId={editingMemoryId}
          onOpenNewMemory={() => {
            triggerClick();
            resetMemoryEditor();
            setShowMemoryEditor(true);
          }}
          onCloseMemoryEditor={resetMemoryEditor}
          onSaveMemory={handleSaveMemory}
          onStartEditMemory={(mem) => {
            triggerClick();
            setEditingMemoryId(mem.id);
            setShowMemoryEditor(true);
          }}
          onDeleteMemory={handleDeleteMemory}
          onToggleAchievementHighlight={(key) => handleToggleHighlight(key)}
          onNotify={(msg) => setStatusNote(msg)}
          onPlayClick={triggerClick}
          editorDraft={memoryDraft}
          onChangeEditorDraft={setMemoryDraft}
        />
      )}

      {activeTab === 'reflections' && (
        <PersonalReflectionsSection
          reflections={journey.reflections}
          todayStr={todayStr}
          onSaveReflection={handleSaveReflection}
          onDeleteReflection={handleDeleteReflection}
          onPlayClick={triggerClick}
        />
      )}

      {activeTab === 'becoming' && (
        <IdentityBecomingSection
          state={state}
          journey={journey}
          bridge={identityBridge}
          todayStr={todayStr}
          onSaveIdentity={handleSaveIdentity}
          onAddValue={handleAddValue}
          onRemoveValue={handleRemoveValue}
          onAddAmbition={handleAddAmbition}
          onUpdateAmbitionStatus={handleUpdateAmbitionStatus}
          onRemoveAmbition={handleRemoveAmbition}
          onManageGoals={() => {
            triggerClick();
            onNavigateTab('goals');
          }}
          onPlayClick={triggerClick}
        />
      )}

      {/* Optional Quick Reflection Modal (kept intact for any quick modal trigger) */}
      {showReflectionModal && (
        <PersonalReflectionModal
          date={todayStr}
          existingReflection={todayReflection}
          onSave={handleSaveReflection}
          onSkip={() => {
            triggerClick();
            setShowReflectionModal(false);
          }}
          onClose={() => setShowReflectionModal(false)}
        />
      )}
    </div>
  );
};
