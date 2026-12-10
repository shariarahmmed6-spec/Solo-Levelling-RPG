import React, { useEffect, useId, useRef, useState } from 'react';

export interface PremiumFrameSvgProps {
  frameId: string;
  size: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  /** Force animations off (e.g., for static comparison or reduced-motion override) */
  forceStatic?: boolean;
  /** Preview showcase boost for the large inspection modal */
  showcase?: boolean;
}

export const PREMIUM_SVG_FRAME_IDS = new Set<string>([
  'frame_frostbound_regent',
  'frame_circuit_ascendant',
  'frame_phantom_ronin',
  'frame_obsidian_monarch',
  'frame_crimson_reactor',
  'frame_void_sovereign',
  'frame_aurum_dominion',
  'frame_eclipse_warden',
  'frame_eternal_sovereign'
]);

export function isPremiumSvgFrame(frameId: string): boolean {
  return PREMIUM_SVG_FRAME_IDS.has(frameId);
}

/**
 * High-precision layered SVG profile frames matched to ARISE's 3:4 portrait aspect ratio
 * (viewBox 0 0 120 160, center 60,80).
 * - 3-5 bespoke vector layers per frame (base bezel, inner bevel, highlight, glow, ornament).
 * - Uses React.useId() so SVG <defs> IDs never collide across multiple avatars.
 * - Compositor-only transform/opacity animations, automatically paused when offscreen
 *   (IntersectionObserver) or when the browser tab is hidden (visibilitychange).
 * - Never alters, crops, filters, or recolors the user's avatar photo inside.
 */
export const PremiumFrameSvg: React.FC<PremiumFrameSvgProps> = ({
  frameId,
  size,
  forceStatic = false,
  showcase = false
}) => {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(
    typeof document === 'undefined' ? true : !document.hidden
  );

  const isCompact = size === 'xs' || size === 'sm';
  const showDetail = size === 'lg' || size === 'xl' || size === '2xl' || showcase;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibility = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || !rootRef.current) return;
    const node = rootRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { rootMargin: '80px', threshold: 0.01 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const paused = forceStatic || !inView || !tabVisible;

  const wrap = (svg: React.ReactNode, tierClass: string) => (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-premium-frame={frameId}
      data-paused={paused ? 'true' : 'false'}
      className={`pointer-events-none absolute -inset-[3px] z-20 overflow-visible select-none ${tierClass}`}
    >
      {svg}
    </div>
  );

  // =========================================================================
  // 1. FROSTBOUND REGENT (RARE — Static cold steel-blue + crystalline edges)
  // =========================================================================
  if (frameId === 'frame_frostbound_regent') {
    const gSteel = `${uid}-fb-steel`;
    const gEdge = `${uid}-fb-edge`;
    const gFrost = `${uid}-fb-frost`;
    return wrap(
      <svg viewBox="0 0 120 160" className="w-full h-full overflow-visible" fill="none">
        <defs>
          <linearGradient id={gSteel} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E0F2FE" />
            <stop offset="28%" stopColor="#38BDF8" />
            <stop offset="56%" stopColor="#1E3A5F" />
            <stop offset="82%" stopColor="#7DD3FC" />
            <stop offset="100%" stopColor="#BAE6FD" />
          </linearGradient>
          <linearGradient id={gEdge} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F0F9FF" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#0284C7" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id={gFrost} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0" />
            <stop offset="50%" stopColor="#F0F9FF" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#E0F2FE" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Layer 1: Outer chilled bevel plate */}
        <polygon
          points="11,2.5 109,2.5 117.5,11 117.5,149 109,157.5 11,157.5 2.5,149 2.5,11"
          stroke={`url(#${gSteel})`}
          strokeWidth={isCompact ? 3.4 : 2.8}
        />
        {/* Layer 2: Recessed slate inner lip */}
        <polygon
          points="14,7 106,7 113,14 113,146 106,153 14,153 7,146 7,14"
          stroke="#0F172A"
          strokeWidth="2.4"
        />
        {/* Layer 3: Crisp crystalline inner edge highlight */}
        <polygon
          points="14,7.5 106,7.5 112.5,14 112.5,146 106,152.5 14,152.5 7.5,146 7.5,14"
          stroke={`url(#${gEdge})`}
          strokeWidth="0.95"
        />
        {/* Layer 4: Faceted ice corner shards */}
        <path
          d="M11,2.5 L26,2.5 L18,8 L8,18 L2.5,26 L2.5,11 Z M109,2.5 L117.5,11 L117.5,26 L112,18 L102,8 L94,2.5 Z M117.5,134 L117.5,149 L109,157.5 L94,157.5 L102,152 L112,142 Z M2.5,134 L8,142 L18,152 L26,157.5 L11,157.5 L2.5,149 Z"
          fill="#38BDF8"
          fillOpacity="0.24"
          stroke="#BAE6FD"
          strokeWidth="0.85"
        />
        {/* Layer 5: Cardinal frost glints & soft upper highlight */}
        {!isCompact && (
          <>
            <polygon points="60,0 64.5,4.5 60,9 55.5,4.5" fill="#F0F9FF" stroke="#0284C7" strokeWidth="0.75" />
            <polygon points="60,151 64,155.5 60,160 56,155.5" fill="#7DD3FC" stroke="#0C4A6E" strokeWidth="0.7" />
            <line x1="32" y1="3" x2="88" y2="3" stroke={`url(#${gFrost})`} strokeWidth="1.2" />
            {showDetail && (
              <>
                <line x1="3" y1="54" x2="3" y2="106" stroke="#BAE6FD" strokeOpacity="0.6" strokeWidth="1" />
                <line x1="117" y1="54" x2="117" y2="106" stroke="#BAE6FD" strokeOpacity="0.6" strokeWidth="1" />
              </>
            )}
          </>
        )}
      </svg>,
      'arise-frame-tier-rare'
    );
  }

  // =========================================================================
  // 2. CIRCUIT ASCENDANT (EPIC — Fine technical circuitry + slow data pulses)
  // =========================================================================
  if (frameId === 'frame_circuit_ascendant') {
    const gChassis = `${uid}-ca-chassis`;
    const gTrace = `${uid}-ca-trace`;
    const gPulse = `${uid}-ca-pulse`;
    return wrap(
      <svg viewBox="0 0 120 160" className="w-full h-full overflow-visible" fill="none">
        <defs>
          <linearGradient id={gChassis} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#164E63" />
            <stop offset="45%" stopColor="#0891B2" />
            <stop offset="75%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
          <linearGradient id={gTrace} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.3" />
            <stop offset="50%" stopColor="#67E8F9" stopOpacity="1" />
            <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.3" />
          </linearGradient>
          <linearGradient id={gPulse} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.05" />
            <stop offset="50%" stopColor="#CFFAFE" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        {/* Layer 1: Machined silicon-slate outer bezel */}
        <rect x="3" y="3" width="114" height="154" rx="3.5" stroke={`url(#${gChassis})`} strokeWidth={isCompact ? 3.5 : 2.9} />
        {/* Layer 2: Inner dark PCB trench */}
        <rect x="7" y="7" width="106" height="146" rx="2" stroke="#090D14" strokeWidth="2.4" />
        {/* Layer 3: Precision inner cyan circuit rail */}
        <rect x="8" y="8" width="104" height="144" rx="1.8" stroke="#22D3EE" strokeOpacity="0.62" strokeWidth="0.85" />
        {/* Layer 4: Stepped circuit traces & contact terminals */}
        <path
          d="M16,3 H38 L42,7 M78,7 L82,3 H104 M117,22 V52 L113,56 M113,104 L117,108 V138 M104,157 H82 L78,153 M42,153 L38,157 H16 M3,138 V108 L7,104 M7,56 L3,52 V22"
          stroke={`url(#${gTrace})`}
          strokeWidth="1.2"
        />
        {!isCompact && (
          <>
            <rect x="1.5" y="1.5" width="6.5" height="6.5" fill="#0E7490" stroke="#67E8F9" strokeWidth="0.9" />
            <rect x="112" y="1.5" width="6.5" height="6.5" fill="#0E7490" stroke="#67E8F9" strokeWidth="0.9" />
            <rect x="1.5" y="152" width="6.5" height="6.5" fill="#0E7490" stroke="#67E8F9" strokeWidth="0.9" />
            <rect x="112" y="152" width="6.5" height="6.5" fill="#0E7490" stroke="#67E8F9" strokeWidth="0.9" />
            <circle cx="42" cy="7" r="1.4" fill="#A5F3FC" />
            <circle cx="78" cy="153" r="1.4" fill="#A5F3FC" />
            <circle cx="113" cy="56" r="1.4" fill="#A5F3FC" />
            <circle cx="7" cy="104" r="1.4" fill="#A5F3FC" />
          </>
        )}
        {/* Layer 5: Slow pulsing circuit data shimmer */}
        <g className="arise-frame-shimmer">
          <rect
            x="3.5"
            y="3.5"
            width="113"
            height="153"
            rx="3.5"
            stroke={`url(#${gPulse})`}
            strokeWidth="1.4"
            strokeDasharray="28 46"
          />
          {showDetail && (
            <>
              <rect x="50" y="1" width="20" height="3" fill="#67E8F9" fillOpacity="0.88" />
              <rect x="50" y="156" width="20" height="3" fill="#67E8F9" fillOpacity="0.88" />
            </>
          )}
        </g>
      </svg>,
      'arise-frame-tier-epic'
    );
  }

  // =========================================================================
  // 3. PHANTOM RONIN (EPIC — Smoky edge + blade-slash highlight)
  // =========================================================================
  if (frameId === 'frame_phantom_ronin') {
    const gSmoke = `${uid}-pr-smoke`;
    const gBlade = `${uid}-pr-blade`;
    const gSlash = `${uid}-pr-slash`;
    return wrap(
      <svg viewBox="0 0 120 160" className="w-full h-full overflow-visible" fill="none">
        <defs>
          <linearGradient id={gSmoke} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#18181B" />
            <stop offset="35%" stopColor="#52525B" />
            <stop offset="65%" stopColor="#27272A" />
            <stop offset="100%" stopColor="#E4E4E7" />
          </linearGradient>
          <linearGradient id={gBlade} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FAFAFA" stopOpacity="0.95" />
            <stop offset="40%" stopColor="#A1A1AA" stopOpacity="0.6" />
            <stop offset="72%" stopColor="#DC2626" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#27272A" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id={gSlash} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FAFAFA" stopOpacity="0" />
            <stop offset="50%" stopColor="#FAFAFA" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#DC2626" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Layer 1: Dark forged smoke rim */}
        <polygon
          points="9,2.5 117.5,2.5 117.5,151 111,157.5 2.5,157.5 2.5,9"
          stroke={`url(#${gSmoke})`}
          strokeWidth={isCompact ? 3.6 : 3.2}
        />
        {/* Layer 2: Deep inner ink shadow bezel */}
        <rect x="7" y="7" width="106" height="146" rx="1.8" stroke="#09090B" strokeWidth="2.4" />
        {/* Layer 3: Honed steel inner edge with crimson lacquer */}
        <polygon
          points="10,8 112,8 112,150 110,152 8,152 8,10"
          stroke={`url(#${gBlade})`}
          strokeWidth="1"
        />
        {/* Layer 4: Asymmetric katana corner guards */}
        <path
          d="M1.5,22 L1.5,1.5 L26,1.5 L17,7.5 L7.5,7.5 L7.5,17 Z"
          fill="#27272A"
          stroke="#F4F4F5"
          strokeWidth="0.9"
        />
        <path
          d="M118.5,138 L118.5,158.5 L94,158.5 L103,152.5 L112.5,152.5 L112.5,143 Z"
          fill="#27272A"
          stroke="#DC2626"
          strokeWidth="0.9"
        />
        {!isCompact && (
          <>
            <path d="M96,2.5 L117.5,2.5 L117.5,24" stroke="#FAFAFA" strokeWidth="1.6" />
            <path d="M24,157.5 L2.5,157.5 L2.5,136" stroke="#71717A" strokeWidth="1.4" />
          </>
        )}
        {/* Layer 5: Slow blade-slash shimmer across upper-right & lower-left */}
        <g className="arise-frame-shimmer">
          <path d="M84,0 L120,38" stroke={`url(#${gSlash})`} strokeWidth={showDetail ? 1.9 : 1.5} strokeLinecap="round" />
          <path d="M0,122 L36,160" stroke={`url(#${gSlash})`} strokeWidth="1.1" strokeLinecap="round" strokeOpacity="0.65" />
        </g>
      </svg>,
      'arise-frame-tier-epic'
    );
  }

  // =========================================================================
  // 4. OBSIDIAN MONARCH (LEGENDARY — Black glass, red inner edge, corner brackets)
  // =========================================================================
  if (frameId === 'frame_obsidian_monarch') {
    const gObs = `${uid}-om-obs`;
    const gRed = `${uid}-om-red`;
    const gSweep = `${uid}-om-sweep`;
    const maskId = `${uid}-om-mask`;
    return wrap(
      <svg viewBox="0 0 120 160" className="w-full h-full overflow-visible" fill="none">
        <defs>
          <linearGradient id={gObs} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3F3F46" />
            <stop offset="22%" stopColor="#09090B" />
            <stop offset="50%" stopColor="#27272A" />
            <stop offset="78%" stopColor="#09090B" />
            <stop offset="100%" stopColor="#52525B" />
          </linearGradient>
          <linearGradient id={gRed} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#EF4444" />
            <stop offset="50%" stopColor="#991B1B" />
            <stop offset="100%" stopColor="#DC2626" />
          </linearGradient>
          <linearGradient id={gSweep} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="44%" stopColor="#EF4444" stopOpacity="0.6" />
            <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <mask id={maskId}>
            <rect x="1.5" y="1.5" width="117" height="157" rx="3" fill="white" />
            <rect x="9.5" y="9.5" width="101" height="141" rx="1.5" fill="black" />
          </mask>
        </defs>

        {/* Layer 1: Smoked obsidian black-glass bezel */}
        <rect x="2.5" y="2.5" width="115" height="155" rx="2.8" stroke={`url(#${gObs})`} strokeWidth={isCompact ? 4.4 : 4} />
        {/* Layer 2: Razor-thin crimson inner edge light */}
        <rect x="7.8" y="7.8" width="104.4" height="144.4" rx="1.6" stroke={`url(#${gRed})`} strokeWidth="1.25" />
        {/* Layer 3: Continuous diagonal light sweep masked strictly to frame perimeter */}
        <g mask={`url(#${maskId})`}>
          <rect x="-44" y="-30" width="42" height="220" fill={`url(#${gSweep})`} className="arise-frame-sweep" />
        </g>
        {/* Layer 4: Sharp machined titanium corner brackets */}
        <path d="M0.5,24 L0.5,0.5 L24,0.5 L18,5.5 L5.5,5.5 L5.5,18 Z" fill="#18181B" stroke="#E4E4E7" strokeWidth="0.95" />
        <path d="M96,0.5 L119.5,0.5 L119.5,24 L114.5,18 L114.5,5.5 L102,5.5 Z" fill="#18181B" stroke="#E4E4E7" strokeWidth="0.95" />
        <path d="M0.5,136 L0.5,159.5 L24,159.5 L18,154.5 L5.5,154.5 L5.5,142 Z" fill="#18181B" stroke="#E4E4E7" strokeWidth="0.95" />
        <path d="M96,159.5 L119.5,159.5 L119.5,136 L114.5,142 L114.5,154.5 L102,154.5 Z" fill="#18181B" stroke="#E4E4E7" strokeWidth="0.95" />
        {/* Layer 5: Crimson sovereign crown gem & base bar */}
        {!isCompact && (
          <>
            <polygon points="60,-1 65.5,4.5 60,7.5 54.5,4.5" fill="#DC2626" stroke="#FCA5A5" strokeWidth="0.65" />
            <rect x="42" y="156.5" width="36" height="2.2" fill="#DC2626" />
          </>
        )}
      </svg>,
      'arise-frame-tier-legendary'
    );
  }

  // =========================================================================
  // 5. CRIMSON REACTOR (LEGENDARY — Pulsing red energy core along border)
  // =========================================================================
  if (frameId === 'frame_crimson_reactor') {
    const gArmor = `${uid}-cr-armor`;
    const gCore = `${uid}-cr-core`;
    return wrap(
      <svg viewBox="0 0 120 160" className="w-full h-full overflow-visible" fill="none">
        <defs>
          <linearGradient id={gArmor} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#27272A" />
            <stop offset="50%" stopColor="#09090B" />
            <stop offset="100%" stopColor="#3F3F46" />
          </linearGradient>
          <linearGradient id={gCore} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FCA5A5" />
            <stop offset="35%" stopColor="#EF4444" />
            <stop offset="70%" stopColor="#DC2626" />
            <stop offset="100%" stopColor="#F87171" />
          </linearGradient>
        </defs>

        {/* Layer 1: Heavy reactor outer casing */}
        <polygon
          points="10,2 110,2 118,10 118,150 110,158 10,158 2,150 2,10"
          stroke={`url(#${gArmor})`}
          strokeWidth={isCompact ? 4.8 : 4.4}
        />
        {/* Layer 2: Recessed dark crimson plasma conduit */}
        <polygon
          points="11,4.8 109,4.8 115.2,11 115.2,149 109,155.2 11,155.2 4.8,149 4.8,11"
          stroke="#7F1D1D"
          strokeWidth="2.2"
        />
        {/* Layer 3: Pulsing crimson energy core */}
        <polygon
          points="11,4.8 109,4.8 115.2,11 115.2,149 109,155.2 11,155.2 4.8,149 4.8,11"
          stroke={`url(#${gCore})`}
          strokeWidth="1.5"
          className="arise-frame-pulse"
        />
        {/* Layer 4: Inner gunmetal aperture ring */}
        <rect x="8" y="8" width="104" height="144" rx="1.8" stroke="#18181B" strokeWidth="1.8" />
        <rect x="8.8" y="8.8" width="102.4" height="142.4" rx="1.5" stroke="#EF4444" strokeOpacity="0.6" strokeWidth="0.7" />
        {/* Layer 5: Reactor containment clamps & glowing thermal vents */}
        {!isCompact && (
          <>
            <rect x="44" y="0.5" width="32" height="4.8" rx="1" fill="#18181B" stroke="#52525B" strokeWidth="0.8" />
            <rect x="51" y="2.1" width="18" height="1.7" fill="#EF4444" className="arise-frame-pulse" />
            <rect x="44" y="154.7" width="32" height="4.8" rx="1" fill="#18181B" stroke="#52525B" strokeWidth="0.8" />
            <rect x="51" y="156.3" width="18" height="1.7" fill="#EF4444" className="arise-frame-pulse" />
            <rect x="0.5" y="62" width="4.8" height="36" rx="1" fill="#18181B" stroke="#52525B" strokeWidth="0.8" />
            <rect x="2.1" y="70" width="1.7" height="20" fill="#EF4444" className="arise-frame-pulse" />
            <rect x="114.7" y="62" width="4.8" height="36" rx="1" fill="#18181B" stroke="#52525B" strokeWidth="0.8" />
            <rect x="116.3" y="70" width="1.7" height="20" fill="#EF4444" className="arise-frame-pulse" />
          </>
        )}
      </svg>,
      'arise-frame-tier-legendary'
    );
  }

  // =========================================================================
  // 6. VOID SOVEREIGN (LEGENDARY — Deep violet-black + orbiting light + star dust)
  // =========================================================================
  if (frameId === 'frame_void_sovereign') {
    const gVoid = `${uid}-vs-void`;
    const gRim = `${uid}-vs-rim`;
    const gOrb = `${uid}-vs-orb`;
    return wrap(
      <svg viewBox="0 0 120 160" className="w-full h-full overflow-visible" fill="none">
        <defs>
          <linearGradient id={gVoid} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1E1035" />
            <stop offset="35%" stopColor="#090712" />
            <stop offset="68%" stopColor="#3B0764" />
            <stop offset="100%" stopColor="#170B2B" />
          </linearGradient>
          <linearGradient id={gRim} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#7C3AED" />
            <stop offset="45%" stopColor="#C4B5FD" />
            <stop offset="75%" stopColor="#6D28D9" />
            <stop offset="100%" stopColor="#DDD6FE" />
          </linearGradient>
          <radialGradient id={gOrb} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="45%" stopColor="#C4B5FD" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#7C3AED" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Layer 1: Deep violet-black void casing */}
        <rect x="2.5" y="2.5" width="115" height="155" rx="4.5" stroke={`url(#${gVoid})`} strokeWidth={isCompact ? 4.4 : 4.2} />
        {/* Layer 2: Luminous amethyst hairline */}
        <rect x="4.8" y="4.8" width="110.4" height="150.4" rx="3.5" stroke={`url(#${gRim})`} strokeWidth="1.05" strokeOpacity="0.88" />
        {/* Layer 3: Inner event-horizon shadow bevel */}
        <rect x="7.8" y="7.8" width="104.4" height="144.4" rx="2.2" stroke="#07050F" strokeWidth="2.2" />
        <rect x="8.6" y="8.6" width="102.8" height="142.8" rx="1.8" stroke="#A78BFA" strokeOpacity="0.48" strokeWidth="0.7" />
        {/* Layer 4: Embedded star-dust constellation motes */}
        {!isCompact && (
          <>
            <circle cx="14" cy="4.2" r="1.1" fill="#F5F3FF" />
            <circle cx="96" cy="5" r="0.85" fill="#C4B5FD" />
            <circle cx="115.5" cy="44" r="1.05" fill="#DDD6FE" />
            <circle cx="115.5" cy="118" r="0.85" fill="#F5F3FF" />
            <circle cx="28" cy="155.5" r="1.05" fill="#C4B5FD" />
            <circle cx="4.5" cy="94" r="0.95" fill="#EDE9FE" />
          </>
        )}
        {/* Layer 5: Slow orbiting astral ellipse & starlight satellite */}
        <g className="arise-frame-orbit" style={{ transformOrigin: '60px 80px' }}>
          <ellipse
            cx="60"
            cy="80"
            rx="61"
            ry="79"
            stroke={`url(#${gRim})`}
            strokeWidth="0.95"
            strokeDasharray="28 74 14 78"
            strokeOpacity="0.78"
          />
          <circle cx="60" cy="1" r={showDetail ? 4.4 : 3.2} fill={`url(#${gOrb})`} />
          <circle cx="60" cy="159" r={showDetail ? 2.6 : 2} fill="#A78BFA" fillOpacity="0.78" />
        </g>
      </svg>,
      'arise-frame-tier-legendary'
    );
  }

  // =========================================================================
  // 7. AURUM DOMINION (LEGENDARY — Brushed gold + engraved lines + slow sweep)
  // =========================================================================
  if (frameId === 'frame_aurum_dominion') {
    const gGold = `${uid}-ad-gold`;
    const gGoldInner = `${uid}-ad-inner`;
    const gSweep = `${uid}-ad-sweep`;
    const maskId = `${uid}-ad-mask`;
    return wrap(
      <svg viewBox="0 0 120 160" className="w-full h-full overflow-visible" fill="none">
        <defs>
          <linearGradient id={gGold} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="22%" stopColor="#D97706" />
            <stop offset="48%" stopColor="#FDE047" />
            <stop offset="74%" stopColor="#92400E" />
            <stop offset="100%" stopColor="#FBBF24" />
          </linearGradient>
          <linearGradient id={gGoldInner} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FEF9C3" stopOpacity="0.92" />
            <stop offset="50%" stopColor="#78350F" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#FDE047" stopOpacity="0.92" />
          </linearGradient>
          <linearGradient id={gSweep} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FEF9C3" stopOpacity="0" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#FDE047" stopOpacity="0" />
          </linearGradient>
          <mask id={maskId}>
            <rect x="1.5" y="1.5" width="117" height="157" rx="3" fill="white" />
            <rect x="10" y="10" width="100" height="140" rx="1.5" fill="black" />
          </mask>
        </defs>

        {/* Layer 1: Brushed sovereign gold alloy bezel */}
        <rect x="2.5" y="2.5" width="115" height="155" rx="2.8" stroke={`url(#${gGold})`} strokeWidth={isCompact ? 4.4 : 4.2} />
        {/* Layer 2: Engraved geometric inner groove */}
        <rect x="6" y="6" width="108" height="148" rx="1.8" stroke="#451A03" strokeWidth="1.2" />
        <rect x="8" y="8" width="104" height="144" rx="1.5" stroke={`url(#${gGoldInner})`} strokeWidth="1.05" />
        {/* Layer 3: Fine engraved step lines */}
        {!isCompact && (
          <path
            d="M20,3 H100 M20,157 H100 M3,24 V136 M117,24 V136 M28,4.8 H92 M28,155.2 H92"
            stroke="#78350F"
            strokeOpacity="0.65"
            strokeWidth="0.7"
          />
        )}
        {/* Layer 4: Slow brushed-gold light sweep */}
        <g mask={`url(#${maskId})`}>
          <rect x="-44" y="-30" width="44" height="220" fill={`url(#${gSweep})`} className="arise-frame-sweep" />
        </g>
        {/* Layer 5: Corner sovereign rivets & top diamond crest */}
        <polygon points="10,0.5 18,0.5 10,8.5 2,8.5" fill="#FBBF24" stroke="#451A03" strokeWidth="0.6" />
        <polygon points="110,0.5 102,0.5 110,8.5 118,8.5" fill="#FBBF24" stroke="#451A03" strokeWidth="0.6" />
        <polygon points="10,159.5 18,159.5 10,151.5 2,151.5" fill="#D97706" stroke="#451A03" strokeWidth="0.6" />
        <polygon points="110,159.5 102,159.5 110,151.5 118,151.5" fill="#D97706" stroke="#451A03" strokeWidth="0.6" />
        {!isCompact && (
          <polygon points="60,-1.5 66,4.5 60,8.5 54,4.5" fill="#FEF08A" stroke="#78350F" strokeWidth="0.75" />
        )}
      </svg>,
      'arise-frame-tier-legendary'
    );
  }

  // =========================================================================
  // 8. ECLIPSE WARDEN (MYTHIC — Circular halo + corona glow + layered motion)
  // =========================================================================
  if (frameId === 'frame_eclipse_warden') {
    const gCorona = `${uid}-ew-corona`;
    const gHalo = `${uid}-ew-halo`;
    const gGlow = `${uid}-ew-glow`;
    return wrap(
      <svg viewBox="0 0 120 160" className="w-full h-full overflow-visible" fill="none">
        <defs>
          <linearGradient id={gCorona} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FEF3C7" />
            <stop offset="28%" stopColor="#F59E0B" />
            <stop offset="64%" stopColor="#DC2626" />
            <stop offset="100%" stopColor="#FDE68A" />
          </linearGradient>
          <linearGradient id={gHalo} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.95" />
            <stop offset="45%" stopColor="#DC2626" stopOpacity="0.22" />
            <stop offset="80%" stopColor="#FEF08A" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#EA580C" stopOpacity="0.4" />
          </linearGradient>
          <radialGradient id={gGlow} cx="50%" cy="50%" r="50%">
            <stop offset="72%" stopColor="#DC2626" stopOpacity="0" />
            <stop offset="88%" stopColor="#F59E0B" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Layer 1: Atmospheric solar-eclipse corona glow */}
        <ellipse cx="60" cy="80" rx="66" ry="86" fill={`url(#${gGlow})`} className="arise-frame-pulse" />
        {/* Layer 2: Obsidian eclipse housing bezel */}
        <rect x="3" y="3" width="114" height="154" rx="5" stroke="#18181B" strokeWidth={isCompact ? 3.8 : 3.4} />
        <rect x="5.5" y="5.5" width="109" height="149" rx="4" stroke={`url(#${gCorona})`} strokeWidth="1.25" />
        {/* Layer 3: Rotating circular eclipse halo framing the center portrait */}
        <g className="arise-frame-orbit" style={{ transformOrigin: '60px 80px' }}>
          <circle
            cx="60"
            cy="80"
            r="64"
            stroke={`url(#${gHalo})`}
            strokeWidth={isCompact ? 1.8 : 1.65}
            strokeDasharray="72 28 20 26"
          />
          <circle cx="60" cy="16" r={showDetail ? 2.8 : 2.1} fill="#FEF3C7" />
          <circle cx="60" cy="144" r={showDetail ? 2.2 : 1.7} fill="#F59E0B" />
        </g>
        {/* Layer 4: Counter-rotating inner coronal ring */}
        {!isCompact && (
          <g className="arise-frame-orbit-reverse" style={{ transformOrigin: '60px 80px' }}>
            <circle
              cx="60"
              cy="80"
              r="58"
              stroke="#FCA5A5"
              strokeOpacity="0.58"
              strokeWidth="0.9"
              strokeDasharray="18 46"
            />
            <polygon points="118.5,80 113.5,77.5 113.5,82.5" fill="#FDE68A" />
            <polygon points="1.5,80 6.5,77.5 6.5,82.5" fill="#FDE68A" />
          </g>
        )}
        {/* Layer 5: Floating coronal sparks */}
        {showDetail && (
          <g className="arise-frame-particle">
            <circle cx="12" cy="12" r="1.4" fill="#FEF3C7" />
            <circle cx="110" cy="20" r="1.2" fill="#F59E0B" />
            <circle cx="108" cy="146" r="1.4" fill="#FCA5A5" />
            <circle cx="10" cy="140" r="1.15" fill="#FDE68A" />
          </g>
        )}
      </svg>,
      'arise-frame-tier-mythic'
    );
  }

  // =========================================================================
  // 9. ETERNAL SOVEREIGN (MYTHIC — Layered rings, rotating inner halo, particle aura)
  // =========================================================================
  const gMain = `${uid}-es-main`;
  const gRing = `${uid}-es-ring`;
  const gAura = `${uid}-es-aura`;
  const gSweep = `${uid}-es-sweep`;
  const maskId = `${uid}-es-mask`;
  return wrap(
    <svg viewBox="0 0 120 160" className="w-full h-full overflow-visible" fill="none">
      <defs>
        <linearGradient id={gMain} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="22%" stopColor="#DC2626" />
          <stop offset="50%" stopColor="#18181B" />
          <stop offset="76%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#FAFAFA" />
        </linearGradient>
        <linearGradient id={gRing} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="45%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#FEF9C3" />
        </linearGradient>
        <radialGradient id={gAura} cx="50%" cy="50%" r="50%">
          <stop offset="68%" stopColor="#DC2626" stopOpacity="0" />
          <stop offset="86%" stopColor="#F59E0B" stopOpacity="0.3" />
          <stop offset="96%" stopColor="#DC2626" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#DC2626" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={gSweep} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="50%" stopColor="#FEF9C3" stopOpacity="0.94" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <mask id={maskId}>
          <polygon points="10,1.5 110,1.5 118.5,10 118.5,150 110,158.5 10,158.5 1.5,150 1.5,10" fill="white" />
          <rect x="10" y="10" width="100" height="140" rx="1.8" fill="black" />
        </mask>
      </defs>

      {/* Layer 1: Sovereign mythic outer aura */}
      <ellipse cx="60" cy="80" rx="68" ry="88" fill={`url(#${gAura})`} className="arise-frame-pulse" />

      {/* Layer 2: Multi-tier obsidian-gold-crimson architectural bezel */}
      <polygon
        points="10,2 110,2 118,10 118,150 110,158 10,158 2,150 2,10"
        stroke={`url(#${gMain})`}
        strokeWidth={isCompact ? 4.6 : 4.2}
      />
      <rect x="7.4" y="7.4" width="105.2" height="145.2" rx="2.2" stroke="#09090B" strokeWidth="2.3" />
      <rect x="8.4" y="8.4" width="103.2" height="143.2" rx="1.8" stroke={`url(#${gRing})`} strokeWidth="1.05" />

      {/* Layer 3: Diagonal sovereign sheen sweep */}
      <g mask={`url(#${maskId})`}>
        <rect x="-44" y="-30" width="44" height="220" fill={`url(#${gSweep})`} className="arise-frame-sweep" />
      </g>

      {/* Layer 4: Dual counter-rotating celestial sovereign halos */}
      <g className="arise-frame-orbit" style={{ transformOrigin: '60px 80px' }}>
        <circle
          cx="60"
          cy="80"
          r="66"
          stroke={`url(#${gRing})`}
          strokeWidth={isCompact ? 1.35 : 1.2}
          strokeDasharray="40 24 10 24"
          strokeOpacity="0.92"
        />
        <polygon points="60,11 62.8,15.5 60,18 57.2,15.5" fill="#FEF08A" />
        <polygon points="60,149 62.8,144.5 60,142 57.2,144.5" fill="#EF4444" />
      </g>
      {!isCompact && (
        <g className="arise-frame-orbit-reverse" style={{ transformOrigin: '60px 80px' }}>
          <circle
            cx="60"
            cy="80"
            r="60"
            stroke="#FAFAFA"
            strokeOpacity="0.48"
            strokeWidth="0.8"
            strokeDasharray="12 28"
          />
        </g>
      )}

      {/* Layer 5: Architectural corner crown spires + particle aura */}
      <path d="M0.5,21 L0.5,0.5 L21,0.5 L15,6 L6,6 L6,15 Z" fill="#18181B" stroke="#FDE047" strokeWidth="1" />
      <path d="M99,0.5 L119.5,0.5 L119.5,21 L114,15 L114,6 L105,6 Z" fill="#18181B" stroke="#FDE047" strokeWidth="1" />
      <path d="M0.5,139 L0.5,159.5 L21,159.5 L15,154 L6,154 L6,145 Z" fill="#18181B" stroke="#DC2626" strokeWidth="1" />
      <path d="M99,159.5 L119.5,159.5 L119.5,139 L114,145 L114,154 L105,154 Z" fill="#18181B" stroke="#DC2626" strokeWidth="1" />
      {!isCompact && (
        <>
          <polygon points="60,-4 66.5,3.5 60,8.5 53.5,3.5" fill="#DC2626" stroke="#FEF08A" strokeWidth="0.95" />
          <polygon points="60,164 65,157 60,153 55,157" fill="#F59E0B" stroke="#FEF08A" strokeWidth="0.75" />
        </>
      )}
      {showDetail && (
        <g className="arise-frame-particle">
          <circle cx="8" cy="40" r="1.35" fill="#FEF08A" />
          <circle cx="112" cy="36" r="1.25" fill="#FCA5A5" />
          <circle cx="113" cy="122" r="1.4" fill="#FEF08A" />
          <circle cx="7" cy="118" r="1.2" fill="#F59E0B" />
          <circle cx="30" cy="-1.5" r="1.1" fill="#FAFAFA" />
          <circle cx="90" cy="161.5" r="1.1" fill="#FDE047" />
        </g>
      )}
    </svg>,
    'arise-frame-tier-mythic'
  );
};

export default PremiumFrameSvg;
