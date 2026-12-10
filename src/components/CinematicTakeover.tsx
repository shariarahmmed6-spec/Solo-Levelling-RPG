import React, { useEffect, useRef, useState } from 'react';
import { Achievement, AchievementRarity, MotionIntensity } from '../types';
import { LevelUpCelebrationData } from '../data/progressionData';
import {
  RARITY_META,
  formatAchievementTriggerFallback,
  getAchievementRarity
} from '../data/achievementsData';
import { resolveVisualPerformanceProfile } from '../utils/appExperience';
import { playSound } from '../utils/sound';
import {
  Award,
  CheckCircle2,
  ChevronRight,
  Coins,
  Flame,
  Shield,
  Sparkles,
  Trophy
} from 'lucide-react';

export type CinematicEventPayload =
  | {
      kind: 'levelUp';
      eventId: string;
      data: LevelUpCelebrationData;
    }
  | {
      kind: 'rankUp';
      eventId: string;
      oldRank: string;
      newRank: string;
      newLevel: number;
    }
  | {
      kind: 'streakMilestone';
      eventId: string;
      milestoneDays: number;
      currentStreak: number;
      longestStreak: number;
    }
  | {
      kind: 'allDaily';
      eventId: string;
      completedCount: number;
      xpEarnedToday: number;
      streakDays: number;
    }
  | {
      kind: 'achievement';
      eventId: string;
      achievements: Achievement[];
    }
  | {
      kind: 'dailyLogin';
      eventId: string;
      userName: string;
      missionDay: number;
      streakDays: number;
      isFirstDayOrUnlock: boolean;
    }
  | {
      kind: 'guildJoined';
      eventId: string;
      guildName: string;
      guildTag: string;
      roleLabel: string;
    }
  | {
      kind: 'guildOperationComplete';
      eventId: string;
      guildName: string;
      missionTitle: string;
      rewardGuildXp: number;
      rewardPersonalCoins: number;
    }
  | {
      kind: 'guildTierUp';
      eventId: string;
      guildName: string;
      oldTierName: string;
      newTierName: string;
      newTierLevel: number;
      unlockedPerk: string;
    };

interface CinematicTakeoverProps {
  event: CinematicEventPayload | null;
  motionIntensity: MotionIntensity;
  particlesEnabled?: boolean;
  batterySaverMode?: boolean;
  soundEnabled?: boolean;
  onDismiss: () => void;
  onOpenJourney?: () => void;
  onOpenCodex?: () => void;
}

interface BurstSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  rotation: number;
  vr: number;
  rising?: boolean;
}

function getThemeAccentHex(): { accent: string; accentRgb: string; text: string } {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return { accent: '#DC2626', accentRgb: '220, 38, 38', text: '#FAFAFA' };
  }
  try {
    const cs = window.getComputedStyle(document.documentElement);
    return {
      accent: cs.getPropertyValue('--theme-accent-primary').trim() || '#DC2626',
      accentRgb: cs.getPropertyValue('--theme-accent-rgb').trim() || '220, 38, 38',
      text: cs.getPropertyValue('--theme-text-primary').trim() || '#FAFAFA'
    };
  } catch {
    return { accent: '#DC2626', accentRgb: '220, 38, 38', text: '#FAFAFA' };
  }
}

function getRarityVisualConfig(rarity: AchievementRarity, themeAccent: string) {
  switch (rarity) {
    case 'Legendary':
      return {
        primaryColor: '#F59E0B',
        secondaryColor: themeAccent,
        particleMultiplier: 1.0,
        showHalo: true,
        showDoubleShockwave: true,
        showSheen: true,
        showShake: true,
        borderClass: 'border-amber-400/90',
        tagline: 'Sovereign Tier Distinction'
      };
    case 'Epic':
      return {
        primaryColor: themeAccent,
        secondaryColor: '#F87171',
        particleMultiplier: 0.72,
        showHalo: false,
        showDoubleShockwave: true,
        showSheen: true,
        showShake: true,
        borderClass: 'border-[var(--theme-accent-primary,#DC2626)]',
        tagline: 'High-Order Milestone'
      };
    case 'Rare':
      return {
        primaryColor: '#94A3B8',
        secondaryColor: themeAccent,
        particleMultiplier: 0.45,
        showHalo: false,
        showDoubleShockwave: false,
        showSheen: true,
        showShake: false,
        borderClass: 'border-zinc-400/75',
        tagline: 'Verified Distinction'
      };
    default:
      return {
        primaryColor: '#A1A1AA',
        secondaryColor: themeAccent,
        particleMultiplier: 0.25,
        showHalo: false,
        showDoubleShockwave: false,
        showSheen: false,
        showShake: false,
        borderClass: 'border-[var(--theme-border-strong,#383844)]',
        tagline: 'Operational Record'
      };
  }
}

function getStreakMilestoneTitle(days: number): { title: string; subtitle: string } {
  if (days >= 365) return { title: 'UNBROKEN YEAR', subtitle: '365 consecutive days of discipline' };
  if (days >= 100) return { title: 'CENTURION CADENCE', subtitle: '100-day unbroken operational streak' };
  if (days >= 60) return { title: 'IRON ROUTINE', subtitle: '60 days of sustained daily execution' };
  if (days >= 30) return { title: 'MONTH OF MASTERY', subtitle: '30 consecutive days locked into identity' };
  if (days >= 14) return { title: 'FORTNIGHT MOMENTUM', subtitle: 'Two straight weeks of showing up' };
  if (days >= 7) return { title: 'FULL WEEK LOCKED', subtitle: '7 consecutive days without breaking rhythm' };
  return { title: 'IGNITION STREAK', subtitle: `${days} consecutive days of verified action` };
}

export const CinematicTakeover: React.FC<CinematicTakeoverProps> = ({
  event,
  motionIntensity,
  particlesEnabled = true,
  batterySaverMode = false,
  soundEnabled = true,
  onDismiss,
  onOpenJourney,
  onOpenCodex
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playedEventIdRef = useRef<string | null>(null);

  // Technical glitch number decode for level-up takeover
  const [displayedLevel, setDisplayedLevel] = useState<number>(
    event?.kind === 'levelUp' ? event.data.newLevel : 1
  );
  const [isGlitching, setIsGlitching] = useState<boolean>(false);

  const profile = resolveVisualPerformanceProfile({
    motionIntensity,
    particlesEnabled,
    batterySaverMode
  });

  // Synchronize layered audio cues with the exact frame each takeover becomes visible
  useEffect(() => {
    if (!event) {
      playedEventIdRef.current = null;
      return;
    }
    if (playedEventIdRef.current === event.eventId) return;
    playedEventIdRef.current = event.eventId;

    let milestoneTimer: number | null = null;

    switch (event.kind) {
      case 'levelUp': {
        playSound('levelUp', soundEnabled, false, { bypassRateLimit: true });
        if (event.data.isMajorMilestone && typeof window !== 'undefined') {
          milestoneTimer = window.setTimeout(() => {
            playSound('achievement', soundEnabled, false, {
              rarity: 'Epic',
              bypassRateLimit: true
            });
          }, 260);
        }
        break;
      }
      case 'rankUp': {
        playSound('levelUp', soundEnabled, false, { bypassRateLimit: true });
        break;
      }
      case 'streakMilestone': {
        const milestoneRarity: AchievementRarity =
          event.milestoneDays >= 30 ? 'Legendary' : 'Epic';
        playSound('achievement', soundEnabled, false, {
          rarity: milestoneRarity,
          bypassRateLimit: true
        });
        break;
      }
      case 'allDaily': {
        playSound('allDailyComplete', soundEnabled, false, { bypassRateLimit: true });
        break;
      }
      case 'achievement': {
        const primaryAchievement = event.achievements[0];
        const rarity: AchievementRarity = primaryAchievement
          ? getAchievementRarity(primaryAchievement)
          : 'Rare';
        playSound('achievement', soundEnabled, false, {
          rarity,
          bypassRateLimit: true
        });
        break;
      }
      case 'dailyLogin': {
        playSound('dailyLogin', soundEnabled, false, { bypassRateLimit: true });
        break;
      }
      case 'guildJoined': {
        playSound('guildInvite', soundEnabled, false, { bypassRateLimit: true });
        break;
      }
      case 'guildOperationComplete': {
        playSound('allDailyComplete', soundEnabled, false, { bypassRateLimit: true });
        break;
      }
      case 'guildTierUp': {
        playSound('levelUp', soundEnabled, false, { bypassRateLimit: true });
        break;
      }
    }

    return () => {
      if (milestoneTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(milestoneTimer);
      }
    };
  }, [event, soundEnabled]);

  // Reset & animate level-up numeric glitch reveal
  useEffect(() => {
    if (!event || event.kind !== 'levelUp') {
      setIsGlitching(false);
      return;
    }
    const target = event.data.newLevel;
    if (profile.effectiveMotion === 'off') {
      setDisplayedLevel(target);
      setIsGlitching(false);
      return;
    }

    setIsGlitching(true);
    const prev = event.data.oldLevel;
    let step = 0;
    const totalSteps = profile.effectiveMotion === 'cinematic' ? 9 : 5;
    const interval = window.setInterval(() => {
      step += 1;
      if (step >= totalSteps) {
        setDisplayedLevel(target);
        setIsGlitching(false);
        window.clearInterval(interval);
        return;
      }
      // Crisp deterministic technical scramble between prev and target digits
      const jitter = Math.max(1, prev + ((step * 7) % Math.max(3, target - prev + 4)));
      setDisplayedLevel(jitter);
    }, 58);

    return () => {
      window.clearInterval(interval);
      setIsGlitching(false);
    };
  }, [event, profile.effectiveMotion]);

  // Allow instant skip with Escape, Space, or Enter
  useEffect(() => {
    if (!event) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [event, onDismiss]);

  // Daily Login auto-completes smoothly if untouched; every event is skippable on tap
  useEffect(() => {
    if (!event || event.kind !== 'dailyLogin') return;
    const timeoutMs = profile.effectiveMotion === 'off' ? 1600 : 2800;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, timeoutMs);
    return () => window.clearTimeout(timer);
  }, [event, profile.effectiveMotion, onDismiss]);

  // Canvas radial particle burst / ember stream strictly capped (<=80 mobile, <=150 desktop)
  // Pauses immediately when tab is hidden and degrades cleanly on battery saver / reduced motion.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!event || !canvas || !profile.allowBurstParticles || profile.maxParticles <= 0) {
      return;
    }
    if (event.kind === 'dailyLogin') return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(profile.maxDpr, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const theme = getThemeAccentHex();
    const cx = width * 0.5;
    const cy = height * 0.46;

    // Determine particle density strictly within mobile (<=80) / desktop (<=150) budget
    let multiplier = 0.7;
    let primaryColor = theme.accent;
    let secondaryColor = theme.text;
    let isRisingEmbers = false;

    if (event.kind === 'levelUp') {
      multiplier = event.data.isMajorMilestone ? 1.0 : 0.85;
      primaryColor = theme.accent;
      secondaryColor = '#F59E0B';
    } else if (event.kind === 'rankUp') {
      multiplier = 0.95;
      primaryColor = theme.accent;
      secondaryColor = '#F59E0B';
    } else if (event.kind === 'allDaily') {
      multiplier = 0.92;
      primaryColor = theme.accent;
      secondaryColor = '#F59E0B';
    } else if (event.kind === 'streakMilestone') {
      multiplier = 0.82;
      primaryColor = '#F59E0B';
      secondaryColor = theme.accent;
      isRisingEmbers = true;
    } else if (event.kind === 'achievement' && event.achievements[0]) {
      const rarity = getAchievementRarity(event.achievements[0]);
      const cfg = getRarityVisualConfig(rarity, theme.accent);
      multiplier = cfg.particleMultiplier;
      primaryColor = cfg.primaryColor;
      secondaryColor = cfg.secondaryColor;
    } else if (event.kind === 'guildJoined') {
      multiplier = 0.65;
      primaryColor = theme.accent;
      secondaryColor = theme.text;
    } else if (event.kind === 'guildOperationComplete') {
      multiplier = 0.9;
      primaryColor = theme.accent;
      secondaryColor = '#F59E0B';
    } else if (event.kind === 'guildTierUp') {
      multiplier = 1.0;
      primaryColor = '#F59E0B';
      secondaryColor = theme.accent;
    }

    const budgetCap = Math.min(profile.maxParticles, profile.isMobile ? 72 : 132);
    const count = Math.max(12, Math.min(budgetCap, Math.round(budgetCap * multiplier)));

    const sparks: BurstSpark[] = Array.from({ length: count }, (_, idx) => {
      if (isRisingEmbers) {
        return {
          x: cx + (Math.random() - 0.5) * Math.min(width * 0.72, 420),
          y: height * (0.55 + Math.random() * 0.4),
          vx: (Math.random() - 0.5) * 1.1,
          vy: -(2.1 + Math.random() * 3.8),
          size: 2.2 + Math.random() * 3.4,
          alpha: 0.95,
          life: 0,
          maxLife: 1100 + Math.random() * 850,
          color: idx % 3 === 0 ? secondaryColor : idx % 2 === 0 ? primaryColor : theme.text,
          rotation: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.12,
          rising: true
        };
      }

      const angle = (Math.PI * 2 * idx) / count + (Math.random() - 0.5) * 0.25;
      const speed = 2.6 + Math.random() * (profile.isMobile ? 6.2 : 8.8);
      return {
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.2 + Math.random() * 3.8,
        alpha: 0.95,
        life: 0,
        maxLife: 880 + Math.random() * 720,
        color: idx % 4 === 0 ? secondaryColor : idx % 2 === 0 ? primaryColor : theme.text,
        rotation: angle,
        vr: (Math.random() - 0.5) * 0.16
      };
    });

    let rafId: number | null = null;
    let lastTs = performance.now();

    const frame = (now: number) => {
      if (document.hidden) {
        rafId = null;
        return;
      }
      const dt = Math.min(2.2, (now - lastTs) / 16.67);
      lastTs = now;

      ctx.clearRect(0, 0, width, height);
      let alive = 0;

      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        s.life += dt * 16.67;
        if (s.life >= s.maxLife) continue;
        alive += 1;

        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.rising) {
          s.vx += Math.sin(s.life * 0.008 + i) * 0.03 * dt;
        } else {
          s.vx *= Math.pow(0.958, dt);
          s.vy = s.vy * Math.pow(0.958, dt) + 0.06 * dt;
        }
        s.rotation += s.vr * dt;

        const t = s.life / s.maxLife;
        const alpha = Math.max(0, (1 - t) * (1 - t * 0.35));
        const sz = s.size * (1 - t * 0.3);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rotation);
        ctx.fillStyle = s.color;
        if (i % 3 === 0) {
          ctx.beginPath();
          ctx.moveTo(0, -sz);
          ctx.lineTo(sz * 0.65, 0);
          ctx.lineTo(0, sz);
          ctx.lineTo(-sz * 0.65, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-sz * 1.05, -sz * 0.32, sz * 2.1, sz * 0.64);
        }
        ctx.restore();
      }

      if (alive > 0) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
        rafId = null;
      }
    };

    const handleVis = () => {
      if (document.hidden && rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };
    document.addEventListener('visibilitychange', handleVis);
    rafId = window.requestAnimationFrame(frame);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVis);
      ctx.clearRect(0, 0, width, height);
    };
  }, [event, profile.allowBurstParticles, profile.maxParticles, profile.maxDpr, profile.isMobile]);

  if (!event) return null;

  const isOff = profile.effectiveMotion === 'off';
  const isCinematic = profile.effectiveMotion === 'cinematic';
  const primaryAchievement =
    event.kind === 'achievement' && event.achievements.length > 0 ? event.achievements[0] : null;
  const achRarity: AchievementRarity = primaryAchievement
    ? getAchievementRarity(primaryAchievement)
    : 'Common';
  const themePreview = getThemeAccentHex();
  const rarityCfg = getRarityVisualConfig(achRarity, themePreview.accent);

  const isMajorMoment =
    event.kind === 'levelUp' ||
    event.kind === 'rankUp' ||
    event.kind === 'allDaily' ||
    event.kind === 'streakMilestone' ||
    (event.kind === 'achievement' && (achRarity === 'Epic' || achRarity === 'Legendary'));

  const showFlash = profile.allowScreenFlash && (isMajorMoment || event.kind === 'achievement');
  const showShake =
    profile.allowScreenShake &&
    (event.kind === 'levelUp' ||
      event.kind === 'rankUp' ||
      event.kind === 'allDaily' ||
      event.kind === 'streakMilestone' ||
      (event.kind === 'achievement' && rarityCfg.showShake));

  const showShockwave =
    !isOff &&
    !profile.batterySaverMode &&
    (event.kind === 'levelUp' ||
      event.kind === 'rankUp' ||
      event.kind === 'allDaily' ||
      event.kind === 'streakMilestone' ||
      (event.kind === 'achievement' && rarityCfg.showDoubleShockwave));

  const showLightBurst =
    !isOff &&
    !profile.batterySaverMode &&
    (event.kind === 'levelUp' ||
      event.kind === 'rankUp' ||
      event.kind === 'allDaily' ||
      (event.kind === 'achievement' && achRarity === 'Legendary'));

  const flashColor =
    event.kind === 'achievement' && achRarity === 'Legendary'
      ? '#F59E0B'
      : event.kind === 'streakMilestone'
      ? '#F59E0B'
      : 'var(--theme-accent-primary, #DC2626)';

  return (
    <div
      id={`cinematic-takeover-${event.kind}`}
      role="dialog"
      aria-modal="true"
      onClick={onDismiss}
      className="fixed inset-0 z-50 bg-black/88 flex items-center justify-center p-4 pt-[calc(1rem+env(safe-area-inset-top,0px))] pb-[calc(1rem+env(safe-area-inset-bottom,0px))] cursor-pointer animate-fadeIn overflow-y-auto"
    >
      {/* Full-screen radial light burst (SVG rays, compositor-only scale & opacity) */}
      {showLightBurst && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden"
        >
          <svg
            viewBox="0 0 400 400"
            className="w-[min(140vw,780px)] h-[min(140vw,780px)] arise-light-burst"
            fill="none"
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <polygon
                key={i}
                points="200,200 186,10 214,10"
                transform={`rotate(${i * 30} 200 200)`}
                fill={
                  event.kind === 'achievement' && achRarity === 'Legendary'
                    ? 'rgba(245, 158, 11, 0.22)'
                    : 'rgba(var(--theme-accent-rgb, 220, 38, 38), 0.22)'
                }
              />
            ))}
          </svg>
        </div>
      )}

      {/* Concentric SVG shockwave rings */}
      {showShockwave && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden"
        >
          <div
            className="w-40 h-40 rounded-full border-2 arise-shockwave-ring"
            style={{ borderColor: flashColor }}
          />
          <div
            className="w-40 h-40 rounded-full border arise-shockwave-ring-delayed absolute"
            style={{ borderColor: flashColor }}
          />
        </div>
      )}

      {/* Legendary Achievement rotating geometric halo behind card */}
      {event.kind === 'achievement' && rarityCfg.showHalo && !isOff && !profile.batterySaverMode && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden"
        >
          <svg
            viewBox="0 0 320 320"
            className="w-[min(92vw,520px)] h-[min(92vw,520px)] arise-legendary-halo opacity-40"
            fill="none"
          >
            <circle cx="160" cy="160" r="144" stroke="#F59E0B" strokeWidth="1" strokeDasharray="6 8" />
            <polygon
              points="160,16 284,88 284,232 160,304 36,232 36,88"
              stroke="#F59E0B"
              strokeWidth="1.2"
              strokeOpacity="0.55"
            />
            <polygon
              points="160,34 268,160 160,286 52,160"
              stroke="var(--theme-accent-primary, #DC2626)"
              strokeWidth="1"
              strokeOpacity="0.6"
            />
          </svg>
        </div>
      )}

      {/* Canvas radial particle burst / ember stream */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 w-full h-full"
      />

      {/* Screen flash layer (opacity-only, short, 60fps) */}
      {showFlash && (
        <div
          aria-hidden="true"
          style={{ backgroundColor: flashColor }}
          className="pointer-events-none fixed inset-0 arise-cinematic-flash"
        />
      )}

      {/* Subtle kinetic scan sweep */}
      {isCinematic && !profile.batterySaverMode && (
        <div
          aria-hidden="true"
          style={{ backgroundColor: flashColor }}
          className="pointer-events-none fixed inset-x-0 top-0 h-[2px] animate-hud-scan opacity-80"
        />
      )}

      {/* Primary Takeover Card */}
      <div
        onClick={(e) => {
          if (event.kind === 'dailyLogin') {
            onDismiss();
            return;
          }
          e.stopPropagation();
        }}
        style={{
          backgroundColor: 'var(--theme-surface-card, #121216)',
          color: 'var(--theme-text-primary, #FAFAFA)'
        }}
        className={`relative max-w-md w-full border rounded-[2px] p-7 sm:p-8 text-center space-y-5 shadow-[0_24px_64px_rgba(0,0,0,0.92)] overflow-hidden animate-scaleUp ${
          showShake ? 'arise-cinematic-shake' : ''
        } ${
          event.kind === 'achievement'
            ? rarityCfg.borderClass
            : event.kind === 'streakMilestone'
            ? 'border-amber-500/80'
            : event.kind === 'levelUp' && event.data.isMajorMilestone
            ? 'border-[var(--theme-accent-primary,#DC2626)]'
            : 'border-[var(--theme-accent-primary,#DC2626)]/75'
        }`}
      >
        {/* Top laser slash accent */}
        <div
          style={{ backgroundColor: flashColor }}
          className={`w-full absolute top-0 left-0 animate-level-slash ${
            (event.kind === 'levelUp' && event.data.isMajorMilestone) ||
            event.kind === 'rankUp' ||
            (event.kind === 'achievement' && achRarity === 'Legendary')
              ? 'h-[3px]'
              : 'h-[2px]'
          }`}
        />

        {/* Metallic / prismatic card sheen sweep for Rare, Epic, Legendary, Rank-Up, DAY CLEARED */}
        {!isOff &&
          !profile.batterySaverMode &&
          ((event.kind === 'achievement' && rarityCfg.showSheen) ||
            event.kind === 'rankUp' ||
            event.kind === 'allDaily') && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 arise-card-sheen"
            />
          )}

        {/* ==================== 1. LEVEL-UP TAKEOVER ==================== */}
        {event.kind === 'levelUp' && (
          <>
            <div className="flex flex-col items-center gap-1.5">
              <span
                style={{ color: 'var(--theme-accent-primary, #DC2626)' }}
                className="text-[11px] font-mono tracking-[0.16em] uppercase font-semibold"
              >
                {event.data.milestone
                  ? `Major Milestone · Level ${event.data.milestone.level}`
                  : event.data.rankPromoted
                  ? 'Rank & Level Advancement'
                  : 'Level Progression'}
              </span>
              <h1
                id="level-up-modal-title"
                className="text-xl sm:text-2xl font-display tracking-tight"
              >
                {event.data.milestone ? event.data.milestone.title : 'Level Up Achieved'}
              </h1>
              {event.data.milestone && (
                <span className="text-[11px] font-mono opacity-75 uppercase tracking-wider">
                  {event.data.milestone.subtitle}
                </span>
              )}
            </div>

            <div
              style={{ borderColor: 'var(--theme-border-default, #24242C)' }}
              className="py-4 border-y space-y-3 tabular-nums"
            >
              <div className="flex justify-center items-center gap-6">
                <div className="text-center">
                  <span className="text-[10px] opacity-60 block font-mono uppercase">Previous</span>
                  <span className="text-2xl font-display opacity-75">{event.data.oldLevel}</span>
                </div>
                <ChevronRight
                  style={{ color: 'var(--theme-accent-primary, #DC2626)' }}
                  className="w-5 h-5"
                />
                <div className="text-center">
                  <span
                    style={{ color: 'var(--theme-accent-primary, #DC2626)' }}
                    className="text-[10px] block font-mono uppercase font-semibold"
                  >
                    New Level
                  </span>
                  {/* Technical Glitch Reveal on New Level Number */}
                  <span
                    data-text={String(displayedLevel)}
                    className={`relative inline-block text-5xl font-display leading-none mt-0.5 ${
                      isGlitching && !isOff ? 'arise-glitch-number' : ''
                    }`}
                  >
                    {displayedLevel}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-mono opacity-80">
                <span>{(event.data.xpMilestoneAchieved ?? 0).toLocaleString()} XP Crossed</span>
                <span className="opacity-40" aria-hidden="true">·</span>
                <span className="font-semibold opacity-100">{event.data.newRank}</span>
                <span className="opacity-40" aria-hidden="true">·</span>
                <span>Next: {(event.data.nextLevelXpRequired ?? 0).toLocaleString()} XP</span>
              </div>
            </div>

            <p className="text-xs opacity-75 leading-relaxed max-w-sm mx-auto">
              {event.data.milestone
                ? event.data.milestone.description
                : 'Sustained real-world effort carried you past another threshold. Health and energy reserves have been restored.'}
            </p>

            {(event.data.unlockedRewards.length > 0 || event.data.newlyUnlockedAchievements.length > 0) && (
              <div
                style={{
                  backgroundColor: 'var(--theme-bg-secondary, #0B0B0E)',
                  borderColor: 'var(--theme-border-default, #24242C)'
                }}
                className="border rounded-[2px] p-3.5 text-left space-y-2"
              >
                <div className="text-[10px] font-mono uppercase tracking-[0.14em] opacity-65">
                  Unlocked Through Your Effort
                </div>
                <ul className="space-y-1.5 text-xs">
                  {event.data.unlockedRewards.map((item, idx) => (
                    <li key={`rew_${idx}`} className="flex items-start gap-2 leading-snug">
                      <span
                        style={{ color: 'var(--theme-accent-primary, #DC2626)' }}
                        className="font-mono shrink-0"
                      >
                        —
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                  {event.data.newlyUnlockedAchievements.map((ach, idx) => (
                    <li key={`ach_${idx}`} className="flex items-start gap-2 leading-snug opacity-85">
                      <span
                        style={{ color: 'var(--theme-accent-primary, #DC2626)' }}
                        className="font-mono shrink-0"
                      >
                        —
                      </span>
                      <span>Achievement: {ach}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              {onOpenJourney && (
                <button
                  type="button"
                  onClick={() => {
                    onDismiss();
                    onOpenJourney();
                  }}
                  style={{
                    backgroundColor: 'var(--theme-bg-secondary, #0B0B0E)',
                    borderColor: 'var(--theme-border-default, #24242C)'
                  }}
                  className="sm:flex-1 py-3 border font-mono text-[11px] uppercase tracking-wider rounded-[2px] cursor-pointer"
                >
                  View in My Journey
                </button>
              )}
              <button
                type="button"
                data-important-action="true"
                onClick={onDismiss}
                style={{ backgroundColor: 'var(--theme-accent-primary, #DC2626)' }}
                className="sm:flex-1 py-3 text-white font-display text-xs rounded-[2px] cursor-pointer"
              >
                Continue
              </button>
            </div>
          </>
        )}

        {/* ==================== 2. RANK-UP TAKEOVER ==================== */}
        {event.kind === 'rankUp' && (
          <>
            <div className="w-14 h-14 mx-auto rounded-[2px] border flex items-center justify-center relative"
              style={{
                backgroundColor: 'var(--theme-bg-secondary, #0B0B0E)',
                borderColor: 'var(--theme-accent-primary, #DC2626)'
              }}
            >
              <Shield
                style={{ color: 'var(--theme-accent-primary, #DC2626)' }}
                className="w-7 h-7"
              />
            </div>

            <div className="space-y-1.5">
              <span
                style={{ color: 'var(--theme-accent-primary, #DC2626)' }}
                className="text-[11px] font-mono tracking-[0.18em] uppercase font-semibold block"
              >
                Rank Promotion Verified
              </span>
              <h1 className="text-2xl sm:text-3xl font-display tracking-tight">
                RANK ASCENSION
              </h1>
              <p className="text-xs opacity-75 leading-relaxed max-w-sm mx-auto">
                Your cumulative discipline at Level {event.newLevel} has elevated your operator classification.
              </p>
            </div>

            <div
              style={{ borderColor: 'var(--theme-border-default, #24242C)' }}
              className="py-5 border-y flex items-center justify-center gap-5 tabular-nums"
            >
              <div className="text-center">
                <span className="text-[10px] font-mono uppercase opacity-60 block">Former</span>
                <span className="text-lg font-display opacity-75">{event.oldRank}</span>
              </div>
              <ChevronRight
                style={{ color: 'var(--theme-accent-primary, #DC2626)' }}
                className="w-5 h-5"
              />
              <div className="text-center">
                <span
                  style={{ color: 'var(--theme-accent-primary, #DC2626)' }}
                  className="text-[10px] font-mono uppercase font-semibold block"
                >
                  New Classification
                </span>
                <span
                  data-text={event.newRank}
                  className={`text-3xl font-display inline-block mt-0.5 ${
                    !isOff ? 'arise-glitch-number' : ''
                  }`}
                >
                  {event.newRank}
                </span>
              </div>
            </div>

            <button
              type="button"
              data-important-action="true"
              onClick={onDismiss}
              style={{ backgroundColor: 'var(--theme-accent-primary, #DC2626)' }}
              className="w-full py-3 text-white font-display text-xs rounded-[2px] cursor-pointer"
            >
              Continue
            </button>
          </>
        )}

        {/* ==================== 3. STREAK MILESTONE TAKEOVER ==================== */}
        {event.kind === 'streakMilestone' && (() => {
          const meta = getStreakMilestoneTitle(event.milestoneDays);
          return (
            <>
              <div
                style={{ backgroundColor: 'var(--theme-bg-secondary, #0B0B0E)' }}
                className="w-14 h-14 mx-auto rounded-[2px] border border-amber-500/80 flex items-center justify-center"
              >
                <Flame className="w-7 h-7 text-amber-400" />
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] font-mono tracking-[0.18em] text-amber-400 uppercase font-semibold block">
                  Streak Milestone Reached
                </span>
                <h1 className="text-2xl sm:text-3xl font-display tracking-tight">
                  {meta.title}
                </h1>
                <p className="text-xs opacity-75 leading-relaxed max-w-sm mx-auto">
                  {meta.subtitle}
                </p>
              </div>

              <div
                style={{ borderColor: 'var(--theme-border-default, #24242C)' }}
                className="py-4 border-y grid grid-cols-2 gap-3 tabular-nums"
              >
                <div
                  style={{
                    backgroundColor: 'var(--theme-bg-secondary, #0B0B0E)',
                    borderColor: 'var(--theme-border-default, #24242C)'
                  }}
                  className="border rounded-[2px] p-3"
                >
                  <span className="text-[10px] font-mono uppercase opacity-60 block">Active Streak</span>
                  <span className="text-2xl font-display text-amber-400">{event.currentStreak}d</span>
                </div>
                <div
                  style={{
                    backgroundColor: 'var(--theme-bg-secondary, #0B0B0E)',
                    borderColor: 'var(--theme-border-default, #24242C)'
                  }}
                  className="border rounded-[2px] p-3"
                >
                  <span className="text-[10px] font-mono uppercase opacity-60 block">Peak Record</span>
                  <span className="text-2xl font-display">{event.longestStreak}d</span>
                </div>
              </div>

              <button
                type="button"
                data-important-action="true"
                onClick={onDismiss}
                style={{ backgroundColor: 'var(--theme-accent-primary, #DC2626)' }}
                className="w-full py-3 text-white font-display text-xs rounded-[2px] cursor-pointer"
              >
                Continue
              </button>
            </>
          );
        })()}

        {/* ==================== 4. ALL DAILY QUESTS: DAY CLEARED ==================== */}
        {event.kind === 'allDaily' && (
          <>
            <div
              style={{
                backgroundColor: 'var(--theme-bg-secondary, #0B0B0E)',
                borderColor: 'var(--theme-accent-primary, #DC2626)'
              }}
              className="w-14 h-14 mx-auto rounded-[2px] border flex items-center justify-center"
            >
              <CheckCircle2
                style={{ color: 'var(--theme-accent-primary, #DC2626)' }}
                className="w-7 h-7"
              />
            </div>

            <div className="space-y-1.5">
              <span
                style={{ color: 'var(--theme-accent-primary, #DC2626)' }}
                className="text-[11px] font-mono tracking-[0.2em] uppercase font-semibold block"
              >
                100% Daily Operations Complete
              </span>
              <h1
                data-text="DAY CLEARED"
                className={`text-2xl sm:text-3xl font-display tracking-tight ${
                  !isOff ? 'arise-glitch-number' : ''
                }`}
              >
                DAY CLEARED
              </h1>
              <p className="text-xs opacity-75 leading-relaxed max-w-sm mx-auto">
                Every daily directive has been executed. Today&apos;s discipline is sealed into your permanent record.
              </p>
            </div>

            <div
              style={{ borderColor: 'var(--theme-border-default, #24242C)' }}
              className="py-4 border-y grid grid-cols-3 gap-2 tabular-nums"
            >
              <div
                style={{
                  backgroundColor: 'var(--theme-bg-secondary, #0B0B0E)',
                  borderColor: 'var(--theme-border-default, #24242C)'
                }}
                className="border rounded-[2px] p-2.5"
              >
                <span className="text-[10px] font-mono uppercase opacity-60 block">Cleared</span>
                <span className="text-lg font-display">{event.completedCount}</span>
              </div>
              <div
                style={{
                  backgroundColor: 'var(--theme-bg-secondary, #0B0B0E)',
                  borderColor: 'var(--theme-border-default, #24242C)'
                }}
                className="border rounded-[2px] p-2.5"
              >
                <span className="text-[10px] font-mono uppercase opacity-60 block">Today XP</span>
                <span
                  style={{ color: 'var(--theme-accent-primary, #DC2626)' }}
                  className="text-lg font-display"
                >
                  +{event.xpEarnedToday.toLocaleString()}
                </span>
              </div>
              <div
                style={{
                  backgroundColor: 'var(--theme-bg-secondary, #0B0B0E)',
                  borderColor: 'var(--theme-border-default, #24242C)'
                }}
                className="border rounded-[2px] p-2.5"
              >
                <span className="text-[10px] font-mono uppercase opacity-60 block">Streak</span>
                <span className="text-lg font-display">{event.streakDays}d</span>
              </div>
            </div>

            <button
              type="button"
              data-important-action="true"
              onClick={onDismiss}
              style={{ backgroundColor: 'var(--theme-accent-primary, #DC2626)' }}
              className="w-full py-3 text-white font-display text-xs rounded-[2px] cursor-pointer"
            >
              Continue
            </button>
          </>
        )}

        {/* ==================== 5. RARITY-CALIBRATED ACHIEVEMENT REVEAL ==================== */}
        {event.kind === 'achievement' && primaryAchievement && (() => {
          const extraCount = event.achievements.length - 1;
          const rarityStyle = RARITY_META[achRarity];
          const triggerText = formatAchievementTriggerFallback(primaryAchievement);
          const isLegendary = achRarity === 'Legendary';
          const isEpic = achRarity === 'Epic';
          const isRare = achRarity === 'Rare';

          return (
            <>
              {/* Rarity emblem box scaled by tier */}
              <div
                style={{
                  backgroundColor: 'var(--theme-bg-secondary, #0B0B0E)',
                  borderColor: isLegendary
                    ? '#F59E0B'
                    : isEpic
                    ? 'var(--theme-accent-primary, #DC2626)'
                    : isRare
                    ? '#94A3B8'
                    : 'var(--theme-border-strong, #383844)'
                }}
                className={`mx-auto rounded-[2px] border flex items-center justify-center relative ${
                  isLegendary ? 'w-16 h-16' : isEpic ? 'w-14 h-14' : 'w-12 h-12'
                }`}
              >
                <Trophy
                  style={{
                    color: isLegendary
                      ? '#F59E0B'
                      : isEpic
                      ? 'var(--theme-accent-primary, #DC2626)'
                      : undefined
                  }}
                  className={isLegendary ? 'w-8 h-8' : 'w-6 h-6'}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-center gap-2 text-[11px] font-mono uppercase tracking-[0.16em]">
                  <span
                    style={{
                      color: isLegendary ? '#F59E0B' : 'var(--theme-accent-primary, #DC2626)'
                    }}
                    className="font-semibold"
                  >
                    Achievement Unlocked
                  </span>
                  <span className="opacity-40" aria-hidden="true">·</span>
                  <span className={isLegendary ? 'text-amber-400 font-semibold' : rarityStyle.accentText}>
                    {achRarity}
                  </span>
                  {extraCount > 0 && (
                    <>
                      <span className="opacity-40" aria-hidden="true">·</span>
                      <span className="opacity-70">+{extraCount} more</span>
                    </>
                  )}
                </div>
                <span className="text-[10px] font-mono uppercase tracking-[0.16em] opacity-60 block">
                  {rarityCfg.tagline}
                </span>
                <h1
                  className={`font-display tracking-tight ${
                    isLegendary ? 'text-2xl sm:text-3xl text-amber-300' : 'text-xl sm:text-2xl'
                  }`}
                >
                  {primaryAchievement.name}
                </h1>
                <p className="text-xs opacity-75 leading-relaxed max-w-sm mx-auto">
                  {triggerText}
                </p>
              </div>

              {(primaryAchievement.rewardCoins > 0 ||
                (primaryAchievement.rewardXp && primaryAchievement.rewardXp > 0) ||
                primaryAchievement.rewardTitle) && (
                <div
                  style={{ borderColor: 'var(--theme-border-default, #24242C)' }}
                  className="py-3.5 border-y flex flex-wrap items-center justify-center gap-4 text-xs font-mono tabular-nums"
                >
                  {primaryAchievement.rewardCoins > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <Coins className="w-3.5 h-3.5 text-amber-400" />
                      +{primaryAchievement.rewardCoins.toLocaleString()} Credits
                    </span>
                  )}
                  {primaryAchievement.rewardXp && primaryAchievement.rewardXp > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles
                        style={{ color: 'var(--theme-accent-primary, #DC2626)' }}
                        className="w-3.5 h-3.5"
                      />
                      +{primaryAchievement.rewardXp} XP
                    </span>
                  )}
                  {primaryAchievement.rewardTitle && (
                    <span
                      style={{
                        color: isLegendary ? '#F59E0B' : 'var(--theme-accent-primary, #DC2626)'
                      }}
                      className="inline-flex items-center gap-1.5"
                    >
                      <Award className="w-3.5 h-3.5" />
                      {primaryAchievement.rewardTitle}
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                {onOpenCodex && (
                  <button
                    type="button"
                    onClick={() => {
                      onDismiss();
                      onOpenCodex();
                    }}
                    style={{
                      backgroundColor: 'var(--theme-bg-secondary, #0B0B0E)',
                      borderColor: 'var(--theme-border-default, #24242C)'
                    }}
                    className="sm:flex-1 py-3 border font-mono text-[11px] uppercase tracking-wider rounded-[2px] cursor-pointer"
                  >
                    Open Codex
                  </button>
                )}
                <button
                  type="button"
                  data-important-action="true"
                  onClick={onDismiss}
                  style={{
                    backgroundColor: isLegendary ? '#D97706' : 'var(--theme-accent-primary, #DC2626)'
                  }}
                  className="sm:flex-1 py-3 text-white font-display text-xs rounded-[2px] cursor-pointer"
                >
                  Continue
                </button>
              </div>
            </>
          );
        })()}

        {/* ==================== 6. DAILY LOGIN CHECK-IN ==================== */}
        {event.kind === 'dailyLogin' && (
          <>
            <div
              style={{
                backgroundColor: 'var(--theme-bg-secondary, #0B0B0E)',
                borderColor: 'var(--theme-accent-primary, #DC2626)'
              }}
              className="w-11 h-11 mx-auto rounded-[2px] border flex items-center justify-center"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
                <path d="M12 2.5L21.5 20H2.5L12 2.5Z" stroke="currentColor" strokeWidth="1.75" />
                <path
                  d="M12 9L16 17H8L12 9Z"
                  fill="var(--theme-accent-primary, #DC2626)"
                />
              </svg>
            </div>

            <div className="space-y-1.5">
              <span
                style={{ color: 'var(--theme-accent-primary, #DC2626)' }}
                className="text-[11px] font-mono tracking-[0.16em] uppercase font-semibold block"
              >
                {event.isFirstDayOrUnlock ? 'System Activated' : 'Daily Check-In Confirmed'}
              </span>
              <h1 className="text-xl sm:text-2xl font-display tracking-tight">
                {event.isFirstDayOrUnlock
                  ? `Welcome, ${event.userName}.`
                  : `Welcome back, ${event.userName}.`}
              </h1>
            </div>

            <div
              style={{ borderColor: 'var(--theme-border-default, #24242C)' }}
              className="py-3.5 border-y flex items-center justify-center gap-5 text-xs font-mono tabular-nums"
            >
              <span>Mission Day {event.missionDay}</span>
              <span className="opacity-40" aria-hidden="true">·</span>
              <span
                style={{ color: 'var(--theme-accent-primary, #DC2626)' }}
                className="inline-flex items-center gap-1.5"
              >
                <Flame className="w-3.5 h-3.5" />
                {event.streakDays} Day Streak
              </span>
            </div>

            <button
              type="button"
              onClick={onDismiss}
              style={{
                backgroundColor: 'var(--theme-bg-secondary, #0B0B0E)',
                borderColor: 'var(--theme-border-default, #24242C)'
              }}
              className="w-full py-2.5 border font-display text-xs rounded-[2px] cursor-pointer"
            >
              Enter Console
            </button>
          </>
        )}

        {/* ==================== 7. GUILD JOINED ==================== */}
        {event.kind === 'guildJoined' && (
          <>
            <div
              style={{
                backgroundColor: 'var(--theme-bg-secondary, #0B0B0E)',
                borderColor: 'var(--theme-accent-primary, #DC2626)'
              }}
              className="w-12 h-12 mx-auto rounded-[2px] border flex items-center justify-center"
            >
              <Shield
                style={{ color: 'var(--theme-accent-primary, #DC2626)' }}
                className="w-6 h-6"
              />
            </div>

            <div className="space-y-1.5">
              <span
                style={{ color: 'var(--theme-accent-primary, #DC2626)' }}
                className="text-[11px] font-mono tracking-[0.16em] uppercase font-semibold block"
              >
                Guild Affiliation Confirmed
              </span>
              <h1 className="text-xl sm:text-2xl font-display tracking-tight">
                {event.guildName}
              </h1>
              <p className="text-xs font-mono opacity-75">
                [{event.guildTag}] · Commissioned as {event.roleLabel}
              </p>
            </div>

            <button
              type="button"
              onClick={onDismiss}
              style={{
                backgroundColor: 'var(--theme-accent-primary, #DC2626)'
              }}
              className="w-full py-3 text-white font-display text-xs rounded-[2px] cursor-pointer"
            >
              Enter Guild Hall
            </button>
          </>
        )}

        {/* ==================== 8. WEEKLY OPERATION COMPLETE ==================== */}
        {event.kind === 'guildOperationComplete' && (
          <>
            <div
              style={{
                backgroundColor: 'var(--theme-bg-secondary, #0B0B0E)',
                borderColor: '#F59E0B'
              }}
              className="w-12 h-12 mx-auto rounded-[2px] border flex items-center justify-center"
            >
              <Trophy className="w-6 h-6 text-amber-400" />
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-mono tracking-[0.16em] uppercase font-semibold text-amber-400 block">
                Collective Operation Cleared
              </span>
              <h1 className="text-xl sm:text-2xl font-display tracking-tight">
                {event.missionTitle}
              </h1>
              <p className="text-xs opacity-75">{event.guildName} hit the weekly objective.</p>
            </div>

            <div
              style={{ borderColor: 'var(--theme-border-default, #24242C)' }}
              className="py-3.5 border-y flex items-center justify-center gap-5 text-xs font-mono tabular-nums"
            >
              <span className="inline-flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                +{event.rewardPersonalCoins} Coins Ready
              </span>
              <span className="opacity-40" aria-hidden="true">·</span>
              <span
                style={{ color: 'var(--theme-accent-primary, #DC2626)' }}
                className="inline-flex items-center gap-1.5 font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5" />
                +{event.rewardGuildXp.toLocaleString()} Guild XP
              </span>
            </div>

            <button
              type="button"
              onClick={onDismiss}
              style={{
                backgroundColor: 'var(--theme-accent-primary, #DC2626)'
              }}
              className="w-full py-3 text-white font-display text-xs rounded-[2px] cursor-pointer"
            >
              Claim in Guild Hall
            </button>
          </>
        )}

        {/* ==================== 9. GUILD TIER-UP ==================== */}
        {event.kind === 'guildTierUp' && (
          <>
            <div
              style={{
                backgroundColor: 'var(--theme-bg-secondary, #0B0B0E)',
                borderColor: '#F59E0B'
              }}
              className="w-12 h-12 mx-auto rounded-[2px] border flex items-center justify-center"
            >
              <Award className="w-6 h-6 text-amber-400" />
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-mono tracking-[0.16em] uppercase font-semibold text-amber-400 block">
                Guild Tier Ascended · Tier {event.newTierLevel}
              </span>
              <h1 className="text-2xl font-display tracking-tight text-amber-300">
                {event.newTierName}
              </h1>
              <p className="text-xs font-mono opacity-75">
                {event.guildName} · {event.oldTierName} → {event.newTierName}
              </p>
            </div>

            <div
              style={{ borderColor: 'var(--theme-border-default, #24242C)' }}
              className="py-3 border-y text-xs font-mono"
            >
              <span className="opacity-60 uppercase text-[10px] block mb-1">Unlocked Prestige</span>
              <span>{event.unlockedPerk}</span>
            </div>

            <button
              type="button"
              onClick={onDismiss}
              style={{ backgroundColor: '#D97706' }}
              className="w-full py-3 text-white font-display text-xs rounded-[2px] cursor-pointer"
            >
              Continue
            </button>
          </>
        )}

        <div className="text-[10px] font-mono uppercase tracking-[0.14em] opacity-55">
          Tap anywhere to skip
        </div>
      </div>
    </div>
  );
};

export default CinematicTakeover;
