import React, { Suspense, lazy } from 'react';
import { getFrameById } from '../data/profileFramesData';
import { FrameErrorBoundary } from './frames/FrameErrorBoundary';

const LazyPremiumFrameSvg = lazy(() => import('./frames/PremiumFrameSvg'));

export type IdentityFrameSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export interface IdentityFrameProps {
  frameId?: string | null;
  size?: IdentityFrameSize;
  isInteractive?: boolean;
  isScanning?: boolean;
  forceStatic?: boolean;
  showcase?: boolean;
  onClick?: () => void;
  className?: string;
  children: React.ReactNode;
}

/**
 * Standardized 3:4 portrait container dimensions so every Identity Frame
 * scales cleanly without ever distorting or cropping the user's avatar.
 */
const SIZE_CLASSES: Record<IdentityFrameSize, string> = {
  xs: 'w-9 h-12',         // 36x48px — Guild rosters, mission logs, compact headers
  sm: 'w-12 h-16',        // 48x64px — Sidebar profile, mobile drawer
  md: 'w-20 h-[106px]',   // 80x106px — Identity Frames cards, compact cards
  lg: 'w-28 h-[149px]',   // 112x149px — Dashboard hero, settings, confirm modals
  xl: 'w-36 h-48',        // 144x192px — Identity Frame preview showcase
  '2xl': 'w-44 h-[234px]' // 176x234px — Full operative dossier & large modal preview
};

/**
 * Padding thickness separating the architectural frame bezel from the avatar viewport
 * so the frame wraps around the user's real photo instead of covering it.
 */
const BEZEL_PADDING: Record<IdentityFrameSize, string> = {
  xs: 'p-[2px]',
  sm: 'p-[3px]',
  md: 'p-[4px]',
  lg: 'p-[5px]',
  xl: 'p-[6px]',
  '2xl': 'p-[7px]'
};

interface FrameVisualSpec {
  outerClass: string;
  innerBorderClass: string;
  glowStyle?: React.CSSProperties;
  accentColor: string;
  secondaryColor: string;
  badgeText?: string;
}

function getFrameVisualSpec(frameId: string): FrameVisualSpec {
  switch (frameId) {
    case 'frame_bronze':
      return {
        outerClass: 'bg-[#17120E] border-[2px] border-[#B47B4C]',
        innerBorderClass: 'border border-[#6B4423]',
        glowStyle: { boxShadow: '0 0 0 1px rgba(180,123,76,0.28), inset 0 0 10px rgba(180,123,76,0.18)' },
        accentColor: '#D69E6B',
        secondaryColor: '#7C4D2B'
      };
    case 'frame_emerald':
      return {
        outerClass: 'bg-[#0B1412] border-[2px] border-[#10B981]',
        innerBorderClass: 'border border-[#065F46]',
        glowStyle: { boxShadow: '0 0 12px rgba(16,185,129,0.24), inset 0 0 8px rgba(16,185,129,0.16)' },
        accentColor: '#34D399',
        secondaryColor: '#047857'
      };
    case 'frame_cyber_blue':
      return {
        outerClass: 'bg-[#091219] border-[2px] border-[#38BDF8]',
        innerBorderClass: 'border border-[#0369A1]',
        glowStyle: { boxShadow: '0 0 14px rgba(56,189,248,0.28), inset 0 0 10px rgba(56,189,248,0.18)' },
        accentColor: '#7DD3FC',
        secondaryColor: '#0284C7'
      };
    case 'frame_crimson_knight':
      return {
        outerClass: 'bg-[#16090B] border-[2px] border-[#DC2626]',
        innerBorderClass: 'border border-[#7F1D1D]',
        glowStyle: { boxShadow: '0 0 16px rgba(220,38,38,0.34), inset 0 0 12px rgba(220,38,38,0.22)' },
        accentColor: '#EF4444',
        secondaryColor: '#991B1B'
      };
    case 'frame_commander':
      return {
        outerClass: 'bg-[#17130A] border-[2px] border-[#F59E0B]',
        innerBorderClass: 'border border-[#92400E]',
        glowStyle: { boxShadow: '0 0 16px rgba(245,158,11,0.32), inset 0 0 12px rgba(245,158,11,0.2)' },
        accentColor: '#FBBF24',
        secondaryColor: '#B45309'
      };
    case 'frame_legendary':
      return {
        outerClass: 'bg-[#110D17] border-[2px] border-[#E4E4E7]',
        innerBorderClass: 'border border-[#A855F7]',
        glowStyle: { boxShadow: '0 0 18px rgba(168,85,247,0.36), 0 0 4px rgba(250,250,250,0.25)' },
        accentColor: '#FAFAFA',
        secondaryColor: '#A855F7'
      };
    case 'frame_founder':
      return {
        outerClass: 'bg-[#120A0C] border-[2px] border-[#DC2626]',
        innerBorderClass: 'border border-[#FAFAFA]/70',
        glowStyle: { boxShadow: '0 0 18px rgba(220,38,38,0.4), inset 0 0 12px rgba(250,250,250,0.14)' },
        accentColor: '#FAFAFA',
        secondaryColor: '#DC2626',
        badgeText: '001'
      };
    case 'frame_origin':
      return {
        outerClass: 'bg-[#09090B] border-[2px] border-[#FAFAFA]',
        innerBorderClass: 'border border-[#DC2626]',
        glowStyle: { boxShadow: '0 0 20px rgba(220,38,38,0.42), 0 0 6px rgba(250,250,250,0.35)' },
        accentColor: '#DC2626',
        secondaryColor: '#FAFAFA'
      };
    case 'frame_eternal':
      return {
        outerClass: 'bg-[#151209] border-[2px] border-[#FDE68A]',
        innerBorderClass: 'border border-[#D97706]',
        glowStyle: { boxShadow: '0 0 18px rgba(251,191,36,0.38), inset 0 0 12px rgba(253,230,138,0.22)' },
        accentColor: '#FEF3C7',
        secondaryColor: '#D97706'
      };

    // --- NEW ULTRA-PREMIUM COLLECTIBLE SERIES ---
    case 'frame_frostbound_regent':
      return {
        outerClass: 'bg-[#0B1622] border border-[#38BDF8]/80',
        innerBorderClass: 'border border-[#0C4A6E]',
        glowStyle: { boxShadow: '0 0 16px rgba(56,189,248,0.28), inset 0 0 10px rgba(186,230,253,0.16)' },
        accentColor: '#7DD3FC',
        secondaryColor: '#0284C7'
      };
    case 'frame_circuit_ascendant':
      return {
        outerClass: 'bg-[#07151C] border border-[#22D3EE]/80',
        innerBorderClass: 'border border-[#155E75]',
        glowStyle: { boxShadow: '0 0 18px rgba(34,211,238,0.3), inset 0 0 12px rgba(6,182,212,0.18)' },
        accentColor: '#67E8F9',
        secondaryColor: '#0E7490'
      };
    case 'frame_phantom_ronin':
      return {
        outerClass: 'bg-[#111115] border border-[#71717A]',
        innerBorderClass: 'border border-[#27272A]',
        glowStyle: { boxShadow: '0 0 18px rgba(220,38,38,0.24), 0 0 6px rgba(244,244,245,0.18)' },
        accentColor: '#F4F4F5',
        secondaryColor: '#DC2626'
      };
    case 'frame_obsidian_monarch':
      return {
        outerClass: 'bg-[#08080A] border border-[#3F3F46]',
        innerBorderClass: 'border border-[#991B1B]',
        glowStyle: { boxShadow: '0 0 22px rgba(220,38,38,0.42), 0 0 4px rgba(255,255,255,0.2)' },
        accentColor: '#EF4444',
        secondaryColor: '#27272A'
      };
    case 'frame_crimson_reactor':
      return {
        outerClass: 'bg-[#130709] border border-[#DC2626]',
        innerBorderClass: 'border border-[#7F1D1D]',
        glowStyle: { boxShadow: '0 0 24px rgba(239,68,68,0.46), inset 0 0 14px rgba(220,38,38,0.28)' },
        accentColor: '#EF4444',
        secondaryColor: '#7F1D1D'
      };
    case 'frame_void_sovereign':
      return {
        outerClass: 'bg-[#0C0716] border border-[#7C3AED]',
        innerBorderClass: 'border border-[#4C1D95]',
        glowStyle: { boxShadow: '0 0 24px rgba(139,92,246,0.44), inset 0 0 14px rgba(167,139,250,0.2)' },
        accentColor: '#C4B5FD',
        secondaryColor: '#6D28D9'
      };
    case 'frame_aurum_dominion':
      return {
        outerClass: 'bg-[#161006] border border-[#F59E0B]',
        innerBorderClass: 'border border-[#78350F]',
        glowStyle: { boxShadow: '0 0 22px rgba(245,158,11,0.42), inset 0 0 12px rgba(253,224,71,0.2)' },
        accentColor: '#FDE047',
        secondaryColor: '#B45309'
      };
    case 'frame_eclipse_warden':
      return {
        outerClass: 'bg-[#120A07] border border-[#F59E0B]',
        innerBorderClass: 'border border-[#9A3412]',
        glowStyle: { boxShadow: '0 0 26px rgba(245,158,11,0.46), 0 0 10px rgba(220,38,38,0.34)' },
        accentColor: '#FDE68A',
        secondaryColor: '#DC2626'
      };
    case 'frame_eternal_sovereign':
      return {
        outerClass: 'bg-[#110B09] border border-[#FDE047]',
        innerBorderClass: 'border border-[#DC2626]',
        glowStyle: { boxShadow: '0 0 28px rgba(245,158,11,0.48), 0 0 12px rgba(220,38,38,0.4)' },
        accentColor: '#FEF08A',
        secondaryColor: '#DC2626'
      };

    case 'frame_default':
    default:
      return {
        outerClass: 'bg-[#0E0E13] border border-[#32323E]',
        innerBorderClass: 'border border-[#1E1E26]',
        accentColor: '#52525B',
        secondaryColor: '#27272F'
      };
  }
}

/**
 * Lightweight vector fallback used while the lazy PremiumFrameSvg chunk loads
 * or during synchronous SSR rendering.
 */
const PremiumFrameFallbackSvg: React.FC<{
  frameId: string;
  accentColor: string;
  secondaryColor: string;
}> = ({ frameId, accentColor, secondaryColor }) => (
  <svg
    viewBox="0 0 120 160"
    preserveAspectRatio="none"
    aria-hidden="true"
    data-premium-fallback={frameId}
    className="absolute inset-0 w-full h-full pointer-events-none z-20"
  >
    <rect x="2" y="2" width="116" height="156" fill="none" stroke={accentColor} strokeWidth="2.4" />
    <path d="M1 18 V1 H18 M102 1 H119 V18 M1 142 V159 H18 M102 159 H119 V142" fill="none" stroke={secondaryColor} strokeWidth="3" />
  </svg>
);

/**
 * Distinct vector frame ornamentation for the original 10 ARISE frames
 * rendered purely around the outer perimeter (never obstructing the avatar).
 */
const FrameSvgOverlay: React.FC<{
  frameId: string;
  accentColor: string;
  secondaryColor: string;
  compact: boolean;
}> = ({ frameId, accentColor, secondaryColor, compact }) => {
  const sw = compact ? 3.5 : 2.2;

  switch (frameId) {
    case 'frame_default':
      return (
        <svg
          viewBox="0 0 120 160"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none z-20"
        >
          <path d="M2 14 V2 H14" fill="none" stroke={accentColor} strokeWidth={sw} />
          <path d="M106 2 H118 V14" fill="none" stroke={accentColor} strokeWidth={sw} />
          <path d="M2 146 V158 H14" fill="none" stroke={accentColor} strokeWidth={sw} />
          <path d="M106 158 H118 V146" fill="none" stroke={accentColor} strokeWidth={sw} />
        </svg>
      );

    case 'frame_bronze':
      return (
        <svg
          viewBox="0 0 120 160"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none z-20"
        >
          <path d="M1 22 V1 H22" fill="none" stroke={accentColor} strokeWidth={sw + 1.2} />
          <path d="M98 1 H119 V22" fill="none" stroke={accentColor} strokeWidth={sw + 1.2} />
          <path d="M1 138 V159 H22" fill="none" stroke={accentColor} strokeWidth={sw + 1.2} />
          <path d="M98 159 H119 V138" fill="none" stroke={accentColor} strokeWidth={sw + 1.2} />
          <rect x="42" y="1" width="36" height="4" fill={accentColor} />
          <rect x="46" y="155" width="28" height="4" fill={secondaryColor} />
          {!compact && (
            <>
              <circle cx="8" cy="8" r="2" fill={accentColor} />
              <circle cx="112" cy="8" r="2" fill={accentColor} />
              <circle cx="8" cy="152" r="2" fill={accentColor} />
              <circle cx="112" cy="152" r="2" fill={accentColor} />
            </>
          )}
        </svg>
      );

    case 'frame_emerald':
      return (
        <svg
          viewBox="0 0 120 160"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none z-20"
        >
          <polygon points="0,0 20,0 0,20" fill={secondaryColor} fillOpacity="0.9" />
          <polygon points="120,0 100,0 120,20" fill={secondaryColor} fillOpacity="0.9" />
          <polygon points="0,160 20,160 0,140" fill={secondaryColor} fillOpacity="0.9" />
          <polygon points="120,160 100,160 120,140" fill={secondaryColor} fillOpacity="0.9" />
          <path d="M2 24 V2 H24 M96 2 H118 V24 M2 136 V158 H24 M96 158 H118 V136" fill="none" stroke={accentColor} strokeWidth={sw + 0.6} />
          <line x1="1" y1="68" x2="1" y2="92" stroke={accentColor} strokeWidth={sw + 1.4} />
          <line x1="119" y1="68" x2="119" y2="92" stroke={accentColor} strokeWidth={sw + 1.4} />
        </svg>
      );

    case 'frame_cyber_blue':
      return (
        <svg
          viewBox="0 0 120 160"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none z-20"
        >
          <path d="M2 26 V2 H28" fill="none" stroke={accentColor} strokeWidth={sw + 1} />
          <path d="M92 2 H118 V26" fill="none" stroke={accentColor} strokeWidth={sw + 1} />
          <path d="M2 134 V158 H28" fill="none" stroke={accentColor} strokeWidth={sw + 1} />
          <path d="M92 158 H118 V134" fill="none" stroke={accentColor} strokeWidth={sw + 1} />
          <line x1="36" y1="2.5" x2="84" y2="2.5" stroke={secondaryColor} strokeWidth={sw + 0.8} />
          <line x1="50" y1="2.5" x2="70" y2="2.5" stroke={accentColor} strokeWidth={sw + 1.2} />
          <line x1="2" y1="52" x2="2" y2="66" stroke={accentColor} strokeWidth={sw + 0.6} />
          <line x1="2" y1="74" x2="2" y2="86" stroke={secondaryColor} strokeWidth={sw + 0.6} />
          <line x1="2" y1="94" x2="2" y2="108" stroke={accentColor} strokeWidth={sw + 0.6} />
          <line x1="118" y1="52" x2="118" y2="66" stroke={accentColor} strokeWidth={sw + 0.6} />
          <line x1="118" y1="74" x2="118" y2="86" stroke={secondaryColor} strokeWidth={sw + 0.6} />
          <line x1="118" y1="94" x2="118" y2="108" stroke={accentColor} strokeWidth={sw + 0.6} />
        </svg>
      );

    case 'frame_crimson_knight':
      return (
        <svg
          viewBox="0 0 120 160"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none z-20"
        >
          <path d="M0 0 H26 L18 7 H7 V18 L0 26 Z" fill={accentColor} />
          <path d="M120 0 H94 L102 7 H113 V18 L120 26 Z" fill={accentColor} />
          <path d="M0 160 H26 L18 153 H7 V142 L0 134 Z" fill={accentColor} />
          <path d="M120 160 H94 L102 153 H113 V142 L120 134 Z" fill={accentColor} />
          <polygon points="48,0 72,0 60,8" fill={accentColor} />
          <polygon points="50,160 70,160 60,153" fill={secondaryColor} />
          <rect x="0" y="58" width="3.5" height="44" fill={accentColor} />
          <rect x="116.5" y="58" width="3.5" height="44" fill={accentColor} />
        </svg>
      );

    case 'frame_commander':
      return (
        <svg
          viewBox="0 0 120 160"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none z-20"
        >
          <rect x="3" y="3" width="114" height="154" fill="none" stroke={secondaryColor} strokeWidth={1.2} />
          <path d="M1 28 V1 H28 M92 1 H119 V28 M1 132 V159 H28 M92 159 H119 V132" fill="none" stroke={accentColor} strokeWidth={sw + 1.4} />
          <polygon points="40,0 80,0 72,7 48,7" fill={accentColor} />
          <polygon points="52,7 68,7 60,13" fill={secondaryColor} />
          <polygon points="36,160 84,160 78,154 42,154" fill={accentColor} />
        </svg>
      );

    case 'frame_legendary':
      return (
        <svg
          viewBox="0 0 120 160"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none z-20"
        >
          <path d="M0 30 V0 H30 L24 5 H5 V24 Z" fill={accentColor} />
          <path d="M120 30 V0 H90 L96 5 H115 V24 Z" fill={accentColor} />
          <path d="M0 130 V160 H30 L24 155 H5 V136 Z" fill={accentColor} />
          <path d="M120 130 V160 H90 L96 155 H115 V136 Z" fill={accentColor} />
          <line x1="2" y1="38" x2="2" y2="122" stroke={secondaryColor} strokeWidth={sw + 0.6} />
          <line x1="118" y1="38" x2="118" y2="122" stroke={secondaryColor} strokeWidth={sw + 0.6} />
          <polygon points="60,0 70,6 60,12 50,6" fill={accentColor} stroke={secondaryColor} strokeWidth="1.2" />
          <rect x="44" y="156" width="32" height="4" fill={secondaryColor} />
        </svg>
      );

    case 'frame_founder':
      return (
        <svg
          viewBox="0 0 120 160"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none z-20"
        >
          <path d="M1 26 V1 H26" fill="none" stroke={accentColor} strokeWidth={sw + 1.4} />
          <path d="M94 1 H119 V26" fill="none" stroke={accentColor} strokeWidth={sw + 1.4} />
          <path d="M1 134 V159 H26" fill="none" stroke={accentColor} strokeWidth={sw + 1.4} />
          <path d="M94 159 H119 V134" fill="none" stroke={accentColor} strokeWidth={sw + 1.4} />
          <rect x="0" y="34" width="4" height="92" fill={secondaryColor} />
          <rect x="116" y="34" width="4" height="92" fill={secondaryColor} />
          <polygon points="34,0 86,0 80,6 40,6" fill={secondaryColor} />
          <rect x="48" y="1" width="24" height="3" fill={accentColor} />
        </svg>
      );

    case 'frame_origin':
      return (
        <svg
          viewBox="0 0 120 160"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none z-20"
        >
          <path d="M0 0 H30 V5 H5 V30 H0 Z" fill={secondaryColor} />
          <path d="M120 0 H90 V5 H115 V30 H120 Z" fill={secondaryColor} />
          <path d="M0 160 H30 V155 H5 V130 H0 Z" fill={secondaryColor} />
          <path d="M120 160 H90 V155 H115 V130 H120 Z" fill={secondaryColor} />
          <path d="M7 18 V7 H18 M102 7 H113 V18 M7 142 V153 H18 M102 153 H113 V142" fill="none" stroke={accentColor} strokeWidth={sw} />
          <polygon points="44,0 76,0 68,7 52,7" fill={accentColor} />
          <polygon points="55,0 65,0 60,11" fill={secondaryColor} />
          <polygon points="44,160 76,160 68,153 52,153" fill={accentColor} />
          <rect x="0" y="72" width="5" height="16" fill={accentColor} />
          <rect x="115" y="72" width="5" height="16" fill={accentColor} />
        </svg>
      );

    case 'frame_eternal':
      return (
        <svg
          viewBox="0 0 120 160"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none z-20"
        >
          <polygon
            points="12,2 108,2 118,12 118,148 108,158 12,158 2,148 2,12"
            fill="none"
            stroke={accentColor}
            strokeWidth={sw + 0.6}
          />
          <polygon points="0,0 16,0 0,16" fill={secondaryColor} />
          <polygon points="120,0 104,0 120,16" fill={secondaryColor} />
          <polygon points="0,160 16,160 0,144" fill={secondaryColor} />
          <polygon points="120,160 104,160 120,144" fill={secondaryColor} />
          <polygon points="60,0 69,7 60,14 51,7" fill={accentColor} stroke={secondaryColor} strokeWidth="1.4" />
          <polygon points="60,148 67,154 60,160 53,154" fill={secondaryColor} />
        </svg>
      );

    default:
      return null;
  }
};

/**
 * Reusable ARISE Identity Frame wrapper.
 * Renders the exact visual cosmetic frame around any avatar without altering,
 * cropping, filtering, or recoloring the user's real portrait image.
 */
export const IdentityFrame: React.FC<IdentityFrameProps> = ({
  frameId,
  size = 'md',
  isInteractive = false,
  isScanning = false,
  forceStatic = false,
  showcase = false,
  onClick,
  className = '',
  children
}) => {
  const frame = getFrameById(frameId);
  const spec = getFrameVisualSpec(frame.id);
  const sizeClass = SIZE_CLASSES[size];
  const bezelPadding = BEZEL_PADDING[size];
  const isCompact = size === 'xs' || size === 'sm';
  const showSerialTag = Boolean(spec.badgeText) && !isCompact;
  const isPremium = Boolean(frame.premiumSvg);

  return (
    <div
      onClick={onClick}
      data-testid="identity-frame"
      data-frame-id={frame.id}
      data-frame-name={frame.name}
      data-frame-rarity={frame.rarity}
      data-frame-premium={isPremium ? 'true' : 'false'}
      style={spec.glowStyle}
      className={`relative shrink-0 rounded-[2px] ${
        isPremium ? 'overflow-visible' : 'overflow-hidden'
      } select-none transition-all duration-200 ${sizeClass} ${bezelPadding} ${spec.outerClass} ${
        isInteractive ? 'cursor-pointer hover:brightness-110 active:scale-[0.98]' : ''
      } ${className}`}
    >
      {/* Subtle animated perimeter pulse for legacy Epic/Legendary/Mythic frames */}
      {frame.animated && !isPremium && !forceStatic && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none z-10 animate-pulse opacity-30"
          style={{
            boxShadow: `inset 0 0 14px ${frame.glowColor}`
          }}
        />
      )}

      {/* Inner avatar viewport — preserves user's exact portrait without obstruction or filtering */}
      <div
        className={`relative w-full h-full rounded-[1px] overflow-hidden bg-[#0A0A0D] ${spec.innerBorderClass}`}
        style={{
          boxShadow: isPremium ? 'inset 0 0 10px rgba(0, 0, 0, 0.65)' : undefined
        }}
      >
        {children}

        {/* Subtle inset bezel depth shadow around edges only (does not recolor avatar) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 8px rgba(0,0,0,0.42)'
          }}
        />

        {/* Optional scanner beam */}
        {isScanning && (
          <div className="absolute inset-0 z-30 pointer-events-none overflow-hidden">
            <div className="w-full h-[2px] bg-[#DC2626] animate-pulse" />
          </div>
        )}
      </div>

      {/* Architectural SVG frame overlay (lazy-loaded with error boundary for premium series) */}
      {isPremium ? (
        <FrameErrorBoundary frameId={frame.id} fallbackColor={frame.glowColor}>
          <Suspense
            fallback={
              <PremiumFrameFallbackSvg
                frameId={frame.id}
                accentColor={spec.accentColor}
                secondaryColor={spec.secondaryColor}
              />
            }
          >
            <LazyPremiumFrameSvg
              frameId={frame.id}
              size={size}
              forceStatic={forceStatic}
              showcase={showcase}
            />
          </Suspense>
        </FrameErrorBoundary>
      ) : (
        <FrameSvgOverlay
          frameId={frame.id}
          accentColor={spec.accentColor}
          secondaryColor={spec.secondaryColor}
          compact={isCompact}
        />
      )}

      {/* Archival Cohort serial micro-tag on Founder Vanguard 001 (md+ sizes) */}
      {showSerialTag && (
        <div
          aria-hidden="true"
          className="absolute bottom-[2px] left-1/2 -translate-x-1/2 z-30 px-1.5 py-[1px] bg-[#0B0B0E]/95 border border-[#DC2626] text-[8px] font-mono font-bold tracking-[0.14em] text-[#FAFAFA] leading-none pointer-events-none"
        >
          {spec.badgeText}
        </div>
      )}
    </div>
  );
};
