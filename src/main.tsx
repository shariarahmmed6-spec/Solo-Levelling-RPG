import { Component, ErrorInfo, ReactNode, StrictMode, Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AppSkeleton } from './components/AppSkeleton';

const LazyApp = lazy(() => import('./App.tsx'));

const BOOT_SESSION_KEY = 'arise_boot_shown';

// Synchronously align html[data-theme], html[data-motion], and theme-color before first paint
// so the boot sequence matches the active theme with zero flash.
const THEME_BOOT_PALETTES: Record<
  string,
  { bg: string; surface: string; border: string; text: string; muted: string; accent: string }
> = {
  'dark-cyber': { bg: '#060608', surface: '#121216', border: '#24242C', text: '#FAFAFA', muted: '#71717A', accent: '#DC2626' },
  'neon-blue': { bg: '#090B10', surface: '#121620', border: '#252E42', text: '#F4F7FB', muted: '#7E8BA3', accent: '#2674CC' },
  'monarch-purple': { bg: '#0A090F', surface: '#14121E', border: '#2B263F', text: '#F5F3FA', muted: '#857E9E', accent: '#7B3FD1' },
  'white-standard': { bg: '#FFFFFF', surface: '#F7F7F7', border: '#D9D9D9', text: '#111111', muted: '#666666', accent: '#DC2626' },
  'emerald-matrix': { bg: '#060908', surface: '#101714', border: '#1F302A', text: '#F2FBF7', muted: '#769187', accent: '#10B981' },
  'crimson-protocol': { bg: '#080506', surface: '#150D10', border: '#311B22', text: '#FDF4F5', muted: '#997A82', accent: '#E11D48' },
  'gold-commander': { bg: '#080705', surface: '#14110B', border: '#2F2718', text: '#FBF8F1', muted: '#94866B', accent: '#D97706' },
  'arctic-ghost': { bg: '#070A0D', surface: '#11181F', border: '#23313E', text: '#F2F7FA', muted: '#7C93A6', accent: '#38BDF8' },
  'obsidian-elite': { bg: '#050506', surface: '#111114', border: '#27272D', text: '#FAFAFA', muted: '#787882', accent: '#D4D4D8' },
  'origin-protocol': { bg: '#050507', surface: '#111116', border: '#2E2528', text: '#FAFAFA', muted: '#8C7A80', accent: '#DC2626' }
};

function bootstrapInitialDocumentTheme() {
  if (typeof document === 'undefined') return THEME_BOOT_PALETTES['dark-cyber'];
  let savedTheme = 'dark-cyber';
  let savedMotion = 'subtle';
  let savedParticles = true;
  let savedBatterySaver = false;
  try {
    const storedTheme = localStorage.getItem('arise_theme');
    if (storedTheme && THEME_BOOT_PALETTES[storedTheme]) {
      savedTheme = storedTheme;
    }
    const rawState = localStorage.getItem('solo-leveling-state');
    if (rawState) {
      const parsed = JSON.parse(rawState);
      if (!storedTheme && parsed?.settings?.themeMode && THEME_BOOT_PALETTES[parsed.settings.themeMode]) {
        savedTheme = parsed.settings.themeMode;
      }
      if (parsed?.settings?.motionIntensity) {
        savedMotion = parsed.settings.motionIntensity;
      }
      if (typeof parsed?.settings?.particlesEnabled === 'boolean') {
        savedParticles = parsed.settings.particlesEnabled;
      }
      if (typeof parsed?.settings?.batterySaverMode === 'boolean') {
        savedBatterySaver = parsed.settings.batterySaverMode;
      }
    }
    const storedMotion = localStorage.getItem('arise_motion_intensity');
    if (storedMotion === 'off' || storedMotion === 'subtle' || storedMotion === 'cinematic') {
      savedMotion = storedMotion;
    }
  } catch {
    // Use defaults
  }

  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const effectiveMotion = prefersReduced ? 'off' : savedMotion;

  const palette = THEME_BOOT_PALETTES[savedTheme] || THEME_BOOT_PALETTES['dark-cyber'];
  document.documentElement.setAttribute('data-theme', savedTheme);
  document.documentElement.setAttribute('data-motion', effectiveMotion);
  document.documentElement.setAttribute('data-particles', savedParticles && effectiveMotion !== 'off' ? 'on' : 'off');
  document.documentElement.setAttribute('data-battery-saver', savedBatterySaver ? 'true' : 'false');
  document.documentElement.style.backgroundColor = palette.bg;
  document.documentElement.style.colorScheme = savedTheme === 'white-standard' ? 'light' : 'dark';

  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', palette.bg);
  }
  return palette;
}

const initialBootPalette = bootstrapInitialDocumentTheme();

// Load bundled theme font families asynchronously so missing or rate-limited font assets never block initial rendering.
const loadThemeFonts = () => {
  void import('./styles/themeFonts.css').catch(() => {});
};

if (import.meta.env.DEV && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      registrations.forEach((registration) => {
        registration.unregister().catch(() => {});
      });
    })
    .catch(() => {});
  if (typeof caches !== 'undefined') {
    caches
      .keys()
      .then((keys) => {
        keys.forEach((key) => {
          if (key.includes('workbox') || key.includes('precache')) {
            caches.delete(key).catch(() => {});
          }
        });
      })
      .catch(() => {});
  }
}

interface BoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  declare readonly props: { children: ReactNode };
  state: BoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected runtime error'
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ARISE Runtime Error]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-[#060608] text-zinc-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#121216] border border-[#24242C] rounded-[2px] p-6 space-y-4">
            <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-red-500 block">
              System Recovery
            </span>
            <h1 className="text-lg font-display text-white">Runtime Interrupted</h1>
            <p className="text-xs text-zinc-400 leading-relaxed break-words">
              {this.state.message}
            </p>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-mono uppercase tracking-wider rounded-[2px] cursor-pointer"
              >
                Reload
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const BOOT_STEPS = ['CORE KERNEL', 'OPERATOR PROFILE', 'AUDIO & HAPTICS', 'INTERFACE READY'];

function BootShell() {
  const [showBoot, setShowBoot] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(BOOT_SESSION_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const [bootFading, setBootFading] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);

  // Start loading App.tsx in parallel while boot animates, then quietly load secondary
  // theme fonts afterward so initial load stays lean and never causes a request spike.
  useEffect(() => {
    let fontTimer: number | null = null;
    let cancelled = false;
    import('./App.tsx')
      .catch(() => {})
      .finally(() => {
        if (cancelled) return;
        fontTimer = window.setTimeout(() => {
          loadThemeFonts();
        }, 400);
      });
    return () => {
      cancelled = true;
      if (fontTimer !== null) window.clearTimeout(fontTimer);
    };
  }, []);

  useEffect(() => {
    if (!showBoot) return;

    const motionMode = document.documentElement.getAttribute('data-motion');
    const isReduced = motionMode === 'off';
    const totalMs = isReduced ? 350 : 1450;
    const fadeStartMs = isReduced ? 220 : 1220;

    try {
      sessionStorage.setItem(BOOT_SESSION_KEY, '1');
    } catch {
      // Ignore sessionStorage failures
    }

    const s1 = window.setTimeout(() => setStepIdx(1), Math.round(totalMs * 0.25));
    const s2 = window.setTimeout(() => setStepIdx(2), Math.round(totalMs * 0.55));
    const s3 = window.setTimeout(() => setStepIdx(3), Math.round(totalMs * 0.8));
    const fadeTimer = window.setTimeout(() => setBootFading(true), fadeStartMs);
    const doneTimer = window.setTimeout(() => setShowBoot(false), totalMs);

    const handleSkipKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        setShowBoot(false);
      }
    };
    window.addEventListener('keydown', handleSkipKey);

    return () => {
      window.clearTimeout(s1);
      window.clearTimeout(s2);
      window.clearTimeout(s3);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener('keydown', handleSkipKey);
    };
  }, [showBoot]);

  if (showBoot) {
    return (
      <div
        id="arise-boot-sequence"
        role="status"
        aria-live="polite"
        onClick={() => setShowBoot(false)}
        style={{
          backgroundColor: initialBootPalette.bg,
          color: initialBootPalette.text
        }}
        className={`fixed inset-0 z-50 flex flex-col items-center justify-center p-6 cursor-pointer transition-opacity duration-200 ${
          bootFading ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="w-full max-w-xs space-y-5 text-center">
          <div className="flex flex-col items-center gap-3">
            <div
              style={{
                backgroundColor: initialBootPalette.surface,
                borderColor: initialBootPalette.border
              }}
              className="w-12 h-12 rounded-[2px] border flex items-center justify-center"
            >
              <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" aria-hidden="true">
                <path
                  d="M12 2.5L21.5 20H2.5L12 2.5Z"
                  stroke={initialBootPalette.text}
                  strokeWidth="1.75"
                />
                <path d="M12 9L16 17H8L12 9Z" fill={initialBootPalette.accent} />
              </svg>
            </div>
            <div className="space-y-1">
              <div className="font-display text-sm tracking-[0.22em]">ARISE</div>
              <div
                style={{ color: initialBootPalette.accent }}
                className="font-mono text-[11px] uppercase tracking-[0.18em]"
              >
                SYSTEM INITIALIZING
              </div>
            </div>
          </div>

          <div
            style={{ backgroundColor: initialBootPalette.surface, borderColor: initialBootPalette.border }}
            className="w-full h-1.5 border rounded-[1px] overflow-hidden"
          >
            <div
              style={{ backgroundColor: initialBootPalette.accent }}
              className="h-full w-full arise-boot-bar"
            />
          </div>

          <div
            style={{ color: initialBootPalette.muted }}
            className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.14em]"
          >
            <span>{BOOT_STEPS[stepIdx]}</span>
            <span>Tap to skip</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Suspense fallback={<AppSkeleton fullScreen label="Loading ARISE Console" />}>
      <LazyApp />
    </Suspense>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <BootShell />
    </AppErrorBoundary>
  </StrictMode>
);
