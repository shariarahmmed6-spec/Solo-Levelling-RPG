import { ThemeMode } from '../types';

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
  'monarch-purple'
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
      'Industrial carbon-slate hierarchy with brushed steel highlights engineered for long-duration focus sessions.',
    rarity: 'common',
    colors: { bg: '#070A0F', card: '#131922', accent: '#3B6EA5' },
    tokens: {
      background: {
        primary: '#070A0F',
        inset: '#0A0E15',
        secondary: '#0E131B',
        card: '#131922',
        subtle: '#1B2330'
      },
      surface: {
        card: '#131922',
        subtle: '#1B2330'
      },
      border: {
        default: '#263142',
        strong: '#3B4B64',
        subtle: '#1D2533',
        accent: 'rgba(96, 165, 250, 0.5)',
        accentGlow: 'rgba(147, 197, 253, 0.7)'
      },
      text: {
        primary: '#F8FAFC',
        secondary: '#94A3B8',
        muted: '#64748B',
        accent: '#7BAEE0'
      },
      accent: {
        primary: '#2F5C8F',
        hover: '#254A73',
        secondary: '#1E3A5F',
        light: '#7BAEE0',
        dark: '#0F2238',
        glow: 'rgba(59, 110, 165, 0.3)',
        rgb: '59, 110, 165'
      },
      charts: {
        primary: '#7BAEE0',
        secondary: '#F8FAFC',
        accent: '#64748B',
        grid: 'rgba(148, 163, 184, 0.08)',
        tooltipBg: '#131922',
        text: '#94A3B8'
      },
      success: '#F8FAFC',
      warning: '#7BAEE0',
      danger: '#EF4444'
    }
  },
  {
    id: 'monarch-purple',
    name: 'Sovereign Slate',
    category: 'Standard',
    price: 0,
    description:
      'Deep ash-charcoal editorial contrast with muted violet-slate markers calibrated for low-glare reading precision.',
    rarity: 'rare',
    colors: { bg: '#09080D', card: '#16141F', accent: '#6E4C9E' },
    tokens: {
      background: {
        primary: '#09080D',
        inset: '#0C0B11',
        secondary: '#100F17',
        card: '#16141F',
        subtle: '#201D2C'
      },
      surface: {
        card: '#16141F',
        subtle: '#201D2C'
      },
      border: {
        default: '#2B273A',
        strong: '#413B57',
        subtle: '#211E2D',
        accent: 'rgba(167, 139, 250, 0.48)',
        accentGlow: 'rgba(196, 181, 253, 0.7)'
      },
      text: {
        primary: '#F5F4F8',
        secondary: '#A59FB8',
        muted: '#736D87',
        accent: '#B191DF'
      },
      accent: {
        primary: '#634391',
        hover: '#503676',
        secondary: '#3E2A5C',
        light: '#B191DF',
        dark: '#221633',
        glow: 'rgba(110, 76, 158, 0.3)',
        rgb: '110, 76, 158'
      },
      charts: {
        primary: '#B191DF',
        secondary: '#F5F4F8',
        accent: '#736D87',
        grid: 'rgba(196, 181, 253, 0.08)',
        tooltipBg: '#16141F',
        text: '#A59FB8'
      },
      success: '#F5F4F8',
      warning: '#B191DF',
      danger: '#EF4444'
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
