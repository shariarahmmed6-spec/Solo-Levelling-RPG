import React, { useState, useEffect } from 'react';
import {
  Shield,
  Crown,
  Users,
  Search,
  Plus,
  KeyRound,
  Zap,
  Settings,
  ShieldAlert,
  RefreshCw,
  AlertCircle,
  ChevronRight,
  Target
} from 'lucide-react';
import {
  Guild,
  GuildMember,
  GuildMission,
  GuildRole,
  UserGuildIndex
} from '../../types/guild';
import {
  getUserGuildIndex,
  getGuildById,
  getGuildMembers,
  getActiveGuildMission,
  getPublicGuilds
} from '../../services/guildService';
import { signInWithGoogle, formatGoogleAuthError, auth } from '../../services/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { AppState } from '../../types';
import { GuildEmblemIcon } from './GuildEmblemIcon';
import { CreateGuildModal } from './CreateGuildModal';
import { DiscoverGuildsModal } from './DiscoverGuildsModal';
import { InviteRedeemModal } from './InviteRedeemModal';
import { ManageGuildModal } from './ManageGuildModal';
import { WeeklyMissionDetailModal } from './WeeklyMissionDetailModal';
import { GuildSafetyModal } from './GuildSafetyModal';
import { ProfileAvatar } from '../ProfileAvatar';
import { playSound } from '../../utils/sound';
import { updateAchievements } from '../../utils/state';

interface GuildHubViewProps {
  fullState: AppState;
  onUpdateState: React.Dispatch<React.SetStateAction<AppState>>;
  soundEnabled: boolean;
}

export const GuildHubView: React.FC<GuildHubViewProps> = ({
  fullState,
  onUpdateState,
  soundEnabled
}) => {
  const [currentUser, setCurrentUser] = useState(() => auth.currentUser);

  const [userGuildIndex, setUserGuildIndex] = useState<UserGuildIndex | null>(null);
  const [currentGuild, setCurrentGuild] = useState<Guild | null>(null);
  const [guildMembers, setGuildMembers] = useState<GuildMember[]>([]);
  const [activeMission, setActiveMission] = useState<GuildMission | null>(null);
  const [featuredGuilds, setFeaturedGuilds] = useState<Guild[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isDiscoverOpen, setIsDiscoverOpen] = useState(false);
  const [isInviteRedeemOpen, setIsInviteRedeemOpen] = useState(false);
  const [isManageOpen, setIsManageOpen] = useState(false);
  const [isMissionDetailOpen, setIsMissionDetailOpen] = useState(false);
  const [isSafetyOpen, setIsSafetyOpen] = useState(false);

  const loadGuildData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage(null);

      const user = auth.currentUser;
      setCurrentUser(user);

      if (!user) {
        try {
          const featured = await getPublicGuilds('');
          setFeaturedGuilds(featured.slice(0, 6));
        } catch (guestErr) {
          console.warn('[GuildHub] Guest featured factions notice:', guestErr);
          setFeaturedGuilds([]);
        }
        setIsLoading(false);
        return;
      }

      const index = await getUserGuildIndex(user.uid);
      setUserGuildIndex(index);

      if (index && index.guildId) {
        const [g, mems, mission] = await Promise.all([
          getGuildById(index.guildId),
          getGuildMembers(index.guildId),
          getActiveGuildMission(index.guildId)
        ]);
        setCurrentGuild(g);
        setGuildMembers(mems);
        setActiveMission(mission);
        onUpdateState((prev) => {
          const alreadyTracked =
            (prev.guildParticipationCount || 0) >= 1 &&
            (prev.achievements || []).some((a) => a.id === 'guild_ally' && a.unlocked);
          if (alreadyTracked) return prev;
          const nextWithGuild: AppState = {
            ...prev,
            guildParticipationCount: Math.max(prev.guildParticipationCount || 0, 1)
          };
          return updateAchievements(
            nextWithGuild,
            g?.name ? `Joined Guild: ${g.name}` : 'Joined a Guild'
          ).newState;
        });
      } else {
        try {
          const featured = await getPublicGuilds('');
          setFeaturedGuilds(featured.slice(0, 6));
        } catch (featErr) {
          console.warn('[GuildHub] Public factions notice:', featErr);
          setFeaturedGuilds([]);
        }
      }
    } catch (err: any) {
      console.error('[GuildHub] Load error:', err);
      setErrorMessage('Could not synchronize guild records with Cloud Firestore.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadGuildData();

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      loadGuildData();
    });

    return () => unsubscribe();
  }, []);

  const handleGoogleSignIn = async () => {
    try {
      setIsAuthenticating(true);
      playSound('click', soundEnabled);
      const user = await signInWithGoogle();
      setCurrentUser(user);
      await loadGuildData();
    } catch (err: any) {
      const authError = formatGoogleAuthError(err);
      setErrorMessage(authError.message);
      if (authError.kind !== 'cancelled') {
        console.error('[GuildHub] Auth error:', err);
        playSound('failure', soundEnabled);
      }
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleRewardClaimed = (coinsAwarded: number, xpAwarded: number) => {
    onUpdateState((prev) => {
      if (!prev.character) return prev;
      const baseLifetime = Math.max(
        prev.character.lifetimeCoinsEarned || 0,
        prev.character.coins || 0
      );
      const nextWithReward: AppState = {
        ...prev,
        character: {
          ...prev.character,
          coins: prev.character.coins + coinsAwarded,
          lifetimeCoinsEarned: baseLifetime + Math.max(0, coinsAwarded),
          xp: prev.character.xp + xpAwarded
        }
      };
      return updateAchievements(nextWithReward, 'Claimed Guild Mission Reward').newState;
    });
  };

  const userRole: GuildRole =
    (guildMembers.find((m) => m.userId === currentUser?.uid)?.role as GuildRole) ||
    (userGuildIndex?.role as GuildRole) ||
    'member';

  const isOwner = userRole === 'owner';
  const isOfficerOrOwner = isOwner || userRole === 'officer';

  if (!fullState.character) {
    return null;
  }

  return (
    <div className="space-y-6 pb-12 select-none animate-fadeIn">
      {/* Header */}
      <div className="border-b border-[#24242C] pb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-mono text-[#71717A] uppercase tracking-wider">
            <span className="text-[#DC2626] font-bold">Faction Operations</span>
            <span aria-hidden="true">·</span>
            <span>Sector 04</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-[#FAFAFA] uppercase mt-1 flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[#DC2626]" />
            <span>Guilds & Collective Missions</span>
          </h2>
          <p className="text-xs text-[#A1A1AA] mt-1 max-w-2xl">
            Coordinate with verified members. Pool daily discipline, complete weekly cooperative objectives, and claim shared rewards.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              if (!currentUser) {
                handleGoogleSignIn();
                return;
              }
              setIsCreateOpen(true);
              playSound('click', soundEnabled);
            }}
            className="px-4 py-2.5 min-h-[44px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Create Guild</span>
          </button>

          <button
            type="button"
            onClick={loadGuildData}
            disabled={isLoading}
            className="px-3.5 py-2.5 min-h-[44px] rounded-[2px] bg-[#121216] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#DC2626]' : ''}`} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* Unauthenticated Alert */}
      {!currentUser && (
        <div className="p-5 rounded-[2px] bg-[#121216] border border-[#DC2626] flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center md:text-left">
            <div className="text-xs font-mono font-bold text-[#DC2626] uppercase tracking-wider">
              Google Identity Required
            </div>
            <p className="text-xs text-[#A1A1AA] max-w-lg leading-relaxed">
              Guilds persist via Cloud Firestore. Sign in with Google to discover public guilds, redeem private invitations, or establish your own guild.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isAuthenticating}
            className="px-5 py-2.5 min-h-[44px] rounded-[2px] bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#060608] text-xs font-mono font-bold uppercase tracking-wider flex items-center gap-2.5 transition-colors cursor-pointer shrink-0 disabled:opacity-50 whitespace-nowrap"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>{isAuthenticating ? 'Connecting...' : 'Sign in with Google'}</span>
          </button>
        </div>
      )}

      {/* Error message banner */}
      {errorMessage && (
        <div className="p-3.5 rounded-[2px] bg-[#121216] border border-[#DC2626] text-[#EF4444] text-xs font-mono flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* CASE A: USER BELONGS TO A GUILD */}
      {currentGuild && (
        <div className="space-y-6">
          {/* Guild Master Banner */}
          <div className="p-6 rounded-[2px] bg-[#121216] border border-[#24242C]">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <GuildEmblemIcon
                  emblem={currentGuild.emblem}
                  color={currentGuild.color}
                  size="xl"
                  className="shrink-0"
                />

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-xl font-bold tracking-tight text-[#FAFAFA]">
                      {currentGuild.name}
                    </h1>
                    <span className="text-xs font-mono font-bold text-[#DC2626] uppercase">
                      {currentGuild.code}
                    </span>
                    <span className="text-xs font-mono text-[#71717A]" aria-hidden="true">·</span>
                    <span className="text-xs font-mono text-[#A1A1AA] tabular-nums uppercase">
                      Faction Level {currentGuild.level || 1}
                    </span>
                  </div>

                  <p className="text-xs text-[#A1A1AA] max-w-xl leading-relaxed">
                    {currentGuild.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono tabular-nums text-[#71717A] pt-1">
                    <span className="flex items-center gap-1.5 text-[#FAFAFA]">
                      <Users className="w-3.5 h-3.5 text-[#DC2626]" />
                      <strong>
                        {currentGuild.memberCount} / {currentGuild.maxMembers}
                      </strong>{' '}
                      <span className="text-[#A1A1AA]">Members</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="flex items-center gap-1 text-[#A1A1AA]">
                      <Crown className="w-3.5 h-3.5 text-[#DC2626]" />
                      <span>Leader: {currentGuild.ownerName}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#A1A1AA] uppercase">
                      {currentGuild.visibility} · {currentGuild.joinPolicy === 'open' ? 'Open Entry' : 'Approval Required'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 self-stretch md:self-auto justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreateOpen(true);
                    playSound('click', soundEnabled);
                  }}
                  className="px-3.5 py-2.5 min-h-[40px] rounded-[2px] bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 text-[#DC2626]" />
                  <span>Found New Guild</span>
                </button>

                {isOfficerOrOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsManageOpen(true);
                      playSound('click', soundEnabled);
                    }}
                    className="px-3.5 py-2.5 min-h-[40px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Manage Guild</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsSafetyOpen(true);
                    playSound('click', soundEnabled);
                  }}
                  className="px-3.5 py-2.5 min-h-[40px] rounded-[2px] bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-[#DC2626]" />
                  <span>Safety & Leave</span>
                </button>
              </div>
            </div>
          </div>

          {/* Active Weekly Mission Banner */}
          {activeMission && (
            <div className="p-5 rounded-[2px] bg-[#121216] border border-[#24242C] space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-[#24242C] pb-3.5">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#DC2626]">
                    <Target className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 text-[11px] font-mono">
                      <span className="text-[#DC2626] uppercase font-bold">
                        Active Weekly Mission
                      </span>
                      <span className="text-[#71717A]" aria-hidden="true">·</span>
                      <span className="text-[#71717A] tabular-nums">{activeMission.weekId}</span>
                    </div>
                    <h3 className="text-sm font-bold text-[#FAFAFA] mt-0.5">
                      {activeMission.title}
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsMissionDetailOpen(true);
                    playSound('click', soundEnabled);
                  }}
                  className="px-4 py-2.5 min-h-[40px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Contribute & Inspect</span>
                </button>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs font-mono tabular-nums">
                  <span className="text-[#A1A1AA]">
                    Target: {activeMission.currentProgress} / {activeMission.target} {activeMission.unit}
                  </span>
                  <span className="text-[#FAFAFA] font-bold">
                    {Math.min(100, Math.round((activeMission.currentProgress / activeMission.target) * 100))}%
                  </span>
                </div>
                <div className="w-full h-2 bg-[#08080A] rounded-[1px] overflow-hidden border border-[#24242C]">
                  <div
                    className="h-full bg-[#DC2626] transition-all duration-300"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((activeMission.currentProgress / activeMission.target) * 100)
                      )}%`
                    }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-[#71717A] pt-1 tabular-nums">
                <span>{activeMission.description}</span>
                <div className="flex items-center gap-3 text-[#FAFAFA] font-semibold">
                  <span>+{activeMission.rewardPersonalCoins} Coins</span>
                  <span className="text-[#71717A]" aria-hidden="true">·</span>
                  <span className="text-[#DC2626]">+{activeMission.rewardGuildXp} Guild XP</span>
                </div>
              </div>
            </div>
          )}

          {/* Member Roster */}
          <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#24242C] pb-3">
              <div className="flex items-center gap-2.5">
                <Users className="w-4 h-4 text-[#DC2626]" />
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#FAFAFA] tabular-nums">
                  Member Roster ({guildMembers.length})
                </h3>
              </div>
              <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
                Capacity: {guildMembers.length} / {currentGuild.maxMembers}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {guildMembers.map((m) => {
                const isTargetSelf = m.userId === currentUser?.uid;

                return (
                  <div
                    key={m.userId}
                    className={`p-3 rounded-[2px] bg-[#0B0B0E] border flex items-center gap-3 ${
                      isTargetSelf ? 'border-[#DC2626]' : 'border-[#24242C]'
                    }`}
                  >
                    <ProfileAvatar
                      avatar={isTargetSelf ? fullState.character?.avatar || m.avatar : m.avatar}
                      name={m.displayName}
                      equippedFrame={
                        isTargetSelf
                          ? fullState.character?.equippedFrame || m.equippedFrame || 'frame_default'
                          : m.equippedFrame || 'frame_default'
                      }
                      size="xs"
                    />

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-bold text-[#FAFAFA] truncate">
                          {m.displayName}
                        </h4>
                        <span
                          className={`text-[10px] font-mono uppercase font-bold shrink-0 ${
                            m.role === 'owner'
                              ? 'text-[#DC2626]'
                              : m.role === 'officer'
                              ? 'text-[#FAFAFA]'
                              : 'text-[#71717A]'
                          }`}
                        >
                          {m.role}
                        </span>
                      </div>

                      <p className="text-[11px] font-mono tabular-nums text-[#A1A1AA]">
                        {m.rank} · LVL {m.level}
                      </p>

                      <div className="text-[10px] font-mono tabular-nums text-[#71717A] pt-0.5">
                        {m.totalContributions || 0} Contributions
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* CASE B: USER IS NOT IN A GUILD */}
      {!currentGuild && (
        <div className="space-y-6">
          {/* Primary Operations Container */}
          <div className="p-6 sm:p-8 rounded-[2px] bg-[#121216] border border-[#24242C] text-left">
            <div className="max-w-3xl space-y-4">
              <div className="text-[11px] font-mono text-[#DC2626] uppercase tracking-wider font-bold">
                Cooperative Network Ready
              </div>

              <h1 className="text-xl md:text-2xl font-display font-bold uppercase tracking-tight text-[#FAFAFA]">
                Coordinate Execution. Complete Weekly Operations.
              </h1>

              <p className="text-xs text-[#A1A1AA] leading-relaxed max-w-2xl">
                Establish your own guild or join an existing group. Combine verified study hours, training logs, and daily completions toward weekly cooperative objectives.
              </p>

              {/* Primary Dual Actions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="p-5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] hover:border-[#383844] transition-colors flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-[2px] bg-[#121216] border border-[#24242C] flex items-center justify-center text-[#FAFAFA]">
                      <Search className="w-5 h-5" />
                    </div>
                    <h3 className="text-sm font-mono font-bold uppercase tracking-wider text-[#FAFAFA]">
                      Discover Guilds
                    </h3>
                    <p className="text-xs text-[#A1A1AA] leading-relaxed">
                      Browse public guilds, filter by open admission or officer approval, inspect weekly mission targets, and apply.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) {
                        handleGoogleSignIn();
                        return;
                      }
                      setIsDiscoverOpen(true);
                      playSound('click', soundEnabled);
                    }}
                    className="w-full py-2.5 min-h-[44px] rounded-[2px] bg-[#121216] hover:bg-[#19191F] border border-[#383844] hover:border-[#FAFAFA] text-[#FAFAFA] font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Search className="w-4 h-4" />
                    <span>Discover Guilds</span>
                  </button>
                </div>

                <div className="p-5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] hover:border-[#DC2626] transition-colors flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-[2px] bg-[#121216] border border-[#DC2626] flex items-center justify-center text-[#DC2626]">
                      <Plus className="w-5 h-5" />
                    </div>
                    <h3 className="text-sm font-mono font-bold uppercase tracking-wider text-[#FAFAFA]">
                      Create a Guild
                    </h3>
                    <p className="text-xs text-[#A1A1AA] leading-relaxed">
                      Found and lead your own guild. Configure emblem, focus category, privacy rules, and inaugural weekly target.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) {
                        handleGoogleSignIn();
                        return;
                      }
                      setIsCreateOpen(true);
                      playSound('click', soundEnabled);
                    }}
                    className="w-full py-2.5 min-h-[44px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create a Guild</span>
                  </button>
                </div>
              </div>

              {/* Private Invitation Token */}
              <div className="flex flex-col sm:flex-row items-center justify-between p-3.5 rounded-[2px] bg-[#08080A] border border-[#24242C] text-xs font-mono gap-2 text-center sm:text-left">
                <div className="flex items-center gap-2 text-[#A1A1AA]">
                  <KeyRound className="w-4 h-4 text-[#DC2626] shrink-0" />
                  <span>Have a private invitation token?</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!currentUser) {
                      handleGoogleSignIn();
                      return;
                    }
                    setIsInviteRedeemOpen(true);
                    playSound('click', soundEnabled);
                  }}
                  className="text-[#DC2626] hover:text-[#FAFAFA] font-bold uppercase tracking-wider cursor-pointer shrink-0 transition-colors"
                >
                  Redeem Invite Token
                </button>
              </div>
            </div>
          </div>

          {/* Featured Public Guilds */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#DC2626]" />
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#FAFAFA]">
                  Public Guild Directory
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!currentUser) {
                    handleGoogleSignIn();
                    return;
                  }
                  setIsDiscoverOpen(true);
                }}
                className="text-xs font-mono text-[#DC2626] hover:text-[#FAFAFA] flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>View All</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {featuredGuilds.length === 0 ? (
              <div className="py-12 text-center space-y-2 border border-dashed border-[#24242C] rounded-[2px] bg-[#121216]">
                <Shield className="w-8 h-8 mx-auto text-[#71717A]" />
                <h4 className="text-xs font-mono font-bold text-[#FAFAFA] uppercase">
                  No Public Guilds Indexed
                </h4>
                <p className="text-xs text-[#A1A1AA] max-w-sm mx-auto">
                  Establish the first public guild in the directory.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {featuredGuilds.map((g) => (
                  <div
                    key={g.id}
                    className="p-4 rounded-[2px] bg-[#121216] border border-[#24242C] hover:border-[#383844] transition-colors flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <GuildEmblemIcon emblem={g.emblem} color={g.color} size="md" />
                        <span className="text-[11px] font-mono text-[#DC2626] font-bold uppercase">
                          {g.code}
                        </span>
                      </div>

                      <div>
                        <h4 className="text-sm font-bold text-[#FAFAFA]">
                          {g.name}
                        </h4>
                        <p className="text-xs text-[#A1A1AA] line-clamp-2 mt-1 leading-relaxed">
                          {g.description}
                        </p>
                      </div>
                    </div>

                    <div className="border-t border-[#24242C] pt-3 flex items-center justify-between text-[11px] font-mono tabular-nums">
                      <span className="text-[#71717A]">
                        {g.memberCount}/{g.maxMembers} Members
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (!currentUser) {
                            handleGoogleSignIn();
                            return;
                          }
                          setIsDiscoverOpen(true);
                        }}
                        className="text-[#DC2626] hover:text-[#FAFAFA] font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <span>Inspect</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL WORKFLOWS */}
      {currentUser && (
        <>
          <CreateGuildModal
            isOpen={isCreateOpen}
            onClose={() => setIsCreateOpen(false)}
            user={currentUser}
            character={fullState.character}
            currentGuildName={currentGuild?.name}
            isCurrentGuildOwner={isOwner}
            onGuildCreated={(g) => {
              setCurrentGuild(g);
              loadGuildData();
            }}
            soundEnabled={soundEnabled}
          />

          <DiscoverGuildsModal
            isOpen={isDiscoverOpen}
            onClose={() => setIsDiscoverOpen(false)}
            user={currentUser}
            character={fullState.character}
            onJoinedGuild={(g) => {
              setCurrentGuild(g);
              loadGuildData();
            }}
            soundEnabled={soundEnabled}
          />

          <InviteRedeemModal
            isOpen={isInviteRedeemOpen}
            onClose={() => setIsInviteRedeemOpen(false)}
            user={currentUser}
            character={fullState.character}
            onJoinedGuild={(g) => {
              setCurrentGuild(g);
              loadGuildData();
            }}
            soundEnabled={soundEnabled}
          />

          {currentGuild && (
            <ManageGuildModal
              isOpen={isManageOpen}
              onClose={() => setIsManageOpen(false)}
              guild={currentGuild}
              activeMission={activeMission}
              currentUserId={currentUser.uid}
              currentUserRole={userRole}
              currentUserEquippedFrame={fullState.character?.equippedFrame}
              onGuildUpdated={(updated) => setCurrentGuild(updated)}
              onMissionUpdated={(m) => setActiveMission(m)}
              onGuildDisbanded={() => {
                setCurrentGuild(null);
                setUserGuildIndex(null);
                setActiveMission(null);
                loadGuildData();
              }}
              soundEnabled={soundEnabled}
            />
          )}

          {currentGuild && activeMission && (
            <WeeklyMissionDetailModal
              isOpen={isMissionDetailOpen}
              onClose={() => setIsMissionDetailOpen(false)}
              guild={currentGuild}
              mission={activeMission}
              user={currentUser}
              character={fullState.character}
              fullState={fullState}
              onRewardClaimed={handleRewardClaimed}
              onMissionUpdated={(m) => setActiveMission(m)}
              soundEnabled={soundEnabled}
            />
          )}

          {currentGuild && (
            <GuildSafetyModal
              isOpen={isSafetyOpen}
              onClose={() => setIsSafetyOpen(false)}
              guild={currentGuild}
              currentUserId={currentUser.uid}
              isOwner={isOwner}
              members={guildMembers}
              onLeftGuild={() => {
                setCurrentGuild(null);
                setUserGuildIndex(null);
                loadGuildData();
              }}
              soundEnabled={soundEnabled}
            />
          )}
        </>
      )}
    </div>
  );
};
