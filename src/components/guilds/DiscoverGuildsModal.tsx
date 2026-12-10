import React, { useState, useEffect } from 'react';
import {
  X,
  Search,
  Users,
  Shield,
  DoorOpen,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ChevronDown
} from 'lucide-react';
import { QueryDocumentSnapshot, DocumentData } from 'firebase/firestore';
import { Guild, GuildFocus } from '../../types/guild';
import { GuildEmblemIcon } from './GuildEmblemIcon';
import { getPublicGuildsPage, joinOrRequestGuild } from '../../services/guildService';
import { getGuildTierInfo } from '../../data/guildSystemData';
import { Character } from '../../types';
import { playSound } from '../../utils/sound';

interface DiscoverGuildsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: { uid: string; displayName?: string | null; email?: string | null };
  character: Character;
  onJoinedGuild: (guild: Guild) => void;
  soundEnabled: boolean;
}

const FOCUS_FILTERS: ('all' | GuildFocus)[] = [
  'all',
  'Study',
  'Fitness',
  'Faith',
  'Skills',
  'Productivity',
  'General Growth'
];

export const DiscoverGuildsModal: React.FC<DiscoverGuildsModalProps> = ({
  isOpen,
  onClose,
  user,
  character,
  onJoinedGuild,
  soundEnabled
}) => {
  const [guilds, setGuilds] = useState<Guild[]>([]);
  const [cursor, setCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const [filterPolicy, setFilterPolicy] = useState<'all' | 'open' | 'request'>('all');
  const [filterFocus, setFilterFocus] = useState<'all' | GuildFocus>('all');
  const [filterSize, setFilterSize] = useState<'all' | 'open_slots' | 'small' | 'large'>('all');
  const [filterActivity, setFilterActivity] = useState<'all' | 'active_week' | 'tier2'>('all');

  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchPage = async (reset: boolean = true) => {
    try {
      if (reset) {
        setIsLoading(true);
      } else {
        setIsLoadingMore(true);
      }
      setErrorMessage(null);
      const res = await getPublicGuildsPage({
        pageSize: 12,
        cursor: reset ? null : cursor
      });
      setGuilds((prev) => (reset ? res.guilds : [...prev, ...res.guilds]));
      setCursor(res.nextCursor);
      setHasMore(res.hasMore);
    } catch (err: any) {
      console.error('[DiscoverGuilds] Failed to load:', err);
      setErrorMessage('Could not load public guilds. Check your network connection.');
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchPage(true);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleJoin = async (targetGuild: Guild) => {
    if (!user || !user.uid) {
      setErrorMessage('Google Authentication required. Sign in with Google to join a guild.');
      playSound('failure', soundEnabled);
      return;
    }

    try {
      setJoiningId(targetGuild.id);
      setErrorMessage(null);
      setStatusMessage(null);
      playSound('click', soundEnabled);

      const res = await joinOrRequestGuild(targetGuild.id, user, character);
      if (res.status === 'joined') {
        playSound('achievement', soundEnabled);
        setStatusMessage(`Joined ${targetGuild.name}.`);
        setTimeout(() => {
          onJoinedGuild(res.guild);
          onClose();
        }, 700);
      } else {
        playSound('click', soundEnabled);
        setStatusMessage(`Application submitted to ${targetGuild.name}. Awaiting officer review.`);
      }
    } catch (err: any) {
      console.error('[JoinGuild] Error:', err);
      setErrorMessage(err.message || 'Failed to join guild.');
      playSound('failure', soundEnabled);
    } finally {
      setJoiningId(null);
    }
  };

  const nowMs = Date.now();
  const weekAgoMs = nowMs - 7 * 24 * 60 * 60 * 1000;
  const term = searchTerm.trim().toLowerCase();

  const filteredGuilds = guilds
    .filter((g) => {
      if (term) {
        const match =
          g.name.toLowerCase().includes(term) ||
          g.code.toLowerCase().includes(term) ||
          (g.motto && g.motto.toLowerCase().includes(term)) ||
          (g.description && g.description.toLowerCase().includes(term));
        if (!match) return false;
      }
      if (filterPolicy !== 'all' && g.joinPolicy !== filterPolicy) return false;
      if (filterFocus !== 'all' && (g.focus || 'General Growth') !== filterFocus) return false;
      if (filterSize === 'open_slots' && g.memberCount >= g.maxMembers) return false;
      if (filterSize === 'small' && g.memberCount > 10) return false;
      if (filterSize === 'large' && g.memberCount <= 10) return false;
      if (filterActivity === 'active_week') {
        const lastMs = g.lastActivityAt ? Date.parse(g.lastActivityAt) : Date.parse(g.createdAt);
        if (!Number.isFinite(lastMs) || lastMs < weekAgoMs) return false;
      }
      if (filterActivity === 'tier2' && getGuildTierInfo(g.xp || 0).tier < 2) return false;
      return true;
    })
    .sort((a, b) => (b.xp || 0) - (a.xp || 0) || (b.memberCount || 0) - (a.memberCount || 0));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 animate-fadeIn select-none">
      <div className="relative w-full max-w-3xl bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 space-y-4 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#24242C] pb-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#DC2626]">
              <Search className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-[#FAFAFA]">
                Discover Public Guilds
              </h2>
              <p className="text-xs text-[#A1A1AA] mt-0.5">
                Filter by discipline, admission policy, size, and weekly activity.
              </p>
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

        {/* Status & Error Messages */}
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

        {/* Search & Multi-Facet Filters */}
        <div className="space-y-2.5 shrink-0">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#71717A]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by guild name, tag (e.g. VNG), or motto..."
                className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] pl-10 pr-4 py-2.5 text-xs text-[#FAFAFA] placeholder-[#71717A] focus:outline-none focus:border-[#DC2626]"
              />
            </div>
            <button
              type="button"
              onClick={() => fetchPage(true)}
              disabled={isLoading}
              className="px-3.5 py-2.5 min-h-[40px] rounded-[2px] bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#DC2626]' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
            <select
              aria-label="Filter by Focus"
              value={filterFocus}
              onChange={(e) => setFilterFocus(e.target.value as any)}
              className="bg-[#08080A] border border-[#24242C] rounded-[2px] px-2.5 py-2 text-[#FAFAFA] text-[11px] focus:outline-none focus:border-[#DC2626]"
            >
              {FOCUS_FILTERS.map((f) => (
                <option key={f} value={f}>
                  {f === 'all' ? 'Focus: All' : f}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Admission Policy"
              value={filterPolicy}
              onChange={(e) => setFilterPolicy(e.target.value as any)}
              className="bg-[#08080A] border border-[#24242C] rounded-[2px] px-2.5 py-2 text-[#FAFAFA] text-[11px] focus:outline-none focus:border-[#DC2626]"
            >
              <option value="all">Privacy: All Public</option>
              <option value="open">Open Entry</option>
              <option value="request">Approval Required</option>
            </select>

            <select
              aria-label="Filter by Size"
              value={filterSize}
              onChange={(e) => setFilterSize(e.target.value as any)}
              className="bg-[#08080A] border border-[#24242C] rounded-[2px] px-2.5 py-2 text-[#FAFAFA] text-[11px] focus:outline-none focus:border-[#DC2626]"
            >
              <option value="all">Size: Any</option>
              <option value="open_slots">Has Open Slots</option>
              <option value="small">Small (1–10)</option>
              <option value="large">Established (11+)</option>
            </select>

            <select
              aria-label="Filter by Activity"
              value={filterActivity}
              onChange={(e) => setFilterActivity(e.target.value as any)}
              className="bg-[#08080A] border border-[#24242C] rounded-[2px] px-2.5 py-2 text-[#FAFAFA] text-[11px] focus:outline-none focus:border-[#DC2626]"
            >
              <option value="all">Activity: Any</option>
              <option value="active_week">Active This Week</option>
              <option value="tier2">Tier 2+ Guilds</option>
            </select>
          </div>
        </div>

        {/* Guilds List */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1 min-h-[220px]">
          {isLoading && (
            <div className="space-y-3">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] animate-pulse space-y-2.5"
                >
                  <div className="h-4 w-40 bg-[#19191F] rounded-[2px]" />
                  <div className="h-3 w-full bg-[#19191F] rounded-[2px]" />
                  <div className="h-3 w-1/2 bg-[#19191F] rounded-[2px]" />
                </div>
              ))}
            </div>
          )}

          {!isLoading && filteredGuilds.length === 0 && (
            <div className="py-12 text-center space-y-2 border border-dashed border-[#24242C] rounded-[2px] bg-[#0B0B0E]">
              <Shield className="w-8 h-8 mx-auto text-[#71717A]" />
              <h4 className="text-xs font-mono font-bold text-[#FAFAFA] uppercase">No Matching Guilds</h4>
              <p className="text-xs text-[#A1A1AA] max-w-sm mx-auto">
                Adjust your search or filters, or found your own guild to appear in the public directory.
              </p>
            </div>
          )}

          {!isLoading &&
            filteredGuilds.map((g) => {
              const isFull = g.memberCount >= g.maxMembers;
              const isJoining = joiningId === g.id;
              const tierInfo = getGuildTierInfo(g.xp || 0);
              const opProgress =
                g.activeMissionTarget && g.activeMissionTarget > 0
                  ? Math.min(100, Math.round(((g.activeMissionProgress || 0) / g.activeMissionTarget) * 100))
                  : null;

              return (
                <div
                  key={g.id}
                  className="p-4 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] hover:border-[#383844] transition-colors flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <GuildEmblemIcon
                      emblem={g.emblem}
                      color={g.color}
                      emblemConfig={g.emblemConfig}
                      tier={tierInfo.tier}
                      size="lg"
                      className="shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-bold text-[#FAFAFA] tracking-tight">
                          {g.name}
                        </h4>
                        <span className="text-[11px] font-mono text-[#DC2626] font-bold">
                          [{g.code}]
                        </span>
                        <span className="text-[11px] font-mono text-[#71717A]" aria-hidden="true">·</span>
                        <span className="text-[11px] font-mono text-[#A1A1AA] tabular-nums">
                          Tier {tierInfo.tier} · {tierInfo.name}
                        </span>
                      </div>

                      {g.motto && (
                        <p className="text-[11px] font-mono text-[#D4D4D8] truncate">“{g.motto}”</p>
                      )}
                      <p className="text-xs text-[#A1A1AA] line-clamp-2 leading-relaxed">
                        {g.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-[#71717A] pt-0.5">
                        <span className="flex items-center gap-1 text-[#A1A1AA]">
                          <Users className="w-3 h-3 text-[#DC2626]" />
                          <span>
                            {g.memberCount}/{g.maxMembers}
                          </span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{g.focus || 'General Growth'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="uppercase">
                          {g.joinPolicy === 'open' ? 'Open Entry' : 'Approval Required'}
                        </span>
                        {opProgress !== null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#FAFAFA]">Weekly Op {opProgress}%</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Action */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#24242C]">
                    <button
                      type="button"
                      onClick={() => handleJoin(g)}
                      disabled={isFull || isJoining}
                      className={`px-4 py-2.5 min-h-[44px] rounded-[2px] font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        isFull
                          ? 'bg-[#19191F] text-[#71717A] border border-[#24242C] cursor-not-allowed'
                          : g.joinPolicy === 'open'
                          ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                          : 'bg-[#121216] hover:bg-[#19191F] border border-[#383844] hover:border-[#DC2626] text-[#FAFAFA]'
                      } disabled:opacity-50`}
                    >
                      {g.joinPolicy === 'open' ? (
                        <DoorOpen className="w-3.5 h-3.5" />
                      ) : (
                        <UserCheck className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isJoining
                          ? 'Processing...'
                          : isFull
                          ? 'Full'
                          : g.joinPolicy === 'open'
                          ? 'Join Guild'
                          : 'Request Join'}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}

          {!isLoading && hasMore && (
            <button
              type="button"
              onClick={() => fetchPage(false)}
              disabled={isLoadingMore}
              className="w-full py-2.5 min-h-[44px] rounded-[2px] bg-[#0B0B0E] hover:bg-[#19191F] border border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <ChevronDown className="w-4 h-4" />
              <span>{isLoadingMore ? 'Loading More...' : 'Load More Guilds'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
