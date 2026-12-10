import React, { useState, useEffect } from 'react';
import {
  X,
  Crown,
  UserCheck,
  UserX,
  KeyRound,
  Trash2,
  Copy,
  Check,
  AlertTriangle,
  RefreshCw,
  Plus,
  Settings,
  Target,
  Globe,
  Lock,
  DoorOpen,
  CheckCircle2
} from 'lucide-react';
import {
  Guild,
  GuildMember,
  GuildJoinRequest,
  GuildInvitation,
  GuildRole,
  GuildEmblem,
  GuildEmblemConfig,
  GuildColor,
  GuildVisibility,
  GuildJoinPolicy,
  GuildFocus,
  GuildMission
} from '../../types/guild';
import {
  getGuildMembers,
  getGuildJoinRequests,
  respondToJoinRequest,
  updateMemberRole,
  transferGuildOwnership,
  kickMember,
  createGuildInvitation,
  getGuildInvitations,
  revokeGuildInvitation,
  disbandGuild,
  updateGuildSettings,
  configureWeeklyGuildMission
} from '../../services/guildService';
import {
  GUILD_EMBLEM_PALETTES,
  getRoleDisplayLabel,
  resolveGuildEmblemConfig
} from '../../data/guildSystemData';
import { GuildEmblemDesigner } from './GuildEmblemSvg';
import { ProfileAvatar } from '../ProfileAvatar';
import { playSound } from '../../utils/sound';

interface ManageGuildModalProps {
  isOpen: boolean;
  onClose: () => void;
  guild: Guild;
  activeMission?: GuildMission | null;
  currentUserId: string;
  currentUserRole: GuildRole;
  currentUserEquippedFrame?: string;
  onGuildUpdated: (updatedGuild: Guild) => void;
  onMissionUpdated?: (updatedMission: GuildMission) => void;
  onGuildDisbanded: () => void;
  soundEnabled: boolean;
}

const FOCUS_OPTIONS: GuildFocus[] = [
  'Study',
  'Fitness',
  'Faith',
  'Skills',
  'Productivity',
  'General Growth'
];

const MISSION_TEMPLATES = [
  { id: 'focus' as const, label: 'Collective Focus Mastery', unit: 'Hours', defaultTarget: 60 },
  { id: 'workout' as const, label: 'Physical Conditioning Surge', unit: 'Sessions', defaultTarget: 100 },
  { id: 'quests' as const, label: 'Daily Operations Sweep', unit: 'Quests', defaultTarget: 150 },
  { id: 'faith' as const, label: 'Sanctuary Devotion', unit: 'Sessions', defaultTarget: 70 },
  { id: 'skills' as const, label: 'Skill Capability Surge', unit: 'Milestones', defaultTarget: 80 }
];

export const ManageGuildModal: React.FC<ManageGuildModalProps> = ({
  isOpen,
  onClose,
  guild,
  activeMission,
  currentUserId,
  currentUserRole,
  currentUserEquippedFrame,
  onGuildUpdated,
  onMissionUpdated,
  onGuildDisbanded,
  soundEnabled
}) => {
  const [activeTab, setActiveTab] = useState<
    'members' | 'requests' | 'invites' | 'settings' | 'mission' | 'danger'
  >('members');
  const [members, setMembers] = useState<GuildMember[]>([]);
  const [requests, setRequests] = useState<GuildJoinRequest[]>([]);
  const [invitations, setInvitations] = useState<GuildInvitation[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [pendingConfirm, setPendingConfirm] = useState<{
    type: 'kick' | 'transfer' | 'disband';
    target?: GuildMember;
  } | null>(null);
  const [disbandConfirmText, setDisbandConfirmText] = useState('');

  const [inviteMaxUses, setInviteMaxUses] = useState(5);
  const [inviteDays, setInviteDays] = useState(7);

  const [editName, setEditName] = useState(guild.name);
  const [editMotto, setEditMotto] = useState(guild.motto || '');
  const [editDesc, setEditDesc] = useState(guild.description);
  const [editEmblem, setEditEmblem] = useState<GuildEmblem>(guild.emblem);
  const [editColor, setEditColor] = useState<GuildColor>(guild.color);
  const [editEmblemConfig, setEditEmblemConfig] = useState<GuildEmblemConfig>(() =>
    resolveGuildEmblemConfig(guild)
  );
  const [editVisibility, setEditVisibility] = useState<GuildVisibility>(guild.visibility);
  const [editJoinPolicy, setEditJoinPolicy] = useState<GuildJoinPolicy>(guild.joinPolicy);
  const [editFocus, setEditFocus] = useState<GuildFocus>(guild.focus || 'General Growth');
  const [editMaxMembers, setEditMaxMembers] = useState<number>(guild.maxMembers);

  const [missionCat, setMissionCat] = useState<'focus' | 'workout' | 'quests' | 'faith' | 'skills'>(
    (activeMission?.category as any) || 'focus'
  );
  const [missionTarget, setMissionTarget] = useState<number>(activeMission?.target || 60);

  const isOwner = currentUserRole === 'owner';
  const isOfficerOrOwner = isOwner || currentUserRole === 'officer';

  useEffect(() => {
    setEditName(guild.name);
    setEditMotto(guild.motto || '');
    setEditDesc(guild.description);
    setEditEmblem(guild.emblem);
    setEditColor(guild.color);
    setEditEmblemConfig(resolveGuildEmblemConfig(guild));
    setEditVisibility(guild.visibility);
    setEditJoinPolicy(guild.joinPolicy);
    setEditFocus(guild.focus || 'General Growth');
    setEditMaxMembers(guild.maxMembers);
  }, [guild]);

  useEffect(() => {
    if (activeMission) {
      if (['focus', 'workout', 'quests', 'faith', 'skills'].includes(activeMission.category)) {
        setMissionCat(activeMission.category as any);
      }
      setMissionTarget(activeMission.target);
    }
  }, [activeMission]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage(null);
      const [mems, reqs, invs] = await Promise.all([
        getGuildMembers(guild.id),
        isOfficerOrOwner ? getGuildJoinRequests(guild.id) : Promise.resolve([]),
        isOfficerOrOwner ? getGuildInvitations(guild.id) : Promise.resolve([])
      ]);
      setMembers(mems);
      setRequests(reqs);
      setInvitations(invs);
    } catch (err: any) {
      console.error('[ManageGuild] Load failed:', err);
      setErrorMessage('Failed to load management records.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setPendingConfirm(null);
      setDisbandConfirmText('');
      setStatusMessage(null);
      setErrorMessage(null);
      loadData();
    }
  }, [isOpen, guild.id]);

  if (!isOpen) return null;

  const handleRoleChange = async (targetUser: GuildMember, newRole: GuildRole) => {
    try {
      setActionInProgress(targetUser.userId);
      setErrorMessage(null);
      playSound('click', soundEnabled);
      const actor = members.find((m) => m.userId === currentUserId);
      await updateMemberRole(
        guild.id,
        targetUser.userId,
        newRole,
        currentUserId,
        actor?.displayName || 'Founder',
        targetUser.displayName
      );
      setMembers((prev) =>
        prev.map((m) => (m.userId === targetUser.userId ? { ...m, role: newRole } : m))
      );
      setStatusMessage(
        `Updated ${targetUser.displayName}'s role to ${getRoleDisplayLabel(newRole)}.`
      );
    } catch (err: any) {
      setErrorMessage(err.message || 'Role change rejected.');
    } finally {
      setActionInProgress(null);
    }
  };

  const handleTransferOwnership = async (targetUser: GuildMember) => {
    try {
      setActionInProgress(targetUser.userId);
      setErrorMessage(null);
      playSound('click', soundEnabled);
      await transferGuildOwnership(guild.id, currentUserId, targetUser.userId, targetUser.displayName);
      const updated = { ...guild, ownerId: targetUser.userId, ownerName: targetUser.displayName };
      onGuildUpdated(updated);
      setPendingConfirm(null);
      setStatusMessage(`Guild ownership transferred to ${targetUser.displayName}.`);
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Transfer failed.');
    } finally {
      setActionInProgress(null);
    }
  };

  const handleKickMember = async (targetUser: GuildMember) => {
    try {
      setActionInProgress(targetUser.userId);
      setErrorMessage(null);
      playSound('click', soundEnabled);
      await kickMember(guild.id, targetUser.userId);
      setMembers((prev) => prev.filter((m) => m.userId !== targetUser.userId));
      onGuildUpdated({ ...guild, memberCount: Math.max(1, guild.memberCount - 1) });
      setPendingConfirm(null);
      setStatusMessage(`Removed ${targetUser.displayName} from guild.`);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to remove member.');
    } finally {
      setActionInProgress(null);
    }
  };

  const handleRequestResponse = async (req: GuildJoinRequest, accept: boolean) => {
    try {
      setActionInProgress(req.userId);
      setErrorMessage(null);
      playSound('click', soundEnabled);
      const actor = members.find((m) => m.userId === currentUserId);
      await respondToJoinRequest(guild.id, req, accept, currentUserId, actor?.displayName || 'Officer');
      setRequests((prev) => prev.filter((r) => r.userId !== req.userId));
      if (accept) {
        onGuildUpdated({ ...guild, memberCount: guild.memberCount + 1 });
        setStatusMessage(`Accepted ${req.displayName}'s application.`);
        await loadData();
      } else {
        setStatusMessage(`Declined ${req.displayName}'s application.`);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Operation failed.');
    } finally {
      setActionInProgress(null);
    }
  };

  const handleGenerateInvite = async () => {
    try {
      setActionInProgress('create_invite');
      setErrorMessage(null);
      playSound('click', soundEnabled);
      const newInv = await createGuildInvitation(
        guild.id,
        guild.name,
        currentUserId,
        inviteMaxUses,
        inviteDays,
        guild.maxMembers
      );
      setInvitations((prev) => [newInv, ...prev]);
      setStatusMessage('Invitation token generated.');
    } catch (err: any) {
      setErrorMessage(err.message || 'Could not create invitation.');
    } finally {
      setActionInProgress(null);
    }
  };

  const handleRevokeInvite = async (code: string) => {
    try {
      setActionInProgress(code);
      setErrorMessage(null);
      playSound('click', soundEnabled);
      await revokeGuildInvitation(guild.id, code);
      setInvitations((prev) =>
        prev.map((i) => (i.code === code ? { ...i, status: 'revoked' } : i))
      );
      setStatusMessage('Invitation token revoked.');
    } catch (err: any) {
      setErrorMessage(err.message || 'Could not revoke invitation.');
    } finally {
      setActionInProgress(null);
    }
  };

  const copyInviteToClipboard = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    playSound('click', soundEnabled);
    setTimeout(() => setCopiedCode(null), 2500);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setActionInProgress('save_settings');
      setErrorMessage(null);
      playSound('click', soundEnabled);

      const matchedPalette =
        GUILD_EMBLEM_PALETTES.find((p) => p.id === editEmblemConfig.paletteId) ||
        GUILD_EMBLEM_PALETTES[0];

      const updated = await updateGuildSettings(guild, {
        name: editName,
        motto: editMotto,
        description: editDesc,
        emblem: editEmblemConfig.icon || editEmblem,
        color: matchedPalette.legacyColor || editColor,
        emblemConfig: editEmblemConfig,
        visibility: editVisibility,
        joinPolicy: editJoinPolicy,
        focus: editFocus,
        maxMembers: editMaxMembers
      });
      onGuildUpdated(updated);
      playSound('achievement', soundEnabled);
      setStatusMessage('Guild settings updated and saved.');
    } catch (err: any) {
      setErrorMessage(err.message || 'Could not update guild settings.');
      playSound('failure', soundEnabled);
    } finally {
      setActionInProgress(null);
    }
  };

  const handleSaveMissionConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setActionInProgress('save_mission');
      setErrorMessage(null);
      playSound('click', soundEnabled);
      const actor = members.find((m) => m.userId === currentUserId);

      const updatedMission = await configureWeeklyGuildMission(
        guild.id,
        missionCat,
        missionTarget,
        currentUserId,
        actor?.displayName || 'Officer'
      );
      if (onMissionUpdated) {
        onMissionUpdated(updatedMission);
      }
      playSound('achievement', soundEnabled);
      setStatusMessage(`Weekly operation updated: ${updatedMission.title}.`);
    } catch (err: any) {
      setErrorMessage(err.message || 'Could not update weekly mission.');
      playSound('failure', soundEnabled);
    } finally {
      setActionInProgress(null);
    }
  };

  const handleDisband = async () => {
    if (disbandConfirmText.trim().toUpperCase() !== guild.code.toUpperCase()) {
      setErrorMessage(`Enter guild short code "${guild.code}" to confirm permanent disband.`);
      return;
    }
    try {
      setActionInProgress('disband');
      setErrorMessage(null);
      playSound('failure', soundEnabled);
      await disbandGuild(guild, currentUserId);
      onGuildDisbanded();
      onClose();
    } catch (err: any) {
      setErrorMessage(err.message || 'Could not disband guild.');
    } finally {
      setActionInProgress(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 animate-fadeIn select-none">
      <div className="relative w-full max-w-2xl bg-[#121216] border border-[#24242C] rounded-[2px] p-6 space-y-5 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#24242C] pb-4 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-[#DC2626] uppercase font-bold">
                {currentUserRole} Console
              </span>
              <span className="text-[#71717A]" aria-hidden="true">·</span>
              <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-[#FAFAFA]">
                Guild Management
              </h2>
            </div>
            <p className="text-xs text-[#A1A1AA] mt-0.5 font-mono">
              <strong className="text-[#FAFAFA]">{guild.name}</strong> · Code: {guild.code}
            </p>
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

        {/* Status / Error feedback */}
        {statusMessage && (
          <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#383844] text-[#FAFAFA] text-xs font-mono flex items-center gap-2 shrink-0">
            <CheckCircle2 className="w-4 h-4 text-[#DC2626] shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626] text-[#EF4444] text-xs font-mono flex items-center gap-2 shrink-0">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Inline Confirmation Prompt */}
        {pendingConfirm && pendingConfirm.target && (
          <div className="p-3.5 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626] space-y-2.5 shrink-0">
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#FAFAFA]">
              <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
              <span>
                {pendingConfirm.type === 'transfer'
                  ? `Transfer Guild Ownership to ${pendingConfirm.target.displayName}?`
                  : `Remove ${pendingConfirm.target.displayName} from ${guild.name}?`}
              </span>
            </div>
            <p className="text-xs text-[#A1A1AA]">
              {pendingConfirm.type === 'transfer'
                ? 'You will step down to Officer and relinquish owner privileges.'
                : 'This member will lose guild access immediately.'}
            </p>
            <div className="flex items-center gap-2 justify-end">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="px-3 py-1.5 rounded-[2px] text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionInProgress === pendingConfirm.target.userId}
                onClick={() => {
                  if (pendingConfirm.type === 'transfer') {
                    handleTransferOwnership(pendingConfirm.target!);
                  } else {
                    handleKickMember(pendingConfirm.target!);
                  }
                }}
                className="px-3.5 py-1.5 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-mono font-bold uppercase cursor-pointer"
              >
                {pendingConfirm.type === 'transfer' ? 'Confirm Transfer' : 'Confirm Removal'}
              </button>
            </div>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex border-b border-[#24242C] shrink-0 gap-1 text-xs font-mono overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('members')}
            className={`px-3 py-2.5 border-b-2 font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
              activeTab === 'members'
                ? 'border-[#DC2626] text-[#FAFAFA]'
                : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
            }`}
          >
            Members ({members.length})
          </button>

          {isOfficerOrOwner && (
            <button
              type="button"
              onClick={() => setActiveTab('requests')}
              className={`px-3 py-2.5 border-b-2 font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                activeTab === 'requests'
                  ? 'border-[#DC2626] text-[#FAFAFA]'
                  : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
              }`}
            >
              <span>Requests</span>
              {requests.length > 0 && (
                <span className="text-[#DC2626] tabular-nums">({requests.length})</span>
              )}
            </button>
          )}

          {isOfficerOrOwner && (
            <button
              type="button"
              onClick={() => setActiveTab('invites')}
              className={`px-3 py-2.5 border-b-2 font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                activeTab === 'invites'
                  ? 'border-[#DC2626] text-[#FAFAFA]'
                  : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
              }`}
            >
              Invites ({invitations.filter((i) => i.status === 'active').length})
            </button>
          )}

          {isOfficerOrOwner && (
            <button
              type="button"
              onClick={() => setActiveTab('mission')}
              className={`px-3 py-2.5 border-b-2 font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'mission'
                  ? 'border-[#DC2626] text-[#FAFAFA]'
                  : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              <span>Mission</span>
            </button>
          )}

          {isOwner && (
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`px-3 py-2.5 border-b-2 font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'settings'
                  ? 'border-[#DC2626] text-[#FAFAFA]'
                  : 'border-transparent text-[#71717A] hover:text-[#A1A1AA]'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Settings</span>
            </button>
          )}

          {isOwner && (
            <button
              type="button"
              onClick={() => setActiveTab('danger')}
              className={`px-3 py-2.5 border-b-2 font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                activeTab === 'danger'
                  ? 'border-[#DC2626] text-[#DC2626]'
                  : 'border-transparent text-[#71717A] hover:text-[#DC2626]'
              }`}
            >
              Disband
            </button>
          )}
        </div>

        {/* Tab 1: Member Roster Management */}
        {activeTab === 'members' && (
          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 min-h-[260px]">
            {isLoading ? (
              <div className="py-12 text-center space-y-2 text-[#A1A1AA] font-mono text-xs">
                <RefreshCw className="w-5 h-5 mx-auto animate-spin text-[#DC2626]" />
                <span>Loading roster...</span>
              </div>
            ) : (
              members.map((m) => {
                const isTargetSelf = m.userId === currentUserId;
                const canManageThisUser = isOwner || (currentUserRole === 'officer' && m.role === 'member');

                return (
                  <div
                    key={m.userId}
                    className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <ProfileAvatar
                        avatar={m.avatar}
                        name={m.displayName}
                        equippedFrame={
                          isTargetSelf
                            ? currentUserEquippedFrame || m.equippedFrame || 'frame_default'
                            : m.equippedFrame || 'frame_default'
                        }
                        size="xs"
                      />
                      <div>
                        <div className="flex items-center gap-2 text-xs">
                          <h4 className="font-bold text-[#FAFAFA]">
                            {m.displayName}
                          </h4>
                          {isTargetSelf && (
                            <span className="text-[10px] font-mono text-[#DC2626] font-bold">
                              YOU
                            </span>
                          )}
                          <span className="text-[#71717A]" aria-hidden="true">·</span>
                          <span
                            className={`text-[10px] font-mono uppercase font-bold inline-flex items-center gap-1 ${
                              m.role === 'owner'
                                ? 'text-[#DC2626]'
                                : m.role === 'officer'
                                ? 'text-[#FAFAFA]'
                                : 'text-[#71717A]'
                            }`}
                          >
                            {m.role === 'owner' && <Crown className="w-3 h-3" />}
                            <span>{getRoleDisplayLabel(m.role)}</span>
                          </span>
                        </div>
                        <p className="text-[11px] font-mono tabular-nums text-[#71717A] mt-0.5">
                          {m.rank} · LVL {m.level} · {m.totalContributions || 0} Contributions
                        </p>
                      </div>
                    </div>

                    {canManageThisUser && !isTargetSelf && (
                      <div className="flex items-center gap-1.5 self-end sm:self-auto">
                        {isOwner && (
                          <>
                            {m.role === 'member' ? (
                              <button
                                type="button"
                                onClick={() => handleRoleChange(m, 'officer')}
                                disabled={actionInProgress === m.userId}
                                className="px-2.5 py-1.5 rounded-[2px] bg-[#121216] hover:bg-[#19191F] border border-[#383844] text-[#FAFAFA] font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
                              >
                                Promote
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleRoleChange(m, 'member')}
                                disabled={actionInProgress === m.userId}
                                className="px-2.5 py-1.5 rounded-[2px] bg-[#121216] hover:bg-[#19191F] border border-[#24242C] text-[#A1A1AA] font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
                              >
                                Demote
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => setPendingConfirm({ type: 'transfer', target: m })}
                              disabled={actionInProgress === m.userId}
                              title="Transfer Ownership"
                              className="px-2.5 py-1.5 rounded-[2px] bg-[#121216] hover:bg-[#19191F] border border-[#383844] hover:border-[#DC2626] text-[#FAFAFA] font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
                            >
                              Pass Crown
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => setPendingConfirm({ type: 'kick', target: m })}
                          disabled={actionInProgress === m.userId}
                          title="Remove from Guild"
                          className="p-1.5 rounded-[2px] bg-[#121216] hover:bg-[#DC2626] border border-[#24242C] hover:border-[#DC2626] text-[#DC2626] hover:text-white transition-colors cursor-pointer"
                        >
                          <UserX className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Tab 2: Join Requests */}
        {activeTab === 'requests' && (
          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 min-h-[260px]">
            {requests.length === 0 ? (
              <div className="py-12 text-center space-y-1.5 border border-dashed border-[#24242C] rounded-[2px] bg-[#0B0B0E]">
                <UserCheck className="w-7 h-7 mx-auto text-[#71717A]" />
                <h4 className="text-xs font-mono font-bold text-[#A1A1AA] uppercase">No Pending Applications</h4>
                <p className="text-xs text-[#71717A]">
                  Incoming membership requests will appear here for review.
                </p>
              </div>
            ) : (
              requests.map((r) => (
                <div
                  key={r.userId}
                  className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <ProfileAvatar
                      avatar={r.avatar}
                      name={r.displayName}
                      equippedFrame={r.equippedFrame || 'frame_default'}
                      size="xs"
                    />
                    <div>
                      <h4 className="text-xs font-bold text-[#FAFAFA]">
                        {r.displayName}
                      </h4>
                      <p className="text-[11px] font-mono tabular-nums text-[#71717A] mt-0.5">
                        {r.rank} · LVL {r.level} · Applied {new Date(r.requestedAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRequestResponse(r, true)}
                      disabled={actionInProgress === r.userId}
                      className="px-3 py-1.5 rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Accept</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRequestResponse(r, false)}
                      disabled={actionInProgress === r.userId}
                      className="px-3 py-1.5 rounded-[2px] bg-[#121216] hover:bg-[#19191F] text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#24242C] font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 3: Invitations Generator */}
        {activeTab === 'invites' && (
          <div className="flex-1 overflow-y-auto space-y-4 pr-1 min-h-[260px]">
            <div className="p-4 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] space-y-3">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[#FAFAFA] flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#DC2626]" />
                Generate Private Invite Token
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                <div>
                  <label className="text-[10px] text-[#71717A] uppercase tracking-wider block mb-1">
                    Redemption Limit
                  </label>
                  <select
                    value={inviteMaxUses}
                    onChange={(e) => setInviteMaxUses(Number(e.target.value))}
                    className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3 py-2 text-[#FAFAFA] focus:outline-none focus:border-[#DC2626]"
                  >
                    <option value={1}>Single Use (1 Member)</option>
                    <option value={5}>5 Members</option>
                    <option value={10}>10 Members</option>
                    <option value={25}>25 Members</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] text-[#71717A] uppercase tracking-wider block mb-1">
                    Validity Duration
                  </label>
                  <select
                    value={inviteDays}
                    onChange={(e) => setInviteDays(Number(e.target.value))}
                    className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3 py-2 text-[#FAFAFA] focus:outline-none focus:border-[#DC2626]"
                  >
                    <option value={1}>24 Hours</option>
                    <option value={7}>7 Days (Standard)</option>
                    <option value={30}>30 Days</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGenerateInvite}
                disabled={actionInProgress === 'create_invite'}
                className="w-full py-2.5 min-h-[40px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>Generate Invite Token</span>
              </button>
            </div>

            <div className="space-y-2">
              <h5 className="text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold">
                Issued Tokens
              </h5>
              {invitations.length === 0 ? (
                <p className="text-xs text-[#71717A] font-mono">No tokens issued yet.</p>
              ) : (
                invitations.map((inv) => {
                  const isRevoked = inv.status === 'revoked';
                  const isExhausted = inv.status === 'exhausted' || inv.usedCount >= inv.maxUses;
                  const isExpired = new Date(inv.expiresAt) < new Date();

                  return (
                    <div
                      key={inv.code}
                      className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] flex items-center justify-between gap-3 text-xs font-mono"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#FAFAFA] text-sm tracking-widest">
                            {inv.code}
                          </span>
                          <span className="text-[#71717A]" aria-hidden="true">·</span>
                          {isRevoked ? (
                            <span className="text-[10px] text-[#DC2626] font-bold uppercase">REVOKED</span>
                          ) : isExhausted ? (
                            <span className="text-[10px] text-[#71717A] uppercase">EXHAUSTED</span>
                          ) : isExpired ? (
                            <span className="text-[10px] text-[#71717A] uppercase">EXPIRED</span>
                          ) : (
                            <span className="text-[10px] text-[#FAFAFA] font-bold uppercase">ACTIVE</span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#71717A] mt-0.5 tabular-nums">
                          Redeemed: {inv.usedCount}/{inv.maxUses} · Expires:{' '}
                          {new Date(inv.expiresAt).toLocaleDateString()}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => copyInviteToClipboard(inv.code)}
                          title="Copy Token"
                          className="p-2 rounded-[2px] bg-[#121216] hover:bg-[#19191F] text-[#FAFAFA] border border-[#24242C] hover:border-[#383844] transition-colors cursor-pointer"
                        >
                          {copiedCode === inv.code ? (
                            <Check className="w-3.5 h-3.5 text-[#DC2626]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {!isRevoked && (
                          <button
                            type="button"
                            onClick={() => handleRevokeInvite(inv.code)}
                            title="Revoke Token"
                            className="p-2 rounded-[2px] bg-[#121216] hover:bg-[#DC2626] text-[#DC2626] hover:text-white border border-[#24242C] hover:border-[#DC2626] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Tab 4: Weekly Mission Configuration */}
        {activeTab === 'mission' && isOfficerOrOwner && (
          <form onSubmit={handleSaveMissionConfig} className="flex-1 overflow-y-auto space-y-4 pr-1 min-h-[260px]">
            <div className="p-4 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] space-y-3">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[#FAFAFA] flex items-center gap-2">
                <Target className="w-4 h-4 text-[#DC2626]" />
                Configure Weekly Cooperative Mission
              </h4>
              <p className="text-xs text-[#A1A1AA]">
                Select the weekly mission directive and collective guild target.
              </p>

              <div className="space-y-2">
                {MISSION_TEMPLATES.map((tpl) => {
                  const selected = missionCat === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setMissionCat(tpl.id);
                        setMissionTarget(tpl.defaultTarget);
                      }}
                      className={`w-full p-3 rounded-[2px] border text-left flex items-center justify-between transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA]'
                          : 'border-[#24242C] bg-[#08080A] text-[#A1A1AA] hover:border-[#383844]'
                      }`}
                    >
                      <span className="text-xs font-mono font-bold">{tpl.label}</span>
                      <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
                        Default: {tpl.defaultTarget} {tpl.unit}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5 pt-2">
                <label className="text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] block">
                  Collective Target ({MISSION_TEMPLATES.find((t) => t.id === missionCat)?.unit || 'Units'})
                </label>
                <input
                  type="number"
                  min={10}
                  max={1000}
                  value={missionTarget}
                  onChange={(e) => setMissionTarget(Number(e.target.value))}
                  className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3.5 py-2.5 text-xs font-mono tabular-nums text-[#FAFAFA] focus:outline-none focus:border-[#DC2626]"
                />
              </div>

              <button
                type="submit"
                disabled={actionInProgress === 'save_mission'}
                className="w-full py-2.5 min-h-[40px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
              >
                {actionInProgress === 'save_mission' ? 'Updating...' : 'Save Weekly Mission'}
              </button>
            </div>
          </form>
        )}

        {/* Tab 5: Guild Settings */}
        {activeTab === 'settings' && isOwner && (
          <form onSubmit={handleSaveSettings} className="flex-1 overflow-y-auto space-y-4 pr-1 min-h-[260px]">
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold block">
                Guild Name
              </label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                maxLength={30}
                required
                className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#DC2626]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold block">
                Motto
              </label>
              <input
                type="text"
                value={editMotto}
                onChange={(e) => setEditMotto(e.target.value)}
                maxLength={80}
                placeholder="Guild motto..."
                className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder-[#71717A] focus:outline-none focus:border-[#DC2626]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold block">
                Description
              </label>
              <textarea
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                rows={2}
                maxLength={250}
                required
                className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#DC2626] resize-none"
              />
            </div>

            <div className="space-y-1.5 pt-1">
              <label className="text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold block">
                SVG Emblem Designer
              </label>
              <GuildEmblemDesigner
                value={editEmblemConfig}
                onChange={(next) => {
                  setEditEmblemConfig(next);
                  setEditEmblem(next.icon);
                }}
                tier={guild.level || 1}
                compact
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold block">
                  Visibility
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditVisibility('public')}
                    className={`p-2 rounded-[2px] border text-xs font-mono flex items-center justify-center gap-1.5 cursor-pointer ${
                      editVisibility === 'public'
                        ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA] font-bold'
                        : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA]'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>PUBLIC</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditVisibility('private')}
                    className={`p-2 rounded-[2px] border text-xs font-mono flex items-center justify-center gap-1.5 cursor-pointer ${
                      editVisibility === 'private'
                        ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA] font-bold'
                        : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA]'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>PRIVATE</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold block">
                  Admission Policy
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditJoinPolicy('open')}
                    className={`p-2 rounded-[2px] border text-xs font-mono flex items-center justify-center gap-1.5 cursor-pointer ${
                      editJoinPolicy === 'open'
                        ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA] font-bold'
                        : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA]'
                    }`}
                  >
                    <DoorOpen className="w-3.5 h-3.5" />
                    <span>OPEN</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditJoinPolicy('request')}
                    className={`p-2 rounded-[2px] border text-xs font-mono flex items-center justify-center gap-1.5 cursor-pointer ${
                      editJoinPolicy === 'request'
                        ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA] font-bold'
                        : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA]'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>REQUEST</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold block">
                  Guild Focus
                </label>
                <select
                  value={editFocus}
                  onChange={(e) => setEditFocus(e.target.value as GuildFocus)}
                  className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3 py-2 text-xs font-mono text-[#FAFAFA] focus:outline-none focus:border-[#DC2626]"
                >
                  {FOCUS_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold block">
                  Capacity Limit
                </label>
                <select
                  value={editMaxMembers}
                  onChange={(e) => setEditMaxMembers(Number(e.target.value))}
                  className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3 py-2 text-xs font-mono text-[#FAFAFA] focus:outline-none focus:border-[#DC2626]"
                >
                  {[15, 25, 40].map((cap) => (
                    <option key={cap} value={cap} disabled={cap < guild.memberCount}>
                      {cap} Slots
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={actionInProgress === 'save_settings'}
              className="w-full py-2.5 min-h-[40px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
            >
              {actionInProgress === 'save_settings' ? 'Saving Changes...' : 'Save Settings'}
            </button>
          </form>
        )}

        {/* Tab 6: Disband */}
        {activeTab === 'danger' && isOwner && (
          <div className="flex-1 overflow-y-auto space-y-4 pr-1 min-h-[260px]">
            <div className="p-4 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626] space-y-3">
              <div className="flex items-center gap-2 text-[#DC2626]">
                <AlertTriangle className="w-5 h-5" />
                <h4 className="text-xs font-mono font-bold uppercase tracking-wider">
                  Permanent Guild Dissolution
                </h4>
              </div>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                Disbanding <strong className="text-[#FAFAFA]">{guild.name}</strong> removes all members, releases the name and short code, and ends guild missions. Personal XP, stats, and coins remain intact.
              </p>
              <div className="space-y-1.5">
                <label className="text-[11px] font-mono text-[#A1A1AA] block">
                  Type <strong className="text-[#FAFAFA]">{guild.code}</strong> to authorize permanent disband:
                </label>
                <input
                  type="text"
                  value={disbandConfirmText}
                  onChange={(e) => setDisbandConfirmText(e.target.value)}
                  placeholder={guild.code}
                  className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3.5 py-2.5 text-xs font-mono text-[#FAFAFA] uppercase focus:outline-none focus:border-[#DC2626]"
                />
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleDisband}
                  disabled={
                    actionInProgress === 'disband' ||
                    disbandConfirmText.trim().toUpperCase() !== guild.code.toUpperCase()
                  }
                  className="px-5 py-2.5 min-h-[40px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-40"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{actionInProgress === 'disband' ? 'Disbanding...' : 'Disband Guild'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
