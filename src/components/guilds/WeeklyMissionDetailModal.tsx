import React, { useState, useEffect } from 'react';
import {
  X,
  Clock,
  Trophy,
  Coins,
  Zap,
  CheckCircle2,
  AlertCircle,
  Gift
} from 'lucide-react';
import { GuildMission, GuildContribution, Guild } from '../../types/guild';
import {
  contributeToGuildMission,
  claimMissionReward,
  checkRewardClaimed,
  getMissionContributions
} from '../../services/guildService';
import { formatTimeRemaining } from '../../data/guildSystemData';
import { Character, AppState } from '../../types';
import { ProfileAvatar } from '../ProfileAvatar';
import { playSound } from '../../utils/sound';

interface WeeklyMissionDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  guild: Guild;
  mission: GuildMission;
  user: { uid: string; displayName?: string | null };
  character: Character;
  fullState: AppState;
  onRewardClaimed: (coins: number, xp: number) => void;
  onMissionUpdated: (mission: GuildMission) => void;
  onOperationCompleted?: (info: {
    mission: GuildMission;
    previousTier: number;
    newTier: number;
    guildXpAwarded: number;
  }) => void;
  soundEnabled: boolean;
}

export const WeeklyMissionDetailModal: React.FC<WeeklyMissionDetailModalProps> = ({
  isOpen,
  onClose,
  guild,
  mission,
  user,
  character,
  fullState,
  onRewardClaimed,
  onMissionUpdated,
  onOperationCompleted,
  soundEnabled
}) => {
  const [contributions, setContributions] = useState<GuildContribution[]>([]);
  const [isClaimed, setIsClaimed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isContributing, setIsContributing] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [claimed, list] = await Promise.all([
        checkRewardClaimed(guild.id, mission.id, user.uid),
        getMissionContributions(guild.id, mission.id)
      ]);
      setIsClaimed(claimed);
      setContributions(list);
    } catch (err: any) {
      console.warn('[WeeklyMission] Load failed:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, mission.id]);

  if (!isOpen) return null;

  const percent = Math.min(100, Math.round((mission.currentProgress / Math.max(1, mission.target)) * 100));
  const isCompleted = mission.status === 'completed' || mission.currentProgress >= mission.target;
  const todayStr = new Date().toISOString().split('T')[0];

  // Strictly count real, verified, non-undone completions for today
  let eligibleToday = 0;
  let eventType = 'daily_quests';

  if (mission.category === 'quests' || mission.category === 'general') {
    eligibleToday = fullState.quests.filter(
      (q) => q.date === todayStr && q.completed && !q.undone
    ).length;
    eventType = 'quests';
  } else if (mission.category === 'focus' || mission.category === 'learning') {
    const logsToday = (fullState.learningLogs || []).filter((l) => l.date === todayStr);
    const totalMinutes = logsToday.reduce((acc, l) => acc + Math.max(0, l.durationMinutes || 0), 0);
    eligibleToday = Math.round((totalMinutes / 60) * 10) / 10;
    eventType = 'focus_hours';
  } else if (mission.category === 'workout') {
    const fitnessToday = (fullState.fitnessLogs || []).filter((f) => f.date === todayStr);
    eligibleToday = fitnessToday.length;
    eventType = 'workout_sessions';
  } else if (mission.category === 'faith') {
    const faithToday = (fullState.faithLogs || []).filter((f) => f.date === todayStr);
    eligibleToday = faithToday.length;
    eventType = 'faith_reflections';
  } else if (mission.category === 'skills') {
    const skillsToday = (fullState.businessLogs || []).filter((b) => b.date === todayStr);
    eligibleToday = skillsToday.length;
    eventType = 'skill_sessions';
  }

  const handleContribute = async () => {
    if (eligibleToday <= 0) {
      setErrorMessage(
        `No verified ${mission.category} activity completed today yet. Complete a matching non-undone quest or log first.`
      );
      playSound('failure', soundEnabled);
      return;
    }

    try {
      setIsContributing(true);
      setErrorMessage(null);
      playSound('click', soundEnabled);

      const amountToLog = Math.max(1, Math.round(eligibleToday));
      const eventId = `${eventType}_${todayStr}_${Math.floor(eligibleToday * 10)}`;
      const res = await contributeToGuildMission(
        guild.id,
        mission.id,
        user,
        character,
        mission.category,
        amountToLog,
        eventId
      );

      if (res.contributed) {
        playSound('achievement', soundEnabled);
        setStatusMessage(
          `Verified +${amountToLog} ${mission.unit} contributed to the weekly operation.`
        );
        const updated: GuildMission = {
          ...mission,
          currentProgress: res.currentProgress,
          status: res.missionCompletedNow ? 'completed' : mission.status
        };
        onMissionUpdated(updated);
        if (res.missionCompletedNow) {
          onOperationCompleted?.({
            mission: updated,
            previousTier: res.previousTier,
            newTier: res.newTier,
            guildXpAwarded: res.guildXpAwarded
          });
        }
        await loadData();
      } else {
        setStatusMessage('Today’s verified activity has already been contributed.');
      }
    } catch (err: any) {
      console.error('[Contribute] Failed:', err);
      setErrorMessage(err.message || 'Contribution failed. Check your connection.');
      playSound('failure', soundEnabled);
    } finally {
      setIsContributing(false);
    }
  };

  const handleClaim = async () => {
    try {
      setIsClaiming(true);
      setErrorMessage(null);
      playSound('click', soundEnabled);

      const res = await claimMissionReward(guild.id, mission.id, user.uid);
      setIsClaimed(true);
      playSound('achievement', soundEnabled);
      setStatusMessage(`Reward claimed: +${res.coinsAwarded} Coins and +${res.xpAwarded} XP.`);
      onRewardClaimed(res.coinsAwarded, res.xpAwarded);
    } catch (err: any) {
      console.error('[ClaimReward] Failed:', err);
      setErrorMessage(err.message || 'Reward claim failed.');
      playSound('failure', soundEnabled);
    } finally {
      setIsClaiming(false);
    }
  };

  // Aggregate per-member breakdown for this mission
  const memberTotals = Array.from(
    contributions.reduce((map, c) => {
      const existing = map.get(c.userId);
      if (existing) {
        existing.amount += c.amount;
      } else {
        map.set(c.userId, {
          userId: c.userId,
          userName: c.userName,
          userAvatar: c.userAvatar,
          userEquippedFrame: c.userEquippedFrame,
          amount: c.amount
        });
      }
      return map;
    }, new Map<string, { userId: string; userName: string; userAvatar: string; userEquippedFrame?: string; amount: number }>())
  )
    .map(([, v]) => v)
    .sort((a, b) => b.amount - a.amount);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 animate-fadeIn select-none">
      <div className="relative w-full max-w-xl bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 space-y-5 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#24242C] pb-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#DC2626]">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-[11px] font-mono">
                <span className="text-[#DC2626] uppercase font-bold">Weekly Operation</span>
                <span className="text-[#71717A]" aria-hidden="true">·</span>
                <span className="text-[#71717A] tabular-nums">{mission.weekId}</span>
              </div>
              <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-[#FAFAFA] mt-0.5">
                {mission.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#383844] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Feedback Alert */}
        {statusMessage && (
          <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#383844] text-[#FAFAFA] text-xs font-mono flex items-center gap-2 shrink-0">
            <CheckCircle2 className="w-4 h-4 text-[#DC2626] shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626] text-[#EF4444] text-xs font-mono flex items-center gap-2 shrink-0">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Mission Progress Card */}
        <div className="p-4 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] space-y-3 shrink-0">
          <p className="text-xs text-[#A1A1AA] leading-relaxed">{mission.description}</p>

          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between items-center text-xs font-mono tabular-nums">
              <span className="text-[#71717A] uppercase tracking-wider">Collective Progress</span>
              <span className="text-[#FAFAFA] font-bold">
                {mission.currentProgress} / {mission.target} {mission.unit} ({percent}%)
              </span>
            </div>
            <div className="w-full h-2.5 bg-[#08080A] rounded-[1px] overflow-hidden border border-[#24242C]">
              <div
                className="h-full bg-[#DC2626] transition-all duration-300"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-[#24242C] text-xs font-mono tabular-nums">
            <div className="flex items-center gap-1.5 text-[#A1A1AA]">
              <Clock className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>{formatTimeRemaining(mission.endDate)}</span>
            </div>
            <div className="flex items-center gap-1.5 text-[#FAFAFA]">
              <Coins className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>+{mission.rewardPersonalCoins} Coins</span>
            </div>
            <div className="flex items-center gap-1.5 text-[#DC2626] font-semibold">
              <Zap className="w-3.5 h-3.5" />
              <span>+{mission.rewardGuildXp} Guild XP</span>
            </div>
          </div>
        </div>

        {/* Actions Bar */}
        <div className="p-3.5 rounded-[2px] bg-[#08080A] border border-[#24242C] flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="text-left w-full sm:w-auto">
            <span className="text-[10px] text-[#71717A] font-mono block uppercase">
              Verified Non-Undone Today
            </span>
            <span className="text-xs font-mono font-bold text-[#FAFAFA] tabular-nums">
              {eligibleToday} {mission.unit} eligible
            </span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {!isCompleted && (
              <button
                type="button"
                onClick={handleContribute}
                disabled={isContributing || eligibleToday <= 0}
                className="flex-1 sm:flex-initial px-4 py-2.5 min-h-[44px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{isContributing ? 'Submitting...' : 'Contribute Progress'}</span>
              </button>
            )}

            {isCompleted && (
              <button
                type="button"
                onClick={handleClaim}
                disabled={isClaiming || isClaimed}
                className={`flex-1 sm:flex-initial px-4 py-2.5 min-h-[44px] rounded-[2px] font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors ${
                  isClaimed
                    ? 'bg-[#19191F] text-[#71717A] border border-[#24242C] cursor-not-allowed'
                    : 'bg-[#DC2626] hover:bg-[#B91C1C] text-white cursor-pointer'
                }`}
              >
                <Gift className="w-3.5 h-3.5" />
                <span>{isClaimed ? 'Claimed Once' : 'Claim Reward'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Per-Member Contribution Breakdown & Log */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1 min-h-[160px]">
          {memberTotals.length > 0 && (
            <div className="space-y-1.5">
              <h4 className="text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold">
                Member Breakdown ({memberTotals.length})
              </h4>
              {memberTotals.map((m) => {
                const share = Math.min(100, Math.round((m.amount / Math.max(1, mission.target)) * 100));
                return (
                  <div
                    key={m.userId}
                    className="p-2.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="font-bold text-[#FAFAFA] truncate">{m.userName}</span>
                      <span className="text-[#DC2626] font-bold tabular-nums">
                        +{m.amount} {mission.unit} ({share}%)
                      </span>
                    </div>
                    <div className="w-full h-1 bg-[#18181F] overflow-hidden">
                      <div className="h-full bg-[#DC2626]" style={{ width: `${share}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-2">
            <h4 className="text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold sticky top-0 bg-[#121216] py-1 tabular-nums">
              Auditable Contribution Log ({contributions.length})
            </h4>

            {isLoading ? (
              <p className="text-xs text-[#71717A] font-mono py-4 text-center">
                Loading contributions...
              </p>
            ) : contributions.length === 0 ? (
              <p className="text-xs text-[#71717A] font-mono py-4 text-center">
                No verified contributions logged yet this week.
              </p>
            ) : (
              contributions.map((c) => (
                <div
                  key={c.id}
                  className="p-2.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] flex items-center justify-between text-xs font-mono"
                >
                  <div className="flex items-center gap-2.5">
                    <ProfileAvatar
                      avatar={c.userId === user.uid ? character.avatar || c.userAvatar : c.userAvatar}
                      name={c.userName}
                      equippedFrame={
                        c.userId === user.uid
                          ? character.equippedFrame || c.userEquippedFrame || 'frame_default'
                          : c.userEquippedFrame || 'frame_default'
                      }
                      size="xs"
                    />
                    <div>
                      <span className="font-bold text-[#FAFAFA]">{c.userName}</span>
                      <span className="text-[10px] text-[#71717A] block tabular-nums">
                        {new Date(c.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>

                  <div className="text-right tabular-nums">
                    <span className="text-[#DC2626] font-bold">
                      +{c.amount} {mission.unit}
                    </span>
                    <span className="text-[10px] text-[#71717A] uppercase block">Verified</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
