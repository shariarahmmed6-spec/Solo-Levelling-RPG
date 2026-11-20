import React, { useEffect, useState } from 'react';
import { playSound } from '../utils/sound';

interface SystemUnlockTransitionProps {
  onComplete: () => void;
  soundEnabled?: boolean;
  startPhase?: 1 | 2;
}

export const SystemUnlockTransition: React.FC<SystemUnlockTransitionProps> = ({
  onComplete,
  soundEnabled = true,
  startPhase = 1
}) => {
  const [phase, setPhase] = useState<'lock' | 'compression' | 'unlock'>(
    startPhase === 2 ? 'compression' : 'lock'
  );

  useEffect(() => {
    if (startPhase === 1) {
      playSound('missionStart', soundEnabled);

      const timerPhase2 = setTimeout(() => {
        setPhase('compression');
      }, 200);

      const timerPhase3 = setTimeout(() => {
        setPhase('unlock');
      }, 500);

      const timerDone = setTimeout(() => {
        onComplete();
      }, 800);

      return () => {
        clearTimeout(timerPhase2);
        clearTimeout(timerPhase3);
        clearTimeout(timerDone);
      };
    } else {
      const timerPhase3 = setTimeout(() => {
        setPhase('unlock');
      }, 300);

      const timerDone = setTimeout(() => {
        onComplete();
      }, 600);

      return () => {
        clearTimeout(timerPhase3);
        clearTimeout(timerDone);
      };
    }
  }, [onComplete, soundEnabled, startPhase]);

  return (
    <div
      id="arise-system-unlock-overlay"
      className="fixed inset-0 z-[100] flex items-center justify-center pointer-events-none select-none overflow-hidden"
    >
      {/* Obsidian architectural veil */}
      <div
        className={`absolute inset-0 bg-[#060608] transition-opacity duration-300 ease-out ${
          phase === 'unlock' ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:4rem_4rem]" />
      </div>

      {/* Brutalist horizontal aperture & geometric diamond frame */}
      <div className="relative flex flex-col items-center justify-center pointer-events-none w-full max-w-md px-8">
        <div
          className={`w-16 h-16 border border-red-600/80 flex items-center justify-center transition-all duration-300 ease-out ${
            phase === 'lock'
              ? 'scale-100 opacity-80'
              : phase === 'compression'
              ? 'scale-90 opacity-100 bg-[#121216]'
              : 'scale-125 opacity-0'
          }`}
        >
          <svg viewBox="0 0 24 24" className="w-7 h-7 text-white" fill="none">
            <path d="M12 3L21 19H3L12 3Z" stroke="currentColor" strokeWidth="1.75" />
            <path d="M12 10V15" stroke="#DC2626" strokeWidth="2" />
          </svg>
        </div>

        {/* Crisp horizontal red laser horizon */}
        <div
          className={`mt-6 h-[2px] bg-red-600 transition-all duration-300 ease-out ${
            phase === 'lock'
              ? 'w-12 opacity-60'
              : phase === 'compression'
              ? 'w-full opacity-100'
              : 'w-full scale-x-150 opacity-0'
          }`}
        />

        <span
          className={`mt-3 font-display text-[11px] tracking-[0.28em] uppercase text-zinc-200 transition-opacity duration-200 ${
            phase === 'unlock' ? 'opacity-0' : 'opacity-100'
          }`}
        >
          ARISE OS INITIALIZED
        </span>
      </div>
    </div>
  );
};
