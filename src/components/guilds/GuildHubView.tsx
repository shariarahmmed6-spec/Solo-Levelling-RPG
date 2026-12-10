import React, { useState, useEffect, useCallback } from 'react';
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
  Target,
  Trophy,
  Clock,
  Activity,
  Archive,
  Bell,
  Coins,
  CheckCircle2,
  Award,
  Lock
} from 'lucide-react';
import {
  Guild,
  GuildMember,
  GuildMission,
  GuildJoinRequest,
  GuildActivityEvent,
  GuildVaultLedgerEntry,
  GuildRole,
  UserGuildIndex
} from '../../types/guild';
import {
  getUserGuildIndex,
  getGuildById,
  getGuildMembers,
  getActiveGuildMission,
  getPublicGuilds,
  getGuildVaultLedger,
  checkRewardClaimed,
  claimMissionReward,
  updateMemberPresence,
  subscribeToGuild,
  subscribeToGuildMembers,
  subscribeToActiveGuildMission,
  subscribeToGuildActivity,
  subscribeToGuildJoinRequests,
  getCurrentWeekId
} from '../../services/guildService';
import {
  GUILD_TIERS,
  GUILD_CREATION_PERKS,
  MIN_GUILD_CREATE_LEVEL,
  SAMPLE_GUILD_PREVIEW,
  getGuildTierInfo,
  resolveGuildEmblemConfig,
  getRoleDisplayLabel,
  getMemberPresenceStatus,
  formatRelativeTime,
  formatTimeRemaining,
  rankGuildLeaderboard
} from '../../data/guildSystemData';
import { signInWithGoogle, formatGoogleAuthError, auth } from '../../services/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { AppState } from '../../types';
import { CinematicEventPayload } from '../CinematicTakeover';
import { GuildEmblemIcon } from './GuildEmblemIcon';
import { GuildEmblemSvg, GuildTierBanner } from './GuildEmblemSvg';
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
  onTriggerCinematic?: (payload: CinematicEventPayload) => void;
}

type GuildHallTab = 'overview' | 'roster' | 'leaderboards' | 'activity' | 'vault';
type LeaderboardSubTab = 'week' | 'allTime' | 'contributors';

export const GuildHubView: React.FC<GuildHubViewProps> = ({
  fullState,
  onUpdateState,
  soundEnabled,
  onTriggerCinematic
}) => {
  const [currentUser, setCurrentUser] = useState(() => auth.currentUser);

  const [userGuildIndex, setUserGuildIndex] = useState<UserGuildIndex | null>(null);
  const [currentGuild, setCurrentGuild] = useState<Guild | null>(null);
  const [guildMembers, setGuildMembers] = useState<GuildMember[]>([]);
  const [activeMission, setActiveMission] = useState<GuildMission | null>(null);
  const [activityFeed, setActivityFeed] = useState<GuildActivityEvent[]>([]);
  const [pendingRequests, setPendingRequests] = useState<GuildJoinRequest[]>([]);
  const [vaultLedger, setVaultLedger] = useState<GuildVaultLedgerEntry[]>([]);
  const [featuredGuilds, setFeaturedGuilds] = useState<Guild[]>([]);
  const [isMissionClaimed, setIsMissionClaimed] = useState(false);

  const [hallTab, setHallTab] = useState<GuildHallTab>('overview');
  const [leaderboardTab, setLeaderboardTab] = useState<LeaderboardSubTab>('week');

  const [isLoading, setIsLoading] = useState(true);
  const [isVaultLoading, setIsVaultLoading] = useState(false);
  const [isQuickClaiming, setIsQuickClaiming] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isDiscoverOpen, setIsDiscoverOpen] = useState(false);
  const [isInviteRedeemOpen, setIsInviteRedeemOpen] = useState(false);
  const [isManageOpen, setIsManageOpen] = useState(false);
  const [isMissionDetailOpen, setIsMissionDetailOpen] = useState(false);
  const [isSafetyOpen, setIsSafetyOpen] = useState(false);

  const loadGuildData = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage(null);

      const user = auth.currentUser;
      setCurrentUser(user);

      if (!user) {
        setCurrentGuild(null);
        setUserGuildIndex(null);
        setGuildMembers([]);
        setActiveMission(null);
        setActivityFeed([]);
        setPendingRequests([]);
        try {
          const featured = await getPublicGuilds('');
          setFeaturedGuilds(featured.slice(0, 6));
        } catch (guestErr) {
          console.warn('[GuildHub] Guest featured guilds notice:', guestErr);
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
        if (mission) {
          checkRewardClaimed(index.guildId, mission.id, user.uid)
            .then(setIsMissionClaimed)
            .catch(() => setIsMissionClaimed(false));
        }
        // Lightweight presence update
        updateMemberPresence(index.guildId, user.uid).catch(() => {});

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
        setCurrentGuild(null);
        setGuildMembers([]);
        setActiveMission(null);
        setActivityFeed([]);
        setPendingRequests([]);
        try {
          const featured = await getPublicGuilds('');
          setFeaturedGuilds(featured.slice(0, 6));
        } catch (featErr) {
          console.warn('[GuildHub] Public guilds notice:', featErr);
          setFeaturedGuilds([]);
        }
      }
    } catch (err: any) {
      console.error('[GuildHub] Load error:', err);
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      setErrorMessage(
        offline
          ? 'You appear to be offline. Reconnect to sync live guild data.'
          : 'Could not synchronize guild records with Cloud Firestore.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [onUpdateState]);

  useEffect(() => {
    loadGuildData();

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      loadGuildData();
    });

    return () => unsubscribe();
  }, [loadGuildData]);

  const activeGuildId = currentGuild?.id || null;
  const activeMissionId = activeMission?.id || currentGuild?.activeMissionId || null;

  const userRole: GuildRole =
    (guildMembers.find((m) => m.userId === currentUser?.uid)?.role as GuildRole) ||
    (userGuildIndex?.role as GuildRole) ||
    'member';
  const isOwner = userRole === 'owner';
  const isOfficerOrOwner = isOwner || userRole === 'officer';

  // Real-time listeners for active guild, members, active mission, activity feed, and officer join requests
  useEffect(() => {
    if (!currentUser || !activeGuildId) return;

    const unsubs: (() => void)[] = [];
    unsubs.push(
      subscribeToGuild(activeGuildId, (g) => {
        if (g) setCurrentGuild(g);
      })
    );
    unsubs.push(subscribeToGuildMembers(activeGuildId, setGuildMembers));
    unsubs.push(subscribeToGuildActivity(activeGuildId, setActivityFeed));

    if (activeMissionId) {
      unsubs.push(
        subscribeToActiveGuildMission(activeGuildId, activeMissionId, (m) => {
          if (m) setActiveMission(m);
        })
      );
    }

    if (isOfficerOrOwner) {
      unsubs.push(subscribeToGuildJoinRequests(activeGuildId, setPendingRequests));
    } else {
      setPendingRequests([]);
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [currentUser, activeGuildId, activeMissionId, isOfficerOrOwner]);

  // Load transparent Guild Vault & Reward Ledger on demand
  useEffect(() => {
    if (!currentUser || !activeGuildId) return;
    if (hallTab !== 'vault') return;

    let cancelled = false;
    setIsVaultLoading(true);
    getGuildVaultLedger(activeGuildId, currentUser.uid)
      .then((entries) => {
        if (!cancelled) setVaultLedger(entries);
      })
      .catch((err) => {
        console.warn('[GuildHub] Vault load failed:', err);
      })
      .finally(() => {
        if (!cancelled) setIsVaultLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [hallTab, activeGuildId, currentUser]);

  // Also load public guilds when Leaderboards tab is opened inside a guild (for cross-guild ranking)
  useEffect(() => {
    if (hallTab === 'leaderboards' && featuredGuilds.length === 0) {
      getPublicGuilds('')
        .then(setFeaturedGuilds)
        .catch(() => {});
    }
  }, [hallTab, featuredGuilds.length]);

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
    setIsMissionClaimed(true);
    setStatusNotice(`Claimed +${coinsAwarded} Coins and +${xpAwarded} Personal XP.`);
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

  const handleQuickClaim = async () => {
    if (!currentUser || !currentGuild || !activeMission || isMissionClaimed) return;
    try {
      setIsQuickClaiming(true);
      setErrorMessage(null);
      playSound('click', soundEnabled);
      const res = await claimMissionReward(currentGuild.id, activeMission.id, currentUser.uid);
      playSound('achievement', soundEnabled);
      handleRewardClaimed(res.coinsAwarded, res.xpAwarded);
    } catch (err: any) {
      setErrorMessage(err.message || 'Could not claim weekly operation reward.');
      playSound('failure', soundEnabled);
    } finally {
      setIsQuickClaiming(false);
    }
  };

  const triggerJoinedCinematic = (g: Guild, role: GuildRole) => {
    onTriggerCinematic?.({
      kind: 'guildJoined',
      eventId: `guild_joined_${g.id}_${currentUser?.uid || 'u'}`,
      guildName: g.name,
      guildTag: g.code,
      roleLabel: getRoleDisplayLabel(role)
    });
  };

  if (!fullState.character) {
    return null;
  }

  const charLevel = fullState.character.level || 1;
  const meetsCreateLevel = charLevel >= MIN_GUILD_CREATE_LEVEL;
  const currentWeekId = getCurrentWeekId();

  // Compute Guild Hall derived data
  const guildTier = currentGuild ? getGuildTierInfo(currentGuild.xp || 0) : null;
  const guildEmblemCfg = currentGuild ? resolveGuildEmblemConfig(currentGuild) : null;
  const missionPercent = activeMission
    ? Math.min(100, Math.round((activeMission.currentProgress / Math.max(1, activeMission.target)) * 100))
    : 0;
  const isMissionCompleted = Boolean(
    activeMission && (activeMission.status === 'completed' || activeMission.currentProgress >= activeMission.target)
  );

  // Leaderboards data (tie-safe standard competition ranking)
  const weeklyMemberBoard = rankGuildLeaderboard<GuildMember>(
    guildMembers as GuildMember[],
    (m) => (m.weeklyWeekId === currentWeekId ? m.weeklyContributions || 0 : 0),
    (m) => m.displayName
  );
  const allTimeMemberBoard = rankGuildLeaderboard<GuildMember>(
    guildMembers as GuildMember[],
    (m) => m.totalContributions || 0,
    (m) => m.displayName
  );
  const guildDirectoryPool: Guild[] = currentGuild
    ? [
        currentGuild as Guild,
        ...(featuredGuilds as Guild[]).filter((g) => g.id !== (currentGuild as Guild).id)
      ]
    : (featuredGuilds as Guild[]);
  const guildRankBoard = rankGuildLeaderboard<Guild>(
    guildDirectoryPool,
    (g) => g.xp || 0,
    (g) => g.name
  );

  const memberRankByUid = new Map<string, number>();
  allTimeMemberBoard.forEach((entry) => memberRankByUid.set(entry.item.userId, entry.rank));

  return (
    <div className="space-y-6 pb-12 select-none animate-fadeIn">
      {/* Page Header */}
      <div className="border-b border-[#24242C] pb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-mono text-[#71717A] uppercase tracking-wider">
            <span className="text-[#DC2626] font-bold">Cooperative Network</span>
            <span aria-hidden="true">·</span>
            <span>Sector 04</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-[#FAFAFA] uppercase mt-1 flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[#DC2626]" />
            <span>Guilds & Collective Missions</span>
          </h2>
          <p className="text-xs text-[#A1A1AA] mt-1 max-w-2xl">
            Unite verified ARISE members, advance through Guild Tiers, and clear weekly collective operations for shared coin and XP payouts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {!currentGuild && (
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
          )}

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

      {/* Unauthenticated Banner */}
      {!currentUser && (
        <div className="p-5 rounded-[2px] bg-[#121216] border border-[#DC2626] flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center md:text-left">
            <div className="text-xs font-mono font-bold text-[#DC2626] uppercase tracking-wider">
              Google Account Required for Multi-User Guilds
            </div>
            <p className="text-xs text-[#A1A1AA] max-w-lg leading-relaxed">
              Guilds sync in real time across members via Cloud Firestore. Sign in with Google to join a guild, redeem a private invite token, or found your own.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isAuthenticating}
            className="px-5 py-2.5 min-h-[44px] rounded-[2px] bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#060608] text-xs font-mono font-bold uppercase tracking-wider flex items-center gap-2.5 transition-colors cursor-pointer shrink-0 disabled:opacity-50 whitespace-nowrap"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
            <span>{isAuthenticating ? 'Connecting...' : 'Sign in with Google'}</span>
          </button>
        </div>
      )}

      {/* Feedback & Error Notices */}
      {statusNotice && (
        <div className="p-3.5 rounded-[2px] bg-[#121216] border border-[#383844] text-[#FAFAFA] text-xs font-mono flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#DC2626] shrink-0" />
            <span>{statusNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-[#71717A] hover:text-[#FAFAFA] text-[10px] uppercase cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-3.5 rounded-[2px] bg-[#121216] border border-[#DC2626] text-[#EF4444] text-xs font-mono flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={loadGuildData}
            className="text-[#FAFAFA] hover:text-[#DC2626] text-[10px] uppercase font-bold cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Skeleton Loader */}
      {isLoading && !currentGuild && (
        <div className="space-y-4 animate-pulse">
          <div className="h-44 rounded-[2px] bg-[#121216] border border-[#24242C]" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="h-32 rounded-[2px] bg-[#121216] border border-[#24242C]" />
            <div className="h-32 rounded-[2px] bg-[#121216] border border-[#24242C]" />
            <div className="h-32 rounded-[2px] bg-[#121216] border border-[#24242C]" />
          </div>
        </div>
      )}

      {/* =====================================================================
          CASE A: GUILD HALL (USER BELONGS TO A GUILD)
         ===================================================================== */}
      {currentGuild && guildTier && guildEmblemCfg && (
        <div className="space-y-5">
          {/* In-App Notifications Strip */}
          {((isOfficerOrOwner && pendingRequests.length > 0) ||
            (isMissionCompleted && !isMissionClaimed)) && (
            <div className="space-y-2">
              {isOfficerOrOwner && pendingRequests.length > 0 && (
                <div className="p-3.5 rounded-[2px] bg-[#121216] border border-[#DC2626] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs font-mono">
                    <Bell className="w-4 h-4 text-[#DC2626] shrink-0" />
                    <span className="text-[#FAFAFA]">
                      <strong>{pendingRequests.length}</strong> pending membership{' '}
                      {pendingRequests.length === 1 ? 'application' : 'applications'} awaiting officer review.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsManageOpen(true);
                      playSound('click', soundEnabled);
                    }}
                    className="px-3.5 py-2 min-h-[40px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-[11px] font-bold uppercase tracking-wider cursor-pointer shrink-0"
                  >
                    Review Requests
                  </button>
                </div>
              )}

              {isMissionCompleted && !isMissionClaimed && activeMission && (
                <div className="p-3.5 rounded-[2px] bg-[#121216] border border-amber-500/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs font-mono">
                    <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="text-[#FAFAFA]">
                      Weekly Operation cleared. Claim your <strong>+{activeMission.rewardPersonalCoins} Coins</strong> &{' '}
                      <strong>+{activeMission.rewardPersonalXp} XP</strong> payout.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleQuickClaim}
                    disabled={isQuickClaiming}
                    className="px-4 py-2 min-h-[40px] rounded-[2px] bg-amber-600 hover:bg-amber-500 text-white font-mono text-[11px] font-bold uppercase tracking-wider cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {isQuickClaiming ? 'Claiming...' : 'Claim Reward'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Tiered Cinematic Guild Banner */}
          <GuildTierBanner
            tierInfo={guildTier}
            accentColor={guildEmblemCfg.accentColor}
            className="p-5 sm:p-6"
          >
            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
              <div className="flex items-start gap-4 min-w-0">
                <GuildEmblemSvg
                  config={guildEmblemCfg}
                  tier={guildTier.tier}
                  size="xl"
                  className="shrink-0"
                />

                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <h1 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-[#FAFAFA] truncate">
                      {currentGuild.name}
                    </h1>
                    <span
                      className="text-xs font-mono font-bold uppercase"
                      style={{ color: guildEmblemCfg.accentColor }}
                    >
                      [{currentGuild.code}]
                    </span>
                    <span className="text-xs font-mono text-[#71717A]" aria-hidden="true">·</span>
                    <span className="text-xs font-mono text-[#FAFAFA] uppercase font-semibold tabular-nums">
                      Tier {guildTier.tier} · {guildTier.name}
                    </span>
                  </div>

                  {currentGuild.motto && (
                    <p className="text-xs font-mono text-[#E4E4E7]">“{currentGuild.motto}”</p>
                  )}

                  <p className="text-xs text-[#A1A1AA] max-w-2xl leading-relaxed">
                    {currentGuild.description}
                  </p>

                  {/* Tier XP Progress Bar */}
                  <div className="pt-2 max-w-md space-y-1">
                    <div className="flex justify-between items-center text-[11px] font-mono tabular-nums text-[#A1A1AA]">
                      <span>{guildTier.currentXp.toLocaleString()} Guild XP</span>
                      <span>
                        {guildTier.nextTierXp
                          ? `Next: ${guildTier.nextTierName} (${guildTier.nextTierXp.toLocaleString()} XP)`
                          : 'Max Tier Reached'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#08080A] border border-[#24242C] overflow-hidden">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${guildTier.progressPercent}%`,
                          backgroundColor: guildEmblemCfg.accentColor
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono tabular-nums text-[#71717A] pt-1">
                    <span className="flex items-center gap-1.5 text-[#FAFAFA]">
                      <Users className="w-3.5 h-3.5 text-[#DC2626]" />
                      <strong>
                        {currentGuild.memberCount}/{currentGuild.maxMembers}
                      </strong>{' '}
                      <span className="text-[#A1A1AA]">Members</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="flex items-center gap-1 text-[#A1A1AA]">
                      <Crown className="w-3.5 h-3.5 text-[#DC2626]" />
                      <span>Founder: {currentGuild.ownerName}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#A1A1AA] uppercase">
                      {currentGuild.visibility === 'private'
                        ? 'Invite Only'
                        : currentGuild.joinPolicy === 'open'
                        ? 'Public Open'
                        : 'Approval Required'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Controls */}
              <div className="flex flex-wrap items-center gap-2 self-stretch lg:self-auto justify-end">
                {isOfficerOrOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsManageOpen(true);
                      playSound('click', soundEnabled);
                    }}
                    className="px-3.5 py-2.5 min-h-[44px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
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
                  className="px-3.5 py-2.5 min-h-[44px] rounded-[2px] bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-[#DC2626]" />
                  <span>Safety & Leave</span>
                </button>
              </div>
            </div>
          </GuildTierBanner>

          {/* Guild Hall Underline Sub-Navigation */}
          <div className="flex items-center gap-1 border-b border-[#24242C] overflow-x-auto text-xs font-mono">
            {[
              { id: 'overview' as const, label: 'Operation & Tiers', icon: Target },
              { id: 'roster' as const, label: `Roster (${guildMembers.length})`, icon: Users },
              { id: 'leaderboards' as const, label: 'Leaderboards', icon: Trophy },
              { id: 'activity' as const, label: 'Activity Feed', icon: Activity },
              { id: 'vault' as const, label: 'Vault & Ledger', icon: Archive }
            ].map((tab) => {
              const Icon = tab.icon;
              const active = hallTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setHallTab(tab.id);
                    playSound('click', soundEnabled);
                  }}
                  className={`px-3.5 py-3 min-h-[44px] border-b-2 font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#DC2626] text-[#FAFAFA]'
                      : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* SUB-TAB 1: OVERVIEW (WEEKLY OPERATION + TIER ROADMAP) */}
          {hallTab === 'overview' && (
            <div className="space-y-5">
              {activeMission && (
                <div className="p-5 sm:p-6 rounded-[2px] bg-[#121216] border border-[#24242C] space-y-5">
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
                    {/* Live SVG Progress Ring */}
                    <div className="flex items-center gap-5 min-w-0">
                      <div className="relative w-20 h-20 shrink-0">
                        <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90" aria-hidden="true">
                          <circle
                            cx="40"
                            cy="40"
                            r="33"
                            fill="none"
                            stroke="#1E1E26"
                            strokeWidth="6"
                          />
                          <circle
                            cx="40"
                            cy="40"
                            r="33"
                            fill="none"
                            stroke={isMissionCompleted ? '#F59E0B' : '#DC2626'}
                            strokeWidth="6"
                            strokeDasharray={2 * Math.PI * 33}
                            strokeDashoffset={2 * Math.PI * 33 * (1 - missionPercent / 100)}
                            strokeLinecap="butt"
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center font-mono tabular-nums">
                          <span className="text-sm font-bold text-[#FAFAFA]">{missionPercent}%</span>
                          <span className="text-[9px] text-[#71717A] uppercase">Done</span>
                        </div>
                      </div>

                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                          <span className="text-[#DC2626] uppercase font-bold">
                            {isMissionCompleted ? 'Weekly Operation Cleared' : 'Active Weekly Operation'}
                          </span>
                          <span className="text-[#71717A]" aria-hidden="true">·</span>
                          <span className="text-[#A1A1AA] inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3 h-3" />
                            {formatTimeRemaining(activeMission.endDate)}
                          </span>
                        </div>
                        <h3 className="text-base sm:text-lg font-display font-bold text-[#FAFAFA]">
                          {activeMission.title}
                        </h3>
                        <p className="text-xs text-[#A1A1AA] max-w-xl leading-relaxed">
                          {activeMission.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 self-stretch md:self-auto justify-end">
                      {isMissionCompleted && !isMissionClaimed && (
                        <button
                          type="button"
                          onClick={handleQuickClaim}
                          disabled={isQuickClaiming}
                          className="px-4 py-2.5 min-h-[44px] rounded-[2px] bg-amber-600 hover:bg-amber-500 text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          <Coins className="w-3.5 h-3.5" />
                          <span>{isQuickClaiming ? 'Claiming...' : 'Claim Payout'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setIsMissionDetailOpen(true);
                          playSound('click', soundEnabled);
                        }}
                        className="px-4 py-2.5 min-h-[44px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>{isMissionCompleted ? 'Inspect Log' : 'Contribute & Inspect'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Operation Telemetry Bar */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-[#24242C] text-xs font-mono tabular-nums">
                    <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C]">
                      <span className="text-[10px] text-[#71717A] uppercase block">Collective Target</span>
                      <span className="text-sm font-bold text-[#FAFAFA] mt-0.5 block">
                        {activeMission.currentProgress} / {activeMission.target} {activeMission.unit}
                      </span>
                    </div>
                    <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C]">
                      <span className="text-[10px] text-[#71717A] uppercase block">Personal Payout</span>
                      <span className="text-sm font-bold text-[#FAFAFA] mt-0.5 block">
                        +{activeMission.rewardPersonalCoins} Coins · +{activeMission.rewardPersonalXp} XP
                      </span>
                    </div>
                    <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C]">
                      <span className="text-[10px] text-[#71717A] uppercase block">Guild Advancement</span>
                      <span className="text-sm font-bold text-[#DC2626] mt-0.5 block">
                        +{activeMission.rewardGuildXp.toLocaleString()} Guild XP
                      </span>
                    </div>
                  </div>

                  {/* Top Weekly Contributors Breakdown */}
                  <div className="space-y-2 pt-2">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1AA]">
                      <span className="uppercase tracking-wider font-semibold">This Week’s Member Contributions</span>
                      <span className="text-[#71717A] tabular-nums">{activeMission.weekId}</span>
                    </div>
                    {weeklyMemberBoard.every((e) => e.score === 0) ? (
                      <p className="text-xs text-[#71717A] font-mono py-3">
                        No contributions logged yet this week. Complete matching daily quests or logs and submit them above.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {weeklyMemberBoard
                          .filter((e) => e.score > 0)
                          .slice(0, 6)
                          .map((entry) => (
                            <div
                              key={entry.item.userId}
                              className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] flex items-center justify-between gap-2 text-xs font-mono"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-[#DC2626] font-bold tabular-nums">#{entry.rank}</span>
                                <span className="text-[#FAFAFA] font-semibold truncate">
                                  {entry.item.displayName}
                                </span>
                              </div>
                              <span className="text-[#A1A1AA] tabular-nums shrink-0">
                                +{entry.score} {activeMission.unit}
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Guild Tiers & Unlocked Prestige */}
              <div className="p-5 rounded-[2px] bg-[#121216] border border-[#24242C] space-y-4">
                <div className="flex items-center justify-between border-b border-[#24242C] pb-3">
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#DC2626]" />
                    <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#FAFAFA]">
                      Guild Tier Progression & Unlocks
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono text-[#A1A1AA] tabular-nums">
                    Current: Tier {guildTier.tier} ({guildTier.name})
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {GUILD_TIERS.map((t) => {
                    const unlocked = guildTier.tier >= t.tier;
                    const current = guildTier.tier === t.tier;
                    return (
                      <div
                        key={t.tier}
                        className={`p-3.5 rounded-[2px] border space-y-1.5 ${
                          current
                            ? 'bg-[#19191F] border-[#DC2626]'
                            : unlocked
                            ? 'bg-[#0B0B0E] border-[#383844]'
                            : 'bg-[#08080A] border-[#24242C] opacity-75'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-mono">
                          <span className="font-bold text-[#FAFAFA]">
                            Tier {t.tier} · {t.name}
                          </span>
                          <span className="text-[10px] uppercase tabular-nums text-[#A1A1AA]">
                            {unlocked ? 'Unlocked' : `${t.minXp.toLocaleString()} XP`}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#A1A1AA] leading-relaxed">{t.unlockedPerk}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* SUB-TAB 2: ROSTER */}
          {hallTab === 'roster' && (
            <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#24242C] pb-3">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#DC2626]" />
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#FAFAFA] tabular-nums">
                    Active Roster ({guildMembers.length}/{currentGuild.maxMembers})
                  </h3>
                </div>
                {isOfficerOrOwner && (
                  <button
                    type="button"
                    onClick={() => setIsManageOpen(true)}
                    className="text-xs font-mono text-[#DC2626] hover:text-[#FAFAFA] uppercase font-bold cursor-pointer transition-colors"
                  >
                    Manage Roles & Invites
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {guildMembers.map((m) => {
                  const isTargetSelf = m.userId === currentUser?.uid;
                  const presence = getMemberPresenceStatus(m.lastActiveAt || m.joinedAt);
                  const contribRank = memberRankByUid.get(m.userId) || guildMembers.length;

                  return (
                    <div
                      key={m.userId}
                      className={`p-3.5 rounded-[2px] bg-[#0B0B0E] border flex items-center gap-3 ${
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
                            {getRoleDisplayLabel(m.role)}
                          </span>
                        </div>

                        <p className="text-[11px] font-mono tabular-nums text-[#A1A1AA]">
                          {m.rank} · LVL {m.level} · Rank #{contribRank}
                        </p>

                        <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#71717A] pt-0.5">
                          <span>{m.totalContributions || 0} Total</span>
                          <span
                            className={
                              presence === 'online'
                                ? 'text-emerald-400'
                                : presence === 'recent'
                                ? 'text-[#A1A1AA]'
                                : 'text-[#71717A]'
                            }
                          >
                            {presence === 'online'
                              ? 'Online'
                              : formatRelativeTime(m.lastActiveAt || m.joinedAt)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SUB-TAB 3: LEADERBOARDS */}
          {hallTab === 'leaderboards' && (
            <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#24242C] pb-3">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#DC2626]" />
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#FAFAFA]">
                    Guild & Contributor Standings
                  </h3>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-mono">
                  {[
                    { id: 'week' as const, label: 'This Week' },
                    { id: 'allTime' as const, label: 'All-Time Guilds' },
                    { id: 'contributors' as const, label: 'Top Contributors' }
                  ].map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setLeaderboardTab(st.id)}
                      className={`px-3 py-1.5 rounded-[2px] border text-[11px] uppercase tracking-wider cursor-pointer transition-colors ${
                        leaderboardTab === st.id
                          ? 'border-[#DC2626] bg-[#DC2626] text-white font-bold'
                          : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:border-[#383844]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              {leaderboardTab === 'week' && (
                <div className="space-y-2">
                  {weeklyMemberBoard.every((e) => e.score === 0) ? (
                    <p className="text-xs font-mono text-[#71717A] py-8 text-center">
                      No weekly contributions logged yet for {currentWeekId}. Submit verified daily progress to claim #1.
                    </p>
                  ) : (
                    weeklyMemberBoard.map((entry) => (
                      <div
                        key={entry.item.userId}
                        className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] flex items-center justify-between gap-3 text-xs font-mono"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 text-center font-bold text-[#DC2626] tabular-nums">
                            {entry.isTied ? `T-${entry.rank}` : `#${entry.rank}`}
                          </span>
                          <div className="min-w-0">
                            <span className="font-bold text-[#FAFAFA] block truncate">
                              {entry.item.displayName}
                            </span>
                            <span className="text-[10px] text-[#71717A] uppercase">
                              {getRoleDisplayLabel(entry.item.role)} · LVL {entry.item.level}
                            </span>
                          </div>
                        </div>
                        <span className="font-bold text-[#FAFAFA] tabular-nums shrink-0">
                          {entry.score} {activeMission?.unit || 'Units'}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {leaderboardTab === 'allTime' && (
                <div className="space-y-2">
                  {guildRankBoard.length === 0 ? (
                    <p className="text-xs font-mono text-[#71717A] py-8 text-center">
                      No public guilds indexed yet.
                    </p>
                  ) : (
                    guildRankBoard.slice(0, 15).map((entry) => {
                      const tInfo = getGuildTierInfo(entry.item.xp || 0);
                      const isSelfGuild = entry.item.id === currentGuild.id;
                      return (
                        <div
                          key={entry.item.id}
                          className={`p-3 rounded-[2px] bg-[#0B0B0E] border flex items-center justify-between gap-3 text-xs font-mono ${
                            isSelfGuild ? 'border-[#DC2626]' : 'border-[#24242C]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-9 text-center font-bold text-[#DC2626] tabular-nums">
                              {entry.isTied ? `T-${entry.rank}` : `#${entry.rank}`}
                            </span>
                            <GuildEmblemIcon
                              emblem={entry.item.emblem}
                              color={entry.item.color}
                              emblemConfig={entry.item.emblemConfig}
                              tier={tInfo.tier}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <span className="font-bold text-[#FAFAFA] block truncate">
                                {entry.item.name} [{entry.item.code}]
                              </span>
                              <span className="text-[10px] text-[#71717A]">
                                Tier {tInfo.tier} · {tInfo.name} · {entry.item.memberCount} Members
                              </span>
                            </div>
                          </div>
                          <span className="font-bold text-[#FAFAFA] tabular-nums shrink-0">
                            {entry.score.toLocaleString()} XP
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {leaderboardTab === 'contributors' && (
                <div className="space-y-2">
                  {allTimeMemberBoard.every((e) => e.score === 0) ? (
                    <p className="text-xs font-mono text-[#71717A] py-8 text-center">
                      No lifetime guild contributions recorded yet.
                    </p>
                  ) : (
                    allTimeMemberBoard.map((entry) => (
                      <div
                        key={entry.item.userId}
                        className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] flex items-center justify-between gap-3 text-xs font-mono"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 text-center font-bold text-[#DC2626] tabular-nums">
                            {entry.isTied ? `T-${entry.rank}` : `#${entry.rank}`}
                          </span>
                          <div className="min-w-0">
                            <span className="font-bold text-[#FAFAFA] block truncate">
                              {entry.item.displayName}
                            </span>
                            <span className="text-[10px] text-[#71717A] uppercase">
                              {getRoleDisplayLabel(entry.item.role)} · {entry.item.rank}
                            </span>
                          </div>
                        </div>
                        <span className="font-bold text-[#FAFAFA] tabular-nums shrink-0">
                          {entry.score.toLocaleString()} Total
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 4: ACTIVITY FEED */}
          {hallTab === 'activity' && (
            <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#24242C] pb-3">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#DC2626]" />
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#FAFAFA]">
                    Live Guild Activity Feed
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-[#71717A]">
                  Guild milestones only · Private user data excluded
                </span>
              </div>

              {activityFeed.length === 0 ? (
                <p className="text-xs font-mono text-[#71717A] py-8 text-center">
                  No guild events logged yet. Joins, role updates, completed operations, and tier-ups appear here automatically.
                </p>
              ) : (
                <div className="space-y-2">
                  {activityFeed.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-[10px] uppercase font-bold text-[#DC2626] shrink-0">
                          {ev.type.replace('_', ' ')}
                        </span>
                        <span className="text-[#FAFAFA] truncate">{ev.message}</span>
                      </div>
                      <span className="text-[10px] text-[#71717A] tabular-nums shrink-0">
                        {formatRelativeTime(ev.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 5: GUILD VAULT & REWARD LEDGER */}
          {hallTab === 'vault' && (
            <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#24242C] pb-3">
                <div className="flex items-center gap-2">
                  <Archive className="w-4 h-4 text-[#DC2626]" />
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#FAFAFA]">
                    Guild Vault & Reward Ledger
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-[#71717A]">
                  Immutable single-claim audit per member
                </span>
              </div>

              {isVaultLoading ? (
                <div className="space-y-2.5 animate-pulse">
                  <div className="h-16 bg-[#0B0B0E] border border-[#24242C] rounded-[2px]" />
                  <div className="h-16 bg-[#0B0B0E] border border-[#24242C] rounded-[2px]" />
                </div>
              ) : vaultLedger.length === 0 ? (
                <p className="text-xs font-mono text-[#71717A] py-8 text-center">
                  No weekly operations recorded in the ledger yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {vaultLedger.map((entry) => {
                    const done = entry.mission.status === 'completed';
                    return (
                      <div
                        key={entry.mission.id}
                        className="p-4 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                            <span className="text-[#71717A] tabular-nums">{entry.mission.weekId}</span>
                            <span className="text-[#71717A]" aria-hidden="true">·</span>
                            <span
                              className={`uppercase font-bold ${
                                done ? 'text-amber-400' : 'text-[#DC2626]'
                              }`}
                            >
                              {entry.mission.status}
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-[#FAFAFA]">{entry.mission.title}</h4>
                          <p className="text-[11px] font-mono text-[#A1A1AA] tabular-nums">
                            Progress: {entry.mission.currentProgress}/{entry.mission.target}{' '}
                            {entry.mission.unit} · Payout: +{entry.mission.rewardPersonalCoins} Coins / +
                            {entry.mission.rewardPersonalXp} XP · {entry.totalClaimsCount} Member Claims
                          </p>
                        </div>

                        <div className="text-xs font-mono shrink-0">
                          {entry.userClaim ? (
                            <span className="text-emerald-400 font-bold uppercase flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4" />
                              Claimed Once
                            </span>
                          ) : done ? (
                            <span className="text-amber-400 font-bold uppercase">Ready to Claim</span>
                          ) : (
                            <span className="text-[#71717A] uppercase">In Progress</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          CASE B: FIRST-IMPRESSION SCREEN (USER NOT IN A GUILD)
         ===================================================================== */}
      {!currentGuild && !isLoading && (
        <div className="space-y-6">
          {/* Cinematic Hero Banner */}
          <GuildTierBanner
            tierInfo={getGuildTierInfo(4500)}
            accentColor="#DC2626"
            className="p-6 sm:p-8"
          >
            <div className="space-y-5 max-w-4xl">
              <div className="space-y-2">
                <div className="text-[11px] font-mono text-[#DC2626] uppercase tracking-wider font-bold">
                  Cooperative Discipline · Real-Time Multi-User
                </div>
                <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight text-[#FAFAFA]">
                  Execute Together. Conquer Weekly Collective Operations.
                </h1>
                <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed max-w-2xl">
                  Pool verified daily quests, deep focus hours, workouts, and reflections with a dedicated cohort. Unlock tiered guild banners, climb standings, and claim weekly coin payouts.
                </p>
              </div>

              {/* Primary CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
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
                  className="px-5 py-3 min-h-[44px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  <span>Discover Guilds</span>
                </button>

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
                  className="px-5 py-3 min-h-[44px] rounded-[2px] bg-[#19191F] hover:bg-[#24242C] border border-[#383844] text-[#FAFAFA] font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-[#DC2626]" />
                  <span>Create a Guild</span>
                </button>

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
                  className="px-4 py-3 min-h-[44px] rounded-[2px] bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-xs uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <KeyRound className="w-4 h-4 text-[#DC2626]" />
                  <span>Redeem Invite Token</span>
                </button>
              </div>
            </div>
          </GuildTierBanner>

          {/* Requirements & Perks Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="p-5 rounded-[2px] bg-[#121216] border border-[#24242C] space-y-3">
              <div className="text-[11px] font-mono text-[#DC2626] uppercase tracking-wider font-bold">
                Charter Requirements
              </div>
              <div className="space-y-2.5 text-xs font-mono">
                <div className="flex items-center justify-between border-b border-[#24242C] pb-2">
                  <span className="text-[#A1A1AA]">Google Account</span>
                  <span className={currentUser ? 'text-emerald-400 font-bold' : 'text-[#DC2626] font-bold'}>
                    {currentUser ? 'Connected' : 'Required'}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-[#24242C] pb-2 tabular-nums">
                  <span className="text-[#A1A1AA]">Found Guild Level</span>
                  <span className={meetsCreateLevel ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                    LVL {charLevel} / {MIN_GUILD_CREATE_LEVEL}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#A1A1AA]">Join Existing Guild</span>
                  <span className="text-emerald-400 font-bold">Any Level</span>
                </div>
              </div>
              <p className="text-[11px] text-[#71717A] leading-relaxed">
                Founding requires Level {MIN_GUILD_CREATE_LEVEL} and includes a 24h creation rate-limit cooldown. Private guilds are invisible to non-members.
              </p>
            </div>

            <div className="lg:col-span-2 p-5 rounded-[2px] bg-[#121216] border border-[#24242C] space-y-3">
              <div className="text-[11px] font-mono text-[#DC2626] uppercase tracking-wider font-bold">
                Guild Perks & Collective Progression
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {GUILD_CREATION_PERKS.map((perk) => (
                  <div
                    key={perk.title}
                    className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] space-y-1"
                  >
                    <h4 className="text-xs font-mono font-bold text-[#FAFAFA]">{perk.title}</h4>
                    <p className="text-[11px] text-[#A1A1AA] leading-relaxed">{perk.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Public Guild Directory OR Clearly Labeled Sample Guild Preview */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#DC2626]" />
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#FAFAFA]">
                  {featuredGuilds.length > 0 ? 'Live Public Guild Directory' : 'What a Guild Hall Looks Like'}
                </h3>
              </div>
              {featuredGuilds.length > 0 && (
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
                  <span>Browse All</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {featuredGuilds.length === 0 ? (
              /* Clearly Labeled Sample Guild Preview Card (NEVER presented as live data) */
              <div
                data-sample-guild-preview="true"
                className="p-5 sm:p-6 rounded-[2px] bg-[#121216] border border-dashed border-[#383844] space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#24242C] pb-3">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-amber-400">
                    Example Preview · Not Real Data
                  </span>
                  <span className="text-[11px] font-mono text-[#71717A]">
                    No live public guilds indexed yet — found the first guild to go live
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-center">
                  <div className="lg:col-span-2 flex items-start gap-4">
                    <GuildEmblemSvg
                      config={SAMPLE_GUILD_PREVIEW.guild.emblemConfig!}
                      tier={3}
                      size="xl"
                    />
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-base font-display font-bold text-[#FAFAFA]">
                          {SAMPLE_GUILD_PREVIEW.guild.name}
                        </h4>
                        <span className="text-xs font-mono font-bold text-[#DC2626]">
                          [{SAMPLE_GUILD_PREVIEW.guild.code}]
                        </span>
                        <span className="text-xs font-mono text-[#A1A1AA]">
                          · Tier 3 · Crimson Syndicate
                        </span>
                      </div>
                      <p className="text-xs font-mono text-[#D4D4D8]">
                        “{SAMPLE_GUILD_PREVIEW.guild.motto}”
                      </p>
                      <p className="text-xs text-[#A1A1AA] leading-relaxed">
                        {SAMPLE_GUILD_PREVIEW.guild.description}
                      </p>
                    </div>
                  </div>

                  <div className="p-4 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] space-y-2.5 text-xs font-mono tabular-nums">
                    <div className="flex items-center justify-between">
                      <span className="text-[#A1A1AA] uppercase text-[10px]">Sample Weekly Op</span>
                      <span className="text-[#DC2626] font-bold">73%</span>
                    </div>
                    <div className="text-[#FAFAFA] font-bold">
                      {SAMPLE_GUILD_PREVIEW.weeklyMission.title}
                    </div>
                    <div className="w-full h-1.5 bg-[#18181F] overflow-hidden">
                      <div className="h-full bg-[#DC2626]" style={{ width: '73%' }} />
                    </div>
                    <div className="text-[11px] text-[#71717A]">
                      {SAMPLE_GUILD_PREVIEW.weeklyMission.currentProgress}/
                      {SAMPLE_GUILD_PREVIEW.weeklyMission.target}{' '}
                      {SAMPLE_GUILD_PREVIEW.weeklyMission.unit} · +
                      {SAMPLE_GUILD_PREVIEW.weeklyMission.rewardPersonalCoins} Coins
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {featuredGuilds.map((g) => {
                  const tInfo = getGuildTierInfo(g.xp || 0);
                  return (
                    <div
                      key={g.id}
                      className="p-4 rounded-[2px] bg-[#121216] border border-[#24242C] hover:border-[#383844] transition-colors flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <GuildEmblemIcon
                            emblem={g.emblem}
                            color={g.color}
                            emblemConfig={g.emblemConfig}
                            tier={tInfo.tier}
                            size="md"
                          />
                          <div className="text-right font-mono">
                            <span className="text-[11px] text-[#DC2626] font-bold uppercase block">
                              [{g.code}]
                            </span>
                            <span className="text-[10px] text-[#71717A]">
                              Tier {tInfo.tier} · {tInfo.name}
                            </span>
                          </div>
                        </div>

                        <div>
                          <h4 className="text-sm font-bold text-[#FAFAFA]">{g.name}</h4>
                          {g.motto && (
                            <p className="text-[11px] font-mono text-[#D4D4D8] truncate mt-0.5">
                              “{g.motto}”
                            </p>
                          )}
                          <p className="text-xs text-[#A1A1AA] line-clamp-2 mt-1 leading-relaxed">
                            {g.description}
                          </p>
                        </div>
                      </div>

                      <div className="border-t border-[#24242C] pt-3 flex items-center justify-between text-[11px] font-mono tabular-nums">
                        <span className="text-[#71717A]">
                          {g.memberCount}/{g.maxMembers} ·{' '}
                          {g.joinPolicy === 'open' ? 'Open' : 'Approval'}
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
                  );
                })}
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
              triggerJoinedCinematic(g, 'owner');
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
              triggerJoinedCinematic(g, 'member');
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
              triggerJoinedCinematic(g, 'member');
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
              onOperationCompleted={({ mission, previousTier, newTier, guildXpAwarded }) => {
                onTriggerCinematic?.({
                  kind: 'guildOperationComplete',
                  eventId: `guild_op_${mission.id}`,
                  guildName: currentGuild.name,
                  missionTitle: mission.title,
                  rewardGuildXp: guildXpAwarded,
                  rewardPersonalCoins: mission.rewardPersonalCoins
                });
                if (newTier > previousTier) {
                  const oldDef = GUILD_TIERS.find((t) => t.tier === previousTier) || GUILD_TIERS[0];
                  const newDef = GUILD_TIERS.find((t) => t.tier === newTier) || GUILD_TIERS[GUILD_TIERS.length - 1];
                  onTriggerCinematic?.({
                    kind: 'guildTierUp',
                    eventId: `guild_tier_${currentGuild.id}_t${newTier}`,
                    guildName: currentGuild.name,
                    oldTierName: oldDef.name,
                    newTierName: newDef.name,
                    newTierLevel: newTier,
                    unlockedPerk: newDef.unlockedPerk
                  });
                }
              }}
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
                setActiveMission(null);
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
