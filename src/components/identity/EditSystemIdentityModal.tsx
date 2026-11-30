import React, { useState, useRef } from 'react';
import { Achievement, Character } from '../../types';
import { ProfileAvatar, DEFAULT_ARISE_AVATAR } from '../ProfileAvatar';
import { ImageCropModal } from './ImageCropModal';
import { playSound } from '../../utils/sound';
import { RARITY_META, getAchievementRarity } from '../../data/achievementsData';
import {
  Camera,
  Image as ImageIcon,
  RotateCcw,
  Trash2,
  CheckCircle2,
  X,
  Shield,
  AlertCircle,
  UserCheck,
  Pin,
  Trophy
} from 'lucide-react';

interface EditSystemIdentityModalProps {
  isOpen: boolean;
  onClose: () => void;
  character: Character | null;
  onUpdateAvatar?: (newAvatar: string) => Promise<void> | void;
  onSaveAvatar?: (newAvatar: string) => Promise<void> | void;
  soundEnabled?: boolean;
  pinnedAchievements?: Achievement[];
}

export const EditSystemIdentityModal: React.FC<EditSystemIdentityModalProps> = ({
  isOpen,
  onClose,
  character,
  onUpdateAvatar,
  onSaveAvatar,
  soundEnabled = true,
  pinnedAchievements = []
}) => {
  const [selectedRawImage, setSelectedRawImage] = useState<string | null>(null);
  const [isCropOpen, setIsCropOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const saveAvatar = onSaveAvatar || onUpdateAvatar;

  if (!isOpen || !character) return null;

  const isCustomAvatar =
    character.avatar &&
    character.avatar !== DEFAULT_ARISE_AVATAR &&
    !['creator', 'sentry', 'mage', 'paladin', 'assassin', 'merchant'].includes(character.avatar);

  const handleOpenPicker = () => {
    setFileError(null);
    playSound('click', soundEnabled);
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.match(/^image\/(jpeg|jpg|png|webp)$/i)) {
      setFileError('Select a valid JPG, PNG, or WebP image file.');
      playSound('failure', soundEnabled);
      e.target.value = '';
      return;
    }

    setFileError(null);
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
    if (saveAvatar) {
      await saveAvatar(croppedDataUrl);
    }

    setIsCropOpen(false);
    setSelectedRawImage(null);
    setIsScanning(true);
    setShowConfirmation(true);
    playSound('achievement', soundEnabled);

    setTimeout(() => {
      setIsScanning(false);
    }, 900);

    setTimeout(() => {
      setShowConfirmation(false);
    }, 2400);
  };

  const handleRestoreDefault = async () => {
    setFileError(null);
    playSound('click', soundEnabled);
    if (saveAvatar) {
      await saveAvatar(DEFAULT_ARISE_AVATAR);
    }
    setIsScanning(true);
    setShowConfirmation(true);
    setTimeout(() => {
      setIsScanning(false);
    }, 800);
    setTimeout(() => {
      setShowConfirmation(false);
    }, 2000);
  };

  return (
    <>
      <div
        id="edit-system-identity-backdrop"
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 animate-fadeIn select-none"
      >
        <div
          id="edit-system-identity-container"
          className="relative w-full max-w-md bg-[#121216] border border-[#383844] rounded-[2px] shadow-[0_24px_48px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/jpg"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#24242C] bg-[#0B0B0E]">
            <div className="flex items-center gap-2.5">
              <UserCheck className="w-4 h-4 text-red-500" />
              <div>
                <h2 className="text-xs font-display tracking-wider text-white">
                  Edit Operator Identity
                </h2>
                <p className="text-[11px] text-zinc-400">
                  3:4 Portrait Calibration
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-[2px] text-zinc-400 hover:text-white hover:bg-[#19191F] transition-colors cursor-pointer"
              aria-label="Close Identity Modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-6">
            <div className="flex flex-col items-center justify-center space-y-3 relative">
              <div className="relative group">
                <ProfileAvatar
                  character={character}
                  size="xl"
                  showRankBadge={true}
                  isScanning={isScanning}
                  className="transition-transform duration-200 group-hover:scale-[1.02]"
                />

                <button
                  type="button"
                  onClick={handleOpenPicker}
                  title="Choose from Gallery"
                  style={{ aspectRatio: '3 / 4' }}
                  className="absolute inset-0 rounded-[2px] bg-black/65 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white transition-opacity duration-150 cursor-pointer"
                >
                  <Camera className="w-6 h-6 mb-1 text-red-500" />
                  <span className="text-[10px] font-display tracking-wider">Change</span>
                </button>
              </div>

              <div className="text-center space-y-1">
                <p className="text-[11px] font-display text-zinc-400">
                  {isCustomAvatar ? 'Custom Portrait Active' : 'Default Operator Mark'}
                </p>
                <h3 className="text-base font-display text-white">{character.name}</h3>
                <p className="text-xs text-zinc-400 font-display tabular-nums">
                  {character.rank} <span aria-hidden="true">·</span> Level {character.level}
                </p>
              </div>

              {showConfirmation && (
                <div className="px-3 py-1.5 rounded-[2px] bg-[#0B0B0E] border border-red-600/60 text-white font-display text-[11px] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-red-500" />
                  <span>Identity Updated</span>
                </div>
              )}

              {fileError && (
                <div className="w-full px-3 py-2 rounded-[2px] bg-red-950/40 border border-red-600/50 text-red-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                  <span>{fileError}</span>
                </div>
              )}
            </div>

            {/* Pinned Achievement Showcase */}
            <div
              id="profile-achievement-showcase"
              className="p-3.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                <span className="inline-flex items-center gap-1.5 text-zinc-300 uppercase tracking-[0.12em]">
                  <Pin className="w-3 h-3 text-red-500" />
                  Pinned Showcase
                </span>
                <span className="text-zinc-500 tabular-nums">
                  {Math.min(3, pinnedAchievements.filter((a) => a.unlocked).length)} / 3
                </span>
              </div>

              {pinnedAchievements.filter((a) => a.unlocked).length > 0 ? (
                <div className="space-y-1.5">
                  {pinnedAchievements
                    .filter((a) => a.unlocked)
                    .slice(0, 3)
                    .map((ach) => {
                      const rarity = getAchievementRarity(ach);
                      const style = RARITY_META[rarity];
                      return (
                        <div
                          key={`profile_pin_${ach.id}`}
                          className={`px-3 py-2 rounded-[2px] bg-[#121216] border flex items-center justify-between gap-2 ${style.cardBorderUnlocked}`}
                        >
                          <div className="min-w-0">
                            <span className="font-display text-xs text-white block truncate">
                              {ach.name}
                            </span>
                            <span className={`text-[10px] font-mono ${style.accentText}`}>
                              {rarity} · {ach.category}
                            </span>
                          </div>
                          <Trophy className={`w-3.5 h-3.5 shrink-0 ${rarity === 'Legendary' || rarity === 'Epic' ? 'text-red-500' : 'text-zinc-400'}`} />
                        </div>
                      );
                    })}
                </div>
              ) : (
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  No achievements pinned yet. Pin up to three unlocked achievements in the Achievements Codex to feature them here.
                </p>
              )}
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleOpenPicker}
                className="w-full py-3 px-4 rounded-[2px] bg-red-600 hover:bg-red-500 text-white font-display text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ImageIcon className="w-4 h-4" />
                <span>Change Portrait Photo</span>
              </button>

              {isCustomAvatar ? (
                <button
                  type="button"
                  onClick={handleRestoreDefault}
                  className="w-full py-2.5 px-4 rounded-[2px] bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] text-zinc-300 hover:text-white font-display text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-500" />
                  <span>Remove Photo & Restore Default</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleRestoreDefault}
                  className="w-full py-2.5 px-4 rounded-[2px] bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] text-zinc-400 hover:text-white font-display text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Restore Default Mark</span>
                </button>
              )}
            </div>

            <div className="p-3.5 rounded-[2px] bg-[#08080A] border border-[#24242C] text-[11px] text-zinc-400 space-y-1 leading-relaxed">
              <div className="flex items-center gap-1.5 text-zinc-200 font-display">
                <Shield className="w-3.5 h-3.5 text-red-500" />
                <span>IndexedDB Portrait Storage</span>
              </div>
              <p>
                Calibrated to 3:4 portrait resolution (450×600) and stored locally for immediate loading across views.
              </p>
            </div>
          </div>

          <div className="px-6 py-3.5 border-t border-[#24242C] bg-[#0B0B0E] flex items-center justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[2px] border border-[#383844] bg-[#19191F] text-xs font-display text-zinc-200 hover:text-white hover:bg-[#22222A] transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>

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
    </>
  );
};
