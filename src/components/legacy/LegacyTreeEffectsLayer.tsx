import React, { useEffect, useRef } from 'react';
import { MotionIntensity } from '../../types';
import { LegacyTreeGeometry } from '../../data/legacyTreeGeometry';
import { resolveVisualPerformanceProfile } from '../../utils/appExperience';

export type ActiveTreeSeason = 'spring' | 'summer' | 'autumn' | 'winter';

export interface TreeInteractionBurst {
  nonce: number;
  x: number;
  y: number;
  kind: 'branch' | 'root' | 'relic' | 'bud';
  color?: string;
}

export interface LegacyTreeEffectsLayerProps {
  geometry: LegacyTreeGeometry;
  fitted: { x: number; y: number; width: number; height: number };
  containerSize: { width: number; height: number };
  viewportRef: React.RefObject<HTMLDivElement | null>;
  activeSeason: ActiveTreeSeason;
  motionIntensity: MotionIntensity;
  particlesEnabled: boolean;
  batterySaverMode: boolean;
  treeAnimationsEnabled: boolean;
  isSurging: boolean;
  surgeNonce: number;
  interactionBurst: TreeInteractionBurst | null;
  hoveredWorldPoint: { x: number; y: number; kind: 'branch' | 'root' | 'relic' | 'bud' } | null;
  parallaxOffset: { x: number; y: number };
  onWindChange?: (windStrength01: number) => void;
}

interface Pt {
  x: number;
  y: number;
}

interface SeasonalParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  rot: number;
  vrot: number;
  kind: 'leaf' | 'snow' | 'petal' | 'firefly' | 'ember';
  color: string;
  life: number;
  maxLife: number;
}

interface DetachedLeaf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  swayPhase: number;
  swayAmp: number;
  color: string;
  alpha: number;
  groundedFade: number;
}

interface RootPulse {
  pathIndex: number;
  t: number;
  speed: number;
  size: number;
  isPrimary: boolean;
}

interface TransientSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  isRing?: boolean;
  maxRadius?: number;
}

/**
 * Pure deterministic SVG path sampler for M / C / Q commands used by LegacyTreeGeometry.
 * Produces evenly spaced world-space polyline points for root pulses and Surge waves.
 */
export function sampleSvgPathToPoints(d: string, steps = 22): Pt[] {
  if (!d) return [];
  const tokens = d.match(/[MCQ]|-?\d*\.?\d+/gi);
  if (!tokens || tokens.length < 3) return [];

  const points: Pt[] = [];
  let i = 0;
  let cx = 0;
  let cy = 0;

  while (i < tokens.length) {
    const cmd = tokens[i];
    if (cmd === 'M' || cmd === 'm') {
      const x = parseFloat(tokens[i + 1]);
      const y = parseFloat(tokens[i + 2]);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        cx = x;
        cy = y;
        points.push({ x: cx, y: cy });
      }
      i += 3;
    } else if (cmd === 'C' || cmd === 'c') {
      const x1 = parseFloat(tokens[i + 1]);
      const y1 = parseFloat(tokens[i + 2]);
      const x2 = parseFloat(tokens[i + 3]);
      const y2 = parseFloat(tokens[i + 4]);
      const x3 = parseFloat(tokens[i + 5]);
      const y3 = parseFloat(tokens[i + 6]);
      if ([x1, y1, x2, y2, x3, y3].every(Number.isFinite)) {
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const mt = 1 - t;
          const mt2 = mt * mt;
          const t2 = t * t;
          points.push({
            x: mt2 * mt * cx + 3 * mt2 * t * x1 + 3 * mt * t2 * x2 + t2 * t * x3,
            y: mt2 * mt * cy + 3 * mt2 * t * y1 + 3 * mt * t2 * y2 + t2 * t * y3
          });
        }
        cx = x3;
        cy = y3;
      }
      i += 7;
    } else if (cmd === 'Q' || cmd === 'q') {
      const x1 = parseFloat(tokens[i + 1]);
      const y1 = parseFloat(tokens[i + 2]);
      const x2 = parseFloat(tokens[i + 3]);
      const y2 = parseFloat(tokens[i + 4]);
      if ([x1, y1, x2, y2].every(Number.isFinite)) {
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const mt = 1 - t;
          points.push({
            x: mt * mt * cx + 2 * mt * t * x1 + t * t * x2,
            y: mt * mt * cy + 2 * mt * t * y1 + t * t * y2
          });
        }
        cx = x2;
        cy = y2;
      }
      i += 5;
    } else {
      i += 1;
    }
  }
  return points;
}

function interpolatePolyline(pts: Pt[], t01: number): Pt | null {
  if (pts.length === 0) return null;
  if (pts.length === 1) return pts[0];
  const clamped = Math.max(0, Math.min(1, t01));
  const scaled = clamped * (pts.length - 1);
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  const a = pts[idx];
  const b = pts[Math.min(pts.length - 1, idx + 1)];
  return {
    x: a.x + (b.x - a.x) * frac,
    y: a.y + (b.y - a.y) * frac
  };
}

function getSeasonPalette(season: ActiveTreeSeason, accentHex: string) {
  switch (season) {
    case 'autumn':
      return {
        primary: ['#DC2626', '#EF4444', '#991B1B'],
        ember: '#EF4444',
        glowRgb: '220, 38, 38',
        rayRgb: '239, 68, 68',
        mistRgb: '148, 130, 136'
      };
    case 'winter':
      return {
        primary: ['#E2E8F0', '#CBD5E1', '#F8FAFC'],
        ember: '#CBD5E1',
        glowRgb: '203, 213, 225',
        rayRgb: '226, 232, 240',
        mistRgb: '148, 163, 184'
      };
    case 'spring':
      return {
        primary: ['#A7F3D0', '#F4F4F5', '#DC2626'],
        ember: '#A7F3D0',
        glowRgb: '167, 243, 208',
        rayRgb: '228, 228, 231',
        mistRgb: '161, 161, 170'
      };
    case 'summer':
    default:
      return {
        primary: ['#34D399', '#FDE68A', '#10B981'],
        ember: accentHex || '#DC2626',
        glowRgb: '52, 211, 153',
        rayRgb: '250, 250, 250',
        mistRgb: '148, 163, 156'
      };
  }
}

function readThemeTokens(): { accent: string; accentRgb: string; isLight: boolean } {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return { accent: '#DC2626', accentRgb: '220, 38, 38', isLight: false };
  }
  try {
    const cs = window.getComputedStyle(document.documentElement);
    const accent = cs.getPropertyValue('--theme-accent-primary').trim() || '#DC2626';
    const accentRgb = cs.getPropertyValue('--theme-accent-rgb').trim() || '220, 38, 38';
    const themeAttr = document.documentElement.getAttribute('data-theme');
    return {
      accent,
      accentRgb,
      isLight: themeAttr === 'white-standard'
    };
  } catch {
    return { accent: '#DC2626', accentRgb: '220, 38, 38', isLight: false };
  }
}

export function resolveTreeParticleBudget(params: {
  isMobile: boolean;
  effectiveMotion: MotionIntensity;
  particlesEnabled: boolean;
  batterySaverMode: boolean;
  treeAnimationsEnabled: boolean;
  qualityScale?: number;
}): {
  enabled: boolean;
  hardCap: number;
  seasonalCount: number;
  detachedLeafCount: number;
  emberCount: number;
  rootPulseCount: number;
  allowRays: boolean;
  allowMist: boolean;
  targetFps: number;
} {
  const {
    isMobile,
    effectiveMotion,
    particlesEnabled,
    batterySaverMode,
    treeAnimationsEnabled,
    qualityScale = 1
  } = params;

  if (!treeAnimationsEnabled || effectiveMotion === 'off') {
    return {
      enabled: false,
      hardCap: 0,
      seasonalCount: 0,
      detachedLeafCount: 0,
      emberCount: 0,
      rootPulseCount: 0,
      allowRays: false,
      allowMist: false,
      targetFps: 0
    };
  }

  // Hard ceiling strictly <= 60 on mobile, <= 120 on desktop
  const hardCap = isMobile ? 60 : 120;
  const q = Math.max(0.35, Math.min(1, qualityScale));

  if (batterySaverMode) {
    const saverCap = isMobile ? 18 : 30;
    return {
      enabled: true,
      hardCap: saverCap,
      seasonalCount: particlesEnabled ? Math.round((isMobile ? 8 : 14) * q) : 0,
      detachedLeafCount: particlesEnabled ? (isMobile ? 2 : 3) : 0,
      emberCount: particlesEnabled ? (isMobile ? 3 : 5) : 0,
      rootPulseCount: isMobile ? 2 : 3,
      allowRays: false,
      allowMist: false,
      targetFps: 30
    };
  }

  const modeScale = effectiveMotion === 'cinematic' ? 1 : 0.62;
  const seasonalBase = isMobile ? 24 : 52;
  const detachedBase = isMobile ? 5 : 9;
  const emberBase = isMobile ? 10 : 20;
  const rootBase = isMobile ? 4 : 7;

  const seasonalCount = particlesEnabled
    ? Math.max(6, Math.round(seasonalBase * modeScale * q))
    : 0;
  const detachedLeafCount = particlesEnabled
    ? Math.max(2, Math.round(detachedBase * modeScale * q))
    : 0;
  const emberCount = particlesEnabled
    ? Math.max(3, Math.round(emberBase * modeScale * q))
    : 0;
  const rootPulseCount = Math.max(2, Math.round(rootBase * modeScale * q));

  return {
    enabled: true,
    hardCap,
    seasonalCount,
    detachedLeafCount,
    emberCount,
    rootPulseCount,
    allowRays: q > 0.55,
    allowMist: q > 0.45,
    targetFps: q < 0.7 ? 45 : 60
  };
}

const LegacyTreeEffectsLayer: React.FC<LegacyTreeEffectsLayerProps> = ({
  geometry,
  fitted,
  containerSize,
  viewportRef,
  activeSeason,
  motionIntensity,
  particlesEnabled,
  batterySaverMode,
  treeAnimationsEnabled,
  isSurging,
  surgeNonce,
  interactionBurst,
  hoveredWorldPoint,
  parallaxOffset,
  onWindChange
}) => {
  const backCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const frontCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Keep latest reactive props in refs so a single stable RAF loop never restarts on pan/zoom/hover
  const propsRef = useRef({
    geometry,
    fitted,
    containerSize,
    activeSeason,
    motionIntensity,
    particlesEnabled,
    batterySaverMode,
    treeAnimationsEnabled,
    isSurging,
    hoveredWorldPoint,
    parallaxOffset,
    onWindChange
  });
  propsRef.current = {
    geometry,
    fitted,
    containerSize,
    activeSeason,
    motionIntensity,
    particlesEnabled,
    batterySaverMode,
    treeAnimationsEnabled,
    isSurging,
    hoveredWorldPoint,
    parallaxOffset,
    onWindChange
  };

  // Sampled polylines cache rebuilt only when geometry changes
  const sampledPathsRef = useRef<{
    rootLines: { points: Pt[]; isPrimary: boolean }[];
    trunkLine: Pt[];
    branchLines: { id: string; level: number; points: Pt[] }[];
  }>({ rootLines: [], trunkLine: [], branchLines: [] });

  useEffect(() => {
    const rootLines = geometry.rootMainPaths.map((r) => ({
      points: sampleSvgPathToPoints(r.path, 26),
      isPrimary: r.isPrimary
    }));
    const trunkLine = sampleSvgPathToPoints(geometry.trunkVeinPath, 24);
    const branchLines = geometry.grownBranches.map((b) => ({
      id: b.id,
      level: b.level,
      points: sampleSvgPathToPoints(b.path, 18)
    }));
    sampledPathsRef.current = { rootLines, trunkLine, branchLines };
  }, [geometry]);

  // Transient burst particles & surge clock
  const sparksRef = useRef<TransientSpark[]>([]);
  const surgeStartMsRef = useRef<number>(0);
  const lastSurgeNonceRef = useRef<number>(0);
  const lastBurstNonceRef = useRef<number>(0);

  useEffect(() => {
    if (surgeNonce > 0 && surgeNonce !== lastSurgeNonceRef.current) {
      lastSurgeNonceRef.current = surgeNonce;
      surgeStartMsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    }
  }, [surgeNonce]);

  useEffect(() => {
    if (!interactionBurst || interactionBurst.nonce === lastBurstNonceRef.current) return;
    lastBurstNonceRef.current = interactionBurst.nonce;
    const { accent } = readThemeTokens();
    const color = interactionBurst.color || accent;
    const count = interactionBurst.kind === 'branch' ? 9 : 6;

    // Expanding soft glow ring
    sparksRef.current.push({
      x: interactionBurst.x,
      y: interactionBurst.y,
      vx: 0,
      vy: 0,
      size: 6,
      life: 0,
      maxLife: 0.65,
      color,
      isRing: true,
      maxRadius: interactionBurst.kind === 'branch' ? 38 : 26
    });

    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
      const spd = 22 + Math.random() * 44;
      sparksRef.current.push({
        x: interactionBurst.x + (Math.random() - 0.5) * 8,
        y: interactionBurst.y + (Math.random() - 0.5) * 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 8,
        size: 1.5 + Math.random() * 2.1,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.45,
        color
      });
    }
    if (sparksRef.current.length > 28) {
      sparksRef.current.splice(0, sparksRef.current.length - 28);
    }
  }, [interactionBurst]);

  // Master visibility-gated, offscreen-paused, frame-monitored RAF loop
  useEffect(() => {
    const perfProfile = resolveVisualPerformanceProfile({
      motionIntensity,
      particlesEnabled,
      batterySaverMode
    });

    const initialBudget = resolveTreeParticleBudget({
      isMobile: perfProfile.isMobile,
      effectiveMotion: perfProfile.effectiveMotion,
      particlesEnabled,
      batterySaverMode,
      treeAnimationsEnabled
    });

    const clearCanvases = () => {
      [backCanvasRef.current, frontCanvasRef.current].forEach((c) => {
        if (!c) return;
        const ctx = c.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, c.width, c.height);
      });
    };

    if (!initialBudget.enabled) {
      clearCanvases();
      return;
    }

    let rafId: number | null = null;
    let isVisibleOnScreen = true;
    let isTabHidden = typeof document !== 'undefined' ? document.hidden : false;
    let qualityScale = 1;
    let slowFrameStreak = 0;
    let lastFrameTime = 0;
    let lastWindNotifyAt = 0;
    let simTime = 0;
    let themeCache = readThemeTokens();
    let lastThemeReadAt = 0;

    // Particle pools initialized once per lifecycle and recycled cleanly
    const seasonalPool: SeasonalParticle[] = [];
    const detachedLeaves: DetachedLeaf[] = [];
    const rootPulses: RootPulse[] = [];

    const spawnSeasonalParticle = (
      p: SeasonalParticle | null,
      randomY: boolean
    ): SeasonalParticle => {
      const { geometry: g, activeSeason: season } = propsRef.current;
      const pal = getSeasonPalette(season, themeCache.accent);
      const b = g.canopyBounds;
      const spanX = Math.max(260, b.maxX - b.minX + 120);
      const minX = b.minX - 60;
      const minY = b.minY - 30;
      const maxY = g.groundY + 12;

      const isEmber = Math.random() < 0.24;
      const kind: SeasonalParticle['kind'] = isEmber
        ? 'ember'
        : season === 'autumn'
          ? 'leaf'
          : season === 'winter'
            ? 'snow'
            : season === 'spring'
              ? 'petal'
              : 'firefly';

      const color = isEmber
        ? pal.ember
        : pal.primary[Math.floor(Math.random() * pal.primary.length)];

      const target = p || ({} as SeasonalParticle);
      target.kind = kind;
      target.color = color;
      target.phase = Math.random() * Math.PI * 2;
      target.rot = Math.random() * Math.PI * 2;
      target.life = 0;

      if (kind === 'ember') {
        target.x = g.centerX + (Math.random() - 0.5) * spanX * 0.85;
        target.y = randomY
          ? minY + Math.random() * (maxY - minY)
          : g.groundY - Math.random() * 48;
        target.vx = (Math.random() - 0.5) * 9;
        target.vy = -(10 + Math.random() * 18);
        target.size = 1.1 + Math.random() * 1.6;
        target.alpha = 0.24 + Math.random() * 0.34;
        target.vrot = 0;
        target.maxLife = 4.5 + Math.random() * 4.5;
      } else if (kind === 'firefly') {
        target.x = minX + Math.random() * spanX;
        target.y = minY + Math.random() * (maxY - minY - 24);
        target.vx = (Math.random() - 0.5) * 14;
        target.vy = (Math.random() - 0.5) * 11;
        target.size = 1.4 + Math.random() * 1.7;
        target.alpha = 0.35 + Math.random() * 0.45;
        target.vrot = 0;
        target.maxLife = 5.5 + Math.random() * 5.0;
      } else if (kind === 'snow') {
        target.x = minX + Math.random() * spanX;
        target.y = randomY ? minY + Math.random() * (maxY - minY) : minY - Math.random() * 40;
        target.vx = (Math.random() - 0.5) * 10;
        target.vy = 14 + Math.random() * 20;
        target.size = 1.3 + Math.random() * 1.9;
        target.alpha = 0.28 + Math.random() * 0.38;
        target.vrot = (Math.random() - 0.5) * 0.8;
        target.maxLife = 8 + Math.random() * 6;
      } else if (kind === 'petal') {
        target.x = minX + Math.random() * spanX;
        target.y = randomY ? minY + Math.random() * (maxY - minY) : minY - Math.random() * 35;
        target.vx = 8 + Math.random() * 16;
        target.vy = 16 + Math.random() * 18;
        target.size = 2.6 + Math.random() * 2.4;
        target.alpha = 0.38 + Math.random() * 0.38;
        target.vrot = (Math.random() - 0.5) * 2.2;
        target.maxLife = 7 + Math.random() * 5;
      } else {
        // Autumn crimson leaf
        target.x = minX + Math.random() * spanX;
        target.y = randomY ? minY + Math.random() * (maxY - minY) : minY - Math.random() * 30;
        target.vx = 10 + Math.random() * 20;
        target.vy = 20 + Math.random() * 22;
        target.size = 3.2 + Math.random() * 2.8;
        target.alpha = 0.45 + Math.random() * 0.4;
        target.vrot = (Math.random() - 0.5) * 2.6;
        target.maxLife = 7 + Math.random() * 5;
      }
      return target;
    };

    const spawnDetachedLeaf = (d: DetachedLeaf | null, randomProgress: boolean): DetachedLeaf => {
      const { geometry: g, activeSeason: season } = propsRef.current;
      const pal = getSeasonPalette(season, themeCache.accent);
      const target = d || ({} as DetachedLeaf);
      const realLeaves = g.leaves;
      const src =
        realLeaves.length > 0
          ? realLeaves[Math.floor(Math.random() * realLeaves.length)]
          : null;

      const startX = src ? src.x : g.centerX + (Math.random() - 0.5) * 140;
      const startY = src ? src.y : g.trunkCrownY + Math.random() * 80;

      target.x = startX;
      target.y = randomProgress
        ? startY + Math.random() * Math.max(20, g.groundY - startY)
        : startY;
      target.vx = 6 + Math.random() * 12;
      target.vy = 18 + Math.random() * 18;
      target.size = src ? Math.max(3.6, Math.min(6.2, 4.4 * src.scale)) : 4.2;
      target.rot = src ? (src.angleDeg * Math.PI) / 180 : Math.random() * Math.PI * 2;
      target.vrot = (Math.random() - 0.5) * 2.8;
      target.swayPhase = Math.random() * Math.PI * 2;
      target.swayAmp = 16 + Math.random() * 22;
      target.color = pal.primary[src ? src.variant : Math.floor(Math.random() * 3)];
      target.alpha = 0.78;
      target.groundedFade = 1;
      return target;
    };

    const ensurePools = (budget: ReturnType<typeof resolveTreeParticleBudget>) => {
      const { geometry: g } = propsRef.current;
      const desiredSeasonal = budget.seasonalCount + budget.emberCount;
      while (seasonalPool.length < desiredSeasonal) {
        seasonalPool.push(spawnSeasonalParticle(null, true));
      }
      if (seasonalPool.length > desiredSeasonal) {
        seasonalPool.length = desiredSeasonal;
      }

      const desiredDetached =
        !g.isSeed && g.leaves.length > 0
          ? Math.min(budget.detachedLeafCount, Math.max(1, Math.ceil(g.leaves.length / 10)))
          : 0;
      while (detachedLeaves.length < desiredDetached) {
        detachedLeaves.push(spawnDetachedLeaf(null, true));
      }
      if (detachedLeaves.length > desiredDetached) {
        detachedLeaves.length = desiredDetached;
      }

      const rootCount = sampledPathsRef.current.rootLines.length;
      const desiredRootPulses = rootCount > 0 ? budget.rootPulseCount : 0;
      while (rootPulses.length < desiredRootPulses) {
        const idx = rootPulses.length;
        const pathIndex = idx < 2 ? 0 : idx % rootCount;
        rootPulses.push({
          pathIndex,
          t: Math.random(),
          speed: 0.14 + Math.random() * 0.14,
          size: pathIndex === 0 ? 3.2 : 2.2,
          isPrimary: pathIndex === 0
        });
      }
      if (rootPulses.length > desiredRootPulses) {
        rootPulses.length = desiredRootPulses;
      }
    };

    const syncCanvasSize = (canvas: HTMLCanvasElement, cssW: number, cssH: number, dpr: number) => {
      const targetW = Math.max(1, Math.round(cssW * dpr));
      const targetH = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    const drawFrame = (nowMs: number) => {
      rafId = null;
      if (isTabHidden || !isVisibleOnScreen) return;

      const {
        geometry: g,
        fitted: fit,
        containerSize: cSize,
        activeSeason: season,
        motionIntensity: mInt,
        particlesEnabled: pEn,
        batterySaverMode: bSav,
        treeAnimationsEnabled: tAnim,
        isSurging: surging,
        hoveredWorldPoint: hoveredPt,
        parallaxOffset: para,
        onWindChange: notifyWind
      } = propsRef.current;

      const liveProfile = resolveVisualPerformanceProfile({
        motionIntensity: mInt,
        particlesEnabled: pEn,
        batterySaverMode: bSav
      });
      const budget = resolveTreeParticleBudget({
        isMobile: liveProfile.isMobile,
        effectiveMotion: liveProfile.effectiveMotion,
        particlesEnabled: pEn,
        batterySaverMode: bSav,
        treeAnimationsEnabled: tAnim,
        qualityScale
      });

      if (!budget.enabled) {
        clearCanvases();
        return;
      }

      const minIntervalMs = budget.targetFps > 0 ? 1000 / budget.targetFps : 16.6;
      if (lastFrameTime > 0 && nowMs - lastFrameTime < minIntervalMs * 0.85) {
        rafId = window.requestAnimationFrame(drawFrame);
        return;
      }

      const rawDtMs = lastFrameTime > 0 ? nowMs - lastFrameTime : 16.6;
      lastFrameTime = nowMs;
      const dt = Math.min(0.05, Math.max(0.004, rawDtMs / 1000));
      simTime += dt;

      // Auto-reduce visual density smoothly if device sustains slow frames
      if (rawDtMs > 26 && budget.targetFps >= 45) {
        slowFrameStreak += 1;
        if (slowFrameStreak >= 14 && qualityScale > 0.45) {
          qualityScale = Math.max(0.45, Number((qualityScale - 0.2).toFixed(2)));
          slowFrameStreak = 0;
        }
      } else {
        slowFrameStreak = Math.max(0, slowFrameStreak - 1);
      }

      if (nowMs - lastThemeReadAt > 1200) {
        themeCache = readThemeTokens();
        lastThemeReadAt = nowMs;
      }

      // Slowly varying natural wind strength in [0.15..1.0]
      const windWave =
        0.48 +
        0.26 * Math.sin(simTime * 0.24) +
        0.15 * Math.sin(simTime * 0.59 + 1.3) +
        0.11 * Math.sin(simTime * 0.12 + 2.8);
      const windStrength = Math.max(0.12, Math.min(1, windWave));

      if (notifyWind && nowMs - lastWindNotifyAt > 120) {
        lastWindNotifyAt = nowMs;
        notifyWind(windStrength);
      }

      ensurePools(budget);

      const backCanvas = backCanvasRef.current;
      const frontCanvas = frontCanvasRef.current;
      if (!backCanvas || !frontCanvas) {
        rafId = window.requestAnimationFrame(drawFrame);
        return;
      }

      const dpr = bSav ? 1 : liveProfile.maxDpr;
      const cssW = Math.max(1, cSize.width);
      const cssH = Math.max(1, cSize.height);
      syncCanvasSize(backCanvas, cssW, cssH, dpr);
      syncCanvasSize(frontCanvas, cssW, cssH, dpr);

      const bCtx = backCanvas.getContext('2d');
      const fCtx = frontCanvas.getContext('2d');
      if (!bCtx || !fCtx) {
        rafId = window.requestAnimationFrame(drawFrame);
        return;
      }

      // Exact SVG preserveAspectRatio="xMidYMid meet" transform to world coordinates
      const scale = Math.min(cssW / Math.max(1, fit.width), cssH / Math.max(1, fit.height));
      const drawnW = fit.width * scale;
      const drawnH = fit.height * scale;
      const padX = (cssW - drawnW) / 2;
      const padY = (cssH - drawnH) / 2;

      const worldToScreenX = (wx: number, parallaxMult = 1) =>
        padX + (wx - fit.x) * scale + para.x * parallaxMult;
      const worldToScreenY = (wy: number, parallaxMult = 1) =>
        padY + (wy - fit.y) * scale + para.y * parallaxMult;

      const pal = getSeasonPalette(season, themeCache.accent);
      const surgeElapsedSec = surging ? Math.max(0, (nowMs - surgeStartMsRef.current) / 1000) : -1;

      // ==================== 1. BACK CANVAS: CANOPY GLOW + LIGHT RAYS ====================
      bCtx.save();
      bCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bCtx.clearRect(0, 0, cssW, cssH);

      if (!g.isSeed) {
        const glowPulse = 0.84 + 0.16 * Math.sin(simTime * 1.15);
        const surgeBoost =
          surgeElapsedSec >= 0 && surgeElapsedSec < 2.8
            ? 1 + 0.65 * Math.sin(Math.min(1, surgeElapsedSec / 2.2) * Math.PI)
            : 1;
        const glowCenterX = worldToScreenX(g.centerX, 0.75);
        const glowCenterY = worldToScreenY(
          g.trunkCrownY + Math.min(44, g.trunkHeight * 0.16),
          0.75
        );
        const glowRad = Math.max(
          90,
          (g.canopyBounds.maxX - g.canopyBounds.minX) * 0.46 * scale * glowPulse
        );
        const baseGlowAlpha = (themeCache.isLight ? 0.065 : 0.12) * glowPulse * surgeBoost;

        const grad = bCtx.createRadialGradient(
          glowCenterX,
          glowCenterY,
          glowRad * 0.08,
          glowCenterX,
          glowCenterY,
          glowRad
        );
        grad.addColorStop(0, `rgba(${pal.glowRgb}, ${Math.min(0.28, baseGlowAlpha)})`);
        grad.addColorStop(0.52, `rgba(${themeCache.accentRgb}, ${Math.min(0.14, baseGlowAlpha * 0.55)})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        bCtx.fillStyle = grad;
        bCtx.beginPath();
        bCtx.arc(glowCenterX, glowCenterY, glowRad, 0, Math.PI * 2);
        bCtx.fill();

        // Faint diagonal atmospheric light rays behind canopy
        if (budget.allowRays) {
          const groundScreenY = worldToScreenY(g.groundY, 0.35);
          const topScreenY = Math.max(0, worldToScreenY(g.canopyBounds.minY - 30, 0.7));
          const rayCount = liveProfile.isMobile ? 2 : 3;
          for (let r = 0; r < rayCount; r++) {
            const drift = Math.sin(simTime * (0.18 + r * 0.05) + r * 2.1) * 34 * scale;
            const topX = worldToScreenX(g.centerX + (r - (rayCount - 1) / 2) * 115, 0.6) + drift;
            const rayWidthTop = (28 + r * 10) * scale;
            const rayWidthBot = (78 + r * 18) * scale;
            const slantX = (55 + r * 14) * scale;
            const rayAlpha =
              (themeCache.isLight ? 0.025 : 0.036) *
              (0.7 + 0.3 * Math.sin(simTime * 0.5 + r * 1.7)) *
              surgeBoost;

            const rayGrad = bCtx.createLinearGradient(topX, topScreenY, topX + slantX, groundScreenY);
            rayGrad.addColorStop(0, `rgba(${pal.rayRgb}, ${rayAlpha.toFixed(4)})`);
            rayGrad.addColorStop(0.62, `rgba(${pal.rayRgb}, ${(rayAlpha * 0.45).toFixed(4)})`);
            rayGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

            bCtx.fillStyle = rayGrad;
            bCtx.beginPath();
            bCtx.moveTo(topX - rayWidthTop * 0.5, topScreenY);
            bCtx.lineTo(topX + rayWidthTop * 0.5, topScreenY);
            bCtx.lineTo(topX + slantX + rayWidthBot * 0.5, groundScreenY);
            bCtx.lineTo(topX + slantX - rayWidthBot * 0.5, groundScreenY);
            bCtx.closePath();
            bCtx.fill();
          }
        }
      }
      bCtx.restore();

      // ==================== 2. FRONT CANVAS: ROOT PULSES, MIST, WIND LEAVES, SEASONAL, SURGE ====================
      fCtx.save();
      fCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fCtx.clearRect(0, 0, cssW, cssH);

      // 2A. Thin Drifting Ground Mist hugging geometry.groundY
      if (budget.allowMist) {
        const groundYScreen = worldToScreenY(g.groundY - 2, 0.25);
        if (groundYScreen > -40 && groundYScreen < cssH + 40) {
          const mistBands = liveProfile.isMobile ? 2 : 3;
          for (let m = 0; m < mistBands; m++) {
            const driftX = Math.sin(simTime * (0.14 + m * 0.06) + m * 2.4) * (48 + m * 16) * scale;
            const cx = worldToScreenX(g.centerX, 0.25) + driftX;
            const cy = groundYScreen + (m - 1) * 5 * scale;
            const rx = Math.max(120, (g.panoramicBounds.maxX - g.panoramicBounds.minX) * (0.32 + m * 0.08) * scale);
            const ry = Math.max(7, (11 + m * 4) * scale);

            fCtx.save();
            fCtx.translate(cx, cy);
            fCtx.scale(1, ry / rx);
            const mistGrad = fCtx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
            const mAlpha = themeCache.isLight ? 0.045 : 0.062 - m * 0.012;
            mistGrad.addColorStop(0, `rgba(${pal.mistRgb}, ${mAlpha.toFixed(4)})`);
            mistGrad.addColorStop(0.6, `rgba(${pal.mistRgb}, ${(mAlpha * 0.4).toFixed(4)})`);
            mistGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            fCtx.fillStyle = mistGrad;
            fCtx.beginPath();
            fCtx.arc(0, 0, rx, 0, Math.PI * 2);
            fCtx.fill();
            fCtx.restore();
          }
        }
      }

      // 2B. Travelling Root Energy Pulses along real root paths
      const rootLines = sampledPathsRef.current.rootLines;
      for (let i = 0; i < rootPulses.length; i++) {
        const pulse = rootPulses[i];
        const line = rootLines[pulse.pathIndex];
        if (!line || line.points.length < 2) continue;

        pulse.t += pulse.speed * dt;
        if (pulse.t > 1) {
          pulse.t -= 1;
          pulse.pathIndex = i < 2 ? 0 : Math.floor(Math.random() * rootLines.length);
          pulse.isPrimary = pulse.pathIndex === 0;
        }

        const pos = interpolatePolyline(line.points, pulse.t);
        const trailPos = interpolatePolyline(line.points, Math.max(0, pulse.t - 0.085));
        if (!pos || !trailPos) continue;

        const sx = worldToScreenX(pos.x, -0.5);
        const sy = worldToScreenY(pos.y, -0.5);
        const tx = worldToScreenX(trailPos.x, -0.5);
        const ty = worldToScreenY(trailPos.y, -0.5);
        const fadeEdge = Math.sin(pulse.t * Math.PI);

        // Glowing trailing filament
        const lineGrad = fCtx.createLinearGradient(tx, ty, sx, sy);
        lineGrad.addColorStop(0, `rgba(${themeCache.accentRgb}, 0)`);
        lineGrad.addColorStop(1, `rgba(${themeCache.accentRgb}, ${(0.72 * fadeEdge).toFixed(3)})`);
        fCtx.strokeStyle = lineGrad;
        fCtx.lineWidth = Math.max(1.2, pulse.size * scale * 0.72);
        fCtx.lineCap = 'round';
        fCtx.beginPath();
        fCtx.moveTo(tx, ty);
        fCtx.lineTo(sx, sy);
        fCtx.stroke();

        // Luminous pulse head
        const headR = Math.max(2, pulse.size * scale * 1.15);
        const headGrad = fCtx.createRadialGradient(sx, sy, 0, sx, sy, headR * 2.4);
        headGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.82 * fadeEdge).toFixed(3)})`);
        headGrad.addColorStop(0.35, `rgba(${themeCache.accentRgb}, ${(0.75 * fadeEdge).toFixed(3)})`);
        headGrad.addColorStop(1, `rgba(${themeCache.accentRgb}, 0)`);
        fCtx.fillStyle = headGrad;
        fCtx.beginPath();
        fCtx.arc(sx, sy, headR * 2.4, 0, Math.PI * 2);
        fCtx.fill();
      }

      // 2C. Real-Data SURGE Sequence (Light pulse traveling from roots -> trunk -> grown branches -> leaves)
      if (surging && surgeElapsedSec >= 0 && surgeElapsedSec <= 2.9) {
        // Phase 1 (0.0 -> 0.85s): Energy pulse rises from bottom of central taproot to groundY
        if (surgeElapsedSec <= 0.9 && rootLines.length > 0 && rootLines[0].points.length > 1) {
          const p1 = Math.min(1, surgeElapsedSec / 0.85);
          const pos = interpolatePolyline(rootLines[0].points, 1 - p1);
          if (pos) {
            const sx = worldToScreenX(pos.x, -0.5);
            const sy = worldToScreenY(pos.y, -0.5);
            const rad = Math.max(10, 22 * scale);
            const sg = fCtx.createRadialGradient(sx, sy, 0, sx, sy, rad);
            sg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
            sg.addColorStop(0.35, `rgba(${themeCache.accentRgb}, 0.85)`);
            sg.addColorStop(1, `rgba(${themeCache.accentRgb}, 0)`);
            fCtx.fillStyle = sg;
            fCtx.beginPath();
            fCtx.arc(sx, sy, rad, 0, Math.PI * 2);
            fCtx.fill();
          }
        }

        // Phase 2 (0.55 -> 1.45s): Pulse surges up the real trunk heartwood vein
        const trunkLine = sampledPathsRef.current.trunkLine;
        if (surgeElapsedSec >= 0.5 && surgeElapsedSec <= 1.55 && trunkLine.length > 1) {
          const p2 = Math.max(0, Math.min(1, (surgeElapsedSec - 0.5) / 0.95));
          const pos = interpolatePolyline(trunkLine, p2);
          if (pos) {
            const sx = worldToScreenX(pos.x, 0.35);
            const sy = worldToScreenY(pos.y, 0.35);
            const rad = Math.max(12, 26 * scale);
            const sg = fCtx.createRadialGradient(sx, sy, 0, sx, sy, rad);
            sg.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
            sg.addColorStop(0.38, `rgba(${themeCache.accentRgb}, 0.82)`);
            sg.addColorStop(1, `rgba(${themeCache.accentRgb}, 0)`);
            fCtx.fillStyle = sg;
            fCtx.beginPath();
            fCtx.arc(sx, sy, rad, 0, Math.PI * 2);
            fCtx.fill();
          }
        }

        // Phase 3 (0.95 -> 2.15s): Traveling spark out to the tip of every REAL grown branch (ordered by tier)
        const branchLines = sampledPathsRef.current.branchLines;
        for (let b = 0; b < branchLines.length; b++) {
          const bl = branchLines[b];
          const delay = 0.85 + (bl.level - 1) * 0.16 + (b % 4) * 0.03;
          const localP = (surgeElapsedSec - delay) / 0.72;
          if (localP >= 0 && localP <= 1 && bl.points.length > 1) {
            const pos = interpolatePolyline(bl.points, localP);
            if (pos) {
              const sx = worldToScreenX(pos.x, 0.9);
              const sy = worldToScreenY(pos.y, 0.9);
              const rad = Math.max(5, 11 * scale);
              const sg = fCtx.createRadialGradient(sx, sy, 0, sx, sy, rad);
              sg.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
              sg.addColorStop(0.4, `rgba(${themeCache.accentRgb}, 0.72)`);
              sg.addColorStop(1, `rgba(${themeCache.accentRgb}, 0)`);
              fCtx.fillStyle = sg;
              fCtx.beginPath();
              fCtx.arc(sx, sy, rad, 0, Math.PI * 2);
              fCtx.fill();
            }
          }
        }
      }

      // 2D. Detached Real Canopy Leaves drifting in natural wind curve, fading at ground & respawning
      const windPushX = (windStrength - 0.25) * 38;
      for (let i = 0; i < detachedLeaves.length; i++) {
        const dl = detachedLeaves[i];
        dl.swayPhase += dt * (1.8 + windStrength * 1.1);
        dl.x += (dl.vx + windPushX + Math.sin(dl.swayPhase) * dl.swayAmp) * dt;
        dl.y += (dl.vy + Math.cos(dl.swayPhase * 0.7) * 5) * dt;
        dl.rot += (dl.vrot + windStrength * 0.8) * dt;

        const distToGround = g.groundY + 6 - dl.y;
        if (distToGround <= 34) {
          dl.groundedFade = Math.max(0, distToGround / 34);
        }
        if (dl.y > g.groundY + 10 || dl.groundedFade <= 0.02 || dl.x > g.panoramicBounds.maxX + 90) {
          spawnDetachedLeaf(dl, false);
          continue;
        }

        const sx = worldToScreenX(dl.x, 1.0);
        const sy = worldToScreenY(dl.y, 1.0);
        const sz = Math.max(2.4, dl.size * scale);

        fCtx.save();
        fCtx.translate(sx, sy);
        fCtx.rotate(dl.rot);
        fCtx.globalAlpha = dl.alpha * dl.groundedFade;
        fCtx.fillStyle = dl.color;
        fCtx.beginPath();
        fCtx.moveTo(-sz, 0);
        fCtx.quadraticCurveTo(0, -sz * 0.65, sz, 0);
        fCtx.quadraticCurveTo(0, sz * 0.65, -sz, 0);
        fCtx.fill();
        fCtx.restore();
      }

      // 2E. Seasonal Ambient Particles (Autumn crimson leaves, Winter snow, Spring petals, Summer fireflies + rising embers)
      for (let i = 0; i < seasonalPool.length; i++) {
        const p = seasonalPool[i];
        p.life += dt;
        p.phase += dt * (p.kind === 'firefly' ? 2.4 : 1.5);

        if (p.kind === 'ember') {
          p.x += (p.vx + windPushX * 0.28 + Math.sin(p.phase) * 8) * dt;
          p.y += p.vy * dt;
        } else if (p.kind === 'firefly') {
          p.x += (p.vx + Math.sin(p.phase * 0.9) * 14 + windPushX * 0.12) * dt;
          p.y += (p.vy + Math.cos(p.phase * 0.7) * 9) * dt;
        } else if (p.kind === 'snow') {
          p.x += (p.vx + windPushX * 0.45 + Math.sin(p.phase) * 12) * dt;
          p.y += p.vy * dt;
          p.rot += p.vrot * dt;
        } else {
          // Petal or autumn falling leaf
          p.x += (p.vx + windPushX * 0.85 + Math.sin(p.phase) * 16) * dt;
          p.y += p.vy * dt;
          p.rot += p.vrot * dt;
        }

        const outOfBounds =
          p.life >= p.maxLife ||
          p.y > g.groundY + 14 ||
          p.y < g.canopyBounds.minY - 70 ||
          p.x > g.panoramicBounds.maxX + 120 ||
          p.x < g.panoramicBounds.minX - 120;

        if (outOfBounds) {
          spawnSeasonalParticle(p, false);
          continue;
        }

        const lifeFade =
          p.life < 0.6
            ? p.life / 0.6
            : p.life > p.maxLife - 0.8
              ? Math.max(0, (p.maxLife - p.life) / 0.8)
              : 1;
        const groundFade = p.kind !== 'ember' && p.y > g.groundY - 26
          ? Math.max(0, (g.groundY + 12 - p.y) / 38)
          : 1;

        const sx = worldToScreenX(p.x, p.kind === 'ember' ? 0.85 : 1.05);
        const sy = worldToScreenY(p.y, p.kind === 'ember' ? 0.85 : 1.05);
        const sz = Math.max(1.1, p.size * scale);

        if (p.kind === 'firefly') {
          const blink = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(p.phase * 1.4));
          const a = p.alpha * lifeFade * blink;
          const gRad = sz * 3.4;
          const fg = fCtx.createRadialGradient(sx, sy, 0, sx, sy, gRad);
          fg.addColorStop(0, `rgba(255, 251, 215, ${(a * 0.95).toFixed(3)})`);
          fg.addColorStop(0.4, `rgba(110, 231, 183, ${(a * 0.55).toFixed(3)})`);
          fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
          fCtx.fillStyle = fg;
          fCtx.beginPath();
          fCtx.arc(sx, sy, gRad, 0, Math.PI * 2);
          fCtx.fill();
        } else if (p.kind === 'ember') {
          const a = p.alpha * lifeFade;
          fCtx.globalAlpha = a;
          fCtx.fillStyle = p.color;
          fCtx.beginPath();
          fCtx.arc(sx, sy, sz, 0, Math.PI * 2);
          fCtx.fill();
          fCtx.globalAlpha = 1;
        } else if (p.kind === 'snow') {
          fCtx.globalAlpha = p.alpha * lifeFade * groundFade;
          fCtx.fillStyle = p.color;
          fCtx.beginPath();
          fCtx.arc(sx, sy, sz, 0, Math.PI * 2);
          fCtx.fill();
          fCtx.globalAlpha = 1;
        } else {
          // Leaf or Spring Petal blade
          fCtx.save();
          fCtx.translate(sx, sy);
          fCtx.rotate(p.rot);
          fCtx.globalAlpha = p.alpha * lifeFade * groundFade;
          fCtx.fillStyle = p.color;
          fCtx.beginPath();
          fCtx.moveTo(-sz, 0);
          fCtx.quadraticCurveTo(0, -sz * (p.kind === 'petal' ? 0.82 : 0.6), sz, 0);
          fCtx.quadraticCurveTo(0, sz * (p.kind === 'petal' ? 0.82 : 0.6), -sz, 0);
          fCtx.fill();
          fCtx.restore();
        }
      }

      // 2F. Hovered Node / Branch / Relic Soft Atmospheric Highlight Glow
      if (hoveredPt) {
        const mult = hoveredPt.kind === 'root' || hoveredPt.kind === 'relic' ? -0.5 : 0.9;
        const sx = worldToScreenX(hoveredPt.x, mult);
        const sy = worldToScreenY(hoveredPt.y, mult);
        const r = Math.max(14, 24 * scale * (0.92 + 0.08 * Math.sin(simTime * 4)));
        const hg = fCtx.createRadialGradient(sx, sy, 0, sx, sy, r);
        hg.addColorStop(0, `rgba(${themeCache.accentRgb}, 0.34)`);
        hg.addColorStop(0.55, `rgba(${themeCache.accentRgb}, 0.12)`);
        hg.addColorStop(1, `rgba(${themeCache.accentRgb}, 0)`);
        fCtx.fillStyle = hg;
        fCtx.beginPath();
        fCtx.arc(sx, sy, r, 0, Math.PI * 2);
        fCtx.fill();
      }

      // 2G. Interactive Tap/Hover Rustle Bursts
      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const sp = sparksRef.current[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparksRef.current.splice(i, 1);
          continue;
        }
        const progress = sp.life / sp.maxLife;
        const alpha = Math.max(0, 1 - progress);
        const sx = worldToScreenX(sp.x, 0.9);
        const sy = worldToScreenY(sp.y, 0.9);

        if (sp.isRing) {
          const rad = Math.max(4, (sp.size + (sp.maxRadius || 28) * progress) * scale);
          fCtx.strokeStyle = sp.color;
          fCtx.globalAlpha = alpha * 0.55;
          fCtx.lineWidth = Math.max(1, 1.8 * scale * (1 - progress * 0.5));
          fCtx.beginPath();
          fCtx.arc(sx, sy, rad, 0, Math.PI * 2);
          fCtx.stroke();
          fCtx.globalAlpha = 1;
        } else {
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vx *= 0.95;
          sp.vy += 26 * dt;
          fCtx.globalAlpha = alpha * 0.85;
          fCtx.fillStyle = sp.color;
          fCtx.beginPath();
          fCtx.arc(sx, sy, Math.max(1.2, sp.size * scale), 0, Math.PI * 2);
          fCtx.fill();
          fCtx.globalAlpha = 1;
        }
      }

      fCtx.restore();
      rafId = window.requestAnimationFrame(drawFrame);
    };

    const startLoop = () => {
      if (rafId !== null || isTabHidden || !isVisibleOnScreen) return;
      lastFrameTime = 0;
      rafId = window.requestAnimationFrame(drawFrame);
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const handleVisibility = () => {
      isTabHidden = document.hidden;
      if (isTabHidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined' && viewportRef.current) {
      io = new IntersectionObserver(
        (entries) => {
          const visible = entries.some((e) => e.isIntersecting && e.intersectionRatio > 0.01);
          isVisibleOnScreen = visible;
          if (visible && !isTabHidden) {
            startLoop();
          } else {
            stopLoop();
          }
        },
        { threshold: [0, 0.02] }
      );
      io.observe(viewportRef.current);
    }

    document.addEventListener('visibilitychange', handleVisibility);
    startLoop();

    return () => {
      stopLoop();
      document.removeEventListener('visibilitychange', handleVisibility);
      if (io) io.disconnect();
    };
  }, [
    motionIntensity,
    particlesEnabled,
    batterySaverMode,
    treeAnimationsEnabled,
    viewportRef
  ]);

  return (
    <>
      <canvas
        ref={backCanvasRef}
        data-legacy-effects-layer="back"
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none z-[1]"
      />
      <canvas
        ref={frontCanvasRef}
        data-legacy-effects-layer="front"
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none z-[3]"
      />
    </>
  );
};

export default LegacyTreeEffectsLayer;
