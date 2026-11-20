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
  RefreshCw
} from 'lucide-react';
import { Guild } from '../../types/guild';
import { GuildEmblemIcon } from './GuildEmblemIcon';
import { getPublicGuilds, joinOrRequestGuild } from '../../services/guildService';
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

export const DiscoverGuildsModal: React.FC<DiscoverGuildsModalProps> = ({
  isOpen,
  onClose,
  user,
  character,
  onJoinedGuild,
  soundEnabled
}) => {
  const [guilds, setGuilds] = useState<Guild[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [filterPolicy, setFilterPolicy] = useState<'all' | 'open' | 'request'>('all');
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchGuilds = async (term: string = '') => {
    try {
      setIsLoading(true);
      setErrorMessage(null);
      const list = await getPublicGuilds(term);
      setGuilds(list);
    } catch (err: any) {
      console.error('[DiscoverGuilds] Failed to load:', err);
      setErrorMessage('Could not load public guilds. Check network connection.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchGuilds();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchGuilds(searchTerm);
  };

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
        }, 1200);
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

  const filteredGuilds = guilds.filter((g) => {
    if (filterPolicy === 'all') return true;
    return g.joinPolicy === filterPolicy;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 animate-fadeIn select-none">
      <div className="relative w-full max-w-2xl bg-[#121216] border border-[#24242C] rounded-[2px] p-6 space-y-5 max-h-[90vh] flex flex-col">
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
                Browse active guilds and join weekly cooperative missions.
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
          <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626] text-[#FAFAFA] text-xs font-mono flex items-center gap-2 shrink-0">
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

        {/* Search Bar & Filters */}
        <div className="space-y-2.5 shrink-0">
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#71717A]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by guild name or code (e.g. VANGD-1)..."
                className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] pl-10 pr-4 py-2.5 text-xs text-[#FAFAFA] placeholder-[#71717A] focus:outline-none focus:border-[#DC2626]"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="px-4 py-2.5 min-h-[40px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search</span>
            </button>
          </form>

          {/* Filter Bar */}
          <div className="flex items-center justify-between text-xs font-mono">
            <div className="flex gap-1.5">
              {(['all', 'open', 'request'] as const).map((pol) => (
                <button
                  key={pol}
                  type="button"
                  onClick={() => setFilterPolicy(pol)}
                  className={`px-3 py-1.5 rounded-[2px] border text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                    filterPolicy === pol
                      ? 'border-[#DC2626] bg-[#DC2626] text-white font-bold'
                      : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:border-[#383844]'
                  }`}
                >
                  {pol === 'all' ? 'All Guilds' : pol === 'open' ? 'Instant Join' : 'Approval Required'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => fetchGuilds(searchTerm)}
              disabled={isLoading}
              className="text-[11px] text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#DC2626]' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Guilds List */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1 min-h-[220px]">
          {isLoading && (
            <div className="py-12 text-center space-y-3 text-[#A1A1AA] font-mono text-xs">
              <RefreshCw className="w-6 h-6 mx-auto animate-spin text-[#DC2626]" />
              <p>Loading public guild directory...</p>
            </div>
          )}

          {!isLoading && filteredGuilds.length === 0 && (
            <div className="py-12 text-center space-y-2 border border-dashed border-[#24242C] rounded-[2px] bg-[#0B0B0E]">
              <Shield className="w-8 h-8 mx-auto text-[#71717A]" />
              <h4 className="text-xs font-mono font-bold text-[#FAFAFA] uppercase">No Guilds Found</h4>
              <p className="text-xs text-[#A1A1AA] max-w-sm mx-auto">
                No public guilds match your query. Try different search terms or create your own.
              </p>
            </div>
          )}

          {!isLoading &&
            filteredGuilds.map((g) => {
              const isFull = g.memberCount >= g.maxMembers;
              const isJoining = joiningId === g.id;

              return (
                <div
                  key={g.id}
                  className="p-4 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] hover:border-[#383844] transition-colors flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <GuildEmblemIcon emblem={g.emblem} color={g.color} size="md" className="shrink-0 mt-0.5" />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-bold text-[#FAFAFA] tracking-tight">
                          {g.name}
                        </h4>
                        <span className="text-[11px] font-mono text-[#DC2626] font-bold">
                          {g.code}
                        </span>
                        <span className="text-[11px] font-mono text-[#71717A]" aria-hidden="true">·</span>
                        <span className="text-[11px] font-mono text-[#A1A1AA] tabular-nums">
                          LVL {g.level || 1}
                        </span>
                      </div>
                      <p className="text-xs text-[#A1A1AA] line-clamp-2 leading-relaxed">
                        {g.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-[#71717A] pt-0.5">
                        <span className="flex items-center gap-1 text-[#A1A1AA]">
                          <Users className="w-3 h-3 text-[#DC2626]" />
                          <span>
                            {g.memberCount}/{g.maxMembers} Members
                          </span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Leader: {g.ownerName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="uppercase">
                          {g.joinPolicy === 'open' ? 'Open Entry' : 'Review Required'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Action */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#24242C]">
                    <button
                      type="button"
                      onClick={() => handleJoin(g)}
                      disabled={isFull || isJoining}
                      className={`px-4 py-2 min-h-[40px] rounded-[2px] font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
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
        </div>
      </div>
    </div>
  );
};
