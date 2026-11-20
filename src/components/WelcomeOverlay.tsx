import React, { useEffect, useState } from 'react';

interface WelcomeOverlayProps {
  userName: string;
  missionDay: number;
  isFirstDayOrUnlock: boolean;
  onDismiss?: () => void;
}

export const WelcomeOverlay: React.FC<WelcomeOverlayProps> = ({
  userName,
  missionDay,
  isFirstDayOrUnlock,
  onDismiss
}) => {
  const [stage, setStage] = useState<'entering' | 'visible' | 'exiting' | 'gone'>('entering');

  useEffect(() => {
    const enterTimer = setTimeout(() => {
      setStage('visible');
    }, 50);

    const exitTimer = setTimeout(() => {
      setStage('exiting');
    }, 1600);

    const doneTimer = setTimeout(() => {
      setStage('gone');
      if (onDismiss) onDismiss();
    }, 1950);

    return () => {
      clearTimeout(enterTimer);
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [onDismiss]);

  if (stage === 'gone') return null;

  const title = isFirstDayOrUnlock
    ? `Welcome, ${userName}.`
    : `Welcome back, ${userName}.`;

  const subtitle = isFirstDayOrUnlock
    ? `Mission Day ${missionDay} begins now.`
    : `Mission Day ${missionDay}`;

  const isFadingOut = stage === 'exiting';
  const isEntering = stage === 'entering';

  return (
    <div
      id="arise-welcome-overlay"
      className={`fixed top-14 sm:top-6 left-1/2 -translate-x-1/2 z-50 pointer-events-none transition-all duration-200 ease-out select-none ${
        isEntering
          ? 'opacity-0 -translate-y-2'
          : isFadingOut
          ? 'opacity-0 -translate-y-1'
          : 'opacity-100 translate-y-0'
      }`}
    >
      <div className="bg-[#121216] border border-[#383844] rounded-[2px] px-5 py-3 flex items-center gap-4 max-w-sm sm:max-w-md shadow-[0_12px_32px_rgba(0,0,0,0.85)]">
        {/* Controlled red architectural signal mark */}
        <div className="w-6 h-6 bg-[#08080A] border border-red-600/50 flex items-center justify-center shrink-0">
          <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 text-red-500" fill="none">
            <path d="M8 2L14 13H2L8 2Z" stroke="currentColor" strokeWidth="1.5" />
            <rect x="7" y="7" width="2" height="3" fill="currentColor" />
          </svg>
        </div>

        <div className="w-px h-7 bg-[#24242C] shrink-0" />

        <div className="space-y-0.5 text-left">
          <h2 className="font-display text-xs sm:text-sm text-white tracking-wide leading-tight">
            {title}
          </h2>
          <p className="text-[11px] font-display text-red-400 tracking-wider tabular-nums">
            {subtitle}
          </p>
        </div>
      </div>
    </div>
  );
};
