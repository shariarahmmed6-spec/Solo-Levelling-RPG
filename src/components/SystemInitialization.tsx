import React, { useState, useEffect, useRef } from 'react';
import { UserGoal, Mission, AppState } from '../types';
import { playSound } from '../utils/sound';
import { computeAgeYears, getTodayCalendarDate, parseCalendarDate } from '../utils/lifeHorizon';
import {
  detectCategory,
  generateMissionName,
  createPersonalizedMission,
  GoalCategory
} from '../utils/aiMissions';
import {
  ShieldCheck,
  Cpu,
  Terminal,
  CheckCircle2,
  ChevronRight,
  User,
  Calendar,
  Plus,
  Trash2,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Target,
  Activity,
  Layers,
  Zap,
  Clock,
  Camera,
  Cloud,
  CloudDownload,
  Dumbbell,
  Coins,
  Briefcase,
  Code2,
  GraduationCap,
  Compass,
  HeartPulse,
  AlertCircle
} from 'lucide-react';
import { ImageCropModal } from './identity/ImageCropModal';
import { auth, signInWithGoogle, formatGoogleAuthError, fetchStateFromCloud } from '../services/firebase';
import { saveAvatarToStorage } from '../utils/avatarStorage';

interface SystemInitializationProps {
  onInitialize: (
    data: {
      name: string;
      birthDate: string;
      age: number;
      avatar?: string;
      goals: UserGoal[];
      missions: Mission[];
    },
    isNewUnlock?: boolean
  ) => void;
  soundEnabled: boolean;
  onRestoreState?: (state: AppState) => void;
}

export function calculateAge(birthDateString: string): number {
  const dob = parseCalendarDate(birthDateString);
  if (!dob) return 0;
  return computeAgeYears(dob, getTodayCalendarDate());
}

const GOAL_SUGGESTIONS = [
  'Build Muscle',
  'Get Better Grades',
  'Earn Money',
  'Learn Programming',
  'Read More Books',
  'Pray Consistently',
  'Start a Business',
  'Improve Discipline'
];

function renderCategorySymbol(category?: string) {
  switch (category) {
    case 'Fitness':
      return <Dumbbell className="w-4 h-4 text-red-500" />;
    case 'Finance':
      return <Coins className="w-4 h-4 text-red-500" />;
    case 'Business':
      return <Briefcase className="w-4 h-4 text-red-500" />;
    case 'Skills':
      return <Code2 className="w-4 h-4 text-red-500" />;
    case 'Education':
      return <GraduationCap className="w-4 h-4 text-red-500" />;
    case 'Faith':
      return <Compass className="w-4 h-4 text-red-500" />;
    case 'Career':
      return <Zap className="w-4 h-4 text-red-500" />;
    case 'Health':
      return <HeartPulse className="w-4 h-4 text-red-500" />;
    case 'Personal Growth':
    default:
      return <Target className="w-4 h-4 text-red-500" />;
  }
}

export default function SystemInitialization({
  onInitialize,
  soundEnabled,
  onRestoreState
}: SystemInitializationProps) {
  const [currentScreen, setCurrentScreen] = useState<1 | 2 | 3 | 4>(1);
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const handleRestoreFromCloud = async () => {
    if (!onRestoreState || isRestoring) return;
    try {
      setIsRestoring(true);
      setRestoreMessage(null);
      playSound('click', soundEnabled);

      const user = auth.currentUser || (await signInWithGoogle());
      const cloudData = await fetchStateFromCloud(user);

      if (cloudData && cloudData.gameState && cloudData.gameState.character) {
        if (cloudData.avatar || cloudData.gameState.character.avatar) {
          saveAvatarToStorage(cloudData.avatar || cloudData.gameState.character.avatar!).catch(console.warn);
        }
        playSound('achievement', soundEnabled);
        onRestoreState(cloudData.gameState);
      } else {
        playSound('failure', soundEnabled);
        setRestoreMessage(`No saved profile found for ${user.email || 'this Google Account'}. Initialize a new profile below.`);
      }
    } catch (err: any) {
      const authError = formatGoogleAuthError(err);
      setRestoreMessage(authError.message);
      if (authError.kind !== 'cancelled') {
        console.error('[SystemInitialization] Restore failed:', err);
        playSound('failure', soundEnabled);
      }
    } finally {
      setIsRestoring(false);
    }
  };

  const [name, setName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [avatar, setAvatar] = useState<string | null>(null);
  const [isCropOpen, setIsCropOpen] = useState(false);
  const [selectedRawImage, setSelectedRawImage] = useState<string | null>(null);
  const [isPhotoScanning, setIsPhotoScanning] = useState(false);
  const [showScanConfirmation, setShowScanConfirmation] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.match(/^image\/(jpeg|jpg|png|webp)$/i)) {
      setPhotoError('Select a valid JPG, PNG, or WebP image file.');
      playSound('failure', soundEnabled);
      e.target.value = '';
      return;
    }

    setPhotoError(null);
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        setSelectedRawImage(result);
        setIsCropOpen(true);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCropComplete = (croppedDataUrl: string) => {
    setIsCropOpen(false);
    setSelectedRawImage(null);
    setAvatar(croppedDataUrl);
    setIsPhotoScanning(true);
    setShowScanConfirmation(true);
    playSound('achievement', soundEnabled);

    setTimeout(() => {
      setIsPhotoScanning(false);
    }, 900);

    setTimeout(() => {
      setShowScanConfirmation(false);
    }, 2400);
  };

  const [goals, setGoals] = useState<UserGoal[]>([
    {
      id: 'g_init_1',
      text: 'Build Muscle',
      category: 'Fitness',
      priority: 1,
      missionName: 'Strength Protocol'
    },
    {
      id: 'g_init_2',
      text: 'Earn Money',
      category: 'Finance',
      priority: 2,
      missionName: 'Income Engine'
    },
    {
      id: 'g_init_3',
      text: 'Learn Programming',
      category: 'Skills',
      priority: 3,
      missionName: 'Code Mastery'
    }
  ]);
  const [customGoalInput, setCustomGoalInput] = useState('');
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const [scanPhase, setScanPhase] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7>(1);
  const [scanProgress, setScanProgress] = useState<number>(5);
  const [rotatingProtocolIndex, setRotatingProtocolIndex] = useState(0);

  const calculatedAge = birthDate ? calculateAge(birthDate) : 0;
  const isIdentityValid = name.trim().length > 0 && birthDate.trim().length > 0;
  const generatedMissions = useRef<Mission[]>([]);

  const protocolMessages = [
    'Generating daily objectives...',
    'Calibrating attribute curve...',
    'Configuring focus intervals...',
    'Synchronizing Life Calendar...',
    'Preparing command workspace...'
  ];

  const handleIdentitySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isIdentityValid) return;
    playSound('click', soundEnabled);
    setCurrentScreen(2);
  };

  const handleAddGoal = (textToAdd: string) => {
    const trimmed = textToAdd.trim();
    if (!trimmed) return;

    if (goals.some(g => g.text.toLowerCase() === trimmed.toLowerCase())) {
      setCustomGoalInput('');
      return;
    }

    const detectedCategory = detectCategory(trimmed);
    const missionName = generateMissionName(trimmed, detectedCategory);
    const newGoal: UserGoal = {
      id: `g_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      text: trimmed,
      category: detectedCategory,
      priority: goals.length + 1,
      missionName
    };

    setGoals(prev => [...prev, newGoal]);
    setCustomGoalInput('');
    playSound('click', soundEnabled);
  };

  const handleRemoveGoal = (id: string) => {
    setGoals(prev => {
      const filtered = prev.filter(g => g.id !== id);
      return filtered.map((g, idx) => ({ ...g, priority: idx + 1 }));
    });
    playSound('click', soundEnabled);
  };

  const handleMoveGoal = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= goals.length) return;

    setGoals(prev => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[targetIndex];
      copy[targetIndex] = temp;
      return copy.map((g, idx) => ({ ...g, priority: idx + 1 }));
    });
    playSound('click', soundEnabled);
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === dropIndex) return;

    setGoals(prev => {
      const copy = [...prev];
      const [draggedItem] = copy.splice(draggedIndex, 1);
      copy.splice(dropIndex, 0, draggedItem);
      return copy.map((g, idx) => ({ ...g, priority: idx + 1 }));
    });
    setDraggedIndex(null);
    playSound('click', soundEnabled);
  };

  const handleStartScan = () => {
    if (goals.length === 0) return;

    const missions = goals.map((goal, idx) => createPersonalizedMission(goal, idx));
    generatedMissions.current = missions;

    playSound('missionStart', soundEnabled);
    setCurrentScreen(3);
    setScanPhase(1);
    setScanProgress(5);
  };

  useEffect(() => {
    if (currentScreen !== 3) return;

    const timers: NodeJS.Timeout[] = [];
    setScanPhase(1);
    setScanProgress(5);

    timers.push(setTimeout(() => { setScanPhase(2); setScanProgress(20); playSound('click', soundEnabled); }, 650));
    timers.push(setTimeout(() => { setScanPhase(3); setScanProgress(45); playSound('click', soundEnabled); }, 1350));
    timers.push(setTimeout(() => { setScanPhase(4); setScanProgress(60); playSound('click', soundEnabled); }, 2100));
    timers.push(setTimeout(() => { setScanPhase(5); setScanProgress(80); playSound('click', soundEnabled); }, 2900));
    timers.push(setTimeout(() => { setScanPhase(6); setScanProgress(95); playSound('click', soundEnabled); }, 3700));
    timers.push(setTimeout(() => { setScanPhase(7); setScanProgress(100); playSound('missionComplete', soundEnabled); }, 4500));

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [currentScreen, soundEnabled]);

  useEffect(() => {
    if (currentScreen === 3 && scanPhase === 6) {
      const interval = setInterval(() => {
        setRotatingProtocolIndex(prev => (prev + 1) % protocolMessages.length);
      }, 220);
      return () => clearInterval(interval);
    }
  }, [currentScreen, scanPhase, protocolMessages.length]);

  const [isUnlocking, setIsUnlocking] = useState(false);

  const handleEnterArise = () => {
    if (isUnlocking) return;
    setIsUnlocking(true);
    playSound('missionStart', soundEnabled);

    setTimeout(() => {
      onInitialize(
        {
          name: name.trim(),
          birthDate,
          age: calculatedAge,
          avatar: avatar || undefined,
          goals,
          missions: generatedMissions.current
        },
        true
      );
    }, 200);
  };

  return (
    <div
      id="arise-onboarding-container"
      className={`min-h-screen text-zinc-100 flex flex-col justify-center items-center px-4 py-8 relative overflow-hidden select-none transition-colors duration-200 ${
        isUnlocking ? 'bg-[#040405]' : 'bg-[#060608]'
      }`}
    >
      {/* Subtle architectural grid */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none" />

      {/* SCREEN 1: IDENTITY INITIALIZATION */}
      {currentScreen === 1 && (
        <div className="relative w-full max-w-md bg-[#121216] border border-[#24242C] rounded-[2px] p-7 md:p-9 shadow-[0_24px_48px_rgba(0,0,0,0.85)] animate-fadeIn">
          <div className="flex justify-between items-center text-[11px] font-display text-zinc-400 border-b border-[#24242C] pb-4 mb-7">
            <div className="flex items-center gap-2">
              <Cpu className="w-3.5 h-3.5 text-red-500" />
              <span className="text-white">ARISE OS</span>
            </div>
            <span className="text-red-400 tabular-nums">Stage 1 / 3</span>
          </div>

          <div className="text-center space-y-2 mb-8">
            <div className="inline-flex items-center justify-center p-2.5 rounded-[2px] bg-[#08080A] border border-[#24242C] text-red-500 mb-1">
              <Terminal className="w-5 h-5" />
            </div>
            <h1 className="text-lg md:text-xl font-display text-white tracking-wider">
              System Initialization
            </h1>
            <p className="text-xs text-zinc-400 leading-relaxed max-w-xs mx-auto">
              Establish your operator profile before calibrating missions, daily directives, and timeline tracking.
            </p>
          </div>

          {onRestoreState && (
            <div className="mb-6 p-4 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-[2px] bg-[#121216] text-red-500 border border-[#24242C] shrink-0">
                  <Cloud className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-display text-white">
                    Returning Operator?
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">
                    Restore your existing Cloud Firestore save.
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRestoreFromCloud}
                disabled={isRestoring}
                className="w-full sm:w-auto px-3.5 py-2 rounded-[2px] bg-[#19191F] hover:bg-red-600 border border-[#383844] hover:border-red-600 text-white font-display text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 disabled:opacity-50 whitespace-nowrap"
              >
                <CloudDownload className="w-3.5 h-3.5" />
                <span>{isRestoring ? 'Connecting...' : 'Restore Cloud'}</span>
              </button>
            </div>
          )}

          {restoreMessage && (
            <div className="mb-4 px-3.5 py-2.5 rounded-[2px] bg-[#0B0B0E] border border-red-600/50 text-zinc-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{restoreMessage}</span>
            </div>
          )}

          <form onSubmit={handleIdentitySubmit} className="space-y-6">
            <div className="space-y-2">
              <label
                htmlFor="user-name-input"
                className="block text-xs font-display text-zinc-300 flex items-center gap-2"
              >
                <User className="w-3.5 h-3.5 text-red-500" />
                <span>Operator Name</span>
              </label>
              <input
                id="user-name-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
                maxLength={32}
                autoComplete="off"
                autoFocus
                className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-4 py-3 text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-red-600 transition-colors"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="user-dob-input"
                  className="block text-xs font-display text-zinc-300 flex items-center gap-2"
                >
                  <Calendar className="w-3.5 h-3.5 text-red-500" />
                  <span>Date of Birth</span>
                </label>
                {calculatedAge > 0 && (
                  <span className="text-[11px] font-display text-red-400 tabular-nums">
                    Age {calculatedAge}
                  </span>
                )}
              </div>
              <input
                id="user-dob-input"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                max={new Date().toISOString().split('T')[0]}
                min="1920-01-01"
                className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-4 py-3 text-sm text-white focus:outline-none focus:border-red-600 font-display tabular-nums transition-colors [color-scheme:dark]"
              />
              <p className="text-[11px] text-zinc-500 leading-tight">
                Used to configure your personal Life Calendar and milestone timeline.
              </p>
            </div>

            <div className="space-y-3 pt-4 border-t border-[#24242C]">
              <div className="flex items-center justify-between">
                <label className="text-xs font-display text-zinc-300 flex items-center gap-2">
                  <Camera className="w-3.5 h-3.5 text-red-500" />
                  <span>Portrait Photo (Optional)</span>
                </label>
                <span className={`text-[11px] font-display ${avatar ? 'text-red-400' : 'text-zinc-500'}`}>
                  {avatar ? 'Registered' : 'Optional'}
                </span>
              </div>

              {photoError && (
                <div className="px-3 py-2 rounded-[2px] bg-red-950/40 border border-red-600/50 text-red-200 text-xs flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />
                  <span>{photoError}</span>
                </div>
              )}

              <div className="p-4 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] flex flex-col sm:flex-row items-center gap-4">
                <div className="relative shrink-0">
                  <div
                    style={{ aspectRatio: '3 / 4' }}
                    className={`relative w-[75px] h-[100px] rounded-[2px] overflow-hidden border bg-[#08080A] flex items-center justify-center transition-colors ${
                      avatar || isPhotoScanning ? 'border-red-600' : 'border-[#383844]'
                    }`}
                  >
                    {avatar ? (
                      <img
                        src={avatar}
                        alt="System Identity"
                        onError={() => setAvatar('')}
                        style={{ aspectRatio: '3 / 4', objectFit: 'cover' }}
                        className="w-full h-full object-cover select-none"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-zinc-500 p-2 text-center select-none">
                        <Camera className="w-5 h-5 mb-1 text-zinc-400" />
                        <span className="text-[9px] font-display">3:4 Frame</span>
                      </div>
                    )}

                    {isPhotoScanning && (
                      <div className="absolute inset-0 pointer-events-none overflow-hidden z-20">
                        <div className="absolute left-0 right-0 h-[2px] bg-red-500 animate-hud-scan" />
                        <div className="absolute inset-0 bg-red-600/10" />
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex-1 text-center sm:text-left space-y-2">
                  <div>
                    <h4 className="text-xs font-display text-white">
                      Operator Portrait
                    </h4>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      {avatar
                        ? '3:4 portrait calibrated for your identity profile.'
                        : 'Upload a portrait or keep the default system emblem.'}
                    </p>
                  </div>

                  {showScanConfirmation && (
                    <div className="text-[11px] font-display text-red-400 flex items-center justify-center sm:justify-start gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Portrait Registered</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 justify-center sm:justify-start pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        playSound('click', soundEnabled);
                        fileInputRef.current?.click();
                      }}
                      className="px-3.5 py-2 rounded-[2px] bg-[#19191F] hover:bg-[#22222A] border border-[#383844] text-white font-display text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5 text-red-500" />
                      <span>{avatar ? 'Change Photo' : 'Choose Photo'}</span>
                    </button>

                    {avatar && (
                      <button
                        type="button"
                        onClick={() => {
                          playSound('click', soundEnabled);
                          setAvatar(null);
                        }}
                        className="px-3 py-2 rounded-[2px] text-zinc-400 hover:text-red-400 font-display text-xs transition-colors cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                id="initialize-system-submit-btn"
                type="submit"
                disabled={!isIdentityValid}
                className={`w-full py-3.5 rounded-[2px] font-display text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  isIdentityValid
                    ? 'bg-red-600 hover:bg-red-500 text-white'
                    : 'bg-[#19191F] text-zinc-500 border border-[#24242C] cursor-not-allowed'
                }`}
              >
                <span>Continue to Goals</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          <div className="mt-7 pt-4 border-t border-[#24242C] flex items-center justify-between text-[11px] text-zinc-500">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-red-500" />
              <span>Local Encrypted Storage</span>
            </div>
            <span className="font-display">Step 1</span>
          </div>
        </div>
      )}

      {/* SCREEN 2: GOAL INITIALIZATION */}
      {currentScreen === 2 && (
        <div className="relative w-full max-w-lg bg-[#121216] border border-[#24242C] rounded-[2px] p-6 md:p-8 shadow-[0_24px_48px_rgba(0,0,0,0.85)] animate-fadeIn">
          <div className="flex justify-between items-center text-[11px] font-display text-zinc-400 border-b border-[#24242C] pb-3.5 mb-6">
            <div className="flex items-center gap-2">
              <Target className="w-3.5 h-3.5 text-red-500" />
              <span className="text-white">Goal Calibration</span>
            </div>
            <span className="text-red-400 tabular-nums">Stage 2 / 3</span>
          </div>

          <div className="text-center space-y-2 mb-6">
            <h1 className="text-lg md:text-xl font-display text-white">
              Define Your Core Objectives
            </h1>
            <p className="text-xs text-zinc-400 leading-relaxed max-w-md mx-auto">
              ARISE structures daily quests, skill progression, and mission tracking around your prioritized goals.
            </p>
          </div>

          <div className="space-y-4 mb-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddGoal(customGoalInput);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={customGoalInput}
                onChange={(e) => setCustomGoalInput(e.target.value)}
                placeholder="Write a goal (e.g. Master React, Run 5km)..."
                maxLength={48}
                className="flex-1 bg-[#08080A] border border-[#24242C] rounded-[2px] px-4 py-3 text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-red-600 transition-colors"
              />
              <button
                type="submit"
                disabled={!customGoalInput.trim()}
                className={`px-4 py-3 rounded-[2px] font-display text-xs flex items-center gap-1.5 transition-colors cursor-pointer ${
                  customGoalInput.trim()
                    ? 'bg-red-600 hover:bg-red-500 text-white'
                    : 'bg-[#19191F] text-zinc-500 border border-[#24242C] cursor-not-allowed'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Add</span>
              </button>
            </form>

            <div className="space-y-2">
              <span className="text-[11px] font-display text-zinc-400 block">
                Quick Suggestions
              </span>
              <div className="flex flex-wrap gap-1.5">
                {GOAL_SUGGESTIONS.map((sug) => {
                  const alreadyAdded = goals.some(
                    g => g.text.toLowerCase() === sug.toLowerCase()
                  );
                  return (
                    <button
                      key={sug}
                      type="button"
                      disabled={alreadyAdded}
                      onClick={() => handleAddGoal(sug)}
                      className={`text-xs px-2.5 py-1.5 rounded-[2px] border transition-colors cursor-pointer ${
                        alreadyAdded
                          ? 'bg-[#08080A] border-[#24242C] text-zinc-600 cursor-default line-through'
                          : 'bg-[#0B0B0E] hover:bg-[#19191F] border-[#24242C] hover:border-red-600/60 text-zinc-300 hover:text-white'
                      }`}
                    >
                      + {sug}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-2.5 mb-7">
            <div className="flex justify-between items-center text-[11px] font-display text-zinc-400">
              <span>Priority Order (Drag or Arrow)</span>
              <span className="tabular-nums">{goals.length} {goals.length === 1 ? 'Goal' : 'Goals'}</span>
            </div>

            {goals.length === 0 ? (
              <div className="p-6 rounded-[2px] border border-dashed border-[#383844] bg-[#0B0B0E] text-center text-xs text-zinc-400">
                No goals added yet. Choose from suggestions or write your own objective.
              </div>
            ) : (
              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {goals.map((goal, idx) => {
                  const isTopPriority = idx === 0;
                  return (
                    <div
                      key={goal.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, idx)}
                      onDragOver={handleDragOver}
                      onDrop={(e) => handleDrop(e, idx)}
                      className={`flex items-center justify-between p-3 rounded-[2px] border transition-colors select-none ${
                        isTopPriority
                          ? 'bg-[#19191F] border-red-600/60 text-white'
                          : 'bg-[#0B0B0E] border-[#24242C] text-zinc-300 hover:border-[#383844]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div
                          className="cursor-grab active:cursor-grabbing text-zinc-500 hover:text-white p-0.5"
                          title="Drag to reorder"
                        >
                          <GripVertical className="w-4 h-4" />
                        </div>

                        <div className="w-7 h-7 rounded-[2px] bg-[#08080A] border border-[#24242C] flex items-center justify-center shrink-0">
                          {renderCategorySymbol(goal.category)}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-white truncate">
                            {goal.text}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 mt-0.5 truncate">
                            <span>{goal.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{goal.missionName}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 ml-2">
                        <span className={`text-[11px] font-display tabular-nums ${isTopPriority ? 'text-red-400' : 'text-zinc-500'}`}>
                          {isTopPriority ? '#1 Lead' : `#${idx + 1}`}
                        </span>

                        <div className="flex flex-col gap-0.5 ml-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveGoal(idx, 'up')}
                            className="p-1 text-zinc-400 hover:text-white disabled:opacity-20 cursor-pointer"
                            title="Move Up"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === goals.length - 1}
                            onClick={() => handleMoveGoal(idx, 'down')}
                            className="p-1 text-zinc-400 hover:text-white disabled:opacity-20 cursor-pointer"
                            title="Move Down"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveGoal(goal.id)}
                          className="p-1 text-zinc-500 hover:text-red-500 ml-1 cursor-pointer transition-colors"
                          title="Remove Goal"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <button
            id="begin-future-scan-btn"
            type="button"
            disabled={goals.length === 0}
            onClick={handleStartScan}
            className={`w-full py-3.5 rounded-[2px] font-display text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              goals.length > 0
                ? 'bg-red-600 hover:bg-red-500 text-white'
                : 'bg-[#19191F] text-zinc-500 border border-[#24242C] cursor-not-allowed'
            }`}
          >
            <span>Build System Profile</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* SCREEN 3: CALIBRATION SEQUENCE */}
      {currentScreen === 3 && (
        <div
          className={`relative w-full max-w-lg bg-[#121216] border border-[#24242C] rounded-[2px] p-7 md:p-9 shadow-[0_24px_48px_rgba(0,0,0,0.85)] transition-opacity duration-200 overflow-hidden ${
            isUnlocking ? 'opacity-25' : ''
          }`}
        >
          <div className="flex justify-between items-center text-[11px] font-display text-zinc-400 border-b border-[#24242C] pb-4 mb-7">
            <div className="flex items-center gap-2">
              <Activity className="w-3.5 h-3.5 text-red-500" />
              <span className="text-white">Profile Calibration</span>
            </div>
            <span className="text-red-400 font-display tabular-nums">
              {scanProgress}%
            </span>
          </div>

          <div className="flex flex-col items-center justify-center my-6">
            <div className="w-24 h-24 rounded-[2px] border border-[#383844] bg-[#08080A] flex items-center justify-center relative">
              {scanPhase === 7 ? (
                <CheckCircle2 className="w-9 h-9 text-red-500" />
              ) : (
                <Cpu className="w-8 h-8 text-white" />
              )}
              <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-red-600" />
            </div>
          </div>

          <div className="space-y-4 min-h-[190px] text-center flex flex-col justify-center">
            {scanPhase === 1 && (
              <div className="space-y-2 animate-fadeIn">
                <h2 className="text-base font-display text-white">
                  Initializing Operator Matrix
                </h2>
                <p className="text-xs text-zinc-400">
                  Configuring identity signature and personal timeline...
                </p>
              </div>
            )}

            {scanPhase === 2 && (
              <div className="space-y-3 animate-fadeIn text-left bg-[#0B0B0E] border border-[#24242C] p-4 rounded-[2px]">
                <div className="text-xs font-display text-red-400">
                  Verifying Identity Record
                </div>
                <div className="space-y-1.5 text-xs text-zinc-300">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-red-500" />
                    <span>Operator: <strong className="text-white">{name}</strong></span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-red-500" />
                    <span>Age: <strong className="text-white tabular-nums">{calculatedAge} Years</strong></span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-red-500" />
                    <span>Life Calendar configured</span>
                  </div>
                </div>
              </div>
            )}

            {scanPhase === 3 && (
              <div className="space-y-3 animate-fadeIn text-left bg-[#0B0B0E] border border-[#24242C] p-4 rounded-[2px]">
                <div className="text-xs font-display text-red-400 flex items-center gap-2">
                  <Target className="w-3.5 h-3.5" />
                  <span>Indexing Active Objectives</span>
                </div>
                <div className="space-y-1.5 text-xs text-zinc-200 max-h-[110px] overflow-y-auto">
                  {goals.map((g, idx) => (
                    <div key={g.id} className="flex items-center gap-2">
                      <span className="font-display text-red-500 tabular-nums">0{idx + 1}.</span>
                      <span>{g.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {scanPhase === 4 && (
              <div className="space-y-3 animate-fadeIn text-center">
                <h2 className="text-sm font-display text-white flex items-center justify-center gap-2">
                  <Layers className="w-4 h-4 text-red-500" />
                  <span>Calculating Priority Weights</span>
                </h2>
                <div className="grid grid-cols-6 gap-1.5 p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] max-w-xs mx-auto">
                  {Array.from({ length: 18 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-5 rounded-[2px] bg-[#121216] border border-[#24242C] flex items-center justify-center text-[10px] font-display text-zinc-300 tabular-nums"
                    >
                      P{((i % goals.length) + 1)}
                    </div>
                  ))}
                </div>
                <p className="text-xs text-zinc-400">
                  Primary focus: {goals[0]?.text}
                </p>
              </div>
            )}

            {scanPhase === 5 && (
              <div className="space-y-3 animate-fadeIn text-left bg-[#0B0B0E] border border-[#24242C] p-4 rounded-[2px]">
                <div className="text-xs font-display text-red-400 flex items-center gap-2">
                  <Zap className="w-3.5 h-3.5" />
                  <span>Mission Frameworks Ready</span>
                </div>
                <div className="space-y-1.5 text-xs text-zinc-200">
                  {generatedMissions.current.map((m) => (
                    <div key={m.id} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {renderCategorySymbol(m.goalCategory)}
                        <span className="font-medium text-white">{m.name}</span>
                      </div>
                      <span className="text-[11px] font-display text-red-400">Active</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {scanPhase === 6 && (
              <div className="space-y-3 animate-fadeIn text-center">
                <h2 className="text-sm font-display text-white flex items-center justify-center gap-2">
                  <Clock className="w-4 h-4 text-red-500" />
                  <span>Generating Daily Protocol</span>
                </h2>
                <div className="p-4 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-xs font-display text-zinc-200">
                  {protocolMessages[rotatingProtocolIndex]}
                </div>
              </div>
            )}

            {scanPhase === 7 && (
              <div className="space-y-4 animate-fadeIn text-center py-2">
                <div className="space-y-1.5">
                  <h1 className="text-2xl font-display tracking-widest text-white">
                    System Online
                  </h1>
                  <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
                    Your workspace is calibrated. Execute your daily directives consistently.
                  </p>
                </div>

                <div className="pt-2">
                  <button
                    id="enter-arise-btn"
                    type="button"
                    onClick={handleEnterArise}
                    disabled={isUnlocking}
                    className={`w-full py-3.5 rounded-[2px] font-display text-xs bg-red-600 hover:bg-red-500 text-white flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      isUnlocking ? 'opacity-0 pointer-events-none' : 'opacity-100'
                    }`}
                  >
                    <span>Enter Workspace</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 mt-6 border-t border-[#24242C]">
            <div className="w-full h-1.5 bg-[#08080A] rounded-[1px] overflow-hidden border border-[#24242C]">
              <div
                className="h-full bg-red-600 transition-all duration-300"
                style={{ width: `${scanProgress}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* SCREEN 4: REGISTRATION DOSSIER */}
      {currentScreen === 4 && (
        <div className="relative w-full max-w-md bg-[#121216] border border-[#383844] rounded-[2px] p-7 shadow-[0_24px_48px_rgba(0,0,0,0.85)] animate-fadeIn select-none">
          <div className="flex justify-between items-center text-[11px] font-display text-zinc-300 border-b border-[#24242C] pb-3 mb-6">
            <span className="flex items-center gap-1.5 text-white">
              <ShieldCheck className="w-3.5 h-3.5 text-red-500" />
              <span>Operator Registration</span>
            </span>
            <span className="text-red-400">Online</span>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-4 bg-[#0B0B0E] border border-[#24242C] p-4 rounded-[2px]">
              <div className="w-14 h-14 rounded-[2px] overflow-hidden bg-[#08080A] border border-[#383844] flex items-center justify-center text-white text-xl font-display shrink-0">
                {avatar ? (
                  <img
                    src={avatar}
                    alt={name}
                    onError={() => setAvatar('')}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{name.charAt(0).toUpperCase() || 'A'}</span>
                )}
              </div>
              <div className="space-y-0.5">
                <span className="text-[11px] text-zinc-400 font-display">Operator</span>
                <h2 className="text-base font-display text-white">{name}</h2>
                <div className="flex items-center gap-2 text-xs text-zinc-300 font-display tabular-nums">
                  <span>Age {calculatedAge}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-red-400">Level 1</span>
                  <span aria-hidden="true">·</span>
                  <span>Rank E</span>
                </div>
              </div>
            </div>

            <div className="bg-[#0B0B0E] border border-[#24242C] p-3.5 rounded-[2px] space-y-2">
              <span className="text-[11px] font-display text-zinc-400 block">
                Initialized Missions
              </span>
              <div className="space-y-1.5 text-xs">
                {generatedMissions.current.map((m) => (
                  <div key={m.id} className="flex items-center justify-between text-zinc-200">
                    <span className="flex items-center gap-2">
                      {renderCategorySymbol(m.goalCategory)}
                      <span className="font-medium">{m.name}</span>
                    </span>
                    <span className="text-[11px] text-red-400 font-display">Active</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/jpg"
        onChange={handlePhotoSelect}
        className="hidden"
      />

      {selectedRawImage && (
        <ImageCropModal
          imageSrc={selectedRawImage}
          isOpen={isCropOpen}
          onClose={() => {
            setIsCropOpen(false);
            setSelectedRawImage(null);
          }}
          onCropComplete={handleCropComplete}
          soundEnabled={soundEnabled}
        />
      )}
    </div>
  );
}
