import type { MotionIntensity } from '../types';

export type HapticPattern =
  | 'light'
  | 'medium'
  | 'levelUp'
  | 'rankUp'
  | 'streakMilestone'
  | 'achievement'
  | 'allDaily'
  | 'dailyLogin'
  | 'error';

const HAPTIC_PATTERNS: Record<HapticPattern, number | number[]> = {
  light: 10,
  medium: 24,
  levelUp: [28, 42, 52, 42, 92],
  rankUp: [32, 36, 48, 36, 68, 40, 110],
  streakMilestone: [22, 30, 38, 30, 68],
  achievement: [20, 36, 48],
  allDaily: [24, 34, 24, 34, 72],
  dailyLogin: [14, 28, 22],
  error: [36, 36, 36, 36, 56]
};

export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 365] as const;

export interface VisualPreferences {
  motionIntensity?: MotionIntensity;
  particlesEnabled?: boolean;
  batterySaverMode?: boolean;
}

export interface VisualPerformanceProfile {
  effectiveMotion: MotionIntensity;
  isMobile: boolean;
  isLowEndDevice: boolean;
  particlesEnabled: boolean;
  batterySaverMode: boolean;
  allowAmbientCanvas: boolean;
  allowBurstParticles: boolean;
  allowScreenFlash: boolean;
  allowScreenShake: boolean;
  maxParticles: number;
  ambientParticleCount: number;
  targetFps: number;
  maxDpr: number;
}

const SEEN_CINEMATIC_STORAGE_KEY = 'arise_seen_cinematic_events_v1';
const MAX_STORED_CINEMATIC_IDS = 240;

let hapticsEnabled = true;
let lastLightTapAt = 0;
let lastStrongHapticAt = 0;
let appFeelInstalled = false;

export function isHapticsSupported(): boolean {
  try {
    return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  } catch {
    return false;
  }
}

export function syncHapticsEnabled(enabled: boolean): void {
  hapticsEnabled = Boolean(enabled);
}

export function triggerHaptic(pattern: HapticPattern, forceOverride = false): void {
  if (!forceOverride && !hapticsEnabled) return;
  if (!isHapticsSupported()) return;

  const now = Date.now();
  if (pattern === 'light') {
    if (now - lastLightTapAt < 55 || now - lastStrongHapticAt < 180) return;
    lastLightTapAt = now;
  } else {
    lastStrongHapticAt = now;
  }

  try {
    navigator.vibrate(HAPTIC_PATTERNS[pattern]);
  } catch {
    // Silently ignore if vibration is blocked or unsupported
  }
}

export function prefersSystemReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function normalizeMotionIntensity(value?: unknown): MotionIntensity {
  if (value === 'off' || value === 'subtle' || value === 'cinematic') {
    return value;
  }
  return 'subtle';
}

export function resolveEffectiveMotion(preferred?: MotionIntensity): MotionIntensity {
  if (prefersSystemReducedMotion()) return 'off';
  return normalizeMotionIntensity(preferred);
}

export function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const coarse =
      typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    return window.innerWidth < 768 || coarse;
  } catch {
    return false;
  }
}

export function detectLowEndDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  try {
    const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 8;
    const mem = typeof (navigator as any).deviceMemory === 'number' ? (navigator as any).deviceMemory : 8;
    const saveData = Boolean((navigator as any).connection?.saveData);
    return saveData || cores <= 4 || mem <= 4;
  } catch {
    return false;
  }
}

export function resolveVisualPerformanceProfile(
  prefs: VisualPreferences = {}
): VisualPerformanceProfile {
  const effectiveMotion = resolveEffectiveMotion(prefs.motionIntensity);
  const particlesPref = prefs.particlesEnabled ?? true;
  const batterySaverMode = Boolean(prefs.batterySaverMode ?? false);
  const isMobile = isMobileViewport();
  const isLowEndDevice = detectLowEndDevice();

  // Strict hard caps: <=80 mobile, <=150 desktop
  const hardCap = isMobile ? 80 : 150;

  if (effectiveMotion === 'off') {
    return {
      effectiveMotion,
      isMobile,
      isLowEndDevice,
      particlesEnabled: false,
      batterySaverMode,
      allowAmbientCanvas: false,
      allowBurstParticles: false,
      allowScreenFlash: false,
      allowScreenShake: false,
      maxParticles: 0,
      ambientParticleCount: 0,
      targetFps: 0,
      maxDpr: 1
    };
  }

  if (batterySaverMode) {
    const saverCap = Math.min(hardCap, isMobile ? 20 : 32);
    return {
      effectiveMotion,
      isMobile,
      isLowEndDevice,
      particlesEnabled: particlesPref,
      batterySaverMode: true,
      allowAmbientCanvas: false,
      allowBurstParticles: particlesPref,
      allowScreenFlash: false,
      allowScreenShake: false,
      maxParticles: particlesPref ? saverCap : 0,
      ambientParticleCount: 0,
      targetFps: 30,
      maxDpr: 1
    };
  }

  const perfScale = isLowEndDevice ? 0.55 : 1;
  const modeScale = effectiveMotion === 'cinematic' ? 1 : 0.65;
  const maxParticles = particlesPref
    ? Math.max(16, Math.min(hardCap, Math.round(hardCap * perfScale)))
    : 0;
  const baseAmbient = isMobile ? 22 : 38;
  const ambientParticleCount = particlesPref
    ? Math.max(10, Math.min(Math.floor(maxParticles * 0.4), Math.round(baseAmbient * perfScale * modeScale)))
    : 0;

  return {
    effectiveMotion,
    isMobile,
    isLowEndDevice,
    particlesEnabled: particlesPref,
    batterySaverMode: false,
    allowAmbientCanvas: particlesPref,
    allowBurstParticles: particlesPref,
    allowScreenFlash: true,
    allowScreenShake: effectiveMotion === 'cinematic' && !isLowEndDevice,
    maxParticles,
    ambientParticleCount,
    targetFps: isLowEndDevice ? 45 : 60,
    maxDpr: isLowEndDevice ? 1 : Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)
  };
}

export function syncMotionIntensity(preferred?: MotionIntensity): MotionIntensity {
  const effective = resolveEffectiveMotion(preferred);
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-motion', effective);
  }
  try {
    if (typeof localStorage !== 'undefined' && preferred) {
      localStorage.setItem('arise_motion_intensity', normalizeMotionIntensity(preferred));
    }
  } catch {
    // Ignore storage errors
  }
  return effective;
}

export function syncVisualSettings(prefs: VisualPreferences): VisualPerformanceProfile {
  syncMotionIntensity(prefs.motionIntensity);
  const profile = resolveVisualPerformanceProfile(prefs);
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-particles', profile.particlesEnabled ? 'on' : 'off');
    document.documentElement.setAttribute(
      'data-battery-saver',
      profile.batterySaverMode ? 'true' : 'false'
    );
  }
  return profile;
}

// Persistent single-fire event deduplication (survives page reloads)
function readSeenCinematicIds(): string[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(SEEN_CINEMATIC_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeSeenCinematicIds(ids: string[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const bounded = ids.slice(-MAX_STORED_CINEMATIC_IDS);
    localStorage.setItem(SEEN_CINEMATIC_STORAGE_KEY, JSON.stringify(bounded));
  } catch {
    // Ignore storage quota errors
  }
}

export function hasSeenCinematicEvent(eventId: string): boolean {
  if (!eventId) return false;
  return readSeenCinematicIds().includes(eventId);
}

export function markCinematicEventSeen(eventId: string): void {
  if (!eventId) return;
  const list = readSeenCinematicIds();
  if (!list.includes(eventId)) {
    list.push(eventId);
    writeSeenCinematicIds(list);
  }
}

export function unmarkCinematicEventSeen(eventId: string): void {
  if (!eventId) return;
  const list = readSeenCinematicIds();
  const next = list.filter((id) => id !== eventId);
  if (next.length !== list.length) {
    writeSeenCinematicIds(next);
  }
}

export function seedSeenCinematicEvents(eventIds: string[]): void {
  if (!eventIds.length) return;
  const list = readSeenCinematicIds();
  const set = new Set(list);
  let changed = false;
  for (const id of eventIds) {
    if (id && !set.has(id)) {
      set.add(id);
      list.push(id);
      changed = true;
    }
  }
  if (changed) {
    writeSeenCinematicIds(list);
  }
}

export function getCrossedStreakMilestones(prevStreak: number, nextStreak: number): number[] {
  if (nextStreak <= prevStreak) return [];
  return STREAK_MILESTONES.filter((m) => m > prevStreak && m <= nextStreak);
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!target || !(target instanceof Element)) return false;
  if (target.closest('input, textarea, select, [contenteditable="true"], .allow-select')) {
    return true;
  }
  return false;
}

/**
 * Installs global native-app-like interaction guards:
 * - Disables pinch-zoom & double-tap zoom while preserving normal scrolling/taps
 * - Suppresses long-press context menu on UI controls (keeps it on inputs/textareas)
 * - Fires light haptic feedback on interactive button taps
 * - Invokes optional audio warm-up callback on first user gesture
 */
export function installAppFeelBehaviors(onFirstGesture?: () => void): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }
  if (appFeelInstalled) {
    return () => {};
  }
  appFeelInstalled = true;

  let gestureUnlocked = false;
  let lastTouchEndAt = 0;

  const unlockOnce = () => {
    if (gestureUnlocked) return;
    gestureUnlocked = true;
    try {
      onFirstGesture?.();
    } catch {
      // Never block interaction if audio init fails
    }
  };

  const preventGesture = (e: Event) => {
    e.preventDefault();
  };

  const handleTouchMove = (e: TouchEvent) => {
    if (e.touches && e.touches.length > 1) {
      e.preventDefault();
    }
  };

  const handleTouchEnd = (e: TouchEvent) => {
    const now = Date.now();
    if (now - lastTouchEndAt <= 280 && !isEditableElement(e.target)) {
      if (e.cancelable) {
        e.preventDefault();
      }
    }
    lastTouchEndAt = now;
  };

  const handleWheel = (e: WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
    }
  };

  const handleContextMenu = (e: MouseEvent) => {
    if (isEditableElement(e.target)) return;
    if (
      e.target instanceof Element &&
      e.target.closest('button, a, nav, header, aside, [role="button"], [role="tab"], svg')
    ) {
      e.preventDefault();
    }
  };

  const handlePointerDown = (e: PointerEvent) => {
    unlockOnce();
    if (!(e.target instanceof Element)) return;
    const interactive = e.target.closest(
      'button:not(:disabled), [role="button"]:not([aria-disabled="true"]), [role="tab"]'
    );
    if (interactive) {
      triggerHaptic('light');
    }
  };

  const handleKeyDown = () => {
    unlockOnce();
  };

  let mediaQuery: MediaQueryList | null = null;
  const handleMotionChange = () => {
    try {
      const saved = localStorage.getItem('arise_motion_intensity') as MotionIntensity | null;
      syncMotionIntensity(saved || 'subtle');
    } catch {
      syncMotionIntensity('subtle');
    }
  };

  try {
    if (typeof window.matchMedia === 'function') {
      mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', handleMotionChange);
      }
    }
  } catch {
    // Ignore matchMedia errors
  }

  document.addEventListener('gesturestart', preventGesture, { passive: false });
  document.addEventListener('gesturechange', preventGesture, { passive: false });
  document.addEventListener('gestureend', preventGesture, { passive: false });
  document.addEventListener('touchmove', handleTouchMove, { passive: false });
  document.addEventListener('touchend', handleTouchEnd, { passive: false });
  window.addEventListener('wheel', handleWheel, { passive: false });
  document.addEventListener('contextmenu', handleContextMenu);
  document.addEventListener('pointerdown', handlePointerDown, { passive: true });
  document.addEventListener('keydown', handleKeyDown, { passive: true });

  return () => {
    appFeelInstalled = false;
    document.removeEventListener('gesturestart', preventGesture);
    document.removeEventListener('gesturechange', preventGesture);
    document.removeEventListener('gestureend', preventGesture);
    document.removeEventListener('touchmove', handleTouchMove);
    document.removeEventListener('touchend', handleTouchEnd);
    window.removeEventListener('wheel', handleWheel);
    document.removeEventListener('contextmenu', handleContextMenu);
    document.removeEventListener('pointerdown', handlePointerDown);
    document.removeEventListener('keydown', handleKeyDown);
    if (mediaQuery && typeof mediaQuery.removeEventListener === 'function') {
      mediaQuery.removeEventListener('change', handleMotionChange);
    }
  };
}
