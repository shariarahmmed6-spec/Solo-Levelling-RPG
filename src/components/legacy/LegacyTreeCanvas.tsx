import React, { useState, useMemo, useRef, useEffect, useCallback, lazy, Suspense } from 'react';
import {
  LegacyTreeData,
  LegacyMilestone,
  LegacyRelic,
  MotionIntensity
} from '../../types';
import {
  getCurrentSeason,
  getStageDefinition
} from '../../data/legacyTreeData';
import {
  buildLegacyTreeGeometry,
  computeFittedViewBox,
  TreeBranchGeometry,
  TreeRootNodeGeometry
} from '../../data/legacyTreeGeometry';
import {
  resolveEffectiveMotion,
  triggerHaptic
} from '../../utils/appExperience';
import {
  playLeafRustle,
  playSound,
  updateLegacyWindIntensity
} from '../../utils/sound';
import type { TreeInteractionBurst } from './LegacyTreeEffectsLayer';
import { EffectsErrorBoundary } from '../effects/EffectsErrorBoundary';
import {
  Calendar,
  Play,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Lock,
  CheckCircle2,
  Gem,
  X,
  Wind,
  Sparkles
} from 'lucide-react';

// Lazy-loaded Canvas motion graphics layer (zero extra boot requests; graceful fallback if chunk fails)
const LegacyTreeEffectsLayer = lazy(() => import('./LegacyTreeEffectsLayer'));

export interface LegacyTreeCanvasProps {
  treeData: LegacyTreeData;
  activeCalendarDays: string[];
  selectedRelic: LegacyRelic | null;
  onSelectRelic: (relic: LegacyRelic) => void;
  onSelectMilestone?: (milestone: LegacyMilestone) => void;
  soundEnabled: boolean;
  onTriggerGrowthAnimation?: () => void;
  surgeNonce?: number;
  isSurging?: boolean;
  newMilestoneIds?: string[];
  previousSeenLeafCount?: number;
  motionIntensity?: MotionIntensity;
  particlesEnabled?: boolean;
  batterySaverMode?: boolean;
  treeAnimationsEnabled?: boolean;
  treeWindSoundEnabled?: boolean;
  onToggleTreeAnimations?: () => void;
  onToggleWindSound?: () => void;
}

type ViewMode = 'full' | 'canopy' | 'roots';

export const LegacyTreeCanvas: React.FC<LegacyTreeCanvasProps> = ({
  treeData,
  activeCalendarDays,
  onSelectRelic,
  onSelectMilestone,
  soundEnabled,
  onTriggerGrowthAnimation,
  surgeNonce = 0,
  isSurging = false,
  newMilestoneIds = [],
  previousSeenLeafCount,
  motionIntensity = 'subtle' as MotionIntensity,
  particlesEnabled = true,
  batterySaverMode = false,
  treeAnimationsEnabled = true,
  treeWindSoundEnabled = false,
  onToggleTreeAnimations,
  onToggleWindSound
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('full');
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: 960,
    height: 600
  });
  const [hoveredNode, setHoveredNode] = useState<TreeRootNodeGeometry | null>(null);
  const [hoveredBranch, setHoveredBranch] = useState<TreeBranchGeometry | null>(null);
  const [selectedBranch, setSelectedBranch] = useState<TreeBranchGeometry | null>(null);
  const [hoveredRelicId, setHoveredRelicId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [interactionBurst, setInteractionBurst] = useState<TreeInteractionBurst | null>(null);
  const [rustleLeafIds, setRustleLeafIds] = useState<Set<string>>(() => new Set());
  const [parallaxOffset, setParallaxOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const rustleTimerRef = useRef<number | null>(null);
  const burstNonceRef = useRef<number>(0);

  // Smooth camera zoom & pan inertia refs (runs RAF only while coasting/easing, stops when settled)
  const cameraRef = useRef({
    zoom: 1,
    targetZoom: 1,
    panX: 0,
    panY: 0,
    velX: 0,
    velY: 0,
    rafId: null as number | null,
    lastTs: 0
  });

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startClientX: number;
    startClientY: number;
    startPanX: number;
    startPanY: number;
    lastClientX: number;
    lastClientY: number;
    lastMoveAt: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    startPanX: 0,
    startPanY: 0,
    lastClientX: 0,
    lastClientY: 0,
    lastMoveAt: 0,
    moved: false
  });

  const effectiveMotion = resolveEffectiveMotion(motionIntensity);
  const isTreeMotionActive = treeAnimationsEnabled && effectiveMotion !== 'off';
  const allowParallax = isTreeMotionActive && !batterySaverMode;

  // Measure live container width/height so camera auto-fits on desktop, resize, and mobile
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setContainerSize((prev) =>
          Math.abs(prev.width - rect.width) > 2 || Math.abs(prev.height - rect.height) > 2
            ? { width: Math.round(rect.width), height: Math.round(rect.height) }
            : prev
        );
      }
    };

    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateSize);
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Cleanup timers & camera RAF on unmount
  useEffect(() => {
    return () => {
      if (rustleTimerRef.current !== null) {
        window.clearTimeout(rustleTimerRef.current);
      }
      if (cameraRef.current.rafId !== null) {
        window.cancelAnimationFrame(cameraRef.current.rafId);
        cameraRef.current.rafId = null;
      }
    };
  }, []);

  // Optional gentle mobile tilt parallax (DeviceOrientationEvent, zero prompt nag, auto-disabled in battery saver)
  useEffect(() => {
    if (!allowParallax || typeof window === 'undefined') {
      setParallaxOffset({ x: 0, y: 0 });
      return;
    }

    const handleOrientation = (ev: DeviceOrientationEvent) => {
      if (dragStateRef.current.active) return;
      const gamma = typeof ev.gamma === 'number' ? ev.gamma : 0; // left-right tilt (-90..90)
      const beta = typeof ev.beta === 'number' ? ev.beta - 45 : 0; // front-back tilt centered near natural holding angle
      const nx = Math.max(-1, Math.min(1, gamma / 32));
      const ny = Math.max(-1, Math.min(1, beta / 36));
      const maxShift = effectiveMotion === 'cinematic' ? 7.5 : 4.5;
      setParallaxOffset({
        x: Number((nx * maxShift).toFixed(2)),
        y: Number((ny * maxShift * 0.65).toFixed(2))
      });
    };

    window.addEventListener('deviceorientation', handleOrientation, { passive: true });
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, [allowParallax, effectiveMotion]);

  const activeSeason = useMemo(() => {
    if (!treeData.seasonalEnabled) return 'summer' as const;
    if (treeData.seasonMode === 'auto') return getCurrentSeason();
    return treeData.seasonMode;
  }, [treeData.seasonalEnabled, treeData.seasonMode]);

  const stageDef = useMemo(() => getStageDefinition(treeData.stage), [treeData.stage]);
  const isEternal = treeData.stage === 'eternal_tree' || Boolean(treeData.isEternalAwakened);

  const geometry = useMemo(
    () => buildLegacyTreeGeometry(treeData, activeCalendarDays),
    [treeData, activeCalendarDays]
  );

  const newMilestoneSet = useMemo(() => new Set(newMilestoneIds), [newMilestoneIds]);
  const effectiveSeenLeafCount =
    typeof previousSeenLeafCount === 'number'
      ? previousSeenLeafCount
      : typeof treeData.seenLeafCount === 'number'
        ? treeData.seenLeafCount
        : treeData.totalLeaves;

  // Distinct seasonal palettes compatible with dark & light themes (Autumn stays Crimson Harvest)
  const seasonTheme = useMemo(() => {
    switch (activeSeason) {
      case 'spring':
        return {
          leafColors: ['#A7F3D0', '#E4E4E7', '#DC2626'] as [string, string, string],
          leafStroke: 'rgba(16, 185, 129, 0.35)',
          ambientColor: '#A7F3D0',
          auraColor: 'rgba(167, 243, 208, 0.08)',
          label: 'Spring · Renewal Cycle'
        };
      case 'summer':
        return {
          leafColors: ['#34D399', '#10B981', '#E4E4E7'] as [string, string, string],
          leafStroke: 'rgba(5, 150, 105, 0.35)',
          ambientColor: '#34D399',
          auraColor: 'rgba(16, 185, 129, 0.08)',
          label: 'Summer · Peak Canopy'
        };
      case 'autumn':
        return {
          leafColors: ['#DC2626', '#EF4444', '#991B1B'] as [string, string, string],
          leafStroke: 'rgba(127, 29, 29, 0.45)',
          ambientColor: '#DC2626',
          auraColor: 'rgba(220, 38, 38, 0.11)',
          label: 'Autumn · Crimson Harvest'
        };
      case 'winter':
        return {
          leafColors: ['#CBD5E1', '#94A3B8', '#F8FAFC'] as [string, string, string],
          leafStroke: 'rgba(100, 116, 139, 0.42)',
          ambientColor: '#CBD5E1',
          auraColor: 'rgba(203, 213, 225, 0.07)',
          label: 'Winter · Frost Structure'
        };
    }
  }, [activeSeason]);

  const targetBox = useMemo(() => {
    if (viewMode === 'canopy') return geometry.canopyBounds;
    if (viewMode === 'roots') return geometry.rootsBounds;
    return geometry.panoramicBounds;
  }, [viewMode, geometry]);

  const fitted = useMemo(
    () =>
      computeFittedViewBox({
        box: targetBox,
        containerWidth: containerSize.width,
        containerHeight: containerSize.height,
        zoom,
        panX: pan.x,
        panY: pan.y,
        paddingRatio: containerSize.width < 520 ? 0.06 : 0.09
      }),
    [targetBox, containerSize.width, containerSize.height, zoom, pan.x, pan.y]
  );

  // Sync live wind variation smoothly to SVG CSS variables (zero React re-renders!) & optional wind audio
  const handleWindChange = useCallback(
    (windStrength01: number) => {
      const svg = svgRef.current;
      if (svg) {
        const mult = effectiveMotion === 'cinematic' ? 1 : 0.65;
        const leafDeg = (1.8 + windStrength01 * 4.4) * mult;
        const branchDeg = (0.45 + windStrength01 * 1.15) * mult;
        svg.style.setProperty('--tree-wind-deg', `${leafDeg.toFixed(2)}deg`);
        svg.style.setProperty('--tree-branch-deg', `${branchDeg.toFixed(2)}deg`);
      }
      if (treeWindSoundEnabled) {
        updateLegacyWindIntensity(windStrength01);
      }
    },
    [effectiveMotion, treeWindSoundEnabled]
  );

  // Smooth self-stopping camera animation loop (handles damped zoom + pan inertia coasting)
  const ensureCameraLoop = useCallback(() => {
    const cam = cameraRef.current;
    if (cam.rafId !== null || typeof window === 'undefined') return;
    cam.lastTs = performance.now();

    const step = (ts: number) => {
      cam.rafId = null;
      const dt = Math.min(0.05, Math.max(0.004, (ts - cam.lastTs) / 1000));
      cam.lastTs = ts;

      let active = false;

      // Damped zoom interpolation
      const zoomDiff = cam.targetZoom - cam.zoom;
      if (Math.abs(zoomDiff) > 0.003) {
        const lerpRate = 1 - Math.exp(-12 * dt);
        cam.zoom += zoomDiff * lerpRate;
        setZoom(Number(cam.zoom.toFixed(3)));
        active = true;
      } else if (cam.zoom !== cam.targetZoom) {
        cam.zoom = cam.targetZoom;
        setZoom(Number(cam.zoom.toFixed(3)));
      }

      // Exponential pan inertia coasting after drag release
      const speed = Math.hypot(cam.velX, cam.velY);
      if (speed > 2.5 && !dragStateRef.current.active) {
        cam.panX += cam.velX * dt;
        cam.panY += cam.velY * dt;
        const friction = Math.exp(-6.2 * dt);
        cam.velX *= friction;
        cam.velY *= friction;
        setPan({ x: cam.panX, y: cam.panY });
        active = true;
      } else if (!dragStateRef.current.active) {
        cam.velX = 0;
        cam.velY = 0;
      }

      if (active) {
        cam.rafId = window.requestAnimationFrame(step);
      }
    };

    cam.rafId = window.requestAnimationFrame(step);
  }, []);

  const isCameraModified = Math.abs(zoom - 1) > 0.02 || Math.abs(pan.x) > 2 || Math.abs(pan.y) > 2;

  const handleResetView = useCallback(() => {
    const cam = cameraRef.current;
    cam.velX = 0;
    cam.velY = 0;
    cam.panX = 0;
    cam.panY = 0;
    setPan({ x: 0, y: 0 });
    if (!isTreeMotionActive) {
      cam.zoom = 1;
      cam.targetZoom = 1;
      setZoom(1);
    } else {
      cam.targetZoom = 1;
      ensureCameraLoop();
    }
  }, [isTreeMotionActive, ensureCameraLoop]);

  const handleSwitchViewMode = useCallback(
    (mode: ViewMode) => {
      setViewMode(mode);
      const cam = cameraRef.current;
      cam.velX = 0;
      cam.velY = 0;
      cam.panX = 0;
      cam.panY = 0;
      cam.zoom = 1;
      cam.targetZoom = 1;
      setZoom(1);
      setPan({ x: 0, y: 0 });
      playSound('click', soundEnabled);
    },
    [soundEnabled]
  );

  const handleZoomStep = useCallback(
    (delta: number) => {
      const cam = cameraRef.current;
      const next = Number(Math.max(0.75, Math.min(2.6, cam.targetZoom + delta)).toFixed(2));
      cam.targetZoom = next;
      if (!isTreeMotionActive) {
        cam.zoom = next;
        setZoom(next);
      } else {
        ensureCameraLoop();
      }
    },
    [isTreeMotionActive, ensureCameraLoop]
  );

  // Trigger localized leaf rustle + canvas burst whenever hovering/tapping a branch, bud, root, or relic
  const triggerNodeInteraction = useCallback(
    (
      x: number,
      y: number,
      kind: 'branch' | 'root' | 'relic' | 'bud',
      playAudio = false,
      branchId?: string
    ) => {
      if (isTreeMotionActive) {
        burstNonceRef.current += 1;
        setInteractionBurst({
          nonce: burstNonceRef.current,
          x,
          y,
          kind
        });

        // Rustle nearby SVG leaves around the touched branch/bud/canopy point
        if (kind === 'branch' || kind === 'bud' || kind === 'relic') {
          const nearby = new Set<string>();
          const radiusSq = 82 * 82;
          for (let i = 0; i < geometry.leaves.length; i++) {
            const lf = geometry.leaves[i];
            if (branchId && lf.branchId === branchId) {
              nearby.add(lf.id);
              continue;
            }
            const dx = lf.x - x;
            const dy = lf.y - y;
            if (dx * dx + dy * dy <= radiusSq) {
              nearby.add(lf.id);
            }
          }
          if (nearby.size > 0) {
            setRustleLeafIds(nearby);
            if (rustleTimerRef.current !== null) {
              window.clearTimeout(rustleTimerRef.current);
            }
            rustleTimerRef.current = window.setTimeout(() => {
              setRustleLeafIds(new Set());
              rustleTimerRef.current = null;
            }, 620);
          }
        }
      }

      if (playAudio) {
        playLeafRustle(soundEnabled);
        triggerHaptic('light');
      }
    },
    [geometry.leaves, isTreeMotionActive, soundEnabled]
  );

  // Gentle pointer drag pan with velocity tracking for smooth inertia + 5px click-preservation threshold
  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const cam = cameraRef.current;
    cam.velX = 0;
    cam.velY = 0;
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPanX: cam.panX,
      startPanY: cam.panY,
      lastClientX: e.clientX,
      lastClientY: e.clientY,
      lastMoveAt: performance.now(),
      moved: false
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragStateRef.current;
    const now = performance.now();

    // Update subtle pointer parallax when hovering without dragging
    if (!drag.active) {
      if (allowParallax && viewportRef.current && e.pointerType === 'mouse') {
        const rect = viewportRef.current.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2; // -1..1
          const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
          const maxShift = effectiveMotion === 'cinematic' ? 7 : 4;
          setParallaxOffset({
            x: Number((nx * maxShift).toFixed(2)),
            y: Number((ny * maxShift * 0.65).toFixed(2))
          });
        }
      }
      return;
    }

    const dxScreen = e.clientX - drag.startClientX;
    const dyScreen = e.clientY - drag.startClientY;

    if (!drag.moved && Math.hypot(dxScreen, dyScreen) < 5) {
      return;
    }

    if (!drag.moved) {
      drag.moved = true;
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
    }

    const scaleX = fitted.width / Math.max(1, containerSize.width);
    const scaleY = fitted.height / Math.max(1, containerSize.height);
    const dtSec = Math.max(0.008, (now - drag.lastMoveAt) / 1000);
    const stepVx = ((e.clientX - drag.lastClientX) * scaleX) / dtSec;
    const stepVy = ((e.clientY - drag.lastClientY) * scaleY) / dtSec;

    const cam = cameraRef.current;
    cam.velX = cam.velX * 0.45 + stepVx * 0.55;
    cam.velY = cam.velY * 0.45 + stepVy * 0.55;
    cam.panX = drag.startPanX + dxScreen * scaleX;
    cam.panY = drag.startPanY + dyScreen * scaleY;

    drag.lastClientX = e.clientX;
    drag.lastClientY = e.clientY;
    drag.lastMoveAt = now;

    setPan({ x: cam.panX, y: cam.panY });
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active) return;
    if (drag.moved) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      // Coast smoothly with inertia if released while moving
      const cam = cameraRef.current;
      const idleGapMs = performance.now() - drag.lastMoveAt;
      if (isTreeMotionActive && idleGapMs < 90 && Math.hypot(cam.velX, cam.velY) > 18) {
        // Cap peak inertia velocity so coast feels refined and controlled
        const mag = Math.hypot(cam.velX, cam.velY);
        const maxVel = 950;
        if (mag > maxVel) {
          cam.velX = (cam.velX / mag) * maxVel;
          cam.velY = (cam.velY / mag) * maxVel;
        }
        ensureCameraLoop();
      } else {
        cam.velX = 0;
        cam.velY = 0;
      }
    }
    dragStateRef.current.active = false;
    setIsDragging(false);
  };

  const handlePointerLeave = () => {
    if (allowParallax && !dragStateRef.current.active) {
      setParallaxOffset({ x: 0, y: 0 });
    }
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    // Allow pinch / Ctrl+wheel zoom without hijacking normal page scroll
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.16 : -0.16;
    handleZoomStep(delta);
  };

  const activeBranchDetail = selectedBranch || hoveredBranch;
  const hoveredRelic = useMemo(
    () => (hoveredRelicId ? treeData.relics.find((r) => r.id === hoveredRelicId) || null : null),
    [hoveredRelicId, treeData.relics]
  );

  // Active world-space highlight point passed to canvas glow engine
  const hoveredWorldPoint = useMemo(() => {
    if (hoveredBranch) {
      return {
        x: hoveredBranch.tipX,
        y: hoveredBranch.tipY,
        kind: (hoveredBranch.isGrown ? 'branch' : 'bud') as 'branch' | 'bud'
      };
    }
    if (hoveredNode) {
      return { x: hoveredNode.x, y: hoveredNode.y, kind: 'root' as const };
    }
    if (hoveredRelicId) {
      const slot = geometry.relicSlots.find((s) => s.relic.id === hoveredRelicId);
      if (slot) {
        return { x: slot.rootX, y: slot.rootY, kind: 'relic' as const };
      }
    }
    return null;
  }, [hoveredBranch, hoveredNode, hoveredRelicId, geometry.relicSlots]);

  // Subtle world-space parallax shifts (screen px converted lightly to SVG viewBox units)
  const worldScale = Math.max(0.25, fitted.width / Math.max(1, containerSize.width));
  const rootParallaxStyle = allowParallax
    ? {
        transform: `translate3d(${(-parallaxOffset.x * 0.5 * worldScale).toFixed(2)}px, ${(-parallaxOffset.y * 0.45 * worldScale).toFixed(2)}px, 0)`,
        transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'
      }
    : undefined;
  const trunkParallaxStyle = allowParallax
    ? {
        transform: `translate3d(${(parallaxOffset.x * 0.35 * worldScale).toFixed(2)}px, ${(parallaxOffset.y * 0.3 * worldScale).toFixed(2)}px, 0)`,
        transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'
      }
    : undefined;
  const canopyParallaxStyle = allowParallax
    ? {
        transform: `translate3d(${(parallaxOffset.x * 0.9 * worldScale).toFixed(2)}px, ${(parallaxOffset.y * 0.75 * worldScale).toFixed(2)}px, 0)`,
        transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'
      }
    : undefined;

  const strataLines = [
    { y: geometry.groundY + 86, label: 'STRATA I · TOPSOIL FOUNDATION (DAYS 1–14)' },
    { y: geometry.groundY + 198, label: 'STRATA II · IRON ROCK (DAYS 15–45)' },
    { y: geometry.groundY + 312, label: 'STRATA III · SOVEREIGN BEDROCK (DAYS 46+)' }
  ];

  const rootLabelY = Math.max(geometry.rootMaxDepthY + 30, geometry.groundY + 182);

  return (
    <div
      className="relative w-full rounded-[2px] overflow-hidden bg-[#08080A] border border-[#24242C]"
      data-legacy-stage={treeData.stage}
      data-legacy-season={activeSeason}
      data-tree-anim={isTreeMotionActive ? 'on' : 'off'}
    >
      {/* Top Controls Overlay */}
      <div className="relative sm:absolute sm:top-3 sm:left-3 sm:right-3 z-20 flex flex-wrap items-center justify-between gap-2 p-2.5 sm:p-0 border-b sm:border-b-0 border-[#24242C] bg-[#0B0B0E] sm:bg-transparent sm:pointer-events-none">
        <div className="flex items-center gap-2 sm:pointer-events-auto sm:bg-[#0B0B0E]/95 sm:px-3 sm:py-1.5 rounded-[2px] sm:border sm:border-[#24242C] text-[11px] font-mono">
          <span className={`font-bold uppercase tracking-wider ${isEternal ? 'text-[#DC2626]' : 'text-[#FAFAFA]'}`}>
            {stageDef.label}
          </span>
          <span className="text-[#383844]" aria-hidden="true">/</span>
          <span className="text-[#A1A1AA]">{seasonTheme.label}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1 sm:pointer-events-auto bg-[#0B0B0E]/95 p-1 rounded-[2px] border border-[#24242C]">
          <button
            type="button"
            onClick={() => handleSwitchViewMode('canopy')}
            className={`px-2.5 py-1.5 rounded-[2px] text-[10px] font-mono tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'canopy'
                ? 'bg-[#DC2626] text-white font-bold'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            CANOPY
          </button>
          <button
            type="button"
            onClick={() => handleSwitchViewMode('roots')}
            className={`px-2.5 py-1.5 rounded-[2px] text-[10px] font-mono tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'roots'
                ? 'bg-[#DC2626] text-white font-bold'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            ROOTS
          </button>
          <button
            type="button"
            onClick={() => handleSwitchViewMode('full')}
            className={`px-2.5 py-1.5 rounded-[2px] text-[10px] font-mono tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'full'
                ? 'bg-[#DC2626] text-white font-bold'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            PANORAMIC
          </button>

          {onTriggerGrowthAnimation && (
            <button
              type="button"
              onClick={onTriggerGrowthAnimation}
              title="Replay growth wave from your real earned progress"
              className={`ml-1 px-2.5 py-1.5 rounded-[2px] border text-[10px] font-mono flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                isSurging
                  ? 'bg-[#DC2626] border-[#DC2626] text-white font-bold'
                  : 'bg-[#121216] hover:bg-[#19191F] text-[#FAFAFA] border-[#383844] hover:border-[#DC2626]'
              }`}
            >
              <Play className={`w-2.5 h-2.5 ${isSurging ? 'text-white fill-white' : 'text-[#DC2626] fill-[#DC2626]'}`} />
              <span>SURGE</span>
            </button>
          )}
        </div>
      </div>

      {/* Atmosphere Quick Controls (Bottom Left: Tree Animations & Optional Wind Audio) */}
      {(onToggleTreeAnimations || onToggleWindSound) && (
        <div className="absolute bottom-3 left-3 z-20 flex items-center gap-1 bg-[#0B0B0E]/95 p-1 rounded-[2px] border border-[#24242C] text-[10px] font-mono">
          {onToggleTreeAnimations && (
            <button
              type="button"
              role="switch"
              aria-checked={isTreeMotionActive}
              disabled={effectiveMotion === 'off'}
              onClick={onToggleTreeAnimations}
              title="Toggle Legacy Tree motion graphics"
              className={`px-2 py-1.5 rounded-[2px] border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 ${
                isTreeMotionActive
                  ? 'border-[#383844] text-[#FAFAFA] bg-[#121216] hover:border-[#DC2626]'
                  : 'border-transparent text-[#71717A] hover:text-[#FAFAFA]'
              }`}
            >
              <Sparkles className={`w-3 h-3 ${isTreeMotionActive ? 'text-[#DC2626]' : 'text-[#71717A]'}`} />
              <span className="hidden sm:inline">Motion</span>
              <span className="uppercase">{isTreeMotionActive ? 'ON' : 'OFF'}</span>
            </button>
          )}
          {onToggleWindSound && (
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(treeWindSoundEnabled && soundEnabled)}
              disabled={!soundEnabled}
              onClick={onToggleWindSound}
              title="Toggle soft synthesized ambient wind sound"
              className={`px-2 py-1.5 rounded-[2px] border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 ${
                treeWindSoundEnabled && soundEnabled
                  ? 'border-[#DC2626] text-white bg-[#DC2626]'
                  : 'border-transparent text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              <Wind className="w-3 h-3" />
              <span className="hidden sm:inline">Wind</span>
              <span className="uppercase">{treeWindSoundEnabled && soundEnabled ? 'ON' : 'OFF'}</span>
            </button>
          )}
        </div>
      )}

      {/* Camera Zoom / Reset Controls (Bottom Right) */}
      <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1 bg-[#0B0B0E]/95 p-1 rounded-[2px] border border-[#24242C] text-[10px] font-mono">
        <button
          type="button"
          onClick={() => handleZoomStep(-0.2)}
          aria-label="Zoom out"
          title="Zoom out"
          className="p-1.5 rounded-[2px] text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#19191F] transition-colors cursor-pointer"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="px-1.5 text-[#71717A] tabular-nums select-none min-w-[38px] text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => handleZoomStep(0.2)}
          aria-label="Zoom in"
          title="Zoom in"
          className="p-1.5 rounded-[2px] text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#19191F] transition-colors cursor-pointer"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleResetView}
          disabled={!isCameraModified}
          title="Reset camera framing"
          className={`ml-0.5 px-2 py-1.5 rounded-[2px] border flex items-center gap-1 transition-colors whitespace-nowrap ${
            isCameraModified
              ? 'border-[#383844] hover:border-[#DC2626] text-[#FAFAFA] bg-[#121216] cursor-pointer'
              : 'border-transparent text-[#71717A] opacity-55 cursor-default'
          }`}
        >
          <RotateCcw className="w-3 h-3" />
          <span className="hidden sm:inline">Reset view</span>
        </button>
      </div>

      {/* Interactive Responsive Viewport (Lazy Canvas Layers + Living SVG Tree) */}
      <div
        ref={viewportRef}
        className="relative w-full h-[430px] sm:h-[540px] lg:h-[620px] select-none overflow-hidden"
        onPointerLeave={handlePointerLeave}
      >
        {/* Lazy-loaded Canvas Motion Graphics Layer (behind & in front of SVG; safe fallback if effects fail) */}
        {isTreeMotionActive && (
          <EffectsErrorBoundary>
            <Suspense fallback={null}>
              <LegacyTreeEffectsLayer
                geometry={geometry}
                fitted={fitted}
                containerSize={containerSize}
                viewportRef={viewportRef}
                activeSeason={activeSeason}
                motionIntensity={motionIntensity}
                particlesEnabled={particlesEnabled}
                batterySaverMode={batterySaverMode}
                treeAnimationsEnabled={treeAnimationsEnabled}
                isSurging={isSurging}
                surgeNonce={surgeNonce}
                interactionBurst={interactionBurst}
                hoveredWorldPoint={hoveredWorldPoint}
                parallaxOffset={parallaxOffset}
                onWindChange={handleWindChange}
              />
            </Suspense>
          </EffectsErrorBoundary>
        )}

        <svg
          ref={svgRef}
          key={isSurging ? `surge-${surgeNonce}` : 'steady'}
          viewBox={fitted.viewBox}
          preserveAspectRatio="xMidYMid meet"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
          onWheel={handleWheel}
          onDoubleClick={() => handleZoomStep(zoom < 1.5 ? 0.35 : -0.35)}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedBranch(null);
            }
          }}
          className={`relative z-[2] w-full h-full block ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
          role="img"
          aria-label={`Legacy Tree at ${stageDef.label} stage with ${geometry.grownBranches.length} branches grown, ${treeData.totalLeaves} leaves earned, and ${geometry.rootNodes.length} active days anchored`}
        >
          <defs>
            <linearGradient id="legacyTrunkFill" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--theme-bg-secondary, #0B0B0E)" />
              <stop offset="35%" stopColor="var(--theme-border-strong, #383844)" />
              <stop offset="68%" stopColor="var(--theme-surface-subtle, #19191F)" />
              <stop offset="100%" stopColor="var(--theme-bg-secondary, #0B0B0E)" />
            </linearGradient>

            <linearGradient id="legacyHeartwood" x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="var(--theme-accent-primary, #DC2626)" stopOpacity="0.95" />
              <stop offset="60%" stopColor="var(--theme-accent-light, #EF4444)" stopOpacity="0.7" />
              <stop offset="100%" stopColor="var(--theme-text-primary, #FAFAFA)" stopOpacity="0.88" />
            </linearGradient>

            <linearGradient id="legacySoilGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="var(--theme-surface-card, #121216)" stopOpacity="0.94" />
              <stop offset="38%" stopColor="var(--theme-bg-secondary, #0B0B0E)" stopOpacity="0.96" />
              <stop offset="100%" stopColor="var(--theme-bg-inset, #08080A)" stopOpacity="0.98" />
            </linearGradient>

            <radialGradient id="legacyCrownAura" cx="50%" cy="48%" r="52%">
              <stop offset="0%" stopColor={seasonTheme.auraColor} />
              <stop offset="100%" stopColor="transparent" />
            </radialGradient>

            <filter id="legacySoftGlow" x="-35%" y="-35%" width="170%" height="170%">
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle Atmospheric Crown Aura (always available even if canvas effects disabled) */}
          {!geometry.isSeed && geometry.leaves.length > 0 && (
            <ellipse
              cx={geometry.centerX}
              cy={geometry.trunkCrownY + Math.min(40, geometry.trunkHeight * 0.16)}
              rx={Math.max(110, (geometry.canopyBounds.maxX - geometry.canopyBounds.minX) * 0.42)}
              ry={Math.max(85, (geometry.groundY - geometry.canopyBounds.minY) * 0.36)}
              fill="url(#legacyCrownAura)"
              className={isTreeMotionActive ? 'legacy-canopy-glow' : undefined}
              pointerEvents="none"
            />
          )}

          {/* ==================== SUBTERRANEAN WORLD ==================== */}
          <g id="subterranean-world" style={rootParallaxStyle}>
            <path
              d={`M -400 ${geometry.groundY} Q 250 ${geometry.groundY - 12}, 500 ${geometry.groundY - 3} T 1400 ${geometry.groundY} L 1400 ${rootLabelY + 420} L -400 ${rootLabelY + 420} Z`}
              fill="url(#legacySoilGrad)"
            />

            {/* Geological Strata Dividers */}
            {strataLines.map((stratum, idx) => (
              <g key={stratum.label} opacity={idx === 0 ? 0.85 : idx === 1 ? 0.65 : 0.48}>
                <path
                  d={`M -200 ${stratum.y} Q 500 ${stratum.y + (idx % 2 === 0 ? -7 : 7)}, 1200 ${stratum.y}`}
                  stroke="var(--theme-border-default, #24242C)"
                  strokeWidth="1"
                  strokeDasharray="6 8"
                  fill="none"
                />
                <text
                  x={Math.max(geometry.panoramicBounds.minX + 12, 70)}
                  y={stratum.y - 6}
                  fill="var(--theme-text-muted, #71717A)"
                  fontSize="8.5"
                  fontFamily="monospace"
                  letterSpacing="1"
                >
                  {stratum.label}
                </text>
              </g>
            ))}

            {/* Root Network Tendrils & Primary Roots */}
            <g id="root-network">
              {geometry.rootMainPaths.map((root, idx) => (
                <path
                  key={`root-main-${idx}`}
                  d={root.path}
                  stroke={
                    root.isPrimary
                      ? 'var(--theme-accent-primary, #DC2626)'
                      : 'var(--theme-border-strong, #383844)'
                  }
                  strokeWidth={root.strokeWidth}
                  strokeOpacity={root.isPrimary ? 0.86 : 0.7}
                  strokeLinecap="round"
                  fill="none"
                  className={isSurging && root.isPrimary ? 'legacy-surge-pulse' : undefined}
                />
              ))}

              {/* Fine tendril lines connecting each real active day node */}
              {geometry.rootNodes.map((node) => (
                <path
                  key={`tendril-${node.date}`}
                  d={node.tendrilPath}
                  stroke="var(--theme-border-strong, #383844)"
                  strokeWidth="1.1"
                  strokeOpacity="0.55"
                  fill="none"
                />
              ))}

              {/* Exact Active-Day Root Anchor Nodes (matches Awakened Days 1:1, breathes softly) */}
              {geometry.rootNodes.map((node, idx) => {
                const isHovered = hoveredNode?.date === node.date;
                const isLatest = node.index === geometry.rootNodes.length - 1;
                const pulseStyle = isTreeMotionActive
                  ? ({
                      '--root-pulse-dur': `${(3.2 + (idx % 5) * 0.45).toFixed(2)}s`,
                      '--root-pulse-delay': `${(-((idx * 0.37) % 3.4)).toFixed(2)}s`
                    } as React.CSSProperties)
                  : undefined;

                return (
                  <g
                    key={`root-node-${node.date}`}
                    data-root-date={node.date}
                    className="cursor-pointer"
                    onMouseEnter={() => {
                      setHoveredNode(node);
                      triggerNodeInteraction(node.x, node.y, 'root', false);
                    }}
                    onMouseLeave={() => setHoveredNode(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      setHoveredNode((prev) => (prev?.date === node.date ? null : node));
                      triggerNodeInteraction(node.x, node.y, 'root', true);
                    }}
                  >
                    <circle cx={node.x} cy={node.y} r="12" fill="transparent" />
                    {isHovered && (
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r="10"
                        fill="var(--theme-accent-primary, #DC2626)"
                        fillOpacity="0.22"
                        filter="url(#legacySoftGlow)"
                      />
                    )}
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={isHovered ? 5.6 : 3.5}
                      fill={
                        node.tier === 3 || isLatest
                          ? 'var(--theme-accent-primary, #DC2626)'
                          : node.tier === 2
                            ? 'var(--theme-text-primary, #FAFAFA)'
                            : 'var(--theme-text-secondary, #A1A1AA)'
                      }
                      opacity={isHovered ? 1 : 0.9}
                      className={isTreeMotionActive && !isHovered ? 'legacy-root-breathe' : undefined}
                      style={pulseStyle}
                    />
                    {isLatest && (
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r="7.8"
                        fill="none"
                        stroke="var(--theme-accent-primary, #DC2626)"
                        strokeWidth="1.2"
                        opacity="0.85"
                        className={isTreeMotionActive ? 'legacy-root-breathe' : undefined}
                        style={pulseStyle}
                      />
                    )}
                  </g>
                );
              })}

              {/* 5 Hidden Relic Slots embedded in the Roots Layer (faint crystalline shimmer) */}
              <g id="hidden-relic-root-slots">
                {geometry.relicSlots.map((slot, idx) => {
                  const unlocked = Boolean(slot.relic.unlocked);
                  const isHovered = hoveredRelicId === slot.relic.id;
                  const shimmerStyle = isTreeMotionActive
                    ? ({
                        '--relic-shimmer-dur': `${(4.1 + idx * 0.55).toFixed(2)}s`,
                        '--relic-shimmer-delay': `${(-idx * 0.85).toFixed(2)}s`
                      } as React.CSSProperties)
                    : undefined;

                  return (
                    <g
                      key={`relic-slot-${slot.relic.id}`}
                      data-relic-slot={slot.relic.id}
                      data-relic-unlocked={unlocked ? 'true' : 'false'}
                      transform={`translate(${slot.rootX}, ${slot.rootY})`}
                      className="cursor-pointer"
                      onMouseEnter={() => {
                        setHoveredRelicId(slot.relic.id);
                        triggerNodeInteraction(slot.rootX, slot.rootY, 'relic', false);
                      }}
                      onMouseLeave={() => setHoveredRelicId(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerNodeInteraction(slot.rootX, slot.rootY, 'relic', true);
                        onSelectRelic(slot.relic);
                      }}
                    >
                      <circle cx="0" cy="0" r="19" fill="transparent" />
                      {/* Faint Shimmer Halo */}
                      <polygon
                        points="0,-17 14,-6.5 14,7.5 0,17 -14,7.5 -14,-6.5"
                        fill="none"
                        stroke={
                          unlocked || isHovered
                            ? 'var(--theme-accent-primary, #DC2626)'
                            : 'var(--theme-text-muted, #71717A)'
                        }
                        strokeWidth={isHovered ? 1.5 : 0.9}
                        opacity={isHovered ? 0.92 : unlocked ? 0.58 : 0.3}
                        className={isTreeMotionActive ? 'legacy-relic-shimmer' : undefined}
                        style={shimmerStyle}
                        filter={isHovered || unlocked ? 'url(#legacySoftGlow)' : undefined}
                      />
                      {/* Diamond/Hex architectural relic socket */}
                      <polygon
                        points="0,-13 11,-5 11,6 0,13 -11,6 -11,-5"
                        fill={
                          unlocked
                            ? 'var(--theme-surface-card, #121216)'
                            : 'var(--theme-bg-secondary, #0B0B0E)'
                        }
                        fillOpacity={unlocked ? 0.96 : 0.74}
                        stroke={
                          unlocked || isHovered
                            ? 'var(--theme-accent-primary, #DC2626)'
                            : 'var(--theme-border-strong, #383844)'
                        }
                        strokeWidth={unlocked || isHovered ? 1.8 : 1.1}
                        strokeDasharray={unlocked ? undefined : '3 2.5'}
                        opacity={unlocked ? 1 : isHovered ? 0.95 : 0.62}
                      />
                      {unlocked ? (
                        <>
                          <circle cx="0" cy="0" r="4.5" fill="var(--theme-accent-primary, #DC2626)" />
                          <circle cx="0" cy="0" r="2" fill="var(--theme-text-primary, #FAFAFA)" />
                        </>
                      ) : (
                        <>
                          <rect
                            x="-3"
                            y="-1"
                            width="6"
                            height="4.5"
                            rx="0.8"
                            fill="none"
                            stroke="var(--theme-text-muted, #71717A)"
                            strokeWidth="1"
                            opacity={isHovered ? 0.95 : 0.65}
                          />
                          <path
                            d="M -1.8 -1 V -2.6 A 1.8 1.8 0 0 1 1.8 -2.6 V -1"
                            fill="none"
                            stroke="var(--theme-text-muted, #71717A)"
                            strokeWidth="1"
                            opacity={isHovered ? 0.95 : 0.65}
                          />
                        </>
                      )}
                    </g>
                  );
                })}
              </g>
            </g>

            {/* Root Summary Readout */}
            <g transform={`translate(${geometry.centerX}, ${rootLabelY})`}>
              <rect
                x="-178"
                y="-13"
                width="356"
                height="24"
                rx="2"
                fill="var(--theme-bg-secondary, #0B0B0E)"
                stroke="var(--theme-border-default, #24242C)"
                strokeWidth="1"
              />
              <text
                textAnchor="middle"
                y="3"
                fill="var(--theme-text-secondary, #A1A1AA)"
                fontSize="9.5"
                fontFamily="monospace"
                letterSpacing="1"
              >
                ROOT NETWORK · {geometry.rootNodes.length} ACTIVE {geometry.rootNodes.length === 1 ? 'DAY' : 'DAYS'} · {treeData.relics.filter((r) => r.unlocked).length}/{treeData.relics.length} RELICS
              </text>
            </g>
          </g>

          {/* ==================== HORIZON / GROUND LINE ==================== */}
          <g id="ground-surface">
            <path
              d={`M -400 ${geometry.groundY} Q 250 ${geometry.groundY - 12}, 500 ${geometry.groundY - 3} T 1400 ${geometry.groundY} L 1400 ${geometry.groundY + 6} L -400 ${geometry.groundY + 6} Z`}
              fill="var(--theme-surface-subtle, #19191F)"
            />
            <path
              d={`M ${geometry.panoramicBounds.minX + 20} ${geometry.groundY - 1} Q 300 ${geometry.groundY - 9}, 500 ${geometry.groundY - 3} T ${geometry.panoramicBounds.maxX - 20} ${geometry.groundY - 1}`}
              stroke="var(--theme-border-strong, #383844)"
              strokeWidth="2"
              fill="none"
            />
            <path
              d={`M ${geometry.centerX - 110} ${geometry.groundY - 3} Q ${geometry.centerX} ${geometry.groundY - 7}, ${geometry.centerX + 110} ${geometry.groundY - 3}`}
              stroke="var(--theme-accent-primary, #DC2626)"
              strokeWidth="2"
              fill="none"
            />
          </g>

          {/* ==================== CANOPY & TRUNK ==================== */}
          {geometry.isSeed ? (
            <g id="seed-stage" transform={`translate(${geometry.centerX}, ${geometry.groundY - 10})`}>
              <circle
                cx="0"
                cy="-14"
                r="46"
                fill="none"
                stroke="var(--theme-border-strong, #383844)"
                strokeWidth="1"
                strokeDasharray="4 6"
              />
              <circle
                cx="0"
                cy="-14"
                r="28"
                fill="var(--theme-accent-primary, #DC2626)"
                fillOpacity="0.09"
                className={isSurging ? 'legacy-surge-pulse' : isTreeMotionActive ? 'legacy-root-breathe' : undefined}
              />
              <ellipse
                cx="0"
                cy="-14"
                rx="10"
                ry="15"
                fill="url(#legacyHeartwood)"
                stroke="var(--theme-text-primary, #FAFAFA)"
                strokeWidth="1.5"
              />
              <circle cx="0" cy="-27" r="2.6" fill="var(--theme-accent-primary, #DC2626)" />

              <text
                textAnchor="middle"
                y="-76"
                fill="var(--theme-text-primary, #FAFAFA)"
                fontSize="13.5"
                fontWeight="bold"
                letterSpacing="2"
                fontFamily="monospace"
              >
                THE SEED OF AWAKENING
              </text>
              <text
                textAnchor="middle"
                y="-58"
                fill="var(--theme-text-secondary, #A1A1AA)"
                fontSize="10"
                fontFamily="monospace"
                letterSpacing="0.8"
              >
                Complete your first action to anchor root #1 and grow your first leaves.
              </text>
            </g>
          ) : (
            <g id="living-tree-body">
              {/* 1. Locked Ghost Branches & Future Buds (rendered behind trunk/grown branches) */}
              <g id="locked-ghost-branches" style={canopyParallaxStyle}>
                {geometry.lockedBranches.map((branch) => {
                  const isFocused = activeBranchDetail?.id === branch.id;
                  return (
                    <g
                      key={branch.id}
                      data-branch-id={branch.id}
                      data-branch-status="locked"
                      className="cursor-pointer"
                      onMouseEnter={() => {
                        setHoveredBranch(branch);
                        triggerNodeInteraction(branch.tipX, branch.tipY, 'bud', false);
                      }}
                      onMouseLeave={() => setHoveredBranch(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedBranch((prev) => (prev?.id === branch.id ? null : branch));
                        triggerNodeInteraction(branch.tipX, branch.tipY, 'bud', true);
                        onSelectMilestone?.(branch.milestone);
                      }}
                    >
                      <path
                        d={branch.path}
                        stroke="transparent"
                        strokeWidth="14"
                        strokeLinecap="round"
                        fill="none"
                      />
                      <path
                        d={branch.path}
                        stroke={
                          isFocused
                            ? 'var(--theme-accent-primary, #DC2626)'
                            : 'var(--theme-border-strong, #383844)'
                        }
                        strokeWidth={isFocused ? branch.strokeWidth + 0.8 : branch.strokeWidth}
                        strokeDasharray="4 4.5"
                        strokeLinecap="round"
                        fill="none"
                        opacity={isFocused ? 0.92 : 0.34}
                        filter={isFocused ? 'url(#legacySoftGlow)' : undefined}
                      />
                      <circle
                        cx={branch.tipX}
                        cy={branch.tipY}
                        r={isFocused ? 4.8 : 2.7}
                        fill="var(--theme-bg-inset, #08080A)"
                        stroke={
                          isFocused
                            ? 'var(--theme-accent-primary, #DC2626)'
                            : 'var(--theme-text-muted, #71717A)'
                        }
                        strokeWidth="1.2"
                        opacity={isFocused ? 1 : 0.48}
                        filter={isFocused ? 'url(#legacySoftGlow)' : undefined}
                      />
                    </g>
                  );
                })}
              </g>

              {/* 2. Living Scaled Trunk */}
              <g id="trunk" style={trunkParallaxStyle}>
                <path
                  d={geometry.trunkSilhouettePath}
                  fill="url(#legacyTrunkFill)"
                  stroke="var(--theme-border-strong, #383844)"
                  strokeWidth="1.4"
                />
                {geometry.trunkBarkPaths.map((d, i) => (
                  <path
                    key={`bark-${i}`}
                    d={d}
                    stroke="var(--theme-text-muted, #71717A)"
                    strokeWidth="0.9"
                    strokeOpacity="0.32"
                    fill="none"
                  />
                ))}
                <path
                  d={geometry.trunkVeinPath}
                  stroke="url(#legacyHeartwood)"
                  strokeWidth={isEternal ? 4.8 : 2.8}
                  strokeLinecap="round"
                  fill="none"
                  opacity={isSurging ? 1 : 0.88}
                  className={isSurging ? 'legacy-surge-pulse' : undefined}
                  filter={isSurging ? 'url(#legacySoftGlow)' : undefined}
                />
              </g>

              {/* 3. Real Grown Branches (exact 1:1 count with Branches Grown; gentle wind bend + Surge draw-in) */}
              <g id="grown-branches" style={canopyParallaxStyle}>
                {geometry.grownBranches.map((branch, idx) => {
                  const isFocused = activeBranchDetail?.id === branch.id;
                  const isNewlyEarned = newMilestoneSet.has(branch.id);
                  const surgeDelay = `${(0.75 + (branch.level - 1) * 0.18 + (idx % 4) * 0.04).toFixed(2)}s`;
                  const swayStyle = isTreeMotionActive
                    ? ({
                        transformOrigin: `${branch.anchorX.toFixed(1)}px ${branch.anchorY.toFixed(1)}px`,
                        '--branch-sway-dur': `${(5.6 + (idx % 5) * 0.75).toFixed(2)}s`,
                        '--branch-sway-delay': `${(-((idx * 0.9) % 5.2)).toFixed(2)}s`
                      } as React.CSSProperties)
                    : undefined;

                  return (
                    <g
                      key={branch.id}
                      data-branch-id={branch.id}
                      data-branch-status="grown"
                      className={`cursor-pointer ${isTreeMotionActive && !isSurging ? 'legacy-branch-sway' : ''}`}
                      style={swayStyle}
                      onMouseEnter={() => {
                        setHoveredBranch(branch);
                        triggerNodeInteraction(branch.tipX, branch.tipY, 'branch', false, branch.id);
                      }}
                      onMouseLeave={() => setHoveredBranch(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedBranch((prev) => (prev?.id === branch.id ? null : branch));
                        triggerNodeInteraction(branch.tipX, branch.tipY, 'branch', true, branch.id);
                        onSelectMilestone?.(branch.milestone);
                      }}
                    >
                      <path
                        d={branch.path}
                        stroke="transparent"
                        strokeWidth="16"
                        strokeLinecap="round"
                        fill="none"
                      />
                      {/* Primary structural branch stroke (ordered real-data extension during Surge or one-time new growth) */}
                      <path
                        d={branch.path}
                        pathLength={isSurging || isNewlyEarned ? 1 : undefined}
                        stroke={
                          isFocused
                            ? 'var(--theme-accent-primary, #DC2626)'
                            : 'var(--theme-text-secondary, #A1A1AA)'
                        }
                        strokeWidth={isFocused ? branch.strokeWidth + 1.2 : branch.strokeWidth}
                        strokeLinecap="round"
                        fill="none"
                        filter={isFocused ? 'url(#legacySoftGlow)' : undefined}
                        className={
                          isSurging
                            ? 'legacy-surge-branch-draw'
                            : isNewlyEarned
                              ? 'legacy-branch-grow'
                              : undefined
                        }
                        style={
                          isSurging
                            ? { animationDelay: surgeDelay }
                            : isNewlyEarned
                              ? { strokeDasharray: 1 }
                              : undefined
                        }
                      />
                      {/* Inner living vein */}
                      <path
                        d={branch.path}
                        pathLength={isSurging || isNewlyEarned ? 1 : undefined}
                        stroke={
                          isFocused
                            ? 'var(--theme-text-primary, #FAFAFA)'
                            : 'var(--theme-accent-primary, #DC2626)'
                        }
                        strokeWidth={Math.max(1, branch.strokeWidth * 0.28)}
                        strokeLinecap="round"
                        fill="none"
                        opacity={isSurging || isFocused ? 0.96 : 0.64}
                        className={
                          isSurging
                            ? 'legacy-surge-branch-draw'
                            : isNewlyEarned
                              ? 'legacy-branch-grow'
                              : undefined
                        }
                        style={
                          isSurging
                            ? { animationDelay: surgeDelay }
                            : isNewlyEarned
                              ? { strokeDasharray: 1 }
                              : undefined
                        }
                      />
                      {branch.subTwigPath && (
                        <path
                          d={branch.subTwigPath}
                          pathLength={isSurging || isNewlyEarned ? 1 : undefined}
                          stroke={
                            isFocused
                              ? 'var(--theme-accent-primary, #DC2626)'
                              : 'var(--theme-text-muted, #71717A)'
                          }
                          strokeWidth={Math.max(1.5, branch.strokeWidth * 0.45)}
                          strokeLinecap="round"
                          fill="none"
                          className={
                            isSurging
                              ? 'legacy-surge-branch-draw'
                              : isNewlyEarned
                                ? 'legacy-branch-grow'
                                : undefined
                          }
                          style={
                            isSurging
                              ? { animationDelay: `${(0.95 + (branch.level - 1) * 0.18).toFixed(2)}s` }
                              : isNewlyEarned
                                ? { strokeDasharray: 1 }
                                : undefined
                          }
                        />
                      )}
                      {/* Grown branch terminal crown node */}
                      <circle
                        cx={branch.tipX}
                        cy={branch.tipY}
                        r={isFocused ? 5.8 : 3.6}
                        fill="var(--theme-accent-primary, #DC2626)"
                        stroke="var(--theme-text-primary, #FAFAFA)"
                        strokeWidth="1.1"
                        filter={isFocused || isSurging ? 'url(#legacySoftGlow)' : undefined}
                      />
                    </g>
                  );
                })}
              </g>

              {/* 4. Living Leaves matching real Leaves Earned (individual wind offsets, rustle, ordered Surge bloom, one-time new growth) */}
              <g id="living-leaves" pointerEvents="none" style={canopyParallaxStyle}>
                {geometry.leaves.map((leaf) => {
                  const fill = seasonTheme.leafColors[leaf.variant];
                  const isNewLeaf = leaf.index >= effectiveSeenLeafCount;
                  const isCluster = leaf.representsLeaves > 1;
                  const isRustling = rustleLeafIds.has(leaf.id);
                  const surgeDelay = isSurging
                    ? `${(1.15 + (leaf.index / Math.max(1, geometry.leaves.length)) * 1.15).toFixed(2)}s`
                    : undefined;

                  const swayDur = `${(3.1 + ((leaf.index * 17) % 23) * 0.11).toFixed(2)}s`;
                  const swayDelay = `${(-((leaf.index * 0.37) % 4.5)).toFixed(2)}s`;

                  const animClass = isRustling
                    ? 'legacy-leaf-rustle'
                    : isSurging
                      ? 'legacy-surge-leaf'
                      : isNewLeaf
                        ? 'legacy-leaf-grow'
                        : isTreeMotionActive
                          ? 'legacy-leaf-sway'
                          : undefined;

                  const leafAnimStyle: React.CSSProperties | undefined = isNewLeaf && !isSurging
                    ? { animationDelay: `${Math.min(0.55, (leaf.index - effectiveSeenLeafCount) * 0.045).toFixed(2)}s` }
                    : isSurging && surgeDelay
                      ? { animationDelay: surgeDelay }
                      : isTreeMotionActive && !isRustling
                        ? ({
                            '--leaf-sway-dur': swayDur,
                            '--leaf-sway-delay': swayDelay
                          } as React.CSSProperties)
                        : undefined;

                  return (
                    <g
                      key={leaf.id}
                      data-leaf-index={leaf.index}
                      data-represents-leaves={leaf.representsLeaves}
                      transform={`translate(${leaf.x}, ${leaf.y}) rotate(${leaf.angleDeg}) scale(${leaf.scale})`}
                    >
                      <g className={animClass} style={leafAnimStyle}>
                        {/* Primary architectural botanical leaf blade */}
                        <path
                          d="M 0 0 C 3.5 -3.8, 9.5 -3.4, 12.5 0 C 9.5 3.4, 3.5 3.8, 0 0 Z"
                          fill={fill}
                          fillOpacity="0.88"
                          stroke={seasonTheme.leafStroke}
                          strokeWidth="0.6"
                        />
                        <path
                          d="M 1.2 0 L 10.5 0"
                          stroke="var(--theme-bg-inset, #08080A)"
                          strokeOpacity="0.28"
                          strokeWidth="0.55"
                        />
                        {/* Extra rosette blades when representing a clustered foliage group (>240 leaves) */}
                        {isCluster && (
                          <>
                            <path
                              d="M 0 0 C 3 -3.2, 8 -2.8, 10.5 0 C 8 2.8, 3 3.2, 0 0 Z"
                              fill={seasonTheme.leafColors[(leaf.variant + 1) % 3]}
                              fillOpacity="0.72"
                              transform="rotate(-34)"
                            />
                            <path
                              d="M 0 0 C 3 -3.2, 8 -2.8, 10.5 0 C 8 2.8, 3 3.2, 0 0 Z"
                              fill={seasonTheme.leafColors[(leaf.variant + 2) % 3]}
                              fillOpacity="0.72"
                              transform="rotate(34)"
                            />
                          </>
                        )}
                      </g>
                    </g>
                  );
                })}
              </g>

              {/* 5. Unlocked Relics Crown Emblems (when discovered) */}
              <g id="unlocked-relics-canopy" style={canopyParallaxStyle}>
                {geometry.relicSlots
                  .filter((slot) => slot.relic.unlocked)
                  .map((slot, idx) => (
                    <g
                      key={`canopy-relic-${slot.relic.id}`}
                      transform={`translate(${slot.canopyX}, ${slot.canopyY})`}
                      className="cursor-pointer"
                      onMouseEnter={() => {
                        setHoveredRelicId(slot.relic.id);
                        triggerNodeInteraction(slot.canopyX, slot.canopyY, 'relic', false);
                      }}
                      onMouseLeave={() => setHoveredRelicId(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerNodeInteraction(slot.canopyX, slot.canopyY, 'relic', true);
                        onSelectRelic(slot.relic);
                      }}
                    >
                      <circle
                        cx="0"
                        cy="0"
                        r="14"
                        fill="var(--theme-accent-primary, #DC2626)"
                        fillOpacity="0.2"
                        className={isTreeMotionActive ? 'legacy-relic-shimmer' : undefined}
                        style={
                          isTreeMotionActive
                            ? ({
                                '--relic-shimmer-dur': `${(4.0 + idx * 0.5).toFixed(2)}s`,
                                '--relic-shimmer-delay': `${(-idx * 0.7).toFixed(2)}s`
                              } as React.CSSProperties)
                            : undefined
                        }
                        filter="url(#legacySoftGlow)"
                      />
                      <circle
                        cx="0"
                        cy="0"
                        r="8.5"
                        fill="var(--theme-bg-inset, #08080A)"
                        stroke="var(--theme-accent-primary, #DC2626)"
                        strokeWidth="1.8"
                      />
                      <circle cx="0" cy="0" r="3.5" fill="var(--theme-text-primary, #FAFAFA)" />
                    </g>
                  ))}
              </g>
            </g>
          )}
        </svg>
      </div>

      {/* Interactive Branch Inspector Overlay (Hover or Click on Grown OR Locked Ghost Branch) */}
      {activeBranchDetail && (
        <div
          className="absolute bottom-14 sm:top-14 sm:bottom-auto left-3 right-3 sm:left-3 sm:right-auto sm:max-w-sm bg-[#121216]/98 border border-[#383844] rounded-[2px] p-3.5 z-30 space-y-2"
          role="dialog"
          aria-label="Branch milestone details"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2 text-[10px] font-mono text-[#A1A1AA] uppercase">
                <span>{activeBranchDetail.branchName}</span>
                <span aria-hidden="true">·</span>
                <span>Tier {activeBranchDetail.level} / 4</span>
              </div>
              <div className="text-xs font-bold text-[#FAFAFA] leading-snug">
                {activeBranchDetail.milestone.title}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeBranchDetail.isGrown ? (
                <span className="text-[10px] font-mono font-bold text-[#DC2626] uppercase inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Grown</span>
                </span>
              ) : (
                <span className="text-[10px] font-mono text-[#71717A] uppercase inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  <span>Locked</span>
                </span>
              )}
              {selectedBranch && (
                <button
                  type="button"
                  onClick={() => setSelectedBranch(null)}
                  aria-label="Close branch detail"
                  className="p-0.5 text-[#71717A] hover:text-[#FAFAFA] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="text-[11px] font-mono text-[#A1A1AA] border-t border-[#24242C] pt-2">
            <span className="text-[#71717A]">Unlock condition: </span>
            <span className="text-[#FAFAFA]">{activeBranchDetail.milestone.requirementDesc}</span>
          </div>

          {activeBranchDetail.isGrown && activeBranchDetail.milestone.unlockedAt ? (
            <div className="text-[10px] font-mono text-[#71717A] flex items-center justify-between tabular-nums">
              <span>Anchored on {activeBranchDetail.milestone.unlockedAt}</span>
              {activeBranchDetail.milestone.relicRewardId && (
                <span className="text-[#DC2626] inline-flex items-center gap-1">
                  <Gem className="w-3 h-3" />
                  <span>Relic Pillar</span>
                </span>
              )}
            </div>
          ) : (
            <p className="text-[11px] text-[#71717A] leading-relaxed">
              {activeBranchDetail.milestone.description}
            </p>
          )}
        </div>
      )}

      {/* Interactive Tooltip on Root Node Hover/Tap */}
      {hoveredNode && !activeBranchDetail && (
        <div className="absolute bottom-14 left-3 sm:left-1/2 sm:-translate-x-1/2 bg-[#121216]/98 px-3.5 py-2 rounded-[2px] border border-[#383844] flex items-center gap-3 z-30 pointer-events-none">
          <Calendar className="w-4 h-4 text-[#DC2626] shrink-0" />
          <div className="text-[11px] font-mono tabular-nums">
            <div className="text-[#FAFAFA] font-bold">
              Anchor Node #{hoveredNode.index + 1} · {hoveredNode.date}
            </div>
            <div className="text-[#A1A1AA] text-[10px]">
              {hoveredNode.stratumLabel} · Depth ~{hoveredNode.depthMeters}m
            </div>
          </div>
        </div>
      )}

      {/* Interactive Tooltip on Hidden Relic Slot Hover */}
      {hoveredRelic && !activeBranchDetail && !hoveredNode && (
        <div className="absolute bottom-14 left-3 sm:left-1/2 sm:-translate-x-1/2 bg-[#121216]/98 px-3.5 py-2 rounded-[2px] border border-[#383844] flex items-center gap-3 z-30 pointer-events-none">
          <Gem className={`w-4 h-4 shrink-0 ${hoveredRelic.unlocked ? 'text-[#DC2626]' : 'text-[#71717A]'}`} />
          <div className="text-[11px] font-mono">
            <div className="text-[#FAFAFA] font-bold">
              {hoveredRelic.name} · {hoveredRelic.unlocked ? 'Discovered' : 'Locked Relic Slot'}
            </div>
            <div className="text-[#A1A1AA] text-[10px]">
              {hoveredRelic.branchTarget} · Click to inspect in Relic Archive
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
