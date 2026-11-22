import { ThemeMode } from '../types';

export interface ThemeSurfaceFinish {
  canvasGradient: string;
  railGradient: string;
  cardGradient: string;
  cardSpecularShadow: string;
  cardHoverShadow: string;
  subtleGradient: string;
  subtleShadow: string;
  insetShadow: string;
  buttonPrimaryGradient: string;
  buttonPrimaryHoverGradient: string;
  buttonPrimaryShadow: string;
  buttonPrimaryHoverShadow: string;
  buttonSecondaryGradient: string;
  buttonSecondaryShadow: string;
  progressGradient: string;
  selectedSurfaceShadow: string;
}

export interface ThemeTypographyTokens {
  display: string;
  body: string;
  mono: string;
  displayWeight: string;
  displayTracking: string;
  displayLineHeight: string;
  bodyLineHeight: string;
  monoTracking: string;
}

export interface ThemeTokens {
  background: {
    primary: string;
    inset: string;
    secondary: string;
    card: string;
    subtle: string;
  };
  surface: {
    card: string;
    subtle: string;
  };
  border: {
    default: string;
    strong: string;
    subtle: string;
    accent: string;
    accentGlow: string;
  };
  text: {
    primary: string;
    secondary: string;
    muted: string;
    accent: string;
  };
  accent: {
    primary: string;
    hover: string;
    secondary: string;
    light: string;
    dark: string;
    glow: string;
    rgb: string;
  };
  charts: {
    primary: string;
    secondary: string;
    accent: string;
    grid: string;
    tooltipBg: string;
    text: string;
  };
  success: string;
  warning: string;
  danger: string;
  finish?: ThemeSurfaceFinish;
  typography?: ThemeTypographyTokens;
}

export interface ThemeCatalogItem {
  id: ThemeMode;
  name: string;
  category: 'Standard' | 'Premium' | 'Mythic';
  price: number;
  requiredFragments?: number;
  description: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
  colors: {
    bg: string;
    card: string;
    accent: string;
  };
  tokens: ThemeTokens;
}

export const STANDARD_FREE_THEMES: ThemeMode[] = [
  'dark-cyber',
  'neon-blue',
  'monarch-purple',
  'white-standard'
];

export const ORIGIN_REQUIRED_FRAGMENTS = 100;

export const THEME_CATALOG: ThemeCatalogItem[] = [
  {
    id: 'dark-cyber',
    name: 'ARISE Core (Default)',
    category: 'Standard',
    price: 0,
    description:
      'Deep black canvas, layered graphite surfaces, pure white typography, and controlled crimson highlights.',
    rarity: 'common',
    colors: { bg: '#060608', card: '#121216', accent: '#DC2626' },
    tokens: {
      background: {
        primary: '#060608',
        inset: '#08080A',
        secondary: '#0B0B0E',
        card: '#121216',
        subtle: '#19191F'
      },
      surface: {
        card: '#121216',
        subtle: '#19191F'
      },
      border: {
        default: '#24242C',
        strong: '#383844',
        subtle: '#1C1C22',
        accent: 'rgba(220, 38, 38, 0.55)',
        accentGlow: 'rgba(239, 68, 68, 0.75)'
      },
      text: {
        primary: '#FAFAFA',
        secondary: '#A1A1AA',
        muted: '#71717A',
        accent: '#EF4444'
      },
      accent: {
        primary: '#DC2626',
        hover: '#B91C1C',
        secondary: '#991B1B',
        light: '#EF4444',
        dark: '#450A0A',
        glow: 'rgba(220, 38, 38, 0.28)',
        rgb: '220, 38, 38'
      },
      charts: {
        primary: '#DC2626',
        secondary: '#FAFAFA',
        accent: '#71717A',
        grid: 'rgba(255, 255, 255, 0.06)',
        tooltipBg: '#121216',
        text: '#A1A1AA'
      },
      success: '#FAFAFA',
      warning: '#EF4444',
      danger: '#DC2626'
    }
  },
  {
    id: 'neon-blue',
    name: 'Steel Graphite',
    category: 'Standard',
    price: 0,
    description:
      'Deep dark industrial graphite paired with bold, saturated cobalt steel blue accents, crisp edges, and restrained glossy depth.',
    rarity: 'common',
    colors: { bg: '#06080B', card: '#10151E', accent: '#2674CC' },
    tokens: {
      background: {
        primary: '#06080B',
        inset: '#080B10',
        secondary: '#0B0F15',
        card: '#10151E',
        subtle: '#161E2B'
      },
      surface: {
        card: '#10151E',
        subtle: '#161E2B'
      },
      border: {
        default: '#233044',
        strong: '#324766',
        subtle: '#1A2230',
        accent: 'rgba(45, 134, 232, 0.78)',
        accentGlow: 'rgba(59, 149, 246, 0.94)'
      },
      text: {
        primary: '#F8FAFC',
        secondary: '#9CA8B8',
        muted: '#6B788A',
        accent: '#3B95F6'
      },
      accent: {
        primary: '#2674CC',
        hover: '#1D61B2',
        secondary: '#194E90',
        light: '#3B95F6',
        dark: '#0B2240',
        glow: 'rgba(38, 116, 204, 0.36)',
        rgb: '38, 116, 204'
      },
      charts: {
        primary: '#328BE8',
        secondary: '#F8FAFC',
        accent: '#6B788A',
        grid: 'rgba(156, 168, 184, 0.08)',
        tooltipBg: '#10151E',
        text: '#9CA8B8'
      },
      success: '#F8FAFC',
      warning: '#3B95F6',
      danger: '#EF4444',
      finish: {
        canvasGradient:
          'linear-gradient(180deg, #090C11 0%, #06080B 40%, #040608 100%)',
        railGradient:
          'linear-gradient(180deg, #0E131B 0%, #0B0F15 55%, #080B10 100%)',
        cardGradient:
          'linear-gradient(170deg, #141B26 0%, #10151E 48%, #0C1017 100%)',
        cardSpecularShadow:
          'inset 0 1px 0 rgba(160, 205, 255, 0.11), inset 0 -1px 0 rgba(0, 0, 0, 0.65), 0 8px 22px -12px rgba(0, 0, 0, 0.85)',
        cardHoverShadow:
          'inset 0 1px 0 rgba(59, 149, 246, 0.28), inset 0 -1px 0 rgba(0, 0, 0, 0.68), 0 10px 26px -12px rgba(4, 16, 36, 0.88)',
        subtleGradient:
          'linear-gradient(180deg, #1A2332 0%, #141B27 100%)',
        subtleShadow:
          'inset 0 1px 0 rgba(160, 205, 255, 0.13), 0 4px 12px -8px rgba(0, 0, 0, 0.78)',
        insetShadow:
          'inset 0 1px 3px rgba(0, 0, 0, 0.72), inset 0 -1px 0 rgba(140, 185, 240, 0.06)',
        buttonPrimaryGradient:
          'linear-gradient(180deg, #328BE8 0%, #2675CC 52%, #1B5AA6 100%)',
        buttonPrimaryHoverGradient:
          'linear-gradient(180deg, #3E97F4 0%, #2E82DB 52%, #2065B8 100%)',
        buttonPrimaryShadow:
          'inset 0 1px 0 rgba(186, 224, 255, 0.34), inset 0 0 0 1px rgba(59, 149, 246, 0.48), inset 0 -1px 0 rgba(7, 24, 52, 0.6), 0 4px 14px -4px rgba(24, 90, 172, 0.62)',
        buttonPrimaryHoverShadow:
          'inset 0 1px 0 rgba(210, 236, 255, 0.42), inset 0 0 0 1px rgba(84, 168, 255, 0.62), inset 0 -1px 0 rgba(7, 24, 52, 0.65), 0 6px 18px -4px rgba(40, 121, 208, 0.65)',
        buttonSecondaryGradient:
          'linear-gradient(180deg, #141B26 0%, #0C1017 100%)',
        buttonSecondaryShadow:
          'inset 0 1px 0 rgba(160, 205, 255, 0.1), 0 2px 8px -4px rgba(0, 0, 0, 0.75)',
        progressGradient:
          'linear-gradient(90deg, #194E90 0%, #2674CC 55%, #3B95F6 100%)',
        selectedSurfaceShadow:
          'inset 0 1px 0 rgba(59, 149, 246, 0.34), 0 0 0 1px rgba(40, 121, 208, 0.32), 0 8px 20px -12px rgba(24, 90, 172, 0.55)'
      },
      typography: {
        display: "'Barlow Condensed', 'Inter', ui-sans-serif, system-ui, sans-serif",
        body: "'Inter', ui-sans-serif, system-ui, sans-serif",
        mono: "'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace",
        displayWeight: '700',
        displayTracking: '0.03em',
        displayLineHeight: '1.16',
        bodyLineHeight: '1.5',
        monoTracking: '0.02em'
      }
    }
  },
  {
    id: 'monarch-purple',
    name: 'Sovereign Slate',
    category: 'Standard',
    price: 0,
    description:
      'Deep dark charcoal slate paired with bold, saturated royal purple accents, crisp edges, and restrained glossy depth.',
    rarity: 'rare',
    colors: { bg: '#07060A', card: '#13101B', accent: '#7B3FD1' },
    tokens: {
      background: {
        primary: '#07060A',
        inset: '#0A080F',
        secondary: '#0E0C14',
        card: '#13101B',
        subtle: '#1B1626'
      },
      surface: {
        card: '#13101B',
        subtle: '#1B1626'
      },
      border: {
        default: '#2A233A',
        strong: '#3E3356',
        subtle: '#1E192A',
        accent: 'rgba(138, 79, 224, 0.8)',
        accentGlow: 'rgba(160, 98, 247, 0.94)'
      },
      text: {
        primary: '#F8F7FB',
        secondary: '#A6A0B8',
        muted: '#746D8A',
        accent: '#A062F7'
      },
      accent: {
        primary: '#7B3FD1',
        hover: '#6932B8',
        secondary: '#56259B',
        light: '#A062F7',
        dark: '#220E42',
        glow: 'rgba(123, 63, 209, 0.38)',
        rgb: '132, 68, 224'
      },
      charts: {
        primary: '#9254E8',
        secondary: '#F8F7FB',
        accent: '#746D8A',
        grid: 'rgba(166, 160, 184, 0.08)',
        tooltipBg: '#13101B',
        text: '#A6A0B8'
      },
      success: '#F8F7FB',
      warning: '#A062F7',
      danger: '#EF4444',
      finish: {
        canvasGradient:
          'linear-gradient(180deg, #0B0911 0%, #07060A 42%, #050408 100%)',
        railGradient:
          'linear-gradient(180deg, #120F1A 0%, #0E0C14 55%, #0A080F 100%)',
        cardGradient:
          'linear-gradient(168deg, #181422 0%, #13101B 48%, #0E0C15 100%)',
        cardSpecularShadow:
          'inset 0 1px 0 rgba(196, 168, 255, 0.11), inset 0 -1px 0 rgba(0, 0, 0, 0.68), 0 8px 22px -12px rgba(0, 0, 0, 0.88)',
        cardHoverShadow:
          'inset 0 1px 0 rgba(160, 98, 247, 0.3), inset 0 -1px 0 rgba(0, 0, 0, 0.7), 0 10px 26px -12px rgba(20, 8, 44, 0.88)',
        subtleGradient:
          'linear-gradient(180deg, #211B2F 0%, #191424 100%)',
        subtleShadow:
          'inset 0 1px 0 rgba(196, 168, 255, 0.13), 0 4px 12px -8px rgba(0, 0, 0, 0.8)',
        insetShadow:
          'inset 0 1px 3px rgba(0, 0, 0, 0.75), inset 0 -1px 0 rgba(176, 140, 248, 0.06)',
        buttonPrimaryGradient:
          'linear-gradient(180deg, #9254E8 0%, #7B3FD1 50%, #602BA8 100%)',
        buttonPrimaryHoverGradient:
          'linear-gradient(180deg, #A062F7 0%, #8749DE 50%, #6C33BD 100%)',
        buttonPrimaryShadow:
          'inset 0 1px 0 rgba(220, 198, 255, 0.34), inset 0 0 0 1px rgba(154, 92, 244, 0.5), inset 0 -1px 0 rgba(24, 8, 52, 0.62), 0 4px 14px -4px rgba(84, 34, 160, 0.68)',
        buttonPrimaryHoverShadow:
          'inset 0 1px 0 rgba(232, 214, 255, 0.42), inset 0 0 0 1px rgba(176, 118, 255, 0.64), inset 0 -1px 0 rgba(24, 8, 52, 0.68), 0 6px 18px -4px rgba(123, 63, 209, 0.68)',
        buttonSecondaryGradient:
          'linear-gradient(180deg, #181422 0%, #0E0C15 100%)',
        buttonSecondaryShadow:
          'inset 0 1px 0 rgba(196, 168, 255, 0.1), 0 2px 8px -4px rgba(0, 0, 0, 0.78)',
        progressGradient:
          'linear-gradient(90deg, #5A26A4 0%, #7B3FD1 55%, #9B5CF2 100%)',
        selectedSurfaceShadow:
          'inset 0 1px 0 rgba(160, 98, 247, 0.36), 0 0 0 1px rgba(132, 68, 224, 0.34), 0 8px 20px -12px rgba(84, 34, 160, 0.58)'
      },
      typography: {
        display: "'Space Grotesk', 'DM Sans', ui-sans-serif, system-ui, sans-serif",
        body: "'DM Sans', ui-sans-serif, system-ui, sans-serif",
        mono: "'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace",
        displayWeight: '600',
        displayTracking: '-0.015em',
        displayLineHeight: '1.2',
        bodyLineHeight: '1.55',
        monoTracking: '0.01em'
      }
    }
  },
  {
    id: 'white-standard',
    name: 'White Standard',
    category: 'Standard',
    price: 0,
    description:
      'Crisp light industrial architecture with pure white glossy surfaces, light graphite borders, deep black typography, and ARISE red accents.',
    rarity: 'common',
    colors: { bg: '#FFFFFF', card: '#F0F0F0', accent: '#DC2626' },
    tokens: {
      background: {
        primary: '#FFFFFF',
        inset: '#F7F7F7',
        secondary: '#F7F7F7',
        card: '#FFFFFF',
        subtle: '#F0F0F0'
      },
      surface: {
        card: '#FFFFFF',
        subtle: '#F0F0F0'
      },
      border: {
        default: '#D9D9D9',
        strong: '#B5B5B5',
        subtle: '#E8E8E8',
        accent: 'rgba(220, 38, 38, 0.58)',
        accentGlow: 'rgba(220, 38, 38, 0.85)'
      },
      text: {
        primary: '#111111',
        secondary: '#555555',
        muted: '#888888',
        accent: '#DC2626'
      },
      accent: {
        primary: '#DC2626',
        hover: '#B91C1C',
        secondary: '#991B1B',
        light: '#DC2626',
        dark: '#FEE2E2',
        glow: 'rgba(220, 38, 38, 0.16)',
        rgb: '220, 38, 38'
      },
      charts: {
        primary: '#DC2626',
        secondary: '#111111',
        accent: '#555555',
        grid: 'rgba(17, 17, 17, 0.09)',
        tooltipBg: '#FFFFFF',
        text: '#555555'
      },
      success: '#111111',
      warning: '#DC2626',
      danger: '#DC2626',
      finish: {
        canvasGradient:
          'linear-gradient(180deg, #FFFFFF 0%, #FCFCFC 58%, #F7F7F7 100%)',
        railGradient:
          'linear-gradient(180deg, #FAFAFA 0%, #F7F7F7 55%, #F2F2F2 100%)',
        cardGradient:
          'linear-gradient(172deg, #FFFFFF 0%, #FDFDFD 68%, #F8F8F8 100%)',
        cardSpecularShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.96), 0 1px 2px rgba(17, 17, 17, 0.05), 0 8px 20px -14px rgba(17, 17, 17, 0.14)',
        cardHoverShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 1), 0 2px 6px rgba(17, 17, 17, 0.07), 0 10px 24px -14px rgba(17, 17, 17, 0.18)',
        subtleGradient:
          'linear-gradient(180deg, #F4F4F4 0%, #ECECEC 100%)',
        subtleShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.92), 0 1px 3px rgba(17, 17, 17, 0.05)',
        insetShadow:
          'inset 0 1px 2px rgba(17, 17, 17, 0.06), inset 0 -1px 0 rgba(255, 255, 255, 0.92)',
        buttonPrimaryGradient:
          'linear-gradient(180deg, #27272A 0%, #141416 52%, #0A0A0C 100%)',
        buttonPrimaryHoverGradient:
          'linear-gradient(180deg, #343438 0%, #1F1F23 52%, #111114 100%)',
        buttonPrimaryShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.22), inset 0 -1px 0 rgba(0, 0, 0, 0.5), 0 2px 8px -2px rgba(17, 17, 17, 0.28)',
        buttonPrimaryHoverShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.28), inset 0 -1px 0 rgba(0, 0, 0, 0.55), 0 4px 12px -3px rgba(17, 17, 17, 0.36)',
        buttonSecondaryGradient:
          'linear-gradient(180deg, #FFFFFF 0%, #F4F4F4 100%)',
        buttonSecondaryShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.95), 0 1px 2px rgba(17, 17, 17, 0.06)',
        progressGradient:
          'linear-gradient(90deg, #B91C1C 0%, #DC2626 65%, #EF4444 100%)',
        selectedSurfaceShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.96), 0 4px 14px -8px rgba(220, 38, 38, 0.22)'
      },
      typography: {
        display: "'Manrope', ui-sans-serif, system-ui, sans-serif",
        body: "'Manrope', ui-sans-serif, system-ui, sans-serif",
        mono: "'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace",
        displayWeight: '700',
        displayTracking: '-0.02em',
        displayLineHeight: '1.22',
        bodyLineHeight: '1.55',
        monoTracking: '0.01em'
      }
    }
  },
  {
    id: 'emerald-matrix',
    name: 'Industrial Carbon',
    category: 'Premium',
    price: 800,
    description:
      'Matte carbon-sage terminal architecture with disciplined emerald tactical telemetry.',
    rarity: 'rare',
    colors: { bg: '#060A08', card: '#101814', accent: '#15803D' },
    tokens: {
      background: {
        primary: '#060A08',
        inset: '#080D0A',
        secondary: '#0B110E',
        card: '#101814',
        subtle: '#17231D'
      },
      surface: {
        card: '#101814',
        subtle: '#17231D'
      },
      border: {
        default: '#202E27',
        strong: '#31473C',
        subtle: '#18241E',
        accent: 'rgba(34, 197, 94, 0.48)',
        accentGlow: 'rgba(74, 222, 128, 0.7)'
      },
      text: {
        primary: '#F2FBF6',
        secondary: '#93ABA0',
        muted: '#61796E',
        accent: '#4ADE80'
      },
      accent: {
        primary: '#15803D',
        hover: '#166534',
        secondary: '#14532D',
        light: '#4ADE80',
        dark: '#052E16',
        glow: 'rgba(21, 128, 61, 0.3)',
        rgb: '21, 128, 61'
      },
      charts: {
        primary: '#4ADE80',
        secondary: '#F2FBF6',
        accent: '#61796E',
        grid: 'rgba(74, 222, 128, 0.08)',
        tooltipBg: '#101814',
        text: '#93ABA0'
      },
      success: '#4ADE80',
      warning: '#F59E0B',
      danger: '#EF4444'
    }
  },
  {
    id: 'crimson-protocol',
    name: 'Crimson Directive',
    category: 'Premium',
    price: 1200,
    description:
      'Intensified crimson-rose tactical register paired with deep burgundy-charcoal panels.',
    rarity: 'epic',
    colors: { bg: '#090507', card: '#180D11', accent: '#BE123C' },
    tokens: {
      background: {
        primary: '#090507',
        inset: '#0C0709',
        secondary: '#11090C',
        card: '#180D11',
        subtle: '#241319'
      },
      surface: {
        card: '#180D11',
        subtle: '#241319'
      },
      border: {
        default: '#341B23',
        strong: '#4F2835',
        subtle: '#261319',
        accent: 'rgba(225, 29, 72, 0.55)',
        accentGlow: 'rgba(251, 113, 133, 0.75)'
      },
      text: {
        primary: '#FFF5F7',
        secondary: '#C39DA7',
        muted: '#85626B',
        accent: '#FB7185'
      },
      accent: {
        primary: '#BE123C',
        hover: '#9F1239',
        secondary: '#881337',
        light: '#FB7185',
        dark: '#4C0519',
        glow: 'rgba(190, 18, 60, 0.34)',
        rgb: '190, 18, 60'
      },
      charts: {
        primary: '#FB7185',
        secondary: '#FFF5F7',
        accent: '#85626B',
        grid: 'rgba(251, 113, 133, 0.09)',
        tooltipBg: '#180D11',
        text: '#C39DA7'
      },
      success: '#FFF5F7',
      warning: '#FB7185',
      danger: '#E11D48'
    }
  },
  {
    id: 'gold-commander',
    name: 'Commander Noir',
    category: 'Premium',
    price: 2000,
    description:
      'Executive dark espresso-noir contrast with burnished amber-bronze instrumentation.',
    rarity: 'epic',
    colors: { bg: '#090805', card: '#17140E', accent: '#A16207' },
    tokens: {
      background: {
        primary: '#090805',
        inset: '#0C0B07',
        secondary: '#110F0A',
        card: '#17140E',
        subtle: '#221E15'
      },
      surface: {
        card: '#17140E',
        subtle: '#221E15'
      },
      border: {
        default: '#30291C',
        strong: '#4B402B',
        subtle: '#241F15',
        accent: 'rgba(217, 119, 6, 0.5)',
        accentGlow: 'rgba(245, 158, 11, 0.72)'
      },
      text: {
        primary: '#FAF8F5',
        secondary: '#B8AF9E',
        muted: '#807766',
        accent: '#E5A93B'
      },
      accent: {
        primary: '#9A6700',
        hover: '#7D5300',
        secondary: '#664300',
        light: '#E5A93B',
        dark: '#382400',
        glow: 'rgba(154, 103, 0, 0.3)',
        rgb: '154, 103, 0'
      },
      charts: {
        primary: '#E5A93B',
        secondary: '#FAF8F5',
        accent: '#807766',
        grid: 'rgba(229, 169, 59, 0.08)',
        tooltipBg: '#17140E',
        text: '#B8AF9E'
      },
      success: '#FAF8F5',
      warning: '#E5A93B',
      danger: '#EF4444'
    }
  },
  {
    id: 'arctic-ghost',
    name: 'Tungsten White',
    category: 'Premium',
    price: 3500,
    description:
      'Stark high-contrast dark gunmetal paired with crisp tungsten-frost data registers.',
    rarity: 'legendary',
    colors: { bg: '#0C0D10', card: '#1A1D24', accent: '#475569' },
    tokens: {
      background: {
        primary: '#0C0D10',
        inset: '#101216',
        secondary: '#14161B',
        card: '#1A1D24',
        subtle: '#252933'
      },
      surface: {
        card: '#1A1D24',
        subtle: '#252933'
      },
      border: {
        default: '#2E3440',
        strong: '#475063',
        subtle: '#232833',
        accent: 'rgba(226, 232, 240, 0.45)',
        accentGlow: 'rgba(255, 255, 255, 0.65)'
      },
      text: {
        primary: '#FFFFFF',
        secondary: '#C4CAD6',
        muted: '#858E9E',
        accent: '#E2E8F0'
      },
      accent: {
        primary: '#475569',
        hover: '#334155',
        secondary: '#1E293B',
        light: '#E2E8F0',
        dark: '#0F172A',
        glow: 'rgba(226, 232, 240, 0.22)',
        rgb: '148, 163, 184'
      },
      charts: {
        primary: '#E2E8F0',
        secondary: '#FFFFFF',
        accent: '#858E9E',
        grid: 'rgba(255, 255, 255, 0.08)',
        tooltipBg: '#1A1D24',
        text: '#C4CAD6'
      },
      success: '#FFFFFF',
      warning: '#E2E8F0',
      danger: '#EF4444'
    }
  },
  {
    id: 'obsidian-elite',
    name: 'Obsidian Monochrome',
    category: 'Premium',
    price: 5000,
    description:
      'Pitch-black obsidian void with ultra-minimal hairline borders and surgical crimson seals.',
    rarity: 'legendary',
    colors: { bg: '#020203', card: '#0C0C0F', accent: '#991B1B' },
    tokens: {
      background: {
        primary: '#020203',
        inset: '#040406',
        secondary: '#070709',
        card: '#0C0C0F',
        subtle: '#141419'
      },
      surface: {
        card: '#0C0C0F',
        subtle: '#141419'
      },
      border: {
        default: '#1C1C24',
        strong: '#2F2F3B',
        subtle: '#15151B',
        accent: 'rgba(228, 228, 231, 0.45)',
        accentGlow: 'rgba(255, 255, 255, 0.65)'
      },
      text: {
        primary: '#FFFFFF',
        secondary: '#9CA3AF',
        muted: '#6B7280',
        accent: '#E4E4E7'
      },
      accent: {
        primary: '#991B1B',
        hover: '#7F1D1D',
        secondary: '#5C1111',
        light: '#E4E4E7',
        dark: '#2B0707',
        glow: 'rgba(153, 27, 27, 0.28)',
        rgb: '153, 27, 27'
      },
      charts: {
        primary: '#E4E4E7',
        secondary: '#991B1B',
        accent: '#6B7280',
        grid: 'rgba(255, 255, 255, 0.05)',
        tooltipBg: '#0C0C0F',
        text: '#9CA3AF'
      },
      success: '#FFFFFF',
      warning: '#E4E4E7',
      danger: '#DC2626'
    }
  },
  {
    id: 'origin-protocol',
    name: 'Origin Sovereign',
    category: 'Mythic',
    price: 0,
    requiredFragments: ORIGIN_REQUIRED_FRAGMENTS,
    description:
      'Unlocked upon discovering all 100 System Fragments (#001 to #100).',
    rarity: 'mythic',
    colors: { bg: '#050305', card: '#150E16', accent: '#B91C1C' },
    tokens: {
      background: {
        primary: '#050305',
        inset: '#080509',
        secondary: '#0D080E',
        card: '#150E16',
        subtle: '#211522'
      },
      surface: {
        card: '#150E16',
        subtle: '#211522'
      },
      border: {
        default: '#381B29',
        strong: '#59263D',
        subtle: '#26121D',
        accent: 'rgba(248, 113, 113, 0.58)',
        accentGlow: 'rgba(220, 38, 38, 0.8)'
      },
      text: {
        primary: '#FAFAFA',
        secondary: '#C4B1BD',
        muted: '#877280',
        accent: '#F87171'
      },
      accent: {
        primary: '#B91C1C',
        hover: '#991B1B',
        secondary: '#7F1D1D',
        light: '#F87171',
        dark: '#450A0A',
        glow: 'rgba(185, 28, 28, 0.36)',
        rgb: '185, 28, 28'
      },
      charts: {
        primary: '#F87171',
        secondary: '#FAFAFA',
        accent: '#877280',
        grid: 'rgba(248, 113, 113, 0.09)',
        tooltipBg: '#150E16',
        text: '#C4B1BD'
      },
      success: '#FAFAFA',
      warning: '#F87171',
      danger: '#DC2626'
    }
  }
];

export const THEME_DEFINITIONS: Record<
  ThemeMode,
  { name: string; description: string; tokens: ThemeTokens }
> = THEME_CATALOG.reduce((acc, item) => {
  acc[item.id] = {
    name: item.name,
    description: item.description,
    tokens: item.tokens
  };
  return acc;
}, {} as Record<ThemeMode, { name: string; description: string; tokens: ThemeTokens }>);

export function getThemeCatalogItem(themeId: ThemeMode): ThemeCatalogItem | undefined {
  return THEME_CATALOG.find(t => t.id === themeId);
}

export function isThemeUnlocked(
  themeId: ThemeMode,
  unlockedThemes: string[] = [],
  totalFragmentsCollected: number = 0
): boolean {
  const item = getThemeCatalogItem(themeId);
  if (!item) return false;
  if (item.category === 'Standard' && item.price === 0) return true;
  if (item.id === 'origin-protocol') {
    return totalFragmentsCollected >= ORIGIN_REQUIRED_FRAGMENTS;
  }
  return unlockedThemes.includes(themeId);
}

export function getUniqueUnlockedThemesCount(
  unlockedThemes: string[] = [],
  totalFragmentsCollected: number = 0
): number {
  const unlockedSet = new Set<ThemeMode>(STANDARD_FREE_THEMES);
  for (const id of unlockedThemes) {
    const mode = id as ThemeMode;
    if (mode !== 'origin-protocol' && THEME_DEFINITIONS[mode]) {
      unlockedSet.add(mode);
    }
  }
  if (totalFragmentsCollected >= ORIGIN_REQUIRED_FRAGMENTS) {
    unlockedSet.add('origin-protocol');
  }
  return unlockedSet.size;
}
