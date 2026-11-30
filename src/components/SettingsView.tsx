import React, { useState } from 'react';
import {
  AchievementRarity,
  AppState,
  Character,
  LifeCalendarSettings,
  MotionIntensity,
  SoundCategoryId,
  SoundEventId,
  SoundPackId
} from '../types';
import {
  playSound,
  playAchievementSound,
  syncSoundSettings,
  normalizeSoundSettings,
  normalizeSoundPack,
  getEventVolume,
  SOUND_PACK_META,
  SOUND_CATEGORY_LABELS,
  SOUND_EVENT_META
} from '../utils/sound';
import {
  detectLowEndDevice,
  isHapticsSupported,
  normalizeMotionIntensity,
  prefersSystemReducedMotion,
  triggerHaptic
} from '../utils/appExperience';
import { useTheme } from '../context/ThemeContext';
import {
  DEFAULT_LIFESPAN_YEARS,
  parseCalendarDate,
  resolveEffectiveBirthDate,
  sanitizeLifespanYears
} from '../utils/lifeHorizon';
import { THEME_DEFINITIONS, getThemeCatalogItem } from '../data/themesData';
import {
  Settings,
  Shield,
  Volume2,
  VolumeX,
  FileDown,
  FileUp,
  RefreshCw,
  Lock,
  KeyRound,
  Check,
  Calendar,
  Camera,
  Image as ImageIcon,
  RotateCcw,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Sliders,
  Play,
  Target,
  ChevronRight
} from 'lucide-react';
import {
  getActiveUserGoals,
  getArchivedUserGoals,
  getPausedUserGoals,
  getPrimaryUserGoal
} from '../data/goalManagementData';
import { PWAInstallButton } from './PWAInstallPrompt';
import { ProfileAvatar, DEFAULT_ARISE_AVATAR } from './ProfileAvatar';
import { ImageCropModal } from './identity/ImageCropModal';
import { CloudBackupCard } from './identity/CloudBackupCard';

interface SettingsViewProps {
  settings: AppState['settings'];
  character: Character | null;
  onUpdateSettings: (newSettings: Partial<AppState['settings']>) => void;
  onResetProgress: () => void;
  onImportState: (importedState: AppState) => void;
  fullState: AppState;
  soundEnabled: boolean;
  onUpdateLifeCalendarSettings: (newSettings: Partial<LifeCalendarSettings>) => void;
  onUpdateAvatar?: (newAvatar: string) => Promise<void> | void;
  onOpenManageGoals?: () => void;
}

const SOUND_PACKS: SoundPackId[] = ['cinematic', 'minimal', 'silent'];
const ACHIEVEMENT_RARITIES: AchievementRarity[] = ['Common', 'Rare', 'Epic', 'Legendary'];
const SOUND_CATEGORIES: SoundCategoryId[] = ['interface', 'progression', 'operations', 'social'];
const SOUND_EVENTS: SoundEventId[] = [
  'click',
  'missionStart',
  'missionComplete',
  'xpEarned',
  'levelUp',
  'achievement',
  'allDailyComplete',
  'dailyLogin',
  'guildInvite',
  'failure'
];

export default function SettingsView({
  settings,
  character,
  onUpdateSettings,
  onResetProgress,
  onImportState,
  fullState,
  soundEnabled,
  onUpdateLifeCalendarSettings,
  onUpdateAvatar,
  onOpenManageGoals
}: SettingsViewProps) {
  const { theme: activeTheme, setTheme, themeName } = useTheme();
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [showPinConfirm, setShowPinConfirm] = useState(false);
  const [resetConfirm, setResetConfirm] = useState(false);

  const [selectedRawImage, setSelectedRawImage] = useState<string | null>(null);
  const [isCropOpen, setIsCropOpen] = useState(false);
  const [isAvatarScanning, setIsAvatarScanning] = useState(false);
  const [showScanConfirmation, setShowScanConfirmation] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [importFeedback, setImportFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [showAudioMatrix, setShowAudioMatrix] = useState(true);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const soundConfig = normalizeSoundSettings(settings.soundEnabled, settings.soundSettings);
  const activeSoundPack = normalizeSoundPack(soundConfig.soundPack);
  const isSilentPack = activeSoundPack === 'silent';

  const isCustomAvatar =
    character?.avatar &&
    character.avatar !== DEFAULT_ARISE_AVATAR &&
    !['creator', 'sentry', 'mage', 'paladin', 'assassin', 'merchant'].includes(character.avatar);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.match(/^image\/(jpeg|jpg|png|webp)$/i)) {
      setAvatarError('Select a valid JPG, PNG, or WebP image file.');
      playSound('failure', soundEnabled);
      e.target.value = '';
      return;
    }

    setAvatarError(null);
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

  const handleCropComplete = async (croppedDataUrl: string) => {
    if (onUpdateAvatar) {
      await onUpdateAvatar(croppedDataUrl);
    }
    setIsCropOpen(false);
    setSelectedRawImage(null);
    setIsAvatarScanning(true);
    setShowScanConfirmation(true);
    playSound('achievement', soundEnabled);

    setTimeout(() => {
      setIsAvatarScanning(false);
    }, 900);

    setTimeout(() => {
      setShowScanConfirmation(false);
    }, 2400);
  };

  const handleRemoveAvatar = async () => {
    setAvatarError(null);
    playSound('click', soundEnabled);
    if (onUpdateAvatar) {
      await onUpdateAvatar(DEFAULT_ARISE_AVATAR);
    }
  };

  const handleRestoreDefaultAvatar = async () => {
    setAvatarError(null);
    playSound('click', soundEnabled);
    if (onUpdateAvatar) {
      await onUpdateAvatar(DEFAULT_ARISE_AVATAR);
    }
  };

  const handleMasterSoundToggle = () => {
    const nextVal = !soundConfig.masterEnabled;
    const nextSoundSettings = {
      ...soundConfig,
      masterEnabled: nextVal
    };
    syncSoundSettings(nextSoundSettings, nextVal);
    onUpdateSettings({
      soundEnabled: nextVal,
      soundSettings: nextSoundSettings
    });
    if (nextVal && !isSilentPack) {
      playSound('click', true, true);
    }
  };

  const handleSoundPackChange = (pack: SoundPackId) => {
    const nextSoundSettings = {
      ...soundConfig,
      soundPack: pack
    };
    syncSoundSettings(nextSoundSettings, soundConfig.masterEnabled);
    onUpdateSettings({
      soundSettings: nextSoundSettings
    });
    if (pack !== 'silent' && soundConfig.masterEnabled) {
      playSound('click', true, true);
    }
  };

  const handleVolumeChange = (volume: number) => {
    const nextSoundSettings = {
      ...soundConfig,
      volume
    };
    syncSoundSettings(nextSoundSettings, soundConfig.masterEnabled);
    onUpdateSettings({
      soundSettings: nextSoundSettings
    });
  };

  const handleEventVolumeChange = (eventId: SoundEventId, volume: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(volume)));
    const nextSoundSettings = {
      ...soundConfig,
      eventVolumes: {
        ...soundConfig.eventVolumes,
        [eventId]: clamped
      }
    };
    syncSoundSettings(nextSoundSettings, soundConfig.masterEnabled);
    onUpdateSettings({
      soundSettings: nextSoundSettings
    });
  };

  const handleAmbientToggle = () => {
    const nextAmbient = !soundConfig.ambientEnabled;
    const nextSoundSettings = {
      ...soundConfig,
      ambientEnabled: nextAmbient
    };
    syncSoundSettings(nextSoundSettings, soundConfig.masterEnabled);
    onUpdateSettings({
      soundSettings: nextSoundSettings
    });
    if (nextAmbient && !isSilentPack) {
      playSound('click', soundEnabled);
    }
  };

  const handleHapticsToggle = () => {
    const nextHaptics = !settings.vibrationEnabled;
    onUpdateSettings({ vibrationEnabled: nextHaptics });
    playSound('click', soundEnabled);
    if (nextHaptics) {
      triggerHaptic('medium', true);
    }
  };

  const currentMotionIntensity = normalizeMotionIntensity(settings.motionIntensity);
  const particlesEnabled = settings.particlesEnabled ?? true;
  const treeAnimationsEnabled = settings.treeAnimationsEnabled ?? true;
  const batterySaverMode = Boolean(settings.batterySaverMode ?? false);
  const systemReducedMotion = prefersSystemReducedMotion();
  const lowEndAutoReduce = detectLowEndDevice();
  const hapticsAvailable = isHapticsSupported();

  const handleMotionChange = (nextMotion: MotionIntensity) => {
    onUpdateSettings({ motionIntensity: nextMotion });
    playSound('click', soundEnabled);
  };

  const handleParticlesToggle = () => {
    onUpdateSettings({ particlesEnabled: !particlesEnabled });
    playSound('click', soundEnabled);
  };

  const handleTreeAnimationsToggle = () => {
    onUpdateSettings({ treeAnimationsEnabled: !treeAnimationsEnabled });
    playSound('click', soundEnabled);
  };

  const handleBatterySaverToggle = () => {
    onUpdateSettings({ batterySaverMode: !batterySaverMode });
    playSound('click', soundEnabled);
  };

  const handleCategoryToggle = (category: SoundCategoryId) => {
    const nextEnabled = !soundConfig.categories[category];
    onUpdateSettings({
      soundSettings: {
        ...soundConfig,
        categories: {
          ...soundConfig.categories,
          [category]: nextEnabled
        }
      }
    });
    if (nextEnabled) {
      playSound('click', soundEnabled);
    }
  };

  const handleEventToggle = (eventId: SoundEventId) => {
    const nextEnabled = !soundConfig.events[eventId];
    const nextSoundSettings = {
      ...soundConfig,
      events: {
        ...soundConfig.events,
        [eventId]: nextEnabled
      }
    };
    syncSoundSettings(nextSoundSettings, soundConfig.masterEnabled);
    onUpdateSettings({
      soundSettings: nextSoundSettings
    });
    if (nextEnabled && !isSilentPack) {
      playSound(eventId, true, true);
    }
  };

  const handleSavePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.length !== 4 || isNaN(Number(pinInput))) {
      setPinError('PIN must be 4 numeric digits.');
      playSound('failure', soundEnabled);
      return;
    }
    onUpdateSettings({ pinLock: pinInput });
    setPinInput('');
    setPinError('');
    setShowPinConfirm(true);
    playSound('achievement', soundEnabled);
    setTimeout(() => setShowPinConfirm(false), 2000);
  };

  const handleRemovePin = () => {
    onUpdateSettings({ pinLock: '' });
    playSound('click', soundEnabled);
  };

  const handleExportJSON = () => {
    try {
      const dataStr = JSON.stringify(fullState, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `arise_backup_${Date.now()}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      playSound('achievement', soundEnabled);
    } catch (err) {
      console.error('Backup failed', err);
    }
  };

  const handleExportCSV = () => {
    try {
      let csvContent = 'data:text/csv;charset=utf-8,';
      csvContent += 'Category,Amount Logged,Date\n';

      Object.keys(fullState.xpHistory).forEach(date => {
        csvContent += `XP Earned,${fullState.xpHistory[date]} XP,${date}\n`;
      });

      fullState.fitnessLogs.forEach(log => {
        csvContent += `Fitness reps,${log.pushups + log.pullups + log.squats} reps,${log.date}\n`;
      });

      fullState.learningLogs.forEach(log => {
        csvContent += `Learning mins,${log.durationMinutes} mins,${log.date}\n`;
      });

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `arise_history_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      playSound('achievement', soundEnabled);
    } catch (err) {
      console.error('CSV export failed', err);
    }
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed && parsed.character) {
          setImportFeedback({ type: 'success', text: 'Backup restored successfully.' });
          onImportState(parsed);
          playSound('levelUp', soundEnabled);
        } else {
          setImportFeedback({ type: 'error', text: 'Invalid backup file structure.' });
          playSound('failure', soundEnabled);
        }
      } catch {
        setImportFeedback({ type: 'error', text: 'Could not read backup JSON file.' });
        playSound('failure', soundEnabled);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportLifeHistory = () => {
    try {
      const archive = fullState.lifeHistoryArchive || {};
      let chronicleText = "=========================================\n";
      chronicleText += "         ARISE LIFETIME CHRONICLE        \n";
      chronicleText += "=========================================\n\n";

      Object.keys(archive).sort().forEach(date => {
        const log = archive[date];
        chronicleText += `DATE: ${date}\n`;
        if (log.reflection) {
          chronicleText += `REFLECTION: "${log.reflection}"\n`;
        }
        if (log.completedQuests && log.completedQuests.length > 0) {
          chronicleText += `QUESTS COMPLETED:\n`;
          log.completedQuests.forEach(q => {
            chronicleText += `  - [x] ${q.text} (+${q.xpReward} XP)\n`;
          });
        }
        if (log.studyHours > 0) {
          chronicleText += `STUDY DURATION: ${log.studyHours} hours\n`;
        }
        if (log.workout) {
          chronicleText += `WORKOUT STATS: Pushups: ${log.workout.pushups}, Pullups: ${log.workout.pullups}, Squats: ${log.workout.squats}, Run: ${log.workout.runKm} km\n`;
        }
        chronicleText += "-----------------------------------------\n";
      });

      const blob = new Blob([chronicleText], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `arise_chronicle_${Date.now()}.txt`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      playSound('achievement', soundEnabled);
    } catch (err) {
      console.error('Chronicle export failed', err);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-6">
        <div className="flex items-center gap-2.5">
          <Settings className="w-4 h-4 text-red-500" />
          <h1 className="text-lg font-display text-white">
            System Configuration
          </h1>
        </div>
        <p className="text-xs text-zinc-400 mt-1.5">
          Manage cloud synchronization, operator identity, synthesized audio feedback, security locks, and local data archives.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Goal Management Entry */}
        {onOpenManageGoals && (
          <div className="md:col-span-2 bg-[#121216] border border-[#24242C] rounded-[2px] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <h3 className="text-sm font-display text-[#FAFAFA] flex items-center gap-2">
                <Target className="w-4 h-4 text-[#DC2626]" />
                <span>Manage Personal Goals</span>
              </h3>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                Add, edit, reprioritize, pause, or archive your personal goals without re-running onboarding or losing completed history.
              </p>
              {(() => {
                const activeCount = getActiveUserGoals(character?.goals).length;
                const pausedCount = getPausedUserGoals(character?.goals).length;
                const archivedCount = getArchivedUserGoals(character?.goals).length;
                const primary = getPrimaryUserGoal(character?.goals);
                return (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-1 text-[11px] font-mono text-[#71717A] tabular-nums">
                    <span className="text-[#FAFAFA]">{activeCount} Active</span>
                    <span className="text-[#383844]">·</span>
                    <span>{pausedCount} Paused</span>
                    <span className="text-[#383844]">·</span>
                    <span>{archivedCount} Archived</span>
                    {primary && (
                      <>
                        <span className="text-[#383844]">·</span>
                        <span className="text-[#DC2626] truncate max-w-xs">
                          Primary: {primary.text}
                        </span>
                      </>
                    )}
                  </div>
                );
              })()}
            </div>
            <button
              type="button"
              onClick={() => {
                playSound('click', soundEnabled);
                onOpenManageGoals();
              }}
              className="min-h-[42px] px-4 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] font-mono text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0"
            >
              <span>Manage Goals</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Cloud Backup */}
        <div className="md:col-span-2">
          <CloudBackupCard
            currentState={fullState}
            onRestoreState={onImportState}
            soundEnabled={soundEnabled}
          />
        </div>

        {/* Operator Identity */}
        <div className="md:col-span-2 bg-[#121216] border border-[#24242C] rounded-[2px] p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#24242C] pb-4">
            <div>
              <h3 className="text-sm font-display text-white flex items-center gap-2">
                <Camera className="w-4 h-4 text-red-500" />
                <span>Operator Portrait</span>
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Update your 3:4 portrait photograph across your profile and command console.
              </p>
            </div>
            <span className={`text-xs font-display ${isCustomAvatar ? 'text-red-400' : 'text-zinc-400'}`}>
              {isCustomAvatar ? 'Custom Portrait Active' : 'Default Mark'}
            </span>
          </div>

          {avatarError && (
            <div className="px-3.5 py-2.5 rounded-[2px] bg-red-950/40 border border-red-600/50 text-red-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{avatarError}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center gap-6 p-4 rounded-[2px] bg-[#0B0B0E] border border-[#24242C]">
            <div className="relative shrink-0">
              <ProfileAvatar
                character={character}
                size="lg"
                showLevelBadge={true}
                isScanning={isAvatarScanning}
                isClickable={true}
                onClick={() => fileInputRef.current?.click()}
              />
            </div>

            <div className="flex-1 text-center sm:text-left space-y-2.5">
              <div>
                <h4 className="text-base font-display text-white">{character?.name || 'Operator'}</h4>
                <p className="text-xs text-zinc-400 font-display tabular-nums">
                  {character?.rank || 'Rank E'} · Level {character?.level || 1}
                </p>
              </div>

              {showScanConfirmation && (
                <div className="inline-flex items-center gap-1.5 text-xs font-display text-red-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Portrait Registered</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-1 justify-center sm:justify-start">
                <button
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    fileInputRef.current?.click();
                  }}
                  className="px-4 py-2 rounded-[2px] bg-red-600 hover:bg-red-500 text-white font-display text-xs flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Change Photo</span>
                </button>

                {isCustomAvatar ? (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    className="px-3.5 py-2 rounded-[2px] bg-[#121216] hover:bg-[#19191F] border border-[#24242C] text-zinc-300 hover:text-red-400 font-display text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-red-500" />
                    <span>Remove Photo</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleRestoreDefaultAvatar}
                    className="px-3.5 py-2 rounded-[2px] bg-[#121216] hover:bg-[#19191F] border border-[#24242C] text-zinc-400 hover:text-white font-display text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore Default</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Audio & Display Controls */}
        <div className="md:col-span-2 bg-[#121216] border border-[#24242C] rounded-[2px] p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#24242C] pb-4">
            <div className="flex items-center gap-2.5">
              <Volume2 className="w-4 h-4 text-red-500" />
              <div>
                <h3 className="text-sm font-display text-white">Cinematic Audio Engine</h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Synthesized tactile tones calibrated for modern focus without intrusive arcade beeps.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleMasterSoundToggle}
              className={`px-4 py-2 rounded-[2px] border font-display text-xs flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                soundConfig.masterEnabled
                  ? 'bg-red-600 border-red-600 text-white'
                  : 'bg-[#0B0B0E] border-[#24242C] text-zinc-400 hover:text-white'
              }`}
            >
              {soundConfig.masterEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span>{soundConfig.masterEnabled ? 'Audio Enabled' : 'Audio Muted'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Master Volume & Interface Style */}
            <div className="space-y-5">
              <div className="p-4 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] space-y-4">
                <div className="space-y-2.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-display text-zinc-300">Master Output Volume</span>
                    <span className="font-display text-red-400 tabular-nums">{soundConfig.volume}%</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Master Output Volume"
                    min={0}
                    max={100}
                    step={5}
                    value={soundConfig.volume}
                    disabled={!soundConfig.masterEnabled || isSilentPack}
                    onChange={(e) => handleVolumeChange(parseInt(e.target.value, 10))}
                    className="w-full disabled:opacity-40"
                  />
                </div>

                {/* Sound Pack Selector (Cinematic / Minimal / Silent) */}
                <div className="border-t border-[#24242C] pt-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-display text-zinc-300">Sound Pack</span>
                    <span className="text-[11px] font-mono text-zinc-400">
                      {SOUND_PACK_META[activeSoundPack].label}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Sound Pack">
                    {SOUND_PACKS.map((packId) => {
                      const packMeta = SOUND_PACK_META[packId];
                      const selected = activeSoundPack === packId;
                      return (
                        <button
                          key={packId}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          disabled={!soundConfig.masterEnabled}
                          onClick={() => handleSoundPackChange(packId)}
                          className={`px-2.5 py-2 rounded-[2px] border text-[11px] font-display cursor-pointer transition-colors disabled:opacity-40 ${
                            selected
                              ? 'bg-red-600 border-red-600 text-white'
                              : 'bg-[#121216] border-[#24242C] text-zinc-400 hover:text-white hover:border-[#383844]'
                          }`}
                        >
                          {packMeta.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    {SOUND_PACK_META[activeSoundPack].description}
                  </p>
                </div>
              </div>

              {/* Ambient Loop, Haptics & Motion Intensity Controls */}
              <div className="p-4 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-xs font-display text-zinc-200 block">Ambient Layer</span>
                    <span className="text-[11px] text-zinc-500 block">
                      Quiet low-frequency drone that fades smoothly and stops when tab is hidden (default off)
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(soundConfig.ambientEnabled)}
                    disabled={!soundConfig.masterEnabled || isSilentPack}
                    onClick={handleAmbientToggle}
                    className={`px-3 py-1.5 rounded-[2px] border text-[11px] font-display cursor-pointer transition-colors shrink-0 disabled:opacity-40 ${
                      soundConfig.ambientEnabled && !isSilentPack
                        ? 'bg-red-600 border-red-600 text-white'
                        : 'bg-[#121216] border-[#24242C] text-zinc-400 hover:text-white'
                    }`}
                  >
                    {soundConfig.ambientEnabled && !isSilentPack ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="border-t border-[#24242C] pt-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-xs font-display text-zinc-200 block">Haptics</span>
                    <span className="text-[11px] text-zinc-500 block">
                      {hapticsAvailable
                        ? 'Tactile vibration for taps, quests, level-ups, and alerts'
                        : 'Vibration feedback (not supported on this browser)'}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(settings.vibrationEnabled)}
                    onClick={handleHapticsToggle}
                    className={`px-3 py-1.5 rounded-[2px] border text-[11px] font-display cursor-pointer transition-colors shrink-0 ${
                      settings.vibrationEnabled
                        ? 'bg-red-600 border-red-600 text-white'
                        : 'bg-[#121216] border-[#24242C] text-zinc-400 hover:text-white'
                    }`}
                  >
                    {settings.vibrationEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="border-t border-[#24242C] pt-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-display text-zinc-200">Motion Intensity</span>
                    {systemReducedMotion && (
                      <span className="text-[10px] font-mono text-zinc-500">
                        OS Reduce Motion Active
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Motion intensity">
                    {([
                      { id: 'off', label: 'Off' },
                      { id: 'subtle', label: 'Subtle' },
                      { id: 'cinematic', label: 'Cinematic' }
                    ] as const).map((opt) => {
                      const active = currentMotionIntensity === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleMotionChange(opt.id)}
                          className={`py-2 px-2 rounded-[2px] border text-[11px] font-display cursor-pointer transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-red-600 border-red-600 text-white'
                              : 'bg-[#121216] border-[#24242C] text-zinc-400 hover:text-white hover:border-[#383844]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-zinc-500 leading-snug">
                    Controls screen transitions, button press feedback, and full-screen cinematic effects.
                  </p>
                </div>

                <div className="border-t border-[#24242C] pt-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-xs font-display text-zinc-200 block">Particles</span>
                    <span className="text-[11px] text-zinc-500 block">
                      Subtle drifting background motes and quest/milestone particle bursts
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={particlesEnabled && currentMotionIntensity !== 'off'}
                    disabled={currentMotionIntensity === 'off' || systemReducedMotion}
                    onClick={handleParticlesToggle}
                    className={`px-3 py-1.5 rounded-[2px] border text-[11px] font-display cursor-pointer transition-colors shrink-0 disabled:opacity-40 ${
                      particlesEnabled && currentMotionIntensity !== 'off'
                        ? 'bg-red-600 border-red-600 text-white'
                        : 'bg-[#121216] border-[#24242C] text-zinc-400 hover:text-white'
                    }`}
                  >
                    {particlesEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="border-t border-[#24242C] pt-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-xs font-display text-zinc-200 block">Tree Animations</span>
                    <span className="text-[11px] text-zinc-500 block">
                      Living wind sway, canopy glow, seasonal particles, and root energy pulses on the Legacy Tree
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={treeAnimationsEnabled && currentMotionIntensity !== 'off'}
                    disabled={currentMotionIntensity === 'off' || systemReducedMotion}
                    onClick={handleTreeAnimationsToggle}
                    className={`px-3 py-1.5 rounded-[2px] border text-[11px] font-display cursor-pointer transition-colors shrink-0 disabled:opacity-40 ${
                      treeAnimationsEnabled && currentMotionIntensity !== 'off'
                        ? 'bg-red-600 border-red-600 text-white'
                        : 'bg-[#121216] border-[#24242C] text-zinc-400 hover:text-white'
                    }`}
                  >
                    {treeAnimationsEnabled && currentMotionIntensity !== 'off' ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="border-t border-[#24242C] pt-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-xs font-display text-zinc-200 block">Battery Saver Mode</span>
                    <span className="text-[11px] text-zinc-500 block">
                      {lowEndAutoReduce
                        ? 'Reduces Legacy Tree motion & pauses background canvas (auto-reduction active for this device)'
                        : 'Throttles Legacy Tree particles to 30fps and pauses background animations to save power'}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={batterySaverMode}
                    onClick={handleBatterySaverToggle}
                    className={`px-3 py-1.5 rounded-[2px] border text-[11px] font-display cursor-pointer transition-colors shrink-0 ${
                      batterySaverMode
                        ? 'bg-red-600 border-red-600 text-white'
                        : 'bg-[#121216] border-[#24242C] text-zinc-400 hover:text-white'
                    }`}
                  >
                    {batterySaverMode ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-display text-zinc-300">Theme Preset</span>
                  <span className="text-zinc-400 font-display">{themeName}</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs font-display">
                  {([
                    { id: 'neon-blue', label: 'Steel Graphite', desc: 'Brushed Steel' },
                    { id: 'monarch-purple', label: 'Sovereign Slate', desc: 'Honed Slate' },
                    { id: 'white-standard', label: 'White Standard', desc: 'Light Industrial' },
                    { id: 'dark-cyber', label: 'ARISE Core', desc: 'Default Dark' }
                  ] as const).map((preset) => {
                    const isActive = activeTheme === preset.id;
                    const def = THEME_DEFINITIONS[preset.id];
                    const ctaBg =
                      preset.id === 'white-standard' ? '#111111' : def.tokens.accent.primary;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-settings-theme={preset.id}
                        aria-pressed={isActive}
                        onClick={() => {
                          setTheme(preset.id);
                          playSound('click', soundEnabled);
                        }}
                        className={`p-2.5 border rounded-[2px] cursor-pointer transition-colors text-left space-y-2 ${
                          isActive
                            ? 'bg-[#121216] border-[#DC2626] text-[#FAFAFA]'
                            : 'bg-[#0B0B0E] border-[#24242C] text-zinc-400 hover:text-white hover:border-[#383844]'
                        }`}
                      >
                        {/* Live Miniature Theme Appearance Preview */}
                        <div data-palette-preview="true">
                          <div
                            className="p-1.5 rounded-[1px] border space-y-1.5"
                            style={{
                              backgroundColor: def.tokens.background.primary,
                              backgroundImage: def.tokens.finish?.canvasGradient,
                              borderColor: def.tokens.border.default
                            }}
                          >
                            <div
                              className="p-1.5 rounded-[1px] border flex items-center justify-between gap-1.5"
                              style={{
                                backgroundColor: def.tokens.surface.card,
                                backgroundImage: def.tokens.finish?.cardGradient,
                                borderColor: def.tokens.border.strong
                              }}
                            >
                              <div className="space-y-1 flex-1 min-w-0">
                                <div
                                  className="h-1 w-3/4 rounded-[1px]"
                                  style={{ backgroundColor: def.tokens.text.primary }}
                                />
                                <div
                                  className="h-1 w-1/2 rounded-[1px]"
                                  style={{ backgroundColor: def.tokens.accent.primary }}
                                />
                              </div>
                              <span
                                className="w-4 h-2.5 rounded-[1px] shrink-0"
                                style={{
                                  backgroundColor: ctaBg,
                                  backgroundImage: def.tokens.finish?.buttonPrimaryGradient
                                }}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="flex items-start justify-between gap-1.5">
                          <div className="min-w-0">
                            <span className="block text-[11px] text-[#FAFAFA] truncate">
                              {preset.label}
                            </span>
                            <span className="block text-[10px] font-sans text-[#71717A] truncate">
                              {preset.desc}
                            </span>
                          </div>
                          {isActive && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-mono font-semibold uppercase text-[#DC2626] shrink-0 pt-0.5">
                              <Check className="w-3 h-3" />
                              <span>Active</span>
                            </span>
                          )}
                        </div>

                        {/* Palette Swatches */}
                        {(() => {
                          const catalogItem = getThemeCatalogItem(preset.id);
                          const swatches = [
                            catalogItem?.colors.bg ?? def.tokens.background.primary,
                            catalogItem?.colors.card ?? def.tokens.surface.card,
                            catalogItem?.colors.accent ?? def.tokens.accent.primary
                          ];
                          return (
                            <div data-palette-preview="true" className="flex items-center gap-1 pt-0.5">
                              {swatches.map((hex, idx) => (
                                <span
                                  key={`${preset.id}-swatch-${idx}`}
                                  className="w-3 h-3 rounded-[1px] border"
                                  style={{
                                    backgroundColor: hex,
                                    borderColor: def.tokens.border.strong
                                  }}
                                />
                              ))}
                            </div>
                          );
                        })()}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Category & Individual Sound Controls */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-display text-zinc-300">Sound Categories</span>
                <button
                  type="button"
                  onClick={() => setShowAudioMatrix(!showAudioMatrix)}
                  className="text-xs font-display text-red-400 hover:text-red-300 flex items-center gap-1 cursor-pointer"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>{showAudioMatrix ? 'Hide Individual Events' : 'Configure All 10 Events'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {SOUND_CATEGORIES.map((cat) => {
                  const meta = SOUND_CATEGORY_LABELS[cat];
                  const active = soundConfig.categories[cat];
                  return (
                    <button
                      key={cat}
                      type="button"
                      disabled={!soundConfig.masterEnabled}
                      onClick={() => handleCategoryToggle(cat)}
                      className={`p-3 rounded-[2px] border text-left transition-colors cursor-pointer disabled:opacity-40 ${
                        active
                          ? 'bg-[#0B0B0E] border-red-600/50 text-white'
                          : 'bg-[#08080A] border-[#24242C] text-zinc-500'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-display">{meta.label}</span>
                        <span className={`text-[10px] font-display ${active ? 'text-red-400' : 'text-zinc-600'}`}>
                          {active ? 'ON' : 'OFF'}
                        </span>
                      </div>
                      <span className="text-[11px] text-zinc-500 block mt-0.5 truncate">
                        {meta.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {showAudioMatrix && (
            <div className="pt-4 border-t border-[#24242C] space-y-3 animate-fadeIn">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-display text-zinc-300">
                  Per-Event Mixer &amp; Audition
                </span>
                <span className="text-[11px] text-zinc-500">
                  {isSilentPack
                    ? 'Silent pack selected — switch to Cinematic or Minimal to audition'
                    : 'Adjust individual cue levels and press Test to preview'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SOUND_EVENTS.map((ev) => {
                  const meta = SOUND_EVENT_META[ev];
                  const isOn = soundConfig.events[ev];
                  const eventVol = getEventVolume(ev, soundConfig);
                  const controlsDisabled = !soundConfig.masterEnabled || isSilentPack;
                  return (
                    <div
                      key={ev}
                      data-sound-event={ev}
                      className="px-3 py-2.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-xs font-display text-white block truncate">
                            {meta.label}
                          </span>
                          <span className="text-[11px] text-zinc-500 capitalize">
                            {meta.category}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => playSound(ev, true, true)}
                            disabled={controlsDisabled}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-[2px] bg-[#121216] border border-[#24242C] text-[11px] font-display text-zinc-300 hover:text-white hover:border-[#383844] cursor-pointer disabled:opacity-40"
                            title={`Test ${meta.label}`}
                          >
                            <Play className="w-3 h-3" />
                            <span>Test</span>
                          </button>
                          <button
                            type="button"
                            disabled={!soundConfig.masterEnabled}
                            onClick={() => handleEventToggle(ev)}
                            className={`px-2.5 py-1 rounded-[2px] text-[11px] font-display cursor-pointer transition-colors disabled:opacity-40 ${
                              isOn
                                ? 'bg-red-600 text-white'
                                : 'bg-[#121216] border border-[#24242C] text-zinc-500'
                            }`}
                          >
                            {isOn ? 'ON' : 'OFF'}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <input
                          type="range"
                          aria-label={`${meta.label} volume`}
                          min={0}
                          max={100}
                          step={5}
                          value={eventVol}
                          disabled={controlsDisabled || !isOn}
                          onChange={(e) => handleEventVolumeChange(ev, parseInt(e.target.value, 10))}
                          className="w-full disabled:opacity-40"
                        />
                        <span className="text-[11px] font-mono tabular-nums text-zinc-400 w-9 text-right shrink-0">
                          {eventVol}%
                        </span>
                      </div>

                      {ev === 'achievement' && (
                        <div className="pt-1.5 border-t border-[#24242C]/80 flex items-center justify-between gap-1.5 flex-wrap">
                          <span className="text-[10px] font-mono uppercase text-zinc-500">
                            Rarity Test
                          </span>
                          <div className="flex items-center gap-1">
                            {ACHIEVEMENT_RARITIES.map((rarity) => (
                              <button
                                key={rarity}
                                type="button"
                                disabled={controlsDisabled}
                                onClick={() => playAchievementSound(rarity, true, true)}
                                className="px-1.5 py-0.5 rounded-[2px] bg-[#121216] border border-[#24242C] text-[10px] font-mono text-zinc-300 hover:text-white hover:border-red-600/70 cursor-pointer disabled:opacity-40 transition-colors"
                                title={`Test ${rarity} achievement sound`}
                              >
                                {rarity}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Security / PIN Panel */}
        <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-6 space-y-4">
          <h3 className="text-sm font-display text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-red-500" />
            <span>Console Security Lock</span>
          </h3>

          {settings.pinLock ? (
            <div className="p-4 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] space-y-3">
              <div className="flex items-center gap-2 text-red-400 font-display text-xs">
                <Lock className="w-4 h-4" />
                <span>4-Digit PIN Lock Active</span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                This 4-digit passcode is required when launching ARISE to protect your operational records.
              </p>
              <button
                onClick={handleRemovePin}
                className="px-3.5 py-2 bg-[#121216] border border-red-600/40 hover:bg-red-600 hover:text-white text-red-400 rounded-[2px] text-xs font-display cursor-pointer transition-colors"
              >
                Disable PIN Lock
              </button>
            </div>
          ) : (
            <form onSubmit={handleSavePin} className="space-y-3">
              <p className="text-xs text-zinc-400 leading-relaxed">
                Configure a 4-digit passcode to secure access to your local console.
              </p>

              <div className="flex gap-2">
                <input
                  type="password"
                  pattern="[0-9]*"
                  inputMode="numeric"
                  maxLength={4}
                  required
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                    setPinError('');
                  }}
                  placeholder="0000"
                  className="bg-[#08080A] border border-[#24242C] px-3 py-2 rounded-[2px] text-white focus:outline-none focus:border-red-600 text-sm font-display w-32 tracking-widest text-center tabular-nums"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-display rounded-[2px] cursor-pointer flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Enable Lock</span>
                </button>
              </div>

              {pinError && <p className="text-red-400 text-xs font-display">{pinError}</p>}
              {showPinConfirm && (
                <div className="text-red-400 text-xs font-display flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  <span>PIN Lock Enabled</span>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Export & Backup */}
        <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-6 space-y-4">
          <h3 className="text-sm font-display text-white flex items-center gap-2">
            <FileDown className="w-4 h-4 text-red-500" />
            <span>Export & Local Archive</span>
          </h3>

          <p className="text-xs text-zinc-400 leading-relaxed">
            Download complete progress JSON backups or raw CSV history sheets for offline portability.
          </p>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <button
              onClick={handleExportJSON}
              disabled={!character}
              className="flex items-center justify-center gap-2 py-2.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-zinc-200 rounded-[2px] cursor-pointer transition-colors disabled:opacity-40 font-display"
            >
              <FileDown className="w-4 h-4 text-red-500" />
              <span>Export JSON</span>
            </button>
            <button
              onClick={handleExportCSV}
              disabled={!character}
              className="flex items-center justify-center gap-2 py-2.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-zinc-200 rounded-[2px] cursor-pointer transition-colors disabled:opacity-40 font-display"
            >
              <FileDown className="w-4 h-4 text-red-500" />
              <span>Export CSV</span>
            </button>
          </div>

          <div className="space-y-2 pt-1">
            <span className="block text-[11px] font-display text-zinc-400">Restore from JSON</span>
            <label className="flex items-center justify-center gap-2 w-full py-2.5 border border-dashed border-[#383844] hover:border-red-600/60 bg-[#0B0B0E] rounded-[2px] cursor-pointer text-zinc-300 hover:text-white transition-colors font-display text-xs">
              <FileUp className="w-4 h-4 text-red-500" />
              <span>Upload Backup File</span>
              <input type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
            </label>
            {importFeedback && (
              <p className={`text-xs ${importFeedback.type === 'error' ? 'text-red-400' : 'text-zinc-200'}`}>
                {importFeedback.text}
              </p>
            )}
          </div>
        </div>

        {/* Life Calendar Settings */}
        <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-6 space-y-4 md:col-span-2">
          <h3 className="text-sm font-display text-white flex items-center gap-2">
            <Calendar className="w-4 h-4 text-red-500" />
            <span>Life Calendar Parameters</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              {(() => {
                const effectiveLifespan = sanitizeLifespanYears(
                  fullState.lifeCalendarSettings?.expectedLifespanYears,
                  DEFAULT_LIFESPAN_YEARS
                );
                const resolvedBirth = resolveEffectiveBirthDate(fullState);
                const birthDateValue =
                  resolvedBirth.status === 'valid'
                    ? resolvedBirth.date.iso
                    : resolvedBirth.rawValue;
                const isBirthDateInvalid = resolvedBirth.status === 'invalid';

                return (
                  <>
                    <div className="space-y-2">
                      <label className="block text-xs font-display text-zinc-300">Expected Lifespan</label>
                      <div className="flex gap-3 items-center">
                        <input
                          type="range"
                          min={20}
                          max={120}
                          value={Math.min(120, Math.max(20, effectiveLifespan))}
                          onChange={(e) => {
                            const parsed = parseInt(e.target.value, 10);
                            if (Number.isFinite(parsed) && parsed >= 20 && parsed <= 120) {
                              onUpdateLifeCalendarSettings({ expectedLifespanYears: parsed });
                            }
                          }}
                          className="flex-1"
                        />
                        <span className="text-sm font-display text-red-400 w-16 text-right tabular-nums">
                          {effectiveLifespan} Yrs
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-display text-zinc-300">Date of Birth</label>
                      <input
                        type="date"
                        value={parseCalendarDate(birthDateValue)?.iso || ''}
                        onChange={(e) => {
                          onUpdateLifeCalendarSettings({ birthDate: e.target.value });
                        }}
                        className="w-full bg-[#08080A] border border-[#24242C] px-3 py-2 rounded-[2px] text-white focus:outline-none focus:border-red-600 text-xs font-display tabular-nums [color-scheme:dark]"
                      />
                      {resolvedBirth.status === 'missing' && (
                        <p className="text-[11px] font-mono text-zinc-500">
                          Set your date of birth to enable Lifetime Deep Horizon calculations.
                        </p>
                      )}
                      {isBirthDateInvalid && (
                        <p className="text-[11px] font-mono text-red-400">
                          Saved date of birth is invalid. Select a valid calendar date to restore Lifetime Deep Horizon.
                        </p>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="block text-xs font-display text-zinc-300">Horizon Display Options</label>
                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={fullState.lifeCalendarSettings?.showStats !== false}
                      onChange={(e) => {
                        onUpdateLifeCalendarSettings({ showStats: e.target.checked });
                      }}
                      className="rounded-[2px] accent-red-600"
                    />
                    <span className="text-xs font-display text-zinc-300">Show Statistics</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={fullState.lifeCalendarSettings?.showMotivations !== false}
                      onChange={(e) => {
                        onUpdateLifeCalendarSettings({ showMotivations: e.target.checked });
                      }}
                      className="rounded-[2px] accent-red-600"
                    />
                    <span className="text-xs font-display text-zinc-300">Show Directives</span>
                  </label>
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={handleExportLifeHistory}
                  className="w-full flex items-center justify-center gap-2 py-2.5 bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-zinc-200 rounded-[2px] cursor-pointer transition-colors text-xs font-display"
                >
                  <FileDown className="w-4 h-4 text-red-500" />
                  <span>Download Life Chronicle (.txt)</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <PWAInstallButton variant="settings" soundEnabled={soundEnabled} />

        {/* Reset Danger Zone */}
        <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-6 space-y-4">
          <h3 className="text-sm font-display text-white flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-red-500" />
            <span>Reset Workspace Data</span>
          </h3>

          <p className="text-xs text-zinc-400 leading-relaxed">
            Permanently erase local progression, completed logs, titles, and inventory records on this browser. This cannot be undone.
          </p>

          {resetConfirm ? (
            <div className="space-y-3 animate-fadeIn">
              <p className="text-xs text-red-400 font-display">Confirm permanent reset of local progress?</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  data-important-action="true"
                  onClick={() => {
                    onResetProgress();
                    setResetConfirm(false);
                  }}
                  className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-display rounded-[2px] cursor-pointer transition-colors"
                >
                  Confirm Reset
                </button>
                <button
                  onClick={() => {
                    setResetConfirm(false);
                    playSound('click', soundEnabled);
                  }}
                  className="px-4 py-2 bg-[#0B0B0E] border border-[#24242C] text-zinc-300 hover:text-white text-xs font-display rounded-[2px] cursor-pointer transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => {
                setResetConfirm(true);
                playSound('failure', soundEnabled);
              }}
              className="w-full py-2.5 bg-[#0B0B0E] border border-red-600/40 hover:bg-red-600 hover:text-white text-red-400 text-xs font-display rounded-[2px] cursor-pointer transition-colors"
            >
              Reset Local Workspace
            </button>
          )}
        </div>
      </div>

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
