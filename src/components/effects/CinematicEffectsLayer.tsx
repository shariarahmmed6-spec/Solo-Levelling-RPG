import React, { useEffect, useRef, useState } from 'react';
import type { MotionIntensity } from '../../types';
import { resolveVisualPerformanceProfile } from '../../utils/appExperience';
import {
  RectSnapshot,
  VisualEffectEvent,
  subscribeVisualEffects
} from '../../utils/visualEffectsBus';

interface CinematicEffectsLayerProps {
  motionIntensity?: MotionIntensity;
  particlesEnabled?: boolean;
  batterySaverMode?: boolean;
}

interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  accent: boolean;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  rotation: number;
  vr: number;
  color: string;
  shape: 'diamond' | 'rect' | 'dot';
}

interface QuestGlowItem {
  id: string;
  rect: RectSnapshot;
}

interface FlyingMote {
  id: string;
  label: string;
  kind: 'xp' | 'coins';
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  midX: number;
  midY: number;
}

interface FlashPulse {
  id: string;
  intensity: 'subtle' | 'major' | 'legendary';
  accentOverride?: string;
}

function readThemePaletteFromDom(): {
  accentRgb: string;
  accentHex: string;
  textHex: string;
  isLightTheme: boolean;
} {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return {
      accentRgb: '220, 38, 38',
      accentHex: '#DC2626',
      textHex: '#FAFAFA',
      isLightTheme: false
    };
  }
  try {
    const root = document.documentElement;
    const style = window.getComputedStyle(root);
    const accentRgb = style.getPropertyValue('--theme-accent-rgb').trim() || '220, 38, 38';
    const accentHex = style.getPropertyValue('--theme-accent-primary').trim() || '#DC2626';
    const textHex = style.getPropertyValue('--theme-text-primary').trim() || '#FAFAFA';
    const isLightTheme = root.getAttribute('data-theme') === 'white-standard';
    return { accentRgb, accentHex, textHex, isLightTheme };
  } catch {
    return {
      accentRgb: '220, 38, 38',
      accentHex: '#DC2626',
      textHex: '#FAFAFA',
      isLightTheme: false
    };
  }
}

function findVisibleCounterCenter(kind: 'xp' | 'coins'): { x: number; y: number; el: HTMLElement | null } {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return { x: 120, y: 40, el: null };
  }
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(`[data-counter="${kind}"]`));
  for (const node of nodes) {
    const rect = node.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 && rect.top >= 0 && rect.left >= 0) {
      return {
        x: rect.left + rect.width * 0.5,
        y: rect.top + rect.height * 0.5,
        el: node
      };
    }
  }
  // Safe fallback near top-right header on mobile or top-left sidebar on desktop
  const isDesktop = window.innerWidth >= 768;
  return {
    x: isDesktop ? 128 : window.innerWidth - (kind === 'xp' ? 48 : 112),
    y: isDesktop ? 148 : 26,
    el: null
  };
}

function pulseCounterElement(el: HTMLElement | null) {
  if (!el) return;
  try {
    el.classList.remove('arise-counter-pop');
    // Force single frame restart via rAF (no sync layout thrashing)
    window.requestAnimationFrame(() => {
      el.classList.add('arise-counter-pop');
      window.setTimeout(() => {
        el.classList.remove('arise-counter-pop');
      }, 360);
    });
  } catch {
    // Ignore
  }
}

function triggerShellMicroShake(durationMs: number = 300) {
  if (typeof document === 'undefined') return;
  const shell = document.querySelector<HTMLElement>('[data-arise-shell="true"]');
  if (!shell) return;
  shell.classList.remove('arise-shell-shake');
  window.requestAnimationFrame(() => {
    shell.classList.add('arise-shell-shake');
    window.setTimeout(() => {
      shell.classList.remove('arise-shell-shake');
    }, durationMs);
  });
}

export const CinematicEffectsLayer: React.FC<CinematicEffectsLayerProps> = ({
  motionIntensity,
  particlesEnabled = true,
  batterySaverMode = false
}) => {
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const burstParticlesRef = useRef<BurstParticle[]>([]);
  const fgLoopRunningRef = useRef<boolean>(false);
  const fgRafRef = useRef<number | null>(null);

  const [questGlows, setQuestGlows] = useState<QuestGlowItem[]>([]);
  const [flyingMotes, setFlyingMotes] = useState<FlyingMote[]>([]);
  const [flashPulses, setFlashPulses] = useState<FlashPulse[]>([]);
  const [tabHidden, setTabHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );

  const profile = resolveVisualPerformanceProfile({
    motionIntensity,
    particlesEnabled,
    batterySaverMode
  });
  const profileRef = useRef(profile);
  profileRef.current = profile;

  // Pause all animations immediately when browser tab is hidden
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibility = () => {
      setTabHidden(document.hidden);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // ---------------------------------------------------------------------------
  // 1. LIVING BACKGROUND CANVAS (Faint drifting particles behind content)
  //    Strict cap, pauses on hidden tab, auto-reduces if frame drops occur.
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const canvas = bgCanvasRef.current;
    if (!canvas || !profile.allowAmbientCanvas || profile.ambientParticleCount <= 0 || tabHidden) {
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(profile.maxDpr, window.devicePixelRatio || 1);
    let palette = readThemePaletteFromDom();

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(profileRef.current.maxDpr, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      palette = readThemePaletteFromDom();
    };
    resize();

    let activeCount = profile.ambientParticleCount;
    const particles: AmbientParticle[] = Array.from({ length: activeCount }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.22,
      vy: -0.1 - Math.random() * 0.24,
      size: 1 + Math.random() * 1.6,
      alpha: 0.08 + Math.random() * 0.14,
      phase: idx * 0.7 + Math.random() * Math.PI * 2,
      accent: idx % 3 === 0
    }));

    // Refresh palette whenever theme attribute changes on <html>
    const themeObserver = new MutationObserver(() => {
      palette = readThemePaletteFromDom();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme']
    });

    let rafId: number | null = null;
    let lastTs = performance.now();
    let slowFrames = 0;
    let degraded = false;
    const minFrameMs = 1000 / Math.max(20, profile.targetFps || 60);

    const tick = (now: number) => {
      if (document.hidden) {
        rafId = null;
        return;
      }
      const delta = now - lastTs;
      if (delta < minFrameMs * 0.85) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      // Runtime auto-reduction if device struggles to maintain smooth FPS
      if (delta > 32 && delta < 250) {
        slowFrames += 1;
        if (slowFrames >= 12 && !degraded) {
          degraded = true;
          activeCount = Math.max(8, Math.floor(particles.length * 0.5));
          if (dpr > 1) {
            dpr = 1;
            canvas.width = Math.max(1, Math.floor(width));
            canvas.height = Math.max(1, Math.floor(height));
            ctx.setTransform(1, 0, 0, 1, 0, 0);
          }
        }
      } else if (slowFrames > 0) {
        slowFrames = Math.max(0, slowFrames - 1);
      }

      const dt = Math.min(2.2, delta / 16.67);
      lastTs = now;

      ctx.clearRect(0, 0, width, height);

      const baseOpacityScale = palette.isLightTheme ? 0.65 : 1;
      for (let i = 0; i < activeCount; i++) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.phase += 0.014 * dt;

        if (p.y < -12) {
          p.y = height + 12;
          p.x = Math.random() * width;
        }
        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;

        const twinkle = 0.65 + 0.35 * Math.sin(p.phase);
        const alpha = Math.min(0.24, p.alpha * twinkle * baseOpacityScale);

        if (p.accent) {
          ctx.fillStyle = `rgba(${palette.accentRgb}, ${alpha.toFixed(3)})`;
        } else {
          ctx.fillStyle = palette.isLightTheme
            ? `rgba(17, 17, 17, ${(alpha * 0.55).toFixed(3)})`
            : `rgba(250, 250, 250, ${(alpha * 0.5).toFixed(3)})`;
        }

        // Crisp geometric micro-square matches ARISE brutalist aesthetic
        ctx.fillRect(p.x, p.y, p.size, p.size);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('resize', resize, { passive: true });
    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      themeObserver.disconnect();
      ctx.clearRect(0, 0, width, height);
    };
  }, [profile.allowAmbientCanvas, profile.ambientParticleCount, profile.maxDpr, profile.targetFps, tabHidden]);

  // ---------------------------------------------------------------------------
  // 2. FOREGROUND BURST CANVAS (Runs ONLY while quest burst particles are alive)
  // ---------------------------------------------------------------------------
  const ensureForegroundLoop = () => {
    if (fgLoopRunningRef.current || typeof window === 'undefined' || document.hidden) return;
    const canvas = fgCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(profileRef.current.maxDpr, window.devicePixelRatio || 1);
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    fgLoopRunningRef.current = true;
    let lastTs = performance.now();

    const step = (now: number) => {
      if (document.hidden) {
        burstParticlesRef.current = [];
        ctx.clearRect(0, 0, width, height);
        fgLoopRunningRef.current = false;
        fgRafRef.current = null;
        return;
      }

      const dt = Math.min(2.2, (now - lastTs) / 16.67);
      lastTs = now;
      ctx.clearRect(0, 0, width, height);

      const list = burstParticlesRef.current;
      let writeIdx = 0;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        p.life += dt * 16.67;
        if (p.life >= p.maxLife) continue;

        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.95, dt);
        p.vy = p.vy * Math.pow(0.95, dt) + 0.08 * dt;
        p.rotation += p.vr * dt;

        const progress = p.life / p.maxLife;
        const alpha = Math.max(0, (1 - progress) * (1 - progress * 0.4));
        const scale = 1 - progress * 0.35;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        const s = p.size * scale;
        if (p.shape === 'diamond') {
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s * 0.72, 0);
          ctx.lineTo(0, s);
          ctx.lineTo(-s * 0.72, 0);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'rect') {
          ctx.fillRect(-s * 0.8, -s * 0.35, s * 1.6, s * 0.7);
        } else {
          ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
        }
        ctx.restore();

        list[writeIdx++] = p;
      }
      list.length = writeIdx;

      if (list.length > 0) {
        fgRafRef.current = window.requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, width, height);
        fgLoopRunningRef.current = false;
        fgRafRef.current = null;
      }
    };

    fgRafRef.current = window.requestAnimationFrame(step);
  };

  useEffect(() => {
    return () => {
      if (fgRafRef.current !== null) {
        window.cancelAnimationFrame(fgRafRef.current);
      }
      fgLoopRunningRef.current = false;
      burstParticlesRef.current = [];
    };
  }, []);

  // ---------------------------------------------------------------------------
  // 3. SUBSCRIBE TO VISUAL EFFECT EVENTS (Quest Burst, Fly-to-Counter, Flash/Shake)
  // ---------------------------------------------------------------------------
  useEffect(() => {
    return subscribeVisualEffects((event: VisualEffectEvent) => {
      const curr = profileRef.current;
      if (curr.effectiveMotion === 'off' || document.hidden) return;

      if (event.kind === 'screenImpact') {
        if (event.flash && curr.allowScreenFlash) {
          const id = `flash_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
          setFlashPulses((prev) => [...prev.slice(-2), { id, intensity: event.intensity, accentOverride: event.accentOverride }]);
          window.setTimeout(() => {
            setFlashPulses((prev) => prev.filter((f) => f.id !== id));
          }, 480);
        }
        if (event.shake && curr.allowScreenShake) {
          triggerShellMicroShake(event.intensity === 'legendary' ? 360 : 280);
        }
        return;
      }

      if (event.kind === 'questComplete') {
        const palette = readThemePaletteFromDom();
        const fallbackRect: RectSnapshot = {
          left: window.innerWidth * 0.5 - 120,
          top: window.innerHeight * 0.45 - 28,
          width: 240,
          height: 56
        };
        const rect = event.originRect || fallbackRect;
        const originX = rect.left + rect.width * 0.5;
        const originY = rect.top + rect.height * 0.5;

        // A. Brief glow around the completed quest card
        const glowId = `qglow_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        setQuestGlows((prev) => [...prev.slice(-3), { id: glowId, rect }]);
        window.setTimeout(() => {
          setQuestGlows((prev) => prev.filter((g) => g.id !== glowId));
        }, 560);

        // B. Small crisp particle burst from the quest item (capped strictly under mobile/desktop budget)
        if (curr.allowBurstParticles && curr.maxParticles > 0) {
          const remainingBudget = Math.max(
            0,
            curr.maxParticles - curr.ambientParticleCount - burstParticlesRef.current.length
          );
          const desiredCount = curr.batterySaverMode
            ? 12
            : curr.effectiveMotion === 'cinematic'
            ? (curr.isMobile ? 22 : 32)
            : (curr.isMobile ? 14 : 22);
          const spawnCount = Math.min(desiredCount, remainingBudget);

          for (let i = 0; i < spawnCount; i++) {
            const angle = (Math.PI * 2 * i) / Math.max(1, spawnCount) + (Math.random() - 0.5) * 0.35;
            const speed = 2.0 + Math.random() * 4.4;
            const spreadX = (Math.random() - 0.5) * Math.min(rect.width * 0.45, 90);
            burstParticlesRef.current.push({
              x: originX + spreadX,
              y: originY + (Math.random() - 0.5) * 14,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed - 1.1,
              size: 2.2 + Math.random() * 2.8,
              life: 0,
              maxLife: 420 + Math.random() * 260,
              rotation: Math.random() * Math.PI,
              vr: (Math.random() - 0.5) * 0.16,
              color:
                i % 4 === 0
                  ? '#F59E0B'
                  : i % 2 === 0
                  ? palette.accentHex
                  : palette.textHex,
              shape: i % 3 === 0 ? 'diamond' : i % 3 === 1 ? 'rect' : 'dot'
            });
          }
          if (spawnCount > 0) {
            ensureForegroundLoop();
          }
        }

        // C. XP & Coin "fly to counter" animation
        const newMotes: FlyingMote[] = [];
        const xpTarget = findVisibleCounterCenter('xp');
        const coinsTarget = findVisibleCounterCenter('coins');

        if (event.xpAwarded > 0) {
          const dx = xpTarget.x - originX;
          const dy = xpTarget.y - originY;
          newMotes.push({
            id: `xp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            label: `+${event.xpAwarded} XP`,
            kind: 'xp',
            startX: originX - 24,
            startY: originY - 6,
            dx,
            dy,
            midX: dx * 0.42 - 28,
            midY: dy * 0.42 - 44
          });
          window.setTimeout(() => pulseCounterElement(xpTarget.el), 640);
        }

        if (event.coinsAwarded > 0) {
          const dx = coinsTarget.x - originX;
          const dy = coinsTarget.y - originY;
          newMotes.push({
            id: `cr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            label: `+${event.coinsAwarded} CR`,
            kind: 'coins',
            startX: originX + 24,
            startY: originY + 4,
            dx,
            dy,
            midX: dx * 0.48 + 30,
            midY: dy * 0.48 - 36
          });
          window.setTimeout(() => pulseCounterElement(coinsTarget.el), 700);
        }

        if (newMotes.length > 0) {
          setFlyingMotes((prev) => [...prev.slice(-6), ...newMotes]);
          const moteIds = new Set(newMotes.map((m) => m.id));
          window.setTimeout(() => {
            setFlyingMotes((prev) => prev.filter((m) => !moteIds.has(m.id)));
          }, 820);
        }
      }
    });
  }, []);

  const showLivingBackdrop = profile.effectiveMotion !== 'off' && !tabHidden;

  return (
    <>
      {/* Layer A: Living Background (Background D subtle architectural detail + drifting particles + slow scan-line/grid pulse) */}
      <div
        aria-hidden="true"
        data-living-backdrop="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        {/* Preserved subtle architectural grid detail with whisper-quiet pulse */}
        <div
          className={`absolute inset-0 tactical-grid ${
            showLivingBackdrop && !profile.batterySaverMode ? 'arise-grid-pulse' : 'opacity-40'
          }`}
        />

        {/* Slow vertical architectural scan-line sweep (compositor-only translate3d, never obscures text) */}
        {showLivingBackdrop && !profile.batterySaverMode && (
          <div className="arise-living-scanline absolute inset-x-0 top-0 h-28" />
        )}

        {/* Ambient drifting particle field */}
        <canvas
          ref={bgCanvasRef}
          className="absolute inset-0 w-full h-full"
        />
      </div>

      {/* Layer B: Foreground Quest Glows, Particle Bursts, Fly-to-Counter Motes, Short Screen Flashes */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[45] overflow-hidden"
      >
        <canvas
          ref={fgCanvasRef}
          className="absolute inset-0 w-full h-full"
        />

        {/* Quest card completion glow pulse */}
        {questGlows.map((glow) => (
          <div
            key={glow.id}
            className="arise-quest-glow-ring fixed rounded-[2px]"
            style={{
              left: glow.rect.left,
              top: glow.rect.top,
              width: glow.rect.width,
              height: glow.rect.height
            }}
          />
        ))}

        {/* XP / Coin fly-to-counter motes */}
        {flyingMotes.map((mote) => (
          <div
            key={mote.id}
            className={`arise-fly-mote fixed left-0 top-0 px-2 py-0.5 rounded-[2px] border font-mono text-[10px] font-bold tracking-wider uppercase whitespace-nowrap shadow-md ${
              mote.kind === 'xp'
                ? 'text-white'
                : 'text-amber-300'
            }`}
            style={
              {
                left: `${mote.startX}px`,
                top: `${mote.startY}px`,
                backgroundColor: 'var(--theme-surface-card, #121216)',
                borderColor:
                  mote.kind === 'xp'
                    ? 'var(--theme-accent-primary, #DC2626)'
                    : '#D97706',
                color:
                  mote.kind === 'xp'
                    ? 'var(--theme-accent-light, #EF4444)'
                    : '#F59E0B',
                '--fly-dx': `${mote.dx}px`,
                '--fly-dy': `${mote.dy}px`,
                '--fly-mid-x': `${mote.midX}px`,
                '--fly-mid-y': `${mote.midY}px`
              } as React.CSSProperties
            }
          >
            {mote.label}
          </div>
        ))}

        {/* Short impact screen flash */}
        {flashPulses.map((flash) => (
          <div
            key={flash.id}
            className={`fixed inset-0 ${
              flash.intensity === 'legendary'
                ? 'arise-impact-flash-legendary'
                : flash.intensity === 'major'
                ? 'arise-impact-flash-major'
                : 'arise-impact-flash-subtle'
            }`}
            style={{
              backgroundColor: flash.accentOverride || 'var(--theme-accent-primary, #DC2626)'
            }}
          />
        ))}
      </div>
    </>
  );
};

export default CinematicEffectsLayer;
