import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Square, Pause, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { playSound } from '../utils/sound';

interface FocusModeProps {
  onCompleteSession: (minutes: number, xpEarned: number, coinsEarned: number) => void;
  soundEnabled: boolean;
}

export default function FocusMode({ onCompleteSession, soundEnabled }: FocusModeProps) {
  const [duration, setDuration] = useState<number>(25);
  const [timeLeft, setTimeLeft] = useState<number>(25 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [rewardsCollected, setRewardsCollected] = useState<{ xp: number; coins: number } | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const computeFocusRewards = (mins: number) => {
    const xp = Math.max(10, Math.round(mins * 0.75) + (mins >= 45 ? 10 : mins >= 25 ? 5 : 0));
    const coins = Math.max(5, Math.round(mins * 0.45));
    return { xp, coins };
  };

  const handleFinished = useCallback(() => {
    setIsRunning(false);
    setIsPaused(false);
    setIsCompleted(true);

    const { xp: xpReward, coins: coinsReward } = computeFocusRewards(duration);

    setRewardsCollected({ xp: xpReward, coins: coinsReward });
    onCompleteSession(duration, xpReward, coinsReward);
    playSound('levelUp', soundEnabled);
  }, [duration, onCompleteSession, soundEnabled]);

  useEffect(() => {
    if (!isRunning && !isPaused) {
      setTimeLeft(duration * 60);
    }
  }, [duration, isRunning, isPaused]);

  useEffect(() => {
    if (isRunning) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            handleFinished();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRunning, handleFinished]);

  const handleStart = () => {
    setIsRunning(true);
    setIsPaused(false);
    setIsCompleted(false);
    setRewardsCollected(null);
    playSound('missionStart', soundEnabled);
  };

  const handlePause = () => {
    setIsRunning(false);
    setIsPaused(true);
    playSound('click', soundEnabled);
  };

  const handleStop = () => {
    setIsRunning(false);
    setIsPaused(false);
    setTimeLeft(duration * 60);
    playSound('failure', soundEnabled);
  };

  const formatTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const percentLeft = (timeLeft / Math.max(1, duration * 60)) * 100;
  const circumference = 2 * Math.PI * 44;

  return (
    <div className="space-y-6">
      {/* Header & Interval Selectors */}
      <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6">
        <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
          <div className="space-y-1">
            <h2 className="font-display text-lg text-[#FAFAFA] tracking-tight">
              Deep Work Focus Console
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              Lock uninterrupted cognitive blocks. Eliminate distractions and accumulate verified discipline XP.
            </p>
          </div>

          <div className="flex gap-1.5 font-mono text-xs shrink-0">
            {[15, 25, 45, 60].map((mins) => (
              <button
                type="button"
                key={mins}
                disabled={isRunning || isPaused}
                onClick={() => {
                  setDuration(mins);
                  setTimeLeft(mins * 60);
                  playSound('click', soundEnabled);
                }}
                className={`min-h-[44px] px-4 py-2 rounded-[2px] border text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors tabular-nums ${
                  duration === mins
                    ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA]'
                    : 'bg-[#0B0B0E] border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA] disabled:opacity-40'
                }`}
              >
                {mins}M
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Precision Countdown Gauge */}
        <div className="md:col-span-2 bg-[#121216] border border-[#24242C] rounded-[2px] p-8 flex flex-col items-center justify-center min-h-[400px]">
          <div className="relative w-64 h-64 flex items-center justify-center select-none">
            <svg className="absolute w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="44" fill="none" stroke="#24242C" strokeWidth="2.5" />
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="none"
                stroke="#DC2626"
                strokeWidth="3"
                strokeDasharray={circumference}
                strokeDashoffset={circumference - (circumference * percentLeft) / 100}
                strokeLinecap="butt"
                className="transition-all duration-300"
              />
            </svg>

            <div className="text-center space-y-1.5 relative z-10">
              <span className="text-[10px] font-mono text-[#71717A] tracking-[0.16em] uppercase block">
                {isRunning ? 'Interval Active' : isPaused ? 'Timer Paused' : 'Standby'}
              </span>
              <h1 className="font-display text-5xl text-[#FAFAFA] tracking-tight tabular-nums">
                {formatTime(timeLeft)}
              </h1>
              {isRunning && (
                <span className="text-[10px] font-mono text-[#DC2626] uppercase tracking-[0.16em] block font-semibold">
                  Focus Shield Locked
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 mt-8">
            {!isRunning && !isPaused && (
              <button
                type="button"
                onClick={handleStart}
                className="min-h-[44px] flex items-center gap-2 px-7 py-2.5 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] font-mono font-semibold text-xs uppercase tracking-wider rounded-[2px] cursor-pointer transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Focus</span>
              </button>
            )}

            {isRunning && (
              <button
                type="button"
                onClick={handlePause}
                className="min-h-[44px] flex items-center gap-2 px-6 py-2.5 bg-[#0B0B0E] hover:bg-[#19191F] text-[#FAFAFA] border border-[#24242C] text-xs font-mono font-semibold uppercase tracking-wider rounded-[2px] cursor-pointer transition-colors"
              >
                <Pause className="w-4 h-4" />
                <span>Pause</span>
              </button>
            )}

            {isPaused && (
              <button
                type="button"
                onClick={handleStart}
                className="min-h-[44px] flex items-center gap-2 px-6 py-2.5 bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAFAFA] text-xs font-mono font-semibold uppercase tracking-wider rounded-[2px] cursor-pointer transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Resume</span>
              </button>
            )}

            {(isRunning || isPaused) && (
              <button
                type="button"
                onClick={handleStop}
                className="min-h-[44px] flex items-center gap-2 px-5 py-2.5 bg-[#0B0B0E] hover:bg-[#19191F] text-[#EF4444] border border-[#DC2626]/50 rounded-[2px] text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer transition-colors"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Abort</span>
              </button>
            )}
          </div>
        </div>

        {/* Protocol & Rewards */}
        <div className="space-y-4">
          <h3 className="text-[11px] font-mono text-[#71717A] uppercase tracking-[0.14em]">
            Focus Protocol
          </h3>

          <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-4">
            <div className="flex items-start gap-3">
              <ShieldAlert className={`w-5 h-5 shrink-0 mt-0.5 ${isRunning ? 'text-[#DC2626]' : 'text-[#71717A]'}`} />
              <div className="space-y-1">
                <h4 className="text-xs font-semibold uppercase text-[#FAFAFA] font-mono tracking-wider">
                  Cognitive Shield
                </h4>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  {isRunning
                    ? 'External notifications and non-essential switches are muted during this block to protect focus depth.'
                    : 'Shield offline. Start an interval to lock cognitive execution.'}
                </p>
              </div>
            </div>

            <div className="border-t border-[#24242C] pt-3 flex justify-between items-center text-[11px] font-mono tabular-nums">
              <span className="text-[#71717A] uppercase tracking-wider">Projected Yield</span>
              <span className="text-[#FAFAFA] font-semibold">
                +{computeFocusRewards(duration).xp} XP · +{computeFocusRewards(duration).coins} Coins
              </span>
            </div>
          </div>

          {isCompleted && rewardsCollected && (
            <div className="bg-[#121216] border border-[#DC2626] rounded-[2px] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#DC2626]" />
                <h4 className="text-xs font-semibold uppercase text-[#FAFAFA] tracking-wider font-mono">
                  Session Verified
                </h4>
              </div>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                Interval completed without interruption. Discipline rewards credited to your profile.
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                <div className="bg-[#0B0B0E] p-2.5 rounded-[2px] border border-[#24242C] text-[#DC2626] font-semibold text-center">
                  +{rewardsCollected.xp} XP
                </div>
                <div className="bg-[#0B0B0E] p-2.5 rounded-[2px] border border-[#24242C] text-[#FAFAFA] font-semibold text-center">
                  +{rewardsCollected.coins} Coins
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
