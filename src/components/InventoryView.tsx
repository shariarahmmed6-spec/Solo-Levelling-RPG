import React, { useState, useMemo } from 'react';
import {
  AppState,
  InventoryItem,
  Character,
  SystemFragment,
  ThemeMode,
  LegacyRelic,
  SupplyCrateId
} from '../types';
import {
  Sparkles,
  HeartPulse,
  Box,
  Gem,
  Crown,
  Trophy,
  Check,
  Palette,
  Shield,
  Key,
  CheckCircle2,
  Lock
} from 'lucide-react';
import { playSound } from '../utils/sound';
import { ThemeStoreView } from './vault/ThemeStoreView';
import { ProfileFramesView } from './vault/ProfileFramesView';
import {
  MysteryCratesView,
  OpenCrateResponse,
  ClaimCrateResponse
} from './vault/MysteryCratesView';
import { SystemFragmentsView } from './vault/SystemFragmentsView';
import { FounderBanner } from './vault/FounderBanner';
import { getUniqueUnlockedThemesCount, STANDARD_FREE_THEMES } from '../data/themesData';
import { ALL_PROFILE_FRAMES, isFrameOwned } from '../data/profileFramesData';
import { evaluateCrateProgression } from '../data/supplyCachesData';
import { getSystemFragmentStats } from '../data/systemFragmentsData';

export type VaultSection = 'themes' | 'frames' | 'crates' | 'fragments' | 'relics' | 'supplies';

interface InventoryViewProps {
  inventory: InventoryItem[];
  character: Character;
  fullState?: AppState;
  onConsumeItem: (id: string) => void;
  onOpenChest: (id: SupplyCrateId) => Promise<OpenCrateResponse> | OpenCrateResponse;
  onClaimEarnedCrate?: (claimKey: string) => Promise<ClaimCrateResponse> | ClaimCrateResponse;
  onEquipTitle: (title: string) => void;
  soundEnabled: boolean;
  systemFragments?: SystemFragment[];
  unlockedThemes?: ThemeMode[];
  unlockedFrames?: string[];
  founderClaimed?: boolean;
  legacyRelics?: LegacyRelic[];
  onUnlockTheme?: (
    theme: ThemeMode
  ) => Promise<{ success: boolean; error?: string; alreadyUnlocked?: boolean }> | void;
  onActivateTheme?: (
    theme: ThemeMode
  ) => Promise<{ success: boolean; error?: string }> | void;
  onEquipFrame?: (frameId: string) => Promise<{ success: boolean; error?: string }> | { success: boolean; error?: string } | void;
  onUnlockFrameWithCoins?: (
    frameId: string,
    cost: number
  ) => Promise<{ success: boolean; error?: string; alreadyUnlocked?: boolean }> | { success: boolean; error?: string; alreadyUnlocked?: boolean } | void;
  onClaimProgressionFrame?: (
    frameId: string
  ) => Promise<{ success: boolean; error?: string; alreadyUnlocked?: boolean }> | { success: boolean; error?: string; alreadyUnlocked?: boolean } | void;
  onClaimFounder?: () => Promise<{ success: boolean; error?: string }> | { success: boolean; error?: string } | void;
  streakDays?: number;
  longestStreakDays?: number;
  isAuthenticated?: boolean;
  isEternalAwakened?: boolean;
  hasDefeatedBoss?: boolean;
  onActivateOriginProtocol?: () => void;
}

export default function InventoryView({
  inventory,
  character,
  fullState,
  onConsumeItem,
  onOpenChest,
  onClaimEarnedCrate,
  onEquipTitle,
  soundEnabled,
  systemFragments = [],
  unlockedThemes = STANDARD_FREE_THEMES,
  unlockedFrames = ['frame_default'],
  founderClaimed = false,
  legacyRelics = [],
  onUnlockTheme,
  onActivateTheme,
  onEquipFrame,
  onUnlockFrameWithCoins,
  onClaimProgressionFrame,
  onClaimFounder,
  streakDays = 0,
  longestStreakDays = 0,
  isAuthenticated = false,
  isEternalAwakened = false,
  hasDefeatedBoss = false,
  onActivateOriginProtocol
}: InventoryViewProps) {
  const [activeSection, setActiveSection] = useState<VaultSection>('themes');

  const fragmentStats = useMemo(
    () => getSystemFragmentStats(systemFragments),
    [systemFragments]
  );
  const totalFragmentsCollected = fragmentStats.foundCount;
  const totalFragmentsCount = fragmentStats.totalCount;

  const uniqueUnlockedThemesCount = useMemo(
    () => getUniqueUnlockedThemesCount(unlockedThemes, totalFragmentsCollected),
    [unlockedThemes, totalFragmentsCollected]
  );

  const availableCratesCount = useMemo(() => {
    if (fullState) {
      const evalRes = evaluateCrateProgression(fullState);
      return evalRes.totalAvailableCrates + evalRes.claimableMilestones.length;
    }
    return inventory
      .filter(item => item.type.startsWith('chest') || item.type.startsWith('crate'))
      .reduce((sum, item) => sum + item.quantity, 0);
  }, [fullState, inventory]);

  const handleSectionSwitch = (sec: VaultSection) => {
    playSound('click', soundEnabled);
    setActiveSection(sec);
  };

  const getIcon = (iconName: string) => {
    switch (iconName) {
      case 'HeartPulse':
        return HeartPulse;
      case 'Sparkles':
        return Sparkles;
      case 'Box':
        return Box;
      case 'Gem':
        return Gem;
      case 'Crown':
        return Crown;
      default:
        return Box;
    }
  };

  const allLegacyRelicsUnlocked = useMemo(
    () => legacyRelics.length >= 5 && legacyRelics.every((r) => r.unlocked) && isEternalAwakened,
    [legacyRelics, isEternalAwakened]
  );

  const ownedFramesCount = useMemo(
    () =>
      ALL_PROFILE_FRAMES.filter((f) => {
        if (f.id === 'frame_founder' && !founderClaimed) return false;
        return isFrameOwned(f.id, unlockedFrames);
      }).length,
    [unlockedFrames, founderClaimed]
  );

  const sections = [
    { id: 'themes', label: 'Themes', count: `${uniqueUnlockedThemesCount}/9`, icon: Palette },
    { id: 'frames', label: 'Frames', count: `${ownedFramesCount}/${ALL_PROFILE_FRAMES.length}`, icon: Shield },
    { id: 'crates', label: 'Crates', count: availableCratesCount > 0 ? `${availableCratesCount}` : undefined, icon: Box },
    { id: 'fragments', label: 'Fragments', count: `${totalFragmentsCollected}/${totalFragmentsCount}`, icon: Key },
    { id: 'relics', label: 'Relics', count: `${legacyRelics.filter(r => r.unlocked).length}/5`, icon: Gem },
    { id: 'supplies', label: 'Supplies & Titles', icon: HeartPulse }
  ] as const;

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      {/* Header */}
      <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-4 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-[#DC2626] font-mono text-[11px] tracking-[0.14em] uppercase font-semibold">
              <Box className="w-3.5 h-3.5 shrink-0" />
              <span>Armory & Vault Registry</span>
            </div>
            <h2 className="font-display text-lg text-[#FAFAFA] tracking-tight">
              Rewards & Supplies
            </h2>
            <p className="text-xs text-[#A1A1AA] max-w-2xl leading-relaxed">
              Manage unlocked HUD presets, identity frames, merit crates, encrypted fragments, relics, and recovery supplies.
            </p>
          </div>

          <div className="flex items-center justify-between md:justify-start gap-4 bg-[#0B0B0E] p-3.5 rounded-[2px] border border-[#24242C] w-full md:w-auto shrink-0 font-mono tabular-nums">
            <div className="text-left md:text-right">
              <div className="text-[10px] text-[#71717A] uppercase tracking-wider">Coins</div>
              <div className="text-base font-bold text-[#FAFAFA]">{character.coins.toLocaleString()}</div>
            </div>
            <div className="w-px h-8 bg-[#24242C]" />
            <div className="text-right md:text-left">
              <div className="text-[10px] text-[#71717A] uppercase tracking-wider">Fragments</div>
              <div className="text-base font-bold text-[#DC2626]">
                {totalFragmentsCollected} <span className="text-xs text-[#71717A]">/ {totalFragmentsCount}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Founder Allocation */}
      <FounderBanner
        isClaimed={founderClaimed}
        isAuthenticated={isAuthenticated}
        onClaim={onClaimFounder || (() => ({ success: false, error: 'Founder claim unavailable.' }))}
        soundEnabled={soundEnabled}
      />

      {/* Section Tabs */}
      <div className="flex items-center gap-1 border-b border-[#24242C] overflow-x-auto max-w-full min-w-0">
        {sections.map((sec) => {
          const Icon = sec.icon;
          const isActive = activeSection === sec.id;
          return (
            <button
              type="button"
              key={sec.id}
              onClick={() => handleSectionSwitch(sec.id)}
              className={`min-h-[44px] flex items-center gap-2 px-4 py-2.5 border-b-2 font-mono text-xs font-semibold uppercase tracking-wider transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                isActive
                  ? 'border-[#DC2626] text-[#FAFAFA]'
                  : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#DC2626]' : ''}`} />
              <span>{sec.label}</span>
              {'count' in sec && sec.count !== undefined && (
                <span className={`text-[10px] ${isActive ? 'text-[#DC2626]' : 'text-[#71717A]'}`}>
                  {sec.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {activeSection === 'themes' && (
        <ThemeStoreView
          character={character}
          onUpdateCharacter={() => {}}
          unlockedThemes={unlockedThemes}
          onUnlockTheme={onUnlockTheme || (() => ({ success: false, error: 'Unlock handler unavailable.' }))}
          onActivateTheme={onActivateTheme}
          soundEnabled={soundEnabled}
          totalFragmentsCollected={totalFragmentsCollected}
        />
      )}

      {activeSection === 'frames' && (
        <ProfileFramesView
          character={character}
          onEquipFrame={onEquipFrame || (() => ({ success: false, error: 'Equip unavailable.' }))}
          onUnlockFrameWithCoins={
            onUnlockFrameWithCoins || (() => ({ success: false, error: 'Unlock unavailable.' }))
          }
          onClaimProgressionFrame={onClaimProgressionFrame}
          unlockedFrames={unlockedFrames}
          soundEnabled={soundEnabled}
          totalFragmentsCollected={totalFragmentsCollected}
          streakDays={streakDays}
          longestStreakDays={longestStreakDays}
          unlockedAchievementsCount={(fullState?.achievements || []).filter((a) => a.unlocked).length}
          founderClaimed={founderClaimed}
          allLegacyRelicsUnlocked={allLegacyRelicsUnlocked}
          unlockedRelicsCount={legacyRelics.filter((r) => r.unlocked).length}
          lifetimeCoinsEarned={Math.max(character.lifetimeCoinsEarned ?? 0, character.coins ?? 0)}
        />
      )}

      {activeSection === 'crates' && (
        <MysteryCratesView
          character={character}
          inventory={inventory}
          fullState={fullState}
          onOpenCrate={onOpenChest}
          onClaimEarnedCrate={onClaimEarnedCrate}
          soundEnabled={soundEnabled}
          streakDays={streakDays}
          hasDefeatedBoss={hasDefeatedBoss}
        />
      )}

      {activeSection === 'fragments' && (
        <SystemFragmentsView
          fragments={fragmentStats.fragments}
          character={character}
          fullState={fullState}
          soundEnabled={soundEnabled}
          onActivateOriginProtocol={onActivateOriginProtocol}
        />
      )}

      {activeSection === 'relics' && (
        <div className="space-y-5">
          <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#DC2626] font-mono text-[11px] tracking-[0.14em] uppercase font-semibold">
                <Gem className="w-3.5 h-3.5" />
                <span>Legacy Tree Relics</span>
              </div>
              <h3 className="font-display text-base text-[#FAFAFA] tabular-nums">
                Branch Artifacts ({legacyRelics.filter(r => r.unlocked).length} / 5 Unlocked)
              </h3>
              <p className="text-xs text-[#A1A1AA] max-w-xl">
                Permanent artifacts earned by advancing primary Legacy Tree branches to Tier IV.
              </p>
            </div>
            <div className="text-left md:text-right shrink-0 tabular-nums font-mono">
              <span className="text-[10px] text-[#71717A] uppercase block">Resonance</span>
              <div className="text-base font-bold text-[#FAFAFA]">
                {legacyRelics.filter(r => r.unlocked).length === 5
                  ? '100% Complete'
                  : `${Math.round((legacyRelics.filter(r => r.unlocked).length / 5) * 100)}%`}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {legacyRelics.map(relic => (
              <div
                key={relic.id}
                className={`p-5 rounded-[2px] border space-y-3 ${
                  relic.unlocked
                    ? 'bg-[#121216] border-[#DC2626]/50'
                    : 'bg-[#08080A] border-[#24242C] opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-[2px] flex items-center justify-center border shrink-0 ${
                        relic.unlocked
                          ? 'border-[#DC2626] bg-[#0B0B0E] text-[#DC2626]'
                          : 'border-[#24242C] bg-[#0B0B0E] text-[#71717A]'
                      }`}
                    >
                      <Gem className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-display text-sm text-[#FAFAFA]">{relic.name}</h4>
                      <div className="text-[11px] font-mono text-[#71717A]">
                        Branch: {relic.branchTarget}
                      </div>
                    </div>
                  </div>

                  {relic.unlocked ? (
                    <span className="text-[10px] font-mono text-[#DC2626] uppercase font-semibold flex items-center gap-1 shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Unlocked
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono text-[#71717A] uppercase flex items-center gap-1 shrink-0">
                      <Lock className="w-3.5 h-3.5" /> Locked
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#A1A1AA] leading-relaxed">{relic.description}</p>

                <div className="p-3 bg-[#0B0B0E] rounded-[2px] border border-[#24242C] text-xs italic text-[#A1A1AA] leading-relaxed">
                  "{relic.unlocked ? relic.lore : 'Reach Tier IV in the corresponding Legacy Tree branch to claim.'}"
                </div>

                {relic.unlocked && relic.unlockedAt && (
                  <div className="text-[10px] font-mono text-[#71717A] border-t border-[#24242C] pt-2 flex justify-between tabular-nums">
                    <span>Unlocked</span>
                    <span className="text-[#FAFAFA]">{relic.unlockedAt}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {activeSection === 'supplies' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em]">
              Field Supplies
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {inventory
                .filter(i => i.type === 'potion' || i.type === 'energy')
                .map((item) => {
                  const ItemIcon = getIcon(item.icon);
                  return (
                    <div
                      key={item.id}
                      className={`bg-[#121216] border border-[#24242C] rounded-[2px] p-4 flex flex-col justify-between ${
                        item.quantity > 0 ? 'opacity-100' : 'opacity-45'
                      }`}
                    >
                      <div className="flex gap-3.5">
                        <div className="p-2.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] shrink-0 flex items-center justify-center h-fit">
                          <ItemIcon className="w-4.5 h-4.5 text-[#DC2626]" />
                        </div>
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-xs font-semibold text-[#FAFAFA] uppercase font-mono tracking-wider">
                              {item.name}
                            </h4>
                            <span className="text-[10px] font-mono text-[#71717A] uppercase">
                              · {item.rarity}
                            </span>
                          </div>
                          <p className="text-xs text-[#A1A1AA] leading-relaxed">{item.description}</p>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-[#24242C] flex justify-between items-center tabular-nums">
                        <span className="text-[11px] font-mono text-[#71717A]">
                          Qty: <span className="text-[#FAFAFA] font-semibold">{item.quantity}</span>
                        </span>

                        {item.quantity > 0 && (
                          <button
                            type="button"
                            onClick={() => onConsumeItem(item.id)}
                            className="min-h-[36px] px-3 py-1.5 rounded-[2px] text-[11px] font-mono font-semibold uppercase tracking-wider cursor-pointer bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] transition-colors"
                          >
                            Use Supply
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em]">
              Earned Titles
            </h3>
            <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-4 space-y-3">
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                Select an unlocked designation to display on your system profile.
              </p>

              <div className="divide-y divide-[#24242C] border border-[#24242C] bg-[#0B0B0E] rounded-[2px] max-h-80 overflow-y-auto">
                {character.titles.map((title) => {
                  const isActive = character.activeTitle === title;
                  return (
                    <button
                      type="button"
                      key={title}
                      onClick={() => {
                        onEquipTitle(title);
                        playSound('click', soundEnabled);
                      }}
                      className={`w-full min-h-[44px] text-left px-3.5 py-2.5 flex items-center justify-between transition-colors cursor-pointer ${
                        isActive ? 'bg-[#19191F] text-[#FAFAFA]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Trophy className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#DC2626]' : 'text-[#71717A]'}`} />
                        <span className="text-xs font-medium truncate">{title}</span>
                      </div>
                      {isActive && (
                        <span className="text-[10px] font-mono font-semibold uppercase text-[#DC2626] flex items-center gap-1 shrink-0 ml-2">
                          <Check className="w-3 h-3" /> Active
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
