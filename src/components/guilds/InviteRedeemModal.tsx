import React, { useState } from 'react';
import { X, KeyRound, CheckCircle2, AlertCircle } from 'lucide-react';
import { Guild } from '../../types/guild';
import { redeemGuildInvitation } from '../../services/guildService';
import { Character } from '../../types';
import { playSound } from '../../utils/sound';

interface InviteRedeemModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: { uid: string; displayName?: string | null; email?: string | null };
  character: Character;
  onJoinedGuild: (guild: Guild) => void;
  soundEnabled: boolean;
}

export const InviteRedeemModal: React.FC<InviteRedeemModalProps> = ({
  isOpen,
  onClose,
  user,
  character,
  onJoinedGuild,
  soundEnabled
}) => {
  const [inviteCode, setInviteCode] = useState('');
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = inviteCode.trim().toUpperCase();
    if (!cleanCode) {
      setErrorMessage('Please enter a valid invitation code.');
      playSound('failure', soundEnabled);
      return;
    }

    if (!user || !user.uid) {
      setErrorMessage('Google Authentication required. Sign in with Google to redeem an invite.');
      playSound('failure', soundEnabled);
      return;
    }

    try {
      setIsRedeeming(true);
      setErrorMessage(null);
      setSuccessMessage(null);
      playSound('click', soundEnabled);

      const guild = await redeemGuildInvitation(cleanCode, user, character);
      playSound('achievement', soundEnabled);
      setSuccessMessage(`Invitation redeemed. Welcome to ${guild.name}.`);

      setTimeout(() => {
        onJoinedGuild(guild);
        onClose();
      }, 1200);
    } catch (err: any) {
      console.error('[RedeemInvite] Error:', err);
      setErrorMessage(err.message || 'Invalid or expired invitation token.');
      playSound('failure', soundEnabled);
    } finally {
      setIsRedeeming(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 animate-fadeIn select-none">
      <div className="relative w-full max-w-md bg-[#121216] border border-[#24242C] rounded-[2px] p-6 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#24242C] pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#DC2626]">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-[#FAFAFA]">
                Redeem Private Invite
              </h2>
              <p className="text-xs text-[#A1A1AA] mt-0.5">
                Enter a recruitment token to join an unlisted or private guild.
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

        {/* Error / Success Alerts */}
        {errorMessage && (
          <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626] text-[#EF4444] text-xs font-mono flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#383844] text-[#FAFAFA] text-xs font-mono flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#DC2626] shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold">
              Invitation Token
            </label>
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder="e.g. SHA-K92B-X1F4"
              autoFocus
              required
              className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-4 py-3 text-sm text-[#FAFAFA] placeholder-[#71717A] font-mono tracking-widest uppercase focus:outline-none focus:border-[#DC2626] text-center"
            />
            <p className="text-[11px] text-[#71717A] font-mono text-center">
              Tokens are case-insensitive and verified atomically.
            </p>
          </div>

          <div className="pt-2 flex items-center gap-2.5 justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isRedeeming}
              className="px-4 py-2.5 min-h-[44px] rounded-[2px] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isRedeeming}
              className="px-5 py-2.5 min-h-[44px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4" />
              <span>{isRedeeming ? 'Verifying...' : 'Redeem & Join'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
