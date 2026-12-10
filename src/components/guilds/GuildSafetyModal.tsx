import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldAlert,
  Flag,
  LogOut,
  CheckCircle2,
  AlertCircle,
  AlertTriangle
} from 'lucide-react';
import { Guild, GuildMember, UserBlock } from '../../types/guild';
import {
  submitModerationReport,
  blockUser,
  unblockUser,
  getBlockedUsers,
  leaveGuild
} from '../../services/guildService';
import { playSound } from '../../utils/sound';

interface GuildSafetyModalProps {
  isOpen: boolean;
  onClose: () => void;
  guild: Guild;
  currentUserId: string;
  isOwner: boolean;
  members: GuildMember[];
  onLeftGuild: () => void;
  soundEnabled: boolean;
}

export const GuildSafetyModal: React.FC<GuildSafetyModalProps> = ({
  isOpen,
  onClose,
  guild,
  currentUserId,
  isOwner,
  members,
  onLeftGuild,
  soundEnabled
}) => {
  const [activeTab, setActiveTab] = useState<'report' | 'block' | 'leave'>('report');

  const [reportTargetType, setReportTargetType] = useState<'guild' | 'user' | 'invitation'>('guild');
  const [reportTargetId, setReportTargetId] = useState(guild.id);
  const [reportTargetName, setReportTargetName] = useState(guild.name);
  const [reportReason, setReportReason] = useState<
    'inappropriate_name' | 'harassment' | 'spam' | 'offensive_content' | 'other'
  >('inappropriate_name');
  const [reportDescription, setReportDescription] = useState('');
  const [isReporting, setIsReporting] = useState(false);

  const [blockedUsers, setBlockedUsers] = useState<UserBlock[]>([]);
  const [selectedUserToBlock, setSelectedUserToBlock] = useState('');
  const [isBlocking, setIsBlocking] = useState(false);

  const [confirmLeave, setConfirmLeave] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      getBlockedUsers(currentUserId)
        .then(setBlockedUsers)
        .catch(console.warn);
    }
  }, [isOpen, currentUserId]);

  if (!isOpen) return null;

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsReporting(true);
      setErrorMessage(null);
      playSound('click', soundEnabled);

      await submitModerationReport(
        currentUserId,
        reportTargetType,
        reportTargetId,
        reportTargetName,
        reportReason,
        reportDescription
      );

      playSound('achievement', soundEnabled);
      setStatusMessage('Report submitted securely for safety review.');
      setReportDescription('');
    } catch (err: any) {
      console.error('[SafetyReport] Failed:', err);
      setErrorMessage(err.message || 'Failed to file moderation report.');
      playSound('failure', soundEnabled);
    } finally {
      setIsReporting(false);
    }
  };

  const handleBlockUser = async () => {
    if (!selectedUserToBlock) return;
    const target = members.find((m) => m.userId === selectedUserToBlock);
    if (!target) return;

    try {
      setIsBlocking(true);
      playSound('click', soundEnabled);
      await blockUser(currentUserId, target.userId, target.displayName);
      setBlockedUsers((prev) => [
        ...prev,
        { targetUserId: target.userId, targetName: target.displayName, blockedAt: new Date().toISOString() }
      ]);
      setStatusMessage(`Blocked ${target.displayName}. Invitations from this user are filtered.`);
      setSelectedUserToBlock('');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to block user.');
    } finally {
      setIsBlocking(false);
    }
  };

  const handleUnblockUser = async (targetUserId: string) => {
    try {
      playSound('click', soundEnabled);
      await unblockUser(currentUserId, targetUserId);
      setBlockedUsers((prev) => prev.filter((b) => b.targetUserId !== targetUserId));
      setStatusMessage('User unblocked.');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to unblock.');
    }
  };

  const handleLeave = async () => {
    if (isOwner && guild.memberCount > 1) {
      setErrorMessage('Guild owners cannot leave while other members remain. Transfer ownership first.');
      playSound('failure', soundEnabled);
      return;
    }

    try {
      setIsLeaving(true);
      setErrorMessage(null);
      playSound('click', soundEnabled);
      await leaveGuild(guild.id, currentUserId);
      setConfirmLeave(false);
      onLeftGuild();
      onClose();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to leave guild.');
    } finally {
      setIsLeaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 animate-fadeIn select-none">
      <div className="relative w-full max-w-lg bg-[#121216] border border-[#24242C] rounded-[2px] p-6 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#24242C] pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#DC2626]">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-[#FAFAFA]">
                Guild Safety & Moderation
              </h2>
              <p className="text-xs text-[#A1A1AA] mt-0.5">
                Report content violations, manage blocked users, or leave guild.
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

        {/* Feedback */}
        {statusMessage && (
          <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#383844] text-[#FAFAFA] text-xs font-mono flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#DC2626] shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626] text-[#EF4444] text-xs font-mono flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Tab navigation */}
        <div className="flex border-b border-[#24242C] gap-2 text-xs font-mono overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('report')}
            className={`px-3 py-2.5 border-b-2 font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'report'
                ? 'border-[#DC2626] text-[#FAFAFA]'
                : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
            }`}
          >
            File Report
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('block')}
            className={`px-3 py-2.5 border-b-2 font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'block'
                ? 'border-[#DC2626] text-[#FAFAFA]'
                : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
            }`}
          >
            Blocklist ({blockedUsers.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('leave')}
            className={`px-3 py-2.5 border-b-2 font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'leave'
                ? 'border-[#DC2626] text-[#DC2626]'
                : 'border-transparent text-[#71717A] hover:text-[#DC2626]'
            }`}
          >
            Leave Guild
          </button>
        </div>

        {/* Tab 1: File Report */}
        {activeTab === 'report' && (
          <form onSubmit={handleSubmitReport} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              <div>
                <label className="text-[10px] text-[#71717A] uppercase tracking-wider block mb-1">
                  Report Target
                </label>
                <select
                  value={reportTargetType}
                  onChange={(e) => {
                    const t = e.target.value as any;
                    setReportTargetType(t);
                    if (t === 'guild') {
                      setReportTargetId(guild.id);
                      setReportTargetName(guild.name);
                    }
                  }}
                  className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3 py-2 text-[#FAFAFA] focus:outline-none focus:border-[#DC2626]"
                >
                  <option value="guild">This Guild ({guild.name})</option>
                  <option value="user">Specific Member</option>
                  <option value="invitation">Spam Invitation</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] text-[#71717A] uppercase tracking-wider block mb-1">
                  Violation Category
                </label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value as any)}
                  className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3 py-2 text-[#FAFAFA] focus:outline-none focus:border-[#DC2626]"
                >
                  <option value="inappropriate_name">Inappropriate Name</option>
                  <option value="harassment">Harassment or Abuse</option>
                  <option value="spam">Spamming / Recruitment Abuse</option>
                  <option value="offensive_content">Offensive Description</option>
                  <option value="other">Other Violation</option>
                </select>
              </div>
            </div>

            {reportTargetType === 'user' && (
              <div>
                <label className="text-[10px] text-[#71717A] uppercase tracking-wider block mb-1 font-mono">
                  Select Member
                </label>
                <select
                  onChange={(e) => {
                    const m = members.find((x) => x.userId === e.target.value);
                    if (m) {
                      setReportTargetId(m.userId);
                      setReportTargetName(m.displayName);
                    }
                  }}
                  className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3 py-2 text-[#FAFAFA] text-xs font-mono focus:outline-none focus:border-[#DC2626]"
                >
                  <option value="">Select member...</option>
                  {members
                    .filter((m) => m.userId !== currentUserId)
                    .map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.displayName} ({m.rank})
                      </option>
                    ))}
                </select>
              </div>
            )}

            <div>
              <label className="text-[10px] text-[#71717A] uppercase tracking-wider block mb-1 font-mono">
                Details (Private)
              </label>
              <textarea
                value={reportDescription}
                onChange={(e) => setReportDescription(e.target.value)}
                placeholder="Describe what occurred..."
                rows={3}
                required
                className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder-[#71717A] focus:outline-none focus:border-[#DC2626] resize-none"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={isReporting}
                className="px-5 py-2.5 min-h-[40px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{isReporting ? 'Submitting...' : 'Submit Report'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Tab 2: User Blocklist */}
        {activeTab === 'block' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] space-y-2.5">
              <label className="text-[10px] text-[#71717A] uppercase tracking-wider block font-mono">
                Block a Member
              </label>
              <div className="flex gap-2">
                <select
                  value={selectedUserToBlock}
                  onChange={(e) => setSelectedUserToBlock(e.target.value)}
                  className="flex-1 bg-[#08080A] border border-[#24242C] rounded-[2px] px-3 py-2 text-[#FAFAFA] text-xs font-mono focus:outline-none focus:border-[#DC2626]"
                >
                  <option value="">Select member to block...</option>
                  {members
                    .filter((m) => m.userId !== currentUserId)
                    .map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.displayName}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  onClick={handleBlockUser}
                  disabled={!selectedUserToBlock || isBlocking}
                  className="px-4 py-2 rounded-[2px] bg-[#19191F] hover:bg-[#DC2626] border border-[#24242C] hover:border-[#DC2626] text-[#FAFAFA] font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
                >
                  Block
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <h5 className="text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold">
                Blocked Users
              </h5>
              {blockedUsers.length === 0 ? (
                <p className="text-xs text-[#71717A] font-mono">No users currently blocked.</p>
              ) : (
                blockedUsers.map((b) => (
                  <div
                    key={b.targetUserId}
                    className="p-2.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] flex items-center justify-between text-xs font-mono"
                  >
                    <span className="text-[#FAFAFA] font-bold">{b.targetName}</span>
                    <button
                      type="button"
                      onClick={() => handleUnblockUser(b.targetUserId)}
                      className="text-[11px] text-[#DC2626] hover:text-[#FAFAFA] uppercase cursor-pointer"
                    >
                      Unblock
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Tab 3: Leave Guild */}
        {activeTab === 'leave' && (
          <div className="p-4 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626] space-y-3">
            <div className="flex items-center gap-2 text-[#DC2626]">
              <LogOut className="w-5 h-5" />
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider">
                Leave Guild
              </h4>
            </div>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Leaving <strong className="text-[#FAFAFA]">{guild.name}</strong> relinquishes your membership and active weekly mission participation. Your individual level, stats, logs, and coins remain untouched. A <strong className="text-[#FAFAFA]">24-hour rejoin cooldown</strong> applies to this guild after departure.
            </p>
            {isOwner && guild.memberCount > 1 && (
              <div className="flex items-center gap-2 text-xs text-[#DC2626] font-mono">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>As Guild Founder, transfer leadership to another member before leaving.</span>
              </div>
            )}
            <div className="pt-2">
              {!confirmLeave ? (
                <button
                  type="button"
                  onClick={() => setConfirmLeave(true)}
                  disabled={isLeaving || (isOwner && guild.memberCount > 1)}
                  className="px-5 py-2.5 min-h-[40px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Leave {guild.name}</span>
                </button>
              ) : (
                <div className="p-3 rounded-[2px] bg-[#08080A] border border-[#24242C] space-y-2.5">
                  <p className="text-xs font-mono text-[#FAFAFA]">
                    Confirm departure from {guild.name}? Personal ARISE progress stays intact.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLeave}
                      disabled={isLeaving}
                      className="px-4 py-2 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{isLeaving ? 'Leaving...' : 'Confirm Leave'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmLeave(false)}
                      disabled={isLeaving}
                      className="px-4 py-2 rounded-[2px] bg-[#121216] hover:bg-[#19191F] border border-[#24242C] text-[#A1A1AA] font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
