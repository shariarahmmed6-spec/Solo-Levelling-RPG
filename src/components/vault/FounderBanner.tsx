import React, { useState } from 'react';
import { Shield, Award, CheckCircle2, Key, Bookmark, Lock, Loader2, AlertCircle } from 'lucide-react';
import { playSound } from '../../utils/sound';

interface FounderBannerProps {
  isClaimed: boolean;
  isAuthenticated?: boolean;
  onClaim: () => Promise<{ success: boolean; error?: string }> | { success: boolean; error?: string } | void;
  soundEnabled: boolean;
}

export const FounderBanner: React.FC<FounderBannerProps> = ({
  isClaimed,
  isAuthenticated = false,
  onClaim,
  soundEnabled
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleClaim = async () => {
    if (isClaimed || isSubmitting) return;

    if (!isAuthenticated) {
      playSound('failure', soundEnabled);
      setStatusMessage('Sign in with a verified Google account to verify Founder Collection Cohort 001 eligibility.');
      return;
    }

    setIsSubmitting(true);
    setStatusMessage(null);
    try {
      const res = await onClaim();
      if (res && !res.success) {
        playSound('failure', soundEnabled);
        setStatusMessage(res.error || 'Unable to verify Founder Collection eligibility.');
        return;
      }
      playSound('achievement', soundEnabled);
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate?.([60, 100, 150]);
      }
    } catch (err: any) {
      playSound('failure', soundEnabled);
      setStatusMessage(err?.message || 'Founder verification failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="rounded-[2px] border border-[#DC2626]/60 bg-[#121216] p-5 space-y-3">
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[#DC2626] font-mono text-[11px] tracking-[0.14em] uppercase font-semibold">
            <Bookmark className="w-3.5 h-3.5" />
            <span>Founder Vanguard Archive · Cohort 001</span>
          </div>
          <h3 className="font-display text-base text-[#FAFAFA] tracking-tight">
            First 1,000 Operators Legacy Allocation
          </h3>
          <p className="text-xs text-[#A1A1AA] max-w-2xl leading-relaxed">
            Claim your permanent archival identifiers. Restricted to verified ARISE Cloud accounts; zero pay-to-win advantage.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-mono text-[#A1A1AA]">
            <span className="inline-flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>Fragment #001: Genesis Seed</span>
            </span>
            <span className="text-[#383844]">·</span>
            <span className="inline-flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>Title: System Founder</span>
            </span>
            <span className="text-[#383844]">·</span>
            <span className="inline-flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>Frame: Founder Vanguard 001</span>
            </span>
          </div>
        </div>

        <div className="w-full lg:w-auto shrink-0">
          {isClaimed ? (
            <div className="min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#FAFAFA] font-mono text-xs font-semibold uppercase tracking-wider">
              <CheckCircle2 className="w-4 h-4 text-[#DC2626]" />
              <span>Founder Archive Claimed</span>
            </div>
          ) : !isAuthenticated ? (
            <button
              type="button"
              onClick={() => void handleClaim()}
              className="w-full lg:w-auto min-h-[44px] py-2.5 px-5 rounded-[2px] font-mono text-xs font-semibold tracking-wider uppercase bg-[#0B0B0E] border border-[#383844] hover:border-[#DC2626]/60 text-[#A1A1AA] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>Verified Account Required</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void handleClaim()}
              className="w-full lg:w-auto min-h-[44px] py-2.5 px-5 rounded-[2px] font-mono text-xs font-semibold tracking-wider uppercase bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-[#FAFAFA] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Shield className="w-4 h-4" />
              )}
              <span>{isSubmitting ? 'Verifying Allocation' : 'Claim Founder Legacy'}</span>
            </button>
          )}
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="flex items-center gap-2 px-3 py-2 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626]/50 text-[#FAFAFA] font-mono text-[11px]"
        >
          <AlertCircle className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}
    </div>
  );
};
