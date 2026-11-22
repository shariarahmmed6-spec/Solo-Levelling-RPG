import React, { useState, useEffect, useRef } from 'react';
import { Character, ThemeMode } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { playSound } from '../../utils/sound';
import {
  THEME_CATALOG,
  ThemeCatalogItem,
  isThemeUnlocked,
  ORIGIN_REQUIRED_FRAGMENTS
} from '../../data/themesData';
import {
  Palette,
  Check,
  Lock,
  Coins,
  X,
  AlertCircle,
  CheckCircle2,
  Eye
} from 'lucide-react';

interface ThemeStoreViewProps {
  character: Character;
  onUpdateCharacter: (char: Character) => void;
  unlockedThemes: ThemeMode[];
  onUnlockTheme: (
    theme: ThemeMode
  ) => Promise<{ success: boolean; error?: string; alreadyUnlocked?: boolean }> | { success: boolean; error?: string; alreadyUnlocked?: boolean } | void;
  onActivateTheme?: (
    theme: ThemeMode
  ) => Promise<{ success: boolean; error?: string }> | { success: boolean; error?: string } | void;
  soundEnabled: boolean;
  totalFragmentsCollected: number;
}

export const ThemeStoreView: React.FC<ThemeStoreViewProps> = ({
  character,
  unlockedThemes,
  onUnlockTheme,
  onActivateTheme,
  soundEnabled,
  totalFragmentsCollected
}) => {
  const { theme, setTheme, tokens: activeTokens } = useTheme();
  const [confirmModal, setConfirmModal] = useState<ThemeCatalogItem | null>(null);
  const [paletteModalItem, setPaletteModalItem] = useState<ThemeCatalogItem | null>(null);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success' | 'info'; text: string } | null>(null);
  const purchaseGuardRef = useRef(false);

  const orderedThemes = React.useMemo(() => {
    const priorityOrder: Partial<Record<ThemeMode, number>> = {
      'neon-blue': 0,
      'monarch-purple': 1,
      'white-standard': 2,
      'dark-cyber': 3
    };
    return [...THEME_CATALOG].sort((a, b) => {
      const pa = priorityOrder[a.id] ?? 100;
      const pb = priorityOrder[b.id] ?? 100;
      if (pa !== pb) return pa - pb;
      return 0;
    });
  }, []);

  // Close open modals on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (paletteModalItem) setPaletteModalItem(null);
        else if (confirmModal && !isPurchasing) setConfirmModal(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [paletteModalItem, confirmModal, isPurchasing]);

  const handleEquip = async (item: ThemeCatalogItem) => {
    const unlocked = isThemeUnlocked(item.id, unlockedThemes, totalFragmentsCollected);
    if (!unlocked) {
      playSound('failure', soundEnabled);
      setFeedback({
        type: 'error',
        text: `${item.name} is locked and must be unlocked before activating.`
      });
      return;
    }

    playSound('click', soundEnabled);
    setFeedback(null);

    if (onActivateTheme) {
      const res = await onActivateTheme(item.id);
      if (res && !res.success) {
        setFeedback({
          type: 'error',
          text: res.error || 'Could not activate preset.'
        });
        return;
      }
    }

    setTheme(item.id);
    setFeedback({
      type: 'success',
      text: `${item.name} preset activated across ARISE.`
    });
  };

  const handleOpenUnlock = (item: ThemeCatalogItem) => {
    const unlocked = isThemeUnlocked(item.id, unlockedThemes, totalFragmentsCollected);
    if (unlocked) {
      void handleEquip(item);
      return;
    }

    if (item.id === 'origin-protocol') {
      const remaining = Math.max(0, ORIGIN_REQUIRED_FRAGMENTS - totalFragmentsCollected);
      playSound('failure', soundEnabled);
      setFeedback({
        type: 'info',
        text: `Origin Sovereign requires ${ORIGIN_REQUIRED_FRAGMENTS} System Fragments (${totalFragmentsCollected}/${ORIGIN_REQUIRED_FRAGMENTS} collected, ${remaining} remaining).`
      });
      return;
    }

    if (character.coins < item.price) {
      const coinsNeeded = item.price - character.coins;
      playSound('failure', soundEnabled);
      setFeedback({
        type: 'error',
        text: `Insufficient Coins: ${coinsNeeded.toLocaleString()} more Coins required to unlock ${item.name}.`
      });
      return;
    }

    playSound('click', soundEnabled);
    setFeedback(null);
    setConfirmModal(item);
  };

  const handleBuy = async (item: ThemeCatalogItem) => {
    if (purchaseGuardRef.current || isPurchasing) return;
    if (isThemeUnlocked(item.id, unlockedThemes, totalFragmentsCollected)) {
      setConfirmModal(null);
      return;
    }
    if (character.coins < item.price) {
      const coinsNeeded = item.price - character.coins;
      playSound('failure', soundEnabled);
      setConfirmModal(null);
      setFeedback({
        type: 'error',
        text: `Insufficient Coins: ${coinsNeeded.toLocaleString()} more Coins required to unlock ${item.name}.`
      });
      return;
    }

    purchaseGuardRef.current = true;
    setIsPurchasing(true);
    setFeedback(null);

    try {
      const res = await onUnlockTheme(item.id);
      if (res && !res.success) {
        setFeedback({
          type: 'error',
          text: res.error || `Could not unlock ${item.name}.`
        });
        setConfirmModal(null);
        return;
      }

      setConfirmModal(null);
      setFeedback({
        type: 'success',
        text: res?.alreadyUnlocked
          ? `${item.name} is already unlocked. Select Activate Preset to apply.`
          : `${item.name} unlocked for ${item.price.toLocaleString()} Coins. Select Activate Preset to apply.`
      });
    } catch (err: any) {
      playSound('failure', soundEnabled);
      setConfirmModal(null);
      setFeedback({
        type: 'error',
        text: err?.message || 'Transaction failed. No coins were deducted.'
      });
    } finally {
      purchaseGuardRef.current = false;
      setIsPurchasing(false);
    }
  };

  const handleOpenPalette = (item: ThemeCatalogItem) => {
    playSound('click', soundEnabled);
    setPaletteModalItem(item);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-[2px] bg-[#121216] border border-[#24242C]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#DC2626] font-mono text-[11px] tracking-[0.14em] uppercase font-semibold">
            <Palette className="w-3.5 h-3.5" />
            <span>Interface Registry</span>
          </div>
          <h2 className="font-display text-lg text-[#FAFAFA] tracking-tight">System Themes</h2>
          <p className="text-xs text-[#A1A1AA]">
            Select architectural presets across brushed dark steel, honed slate, and crisp white industrial finishes.
          </p>
        </div>

        <div className="flex items-center gap-3 px-4 py-2.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] tabular-nums shrink-0">
          <Coins className="w-4 h-4 text-[#DC2626]" />
          <div>
            <div className="text-[10px] font-mono text-[#71717A] uppercase tracking-wider">Available Balance</div>
            <div className="text-base font-bold text-[#FAFAFA] font-mono leading-tight">
              {character.coins.toLocaleString()} <span className="text-xs text-[#71717A]">COINS</span>
            </div>
          </div>
        </div>
      </div>

      {/* Inline Status / Validation Feedback */}
      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-[2px] border text-xs font-mono ${
            feedback.type === 'error'
              ? 'bg-[#121216] border-[#DC2626] text-[#FAFAFA]'
              : feedback.type === 'success'
              ? 'bg-[#121216] border-[#DC2626]/60 text-[#FAFAFA]'
              : 'bg-[#121216] border-[#383844] text-[#A1A1AA]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {feedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#DC2626] shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="text-[#71717A] hover:text-[#FAFAFA] p-1 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Themes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {orderedThemes.map((item) => {
          const isUnlocked = isThemeUnlocked(item.id, unlockedThemes, totalFragmentsCollected);
          const isCurrentActive = theme === item.id;
          const canAfford = character.coins >= item.price;
          const coinsNeeded = Math.max(0, item.price - character.coins);
          const fragmentProgressPct = Math.min(
            100,
            Math.round((totalFragmentsCollected / ORIGIN_REQUIRED_FRAGMENTS) * 100)
          );
          const previewBtnBg =
            item.id === 'white-standard' ? '#111111' : item.tokens.accent.primary;

          return (
            <div
              key={item.id}
              data-theme-card={item.id}
              className={`flex flex-col justify-between p-5 rounded-[2px] border transition-colors ${
                isCurrentActive
                  ? 'border-[#DC2626] bg-[#121216]'
                  : 'border-[#24242C] bg-[#0B0B0E] hover:border-[#383844]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3 font-mono text-[10px] uppercase tracking-wider">
                  <span className="text-[#71717A] font-semibold">
                    {item.category} · {item.rarity}
                  </span>
                  {isCurrentActive && (
                    <span className="flex items-center gap-1 font-semibold text-[#DC2626]">
                      <Check className="w-3 h-3" /> Active
                    </span>
                  )}
                </div>

                {/* Live Miniature Visual Appearance Preview (strictly isolated in preset's own tokens) */}
                <div data-palette-preview="true" className="mb-3.5">
                  <div
                    className="p-2.5 rounded-[2px] border space-y-2"
                    style={{
                      backgroundColor: item.tokens.background.primary,
                      backgroundImage: item.tokens.finish?.canvasGradient,
                      borderColor: item.tokens.border.default
                    }}
                  >
                    <div
                      className="p-2 rounded-[2px] border space-y-1.5"
                      style={{
                        backgroundColor: item.tokens.surface.card,
                        backgroundImage: item.tokens.finish?.cardGradient,
                        boxShadow: item.tokens.finish?.cardSpecularShadow,
                        borderColor: item.tokens.border.strong
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="h-1.5 w-16 rounded-[1px]"
                          style={{ backgroundColor: item.tokens.text.primary }}
                        />
                        <span
                          className="text-[8px] font-mono uppercase tracking-wider font-semibold"
                          style={{ color: item.tokens.accent.light }}
                        >
                          {item.id === 'white-standard' ? 'LIGHT' : 'DARK'}
                        </span>
                      </div>
                      <div
                        className="h-1 w-full rounded-[1px] overflow-hidden"
                        style={{ backgroundColor: item.tokens.background.inset }}
                      >
                        <div
                          className="h-full w-2/3"
                          style={{
                            backgroundColor: item.tokens.accent.primary,
                            backgroundImage: item.tokens.finish?.progressGradient
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between pt-0.5">
                        <span
                          className="h-1 w-10 rounded-[1px]"
                          style={{ backgroundColor: item.tokens.text.muted }}
                        />
                        <span
                          className="px-1.5 py-0.5 rounded-[1px] text-[8px] font-mono font-semibold uppercase leading-none"
                          style={{
                            backgroundColor: previewBtnBg,
                            backgroundImage: item.tokens.finish?.buttonPrimaryGradient,
                            boxShadow: item.tokens.finish?.buttonPrimaryShadow,
                            color: '#FFFFFF'
                          }}
                        >
                          CTA
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mb-3.5 space-y-1.5">
                  <h3 className="font-display text-sm text-[#FAFAFA]">{item.name}</h3>
                  <p className="text-xs text-[#A1A1AA] leading-relaxed">{item.description}</p>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenPalette(item)}
                  aria-label={`Inspect ${item.name} palette`}
                  className="w-full flex items-center gap-2 mb-4 p-2.5 rounded-[2px] bg-[#08080A] border border-[#24242C] hover:border-[#383844] transition-colors cursor-pointer group text-left"
                >
                  <div data-palette-preview="true" className="flex items-center gap-2">
                    <div
                      className="w-5 h-5 rounded-[1px] border shrink-0"
                      style={{
                        backgroundColor: item.colors.bg,
                        borderColor: item.tokens.border.strong
                      }}
                      title="Canvas"
                    />
                    <div
                      className="w-5 h-5 rounded-[1px] border shrink-0"
                      style={{
                        backgroundColor: item.colors.card,
                        borderColor: item.tokens.border.strong
                      }}
                      title="Surface"
                    />
                    <div
                      className="w-5 h-5 rounded-[1px] border shrink-0"
                      style={{
                        backgroundColor: item.colors.accent,
                        borderColor: item.tokens.border.strong
                      }}
                      title="Accent"
                    />
                  </div>
                  <span className="text-[10px] font-mono text-[#A1A1AA] group-hover:text-[#FAFAFA] ml-auto uppercase tracking-wider flex items-center gap-1.5 transition-colors">
                    <Eye className="w-3 h-3" />
                    <span>Palette</span>
                  </span>
                </button>
              </div>

              <div className="pt-3 border-t border-[#24242C]">
                {isCurrentActive ? (
                  <button
                    type="button"
                    disabled
                    className="w-full min-h-[40px] py-2 px-3 rounded-[2px] text-xs font-mono font-semibold tracking-wider uppercase bg-[#08080A] border border-[#DC2626]/50 text-[#DC2626] cursor-default"
                  >
                    Active Preset
                  </button>
                ) : isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => void handleEquip(item)}
                    className="w-full min-h-[40px] py-2 px-3 rounded-[2px] text-xs font-mono font-semibold tracking-wider uppercase bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] transition-colors cursor-pointer"
                  >
                    Activate Preset
                  </button>
                ) : item.id === 'origin-protocol' ? (
                  <button
                    type="button"
                    onClick={() => handleOpenUnlock(item)}
                    className="w-full text-center py-2.5 px-3 rounded-[2px] text-[11px] font-mono bg-[#08080A] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] tabular-nums space-y-2 cursor-pointer transition-colors"
                  >
                    <span className="flex items-center justify-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-[#DC2626]" />
                      <span>100 Fragments Required ({totalFragmentsCollected}/100)</span>
                    </span>
                    <div className="w-full h-1.5 bg-[#121216] border border-[#24242C] rounded-[1px] overflow-hidden">
                      <div
                        className="h-full bg-[#DC2626] transition-all duration-300"
                        style={{ width: `${fragmentProgressPct}%` }}
                      />
                    </div>
                  </button>
                ) : (
                  <div>
                    <button
                      type="button"
                      onClick={() => handleOpenUnlock(item)}
                      className={`w-full min-h-[40px] py-2 px-3 rounded-[2px] text-xs font-mono font-semibold tracking-wider uppercase flex items-center justify-center gap-2 transition-colors tabular-nums cursor-pointer ${
                        canAfford
                          ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA]'
                          : 'bg-[#08080A] border border-[#24242C] hover:border-[#383844] text-[#71717A] hover:text-[#A1A1AA]'
                      }`}
                    >
                      <Coins className="w-3.5 h-3.5" />
                      <span>Unlock · {item.price.toLocaleString()} Coins</span>
                    </button>
                    {!canAfford && (
                      <div className="text-[10px] text-center text-[#71717A] font-mono mt-1.5 tabular-nums">
                        {coinsNeeded.toLocaleString()} more Coins required
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Confirm Coin Unlock Modal */}
      {confirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060608]/85"
          onClick={() => {
            if (!isPurchasing) setConfirmModal(null);
          }}
        >
          <div
            className="max-w-md w-full p-6 rounded-[2px] bg-[#121216] border border-[#24242C] space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 text-[#DC2626] font-mono text-xs tracking-[0.14em] uppercase font-semibold">
              <Palette className="w-4 h-4" />
              <span>Confirm Theme Unlock</span>
            </div>

            <div>
              <h3 className="font-display text-base text-[#FAFAFA] mb-1">{confirmModal.name}</h3>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">{confirmModal.description}</p>
            </div>

            <div className="p-3.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] space-y-2 font-mono text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#71717A]">Current Balance</span>
                <span className="text-[#FAFAFA] font-semibold">{character.coins.toLocaleString()} Coins</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#71717A]">Theme Cost</span>
                <span className="text-[#DC2626] font-semibold">-{confirmModal.price.toLocaleString()} Coins</span>
              </div>
              <div className="pt-2 border-t border-[#24242C] flex justify-between">
                <span className="text-[#71717A]">Remaining Balance</span>
                <span className="text-[#FAFAFA] font-semibold">
                  {Math.max(0, character.coins - confirmModal.price).toLocaleString()} Coins
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={isPurchasing}
                onClick={() => setConfirmModal(null)}
                className="flex-1 min-h-[44px] py-2.5 px-4 rounded-[2px] text-xs font-mono font-semibold uppercase tracking-wider bg-[#0B0B0E] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer transition-colors disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPurchasing}
                onClick={() => void handleBuy(confirmModal)}
                className="flex-1 min-h-[44px] py-2.5 px-4 rounded-[2px] text-xs font-mono font-semibold uppercase tracking-wider bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] transition-colors cursor-pointer disabled:opacity-50"
              >
                {isPurchasing ? 'Processing...' : 'Confirm Unlock'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Palette Inspection Modal */}
      {paletteModalItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060608]/85"
          onClick={() => setPaletteModalItem(null)}
        >
          <div
            data-palette-preview="true"
            className="max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 rounded-[2px] space-y-5 border"
            style={{
              backgroundColor: activeTokens.surface.card,
              borderColor: activeTokens.border.default,
              color: activeTokens.text.primary,
              boxShadow: activeTokens.finish?.cardSpecularShadow
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-start justify-between gap-3 pb-4 border-b"
              style={{ borderColor: activeTokens.border.default }}
            >
              <div>
                <div
                  className="flex items-center gap-2 font-mono text-[10px] tracking-[0.14em] uppercase font-semibold"
                  style={{ color: paletteModalItem.tokens.accent.light }}
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>{paletteModalItem.category} · {paletteModalItem.rarity}</span>
                </div>
                <h3
                  className="font-display text-base mt-1"
                  style={{ color: activeTokens.text.primary }}
                >
                  {paletteModalItem.name} Palette
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPaletteModalItem(null)}
                aria-label="Close palette preview"
                className="p-1.5 cursor-pointer"
                style={{ color: activeTokens.text.secondary }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Live Miniature UI Specimen rendered strictly in this preset's tokens */}
            <div className="space-y-2">
              <div
                className="text-[10px] font-mono uppercase tracking-wider"
                style={{ color: activeTokens.text.muted }}
              >
                Live Interface Specimen
              </div>
              <div
                className="p-4 rounded-[2px] border space-y-3"
                style={{
                  backgroundColor: paletteModalItem.tokens.background.primary,
                  backgroundImage: paletteModalItem.tokens.finish?.canvasGradient,
                  borderColor: paletteModalItem.tokens.border.default
                }}
              >
                <div
                  className="p-3.5 rounded-[2px] border space-y-2.5"
                  style={{
                    backgroundColor: paletteModalItem.tokens.surface.card,
                    backgroundImage: paletteModalItem.tokens.finish?.cardGradient,
                    boxShadow: paletteModalItem.tokens.finish?.cardSpecularShadow,
                    borderColor: paletteModalItem.tokens.border.strong
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="font-display text-xs"
                      style={{
                        color: paletteModalItem.tokens.text.primary,
                        fontFamily: paletteModalItem.tokens.typography?.display,
                        fontWeight: paletteModalItem.tokens.typography?.displayWeight,
                        letterSpacing: paletteModalItem.tokens.typography?.displayTracking
                      }}
                    >
                      Daily Command Status
                    </span>
                    <span
                      className="text-[10px] font-mono uppercase font-semibold"
                      style={{
                        color: paletteModalItem.tokens.accent.light,
                        fontFamily: paletteModalItem.tokens.typography?.mono
                      }}
                    >
                      +150 XP
                    </span>
                  </div>
                  <p
                    className="text-[11px] leading-relaxed"
                    style={{
                      color: paletteModalItem.tokens.text.secondary,
                      fontFamily: paletteModalItem.tokens.typography?.body
                    }}
                  >
                    Surface hierarchy, typography contrast, and borders rendered with this preset.
                  </p>
                  <div
                    className="w-full h-1.5 rounded-[1px] overflow-hidden"
                    style={{
                      backgroundColor: paletteModalItem.tokens.background.inset,
                      boxShadow: paletteModalItem.tokens.finish?.insetShadow
                    }}
                  >
                    <div
                      className="h-full w-2/3"
                      style={{
                        backgroundColor: paletteModalItem.tokens.accent.primary,
                        backgroundImage: paletteModalItem.tokens.finish?.progressGradient
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span
                      className="text-[10px] font-mono"
                      style={{
                        color: paletteModalItem.tokens.text.muted,
                        fontFamily: paletteModalItem.tokens.typography?.mono
                      }}
                    >
                      SURFACE · BORDER · ACCENT
                    </span>
                    <span
                      className="px-2.5 py-1 rounded-[2px] text-[10px] font-mono font-semibold uppercase"
                      style={{
                        backgroundColor:
                          paletteModalItem.id === 'white-standard'
                            ? '#111111'
                            : paletteModalItem.tokens.accent.primary,
                        backgroundImage: paletteModalItem.tokens.finish?.buttonPrimaryGradient,
                        boxShadow: paletteModalItem.tokens.finish?.buttonPrimaryShadow,
                        fontFamily: paletteModalItem.tokens.typography?.mono,
                        color: '#FFFFFF'
                      }}
                    >
                      Action
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Color Token Table */}
            <div className="space-y-2">
              <div
                className="text-[10px] font-mono uppercase tracking-wider"
                style={{ color: activeTokens.text.muted }}
              >
                Color Tokens &amp; UI Usage
              </div>
              <div
                className="divide-y border rounded-[2px]"
                style={{
                  backgroundColor: activeTokens.background.secondary,
                  borderColor: activeTokens.border.default
                }}
              >
                {[
                  {
                    label: 'Canvas Background',
                    usage: 'Main app backdrop and root viewport',
                    hex: paletteModalItem.tokens.background.primary
                  },
                  {
                    label: 'Secondary / Rail',
                    usage: 'Navigation sidebar, top bar, inset containers',
                    hex: paletteModalItem.tokens.background.secondary
                  },
                  {
                    label: 'Primary Card Surface',
                    usage: 'Modules, modals, mission panels',
                    hex: paletteModalItem.tokens.surface.card
                  },
                  {
                    label: 'Elevated / Active Surface',
                    usage: 'Elevated interactive rows and active tabs',
                    hex: paletteModalItem.tokens.surface.subtle
                  },
                  {
                    label: 'Structural Border',
                    usage: 'Hairline 1px grid dividers and card frames',
                    hex: paletteModalItem.tokens.border.default
                  },
                  {
                    label: 'Primary Typography',
                    usage: 'Headings, KPI figures, high-priority labels',
                    hex: paletteModalItem.tokens.text.primary
                  },
                  {
                    label: 'Secondary Typography',
                    usage: 'Descriptions, supporting labels, metadata',
                    hex: paletteModalItem.tokens.text.secondary
                  },
                  {
                    label: 'Primary Action / Accent',
                    usage: 'Buttons, progress bars, active borders',
                    hex: paletteModalItem.tokens.accent.primary
                  },
                  {
                    label: 'Highlight / Telemetry',
                    usage: 'Active indicators, icons, status highlights',
                    hex: paletteModalItem.tokens.accent.light
                  }
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                    style={{ borderColor: activeTokens.border.default }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-5 h-5 rounded-[1px] border shrink-0"
                        style={{
                          backgroundColor: row.hex,
                          borderColor: activeTokens.border.strong
                        }}
                      />
                      <div className="min-w-0">
                        <div
                          className="font-mono text-[11px] font-semibold truncate"
                          style={{ color: activeTokens.text.primary }}
                        >
                          {row.label}
                        </div>
                        <div
                          className="text-[11px] truncate"
                          style={{ color: activeTokens.text.secondary }}
                        >
                          {row.usage}
                        </div>
                      </div>
                    </div>
                    <span
                      className="font-mono text-[11px] tabular-nums shrink-0 uppercase"
                      style={{ color: activeTokens.text.secondary }}
                    >
                      {row.hex}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPaletteModalItem(null)}
                className="flex-1 min-h-[44px] py-2.5 px-4 rounded-[2px] text-xs font-mono font-semibold uppercase tracking-wider border cursor-pointer"
                style={{
                  backgroundColor: activeTokens.background.secondary,
                  borderColor: activeTokens.border.default,
                  color: activeTokens.text.secondary
                }}
              >
                Close Preview
              </button>
              {isThemeUnlocked(paletteModalItem.id, unlockedThemes, totalFragmentsCollected) &&
                theme !== paletteModalItem.id && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = paletteModalItem;
                      setPaletteModalItem(null);
                      void handleEquip(target);
                    }}
                    className="flex-1 min-h-[44px] py-2.5 px-4 rounded-[2px] text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer"
                    style={{
                      backgroundColor:
                        theme === 'white-standard' ? '#111111' : activeTokens.accent.primary,
                      backgroundImage: activeTokens.finish?.buttonPrimaryGradient,
                      color: '#FFFFFF'
                    }}
                  >
                    Activate Preset
                  </button>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
