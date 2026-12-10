import React, { useId } from 'react';
import {
  GuildEmblem,
  GuildEmblemConfig,
  GuildEmblemPattern,
  GuildEmblemShape
} from '../../types/guild';
import {
  GUILD_EMBLEM_ICONS,
  GUILD_EMBLEM_PALETTES,
  GUILD_EMBLEM_PATTERNS,
  GUILD_EMBLEM_SHAPES,
  GuildTierProgress
} from '../../data/guildSystemData';

interface GuildEmblemSvgProps {
  config: GuildEmblemConfig;
  tier?: number;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
}

const SIZE_PX: Record<NonNullable<GuildEmblemSvgProps['size']>, string> = {
  sm: 'w-8 h-8',
  md: 'w-11 h-11',
  lg: 'w-16 h-16',
  xl: 'w-20 h-20',
  '2xl': 'w-28 h-28'
};

function getShapePath(shape: GuildEmblemShape): string {
  switch (shape) {
    case 'hexagon':
      return 'M50 6 L88 28 L88 72 L50 94 L12 72 L12 28 Z';
    case 'diamond':
      return 'M50 5 L92 50 L50 95 L8 50 Z';
    case 'crest':
      return 'M14 14 L50 6 L86 14 L84 60 C84 77 68 88 50 95 C32 88 16 77 16 60 Z';
    case 'octagon':
      return 'M30 8 L70 8 L92 30 L92 70 L70 92 L30 92 L8 70 L8 30 Z';
    case 'shield':
    default:
      return 'M16 12 L84 12 L84 54 C84 74 68 86 50 94 C32 86 16 74 16 54 Z';
  }
}

function getInnerShapePath(shape: GuildEmblemShape): string {
  switch (shape) {
    case 'hexagon':
      return 'M50 13 L82 31.5 L82 68.5 L50 87 L18 68.5 L18 31.5 Z';
    case 'diamond':
      return 'M50 13 L84 50 L50 87 L16 50 Z';
    case 'crest':
      return 'M20 19 L50 12.5 L80 19 L78.5 58 C78.5 72.5 65 82 50 88 C35 82 21.5 72.5 21.5 58 Z';
    case 'octagon':
      return 'M33 14 L67 14 L86 33 L86 67 L67 86 L33 86 L14 67 L14 33 Z';
    case 'shield':
    default:
      return 'M22 18 L78 18 L78 53 C78 69 65 80 50 87 C35 80 22 69 22 53 Z';
  }
}

function renderIconGeometry(icon: GuildEmblem, accent: string): React.ReactNode {
  switch (icon) {
    case 'crown':
      return (
        <g fill="none" stroke={accent} strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round">
          <path d="M29 63 L33 38 L43 49 L50 33 L57 49 L67 38 L71 63 Z" fill={accent} fillOpacity="0.16" />
          <line x1="29" y1="68" x2="71" y2="68" />
          <circle cx="50" cy="29" r="2.2" fill={accent} stroke="none" />
        </g>
      );
    case 'swords':
      return (
        <g fill="none" stroke={accent} strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M33 67 L66 34 M61 33 L67 33 L67 39" />
          <path d="M67 67 L34 34 M39 33 L33 33 L33 39" />
          <line x1="30" y1="60" x2="40" y2="70" />
          <line x1="70" y1="60" x2="60" y2="70" />
        </g>
      );
    case 'flame':
      return (
        <g fill="none" stroke={accent} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M50 27 C58 37 66 44 66 55 C66 64 59 71 50 71 C41 71 34 64 34 55 C34 48 38 43 42 38 C42 43 45 45 47 45 C46 39 47 32 50 27 Z"
            fill={accent}
            fillOpacity="0.18"
          />
          <path d="M50 51 C54 55 55 60 50 64 C45 60 46 55 50 51 Z" fill={accent} stroke="none" />
        </g>
      );
    case 'dragon':
      return (
        <g fill="none" stroke={accent} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M50 26 L68 48 L57 48 L64 68 L50 58 L36 68 L43 48 L32 48 Z" fill={accent} fillOpacity="0.16" />
          <circle cx="50" cy="46" r="3" fill={accent} stroke="none" />
        </g>
      );
    case 'eye':
      return (
        <g fill="none" stroke={accent} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M26 50 C33 38 42 34 50 34 C58 34 67 38 74 50 C67 62 58 66 50 66 C42 66 33 62 26 50 Z" fill={accent} fillOpacity="0.12" />
          <circle cx="50" cy="50" r="8.5" />
          <circle cx="50" cy="50" r="3.2" fill={accent} stroke="none" />
        </g>
      );
    case 'skull':
      return (
        <g fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M35 55 C33 41 40 31 50 31 C60 31 67 41 65 55 L60 60 L60 68 L40 68 L40 60 Z" fill={accent} fillOpacity="0.14" />
          <circle cx="43.5" cy="49" r="3" fill={accent} stroke="none" />
          <circle cx="56.5" cy="49" r="3" fill={accent} stroke="none" />
          <line x1="46" y1="62" x2="46" y2="68" />
          <line x1="50" y1="62" x2="50" y2="68" />
          <line x1="54" y1="62" x2="54" y2="68" />
        </g>
      );
    case 'phoenix':
      return (
        <g fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M50 30 L56 44 L73 36 L62 54 L70 64 L50 58 L30 64 L38 54 L27 36 L44 44 Z" fill={accent} fillOpacity="0.16" />
          <path d="M50 58 L50 71" />
        </g>
      );
    case 'lightning':
      return (
        <g fill="none" stroke={accent} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M54 27 L35 53 L49 53 L45 73 L66 46 L52 46 Z" fill={accent} fillOpacity="0.2" />
        </g>
      );
    case 'castle':
      return (
        <g fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M33 68 L33 37 L40 37 L40 43 L46 43 L46 37 L54 37 L54 43 L60 43 L60 37 L67 37 L67 68 Z" fill={accent} fillOpacity="0.14" />
          <path d="M46 68 L46 57 C46 54 54 54 54 57 L54 68" />
        </g>
      );
    case 'shield':
    default:
      return (
        <g fill="none" stroke={accent} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M34 34 L66 34 L66 51 C66 61 58 67 50 71 C42 67 34 61 34 51 Z" fill={accent} fillOpacity="0.16" />
          <line x1="50" y1="34" x2="50" y2="70" strokeOpacity="0.7" />
        </g>
      );
  }
}

export const GuildEmblemSvg: React.FC<GuildEmblemSvgProps> = ({
  config,
  tier = 1,
  size = 'md',
  className = ''
}) => {
  const uid = useId().replace(/:/g, '');
  const clipId = `ge-clip-${uid}`;
  const gradId = `ge-grad-${uid}`;
  const patId = `ge-pat-${uid}`;
  const outerPath = getShapePath(config.shape);
  const innerPath = getInnerShapePath(config.shape);
  const accent = config.accentColor || '#DC2626';
  const primary = config.primaryColor || '#121216';

  return (
    <div className={`inline-flex items-center justify-center shrink-0 ${SIZE_PX[size]} ${className}`}>
      <svg
        viewBox="0 0 100 100"
        className="w-full h-full overflow-visible"
        role="img"
        aria-label={`Guild emblem (${config.shape} ${config.icon})`}
      >
        <defs>
          <clipPath id={clipId}>
            <path d={outerPath} />
          </clipPath>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={primary} />
            <stop offset="100%" stopColor="#07070A" />
          </linearGradient>

          {config.pattern === 'grid' && (
            <pattern id={patId} width="10" height="10" patternUnits="userSpaceOnUse">
              <path d="M10 0 L0 0 0 10" fill="none" stroke={accent} strokeWidth="0.6" strokeOpacity="0.22" />
            </pattern>
          )}
          {config.pattern === 'diagonal' && (
            <pattern id={patId} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
              <line x1="0" y1="0" x2="0" y2="10" stroke={accent} strokeWidth="1.2" strokeOpacity="0.2" />
            </pattern>
          )}
          {config.pattern === 'chevron' && (
            <pattern id={patId} width="16" height="12" patternUnits="userSpaceOnUse">
              <path d="M0 9 L8 3 L16 9" fill="none" stroke={accent} strokeWidth="0.9" strokeOpacity="0.22" />
            </pattern>
          )}
          {config.pattern === 'circuit' && (
            <pattern id={patId} width="18" height="18" patternUnits="userSpaceOnUse">
              <path d="M0 9 H6 L9 6 H18 M9 18 V12" fill="none" stroke={accent} strokeWidth="0.8" strokeOpacity="0.24" />
              <circle cx="9" cy="6" r="1.2" fill={accent} fillOpacity="0.35" />
            </pattern>
          )}
        </defs>

        {/* Tier 4+ Prestige Outer Halo */}
        {tier >= 4 && (
          <circle
            cx="50"
            cy="50"
            r="47"
            fill="none"
            stroke={tier >= 5 ? '#D4A853' : accent}
            strokeWidth="0.9"
            strokeDasharray={tier >= 6 ? '6 3 2 3' : '4 4'}
            strokeOpacity="0.55"
          />
        )}

        {/* Base Shield/Polygon Fill */}
        <path d={outerPath} fill={`url(#${gradId})`} />

        {/* Pattern Layer */}
        <g clipPath={`url(#${clipId})`}>
          {config.pattern === 'radial' ? (
            <>
              <circle cx="50" cy="50" r="18" fill="none" stroke={accent} strokeWidth="0.8" strokeOpacity="0.24" />
              <circle cx="50" cy="50" r="32" fill="none" stroke={accent} strokeWidth="0.8" strokeOpacity="0.18" />
              <line x1="50" y1="6" x2="50" y2="94" stroke={accent} strokeWidth="0.6" strokeOpacity="0.14" />
              <line x1="6" y1="50" x2="94" y2="50" stroke={accent} strokeWidth="0.6" strokeOpacity="0.14" />
            </>
          ) : config.pattern !== 'none' ? (
            <rect x="0" y="0" width="100" height="100" fill={`url(#${patId})`} />
          ) : null}

          {/* Subtle top specular edge */}
          <path d="M8 8 L92 8 L92 34 C68 24 32 24 8 34 Z" fill="#FFFFFF" fillOpacity="0.04" />
        </g>

        {/* Inner Engraved Bezel */}
        <path
          d={innerPath}
          fill="none"
          stroke={tier >= 5 ? '#D4A853' : accent}
          strokeWidth={tier >= 2 ? '1.1' : '0.8'}
          strokeOpacity={tier >= 2 ? '0.65' : '0.32'}
        />

        {/* Primary Outer Rim */}
        <path
          d={outerPath}
          fill="none"
          stroke={accent}
          strokeWidth={tier >= 3 ? '2.4' : '1.9'}
        />

        {/* Tier 3+ Corner Rivets / Crown Accents */}
        {tier >= 3 && (
          <g fill={tier >= 5 ? '#D4A853' : accent}>
            <polygon points="50,1 53.5,5.5 50,9 46.5,5.5" />
            {tier >= 5 && (
              <>
                <circle cx="14" cy="18" r="1.8" />
                <circle cx="86" cy="18" r="1.8" />
              </>
            )}
          </g>
        )}

        {/* Central Emblem Glyph */}
        {renderIconGeometry(config.icon, accent)}
      </svg>
    </div>
  );
};

interface GuildTierBannerProps {
  tierInfo: GuildTierProgress;
  accentColor: string;
  children: React.ReactNode;
  className?: string;
}

export const GuildTierBanner: React.FC<GuildTierBannerProps> = ({
  tierInfo,
  accentColor,
  children,
  className = ''
}) => {
  const uid = useId().replace(/:/g, '');
  const gridId = `gb-grid-${uid}`;
  const isAnimatedTier = tierInfo.tier >= 2;
  const rimAccent = tierInfo.tier >= 5 ? '#D4A853' : accentColor || '#DC2626';

  return (
    <div
      className={`relative overflow-hidden rounded-[2px] bg-[#121216] border ${className}`}
      style={{ borderColor: tierInfo.tier >= 3 ? `${rimAccent}66` : '#24242C' }}
    >
      {/* Layered geometric SVG backdrop */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none select-none"
        preserveAspectRatio="none"
        viewBox="0 0 800 220"
        aria-hidden="true"
      >
        <defs>
          <pattern id={gridId} width="32" height="32" patternUnits="userSpaceOnUse">
            <path
              d="M32 0 L0 0 0 32"
              fill="none"
              stroke={rimAccent}
              strokeWidth="0.6"
              strokeOpacity="0.11"
            />
          </pattern>
          <linearGradient id={`gb-fade-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={rimAccent} stopOpacity="0.14" />
            <stop offset="45%" stopColor={rimAccent} stopOpacity="0.03" />
            <stop offset="100%" stopColor="#09090C" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="800" height="220" fill={`url(#${gridId})`} />
        <rect x="0" y="0" width="800" height="220" fill={`url(#gb-fade-${uid})`} />
        <path
          d="M520 0 L800 0 L800 220 L440 220 Z"
          fill={rimAccent}
          fillOpacity={tierInfo.tier >= 4 ? '0.07' : '0.03'}
        />
        <line x1="0" y1="1" x2="800" y2="1" stroke={rimAccent} strokeWidth="2" strokeOpacity="0.65" />
      </svg>

      {/* Subtle Tier 2+ CSS compositor shimmer */}
      {isAnimatedTier && (
        <div
          aria-hidden="true"
          className="arise-guild-banner-shimmer pointer-events-none absolute inset-y-0 w-1/3 opacity-20"
          style={{
            background: `linear-gradient(90deg, transparent, ${rimAccent}33, transparent)`
          }}
        />
      )}

      <div className="relative z-10">{children}</div>
    </div>
  );
};

interface GuildEmblemDesignerProps {
  value: GuildEmblemConfig;
  onChange: (next: GuildEmblemConfig) => void;
  tier?: number;
  compact?: boolean;
}

export const GuildEmblemDesigner: React.FC<GuildEmblemDesignerProps> = ({
  value,
  onChange,
  tier = 1,
  compact = false
}) => {
  return (
    <div className="space-y-4">
      {!compact && (
        <div className="p-4 rounded-[2px] bg-[#08080A] border border-[#24242C] flex flex-col sm:flex-row items-center gap-5">
          <div className="p-3 rounded-[2px] bg-[#121216] border border-[#24242C]">
            <GuildEmblemSvg config={value} tier={tier} size="2xl" />
          </div>
          <div className="space-y-1 text-center sm:text-left">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#DC2626] font-bold">
              Live Vector Insignia
            </div>
            <p className="text-xs text-[#A1A1AA] leading-relaxed max-w-sm">
              Your guild emblem renders at crisp vector resolution across rosters, discovery cards, and tiered guild banners.
            </p>
            <div className="text-[11px] font-mono text-[#71717A] uppercase pt-1">
              {value.shape} · {value.icon} · {value.pattern}
            </div>
          </div>
        </div>
      )}

      {/* Base Shape */}
      <div className="space-y-1.5">
        <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold">
          Base Shape
        </label>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {GUILD_EMBLEM_SHAPES.map((s) => {
            const active = value.shape === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onChange({ ...value, shape: s.id })}
                className={`py-2 px-2 rounded-[2px] border text-[11px] font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                  active
                    ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA] font-bold'
                    : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:border-[#383844]'
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Central Icon */}
      <div className="space-y-1.5">
        <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold">
          Insignia Mark
        </label>
        <div className="grid grid-cols-5 gap-2">
          {GUILD_EMBLEM_ICONS.map((ic) => {
            const active = value.icon === ic.id;
            return (
              <button
                key={ic.id}
                type="button"
                onClick={() => onChange({ ...value, icon: ic.id })}
                title={ic.label}
                className={`p-2 rounded-[2px] border flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA]'
                    : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:border-[#383844]'
                }`}
              >
                <GuildEmblemSvg
                  config={{ ...value, icon: ic.id }}
                  size="sm"
                />
                <span className="text-[10px] font-mono truncate max-w-full">{ic.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Surface Pattern */}
      <div className="space-y-1.5">
        <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold">
          Surface Pattern
        </label>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {GUILD_EMBLEM_PATTERNS.map((p) => {
            const active = value.pattern === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onChange({ ...value, pattern: p.id })}
                className={`py-2 px-2 rounded-[2px] border text-[11px] font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                  active
                    ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA] font-bold'
                    : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:border-[#383844]'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Curated Color Pair */}
      <div className="space-y-1.5">
        <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold">
          Color Palette
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {GUILD_EMBLEM_PALETTES.map((pal) => {
            const active = value.paletteId === pal.id;
            return (
              <button
                key={pal.id}
                type="button"
                onClick={() =>
                  onChange({
                    ...value,
                    paletteId: pal.id,
                    primaryColor: pal.primaryColor,
                    accentColor: pal.accentColor
                  })
                }
                className={`px-3 py-2 rounded-[2px] border text-xs font-mono flex items-center gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA] font-bold'
                    : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:border-[#383844]'
                }`}
              >
                <span className="flex items-center shrink-0">
                  <span
                    className="w-3 h-3 rounded-[1px] border border-white/15"
                    style={{ backgroundColor: pal.primaryColor }}
                  />
                  <span
                    className="w-3 h-3 rounded-[1px] -ml-1 border border-black/40"
                    style={{ backgroundColor: pal.accentColor }}
                  />
                </span>
                <span className="truncate">{pal.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
