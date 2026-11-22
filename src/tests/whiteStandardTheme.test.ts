import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { AppState, Character, ThemeMode } from '../types';
import {
  THEME_CATALOG,
  THEME_DEFINITIONS,
  STANDARD_FREE_THEMES,
  getThemeCatalogItem,
  isThemeUnlocked
} from '../data/themesData';
import {
  calculateStatXpNeeded,
  calculateXpNeeded,
  generateDailyQuests,
  getInitialState
} from '../utils/state';
import { normalizeHydratedAppState } from '../App';
import { evaluateSystemFragments } from '../data/systemFragmentsData';
import { createDefaultFocusCommandData } from '../data/focusCommandData';
import { ThemeProvider } from '../context/ThemeContext';
import { ThemeStoreView } from '../components/vault/ThemeStoreView';
import SettingsView from '../components/SettingsView';
import Dashboard from '../components/Dashboard';
import FocusMode from '../components/FocusMode';
import QuestsList from '../components/QuestsList';
import { MyJourneyView } from '../components/journey/MyJourneyView';
import AnalyticsView from '../components/AnalyticsView';

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
      setItem: (key: string, val: string) => {
        store.set(key, String(val));
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
      clear: () => {
        store.clear();
      }
    },
    configurable: true
  });
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16)
  ];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function createTestCharacter(): Character {
  return {
    name: 'Test Operator',
    avatar: '',
    createdAt: '2026-01-01',
    level: 4,
    rank: 'Rank E',
    xp: 120,
    xpNeeded: calculateXpNeeded(4),
    hp: 100,
    maxHp: 100,
    energy: 80,
    maxEnergy: 100,
    coins: 640,
    activeTitle: 'The Practitioner',
    titles: ['The Practitioner'],
    equippedFrame: 'frame_default',
    unlockedFrames: ['frame_default'],
    unlockedThemes: [...STANDARD_FREE_THEMES],
    goals: [
      {
        id: 'goal_hsc',
        text: 'Score GPA-5 in HSC Exams',
        category: 'Education',
        priority: 1,
        missionName: 'HSC Mastery'
      }
    ],
    stats: {
      Strength: { level: 3, xp: 40, xpNeeded: calculateStatXpNeeded(3) },
      Agility: { level: 2, xp: 10, xpNeeded: calculateStatXpNeeded(2) },
      Endurance: { level: 2, xp: 20, xpNeeded: calculateStatXpNeeded(2) },
      Intelligence: { level: 4, xp: 60, xpNeeded: calculateStatXpNeeded(4) },
      Discipline: { level: 4, xp: 50, xpNeeded: calculateStatXpNeeded(4) },
      Charisma: { level: 2, xp: 15, xpNeeded: calculateStatXpNeeded(2) },
      Knowledge: { level: 3, xp: 30, xpNeeded: calculateStatXpNeeded(3) },
      Faith: { level: 3, xp: 25, xpNeeded: calculateStatXpNeeded(3) },
      Vitality: { level: 2, xp: 20, xpNeeded: calculateStatXpNeeded(2) },
      Business: { level: 3, xp: 35, xpNeeded: calculateStatXpNeeded(3) }
    }
  };
}

function createTestState(themeMode: ThemeMode): AppState {
  const base = getInitialState();
  const character = createTestCharacter();
  const today = '2026-05-01';
  return {
    ...base,
    character,
    quests: generateDailyQuests(today).slice(0, 4),
    focusCommand: createDefaultFocusCommandData(),
    xpHistory: {
      '2026-04-28': 140,
      '2026-04-29': 180,
      '2026-04-30': 210,
      '2026-05-01': 160
    },
    settings: {
      ...base.settings,
      soundEnabled: false,
      themeMode
    }
  };
}

export function runWhiteStandardThemeTests(): void {
  const results: string[] = [];

  // 1. White Standard catalog & token compliance
  {
    assert(
      STANDARD_FREE_THEMES.includes('white-standard'),
      'STANDARD_FREE_THEMES must include white-standard'
    );
    const ids = THEME_CATALOG.map((t) => t.id);
    assert(
      new Set(ids).size === ids.length,
      'THEME_CATALOG must not contain duplicate theme IDs'
    );

    const ws = getThemeCatalogItem('white-standard');
    assert(ws, 'THEME_CATALOG must contain white-standard');
    assert(ws!.name === 'White Standard', 'Theme name must be White Standard');
    assert(
      ws!.category === 'Standard' && ws!.price === 0,
      'White Standard must be a free Standard preset'
    );
    assert(ws!.tokens.background.primary === '#FFFFFF', 'Main background must be #FFFFFF');
    assert(ws!.tokens.background.secondary === '#F7F7F7', 'Secondary background must be #F7F7F7');
    assert(ws!.tokens.surface.card === '#FFFFFF', 'Card surface must be #FFFFFF');
    assert(ws!.tokens.surface.subtle === '#F0F0F0', 'Elevated surface must be #F0F0F0');
    assert(ws!.tokens.text.primary === '#111111', 'Primary typography must be #111111');
    assert(ws!.tokens.text.secondary === '#555555', 'Secondary typography must be #555555');
    assert(ws!.tokens.text.muted === '#888888', 'Muted typography must be #888888');
    assert(ws!.tokens.border.default === '#D9D9D9', 'Border must be #D9D9D9');
    assert(ws!.tokens.accent.primary === '#DC2626', 'Primary accent must be ARISE red #DC2626');
    assert(ws!.tokens.accent.light === '#DC2626', 'Light accent must stay ARISE red #DC2626');
    assert(Boolean(ws!.tokens.finish?.cardGradient), 'White Standard must define glossy card finish');
    assert(
      Boolean(ws!.tokens.finish?.cardSpecularShadow),
      'White Standard must define specular shadow'
    );
    assert(
      Boolean(ws!.tokens.finish?.buttonPrimaryGradient),
      'White Standard must define glossy black primary button finish'
    );
    assert(
      Boolean(ws!.tokens.finish?.buttonSecondaryGradient),
      'White Standard must define secondary button finish'
    );
    results.push('PASS: White Standard palette and glossy finish tokens match spec exactly');
  }

  // 2. Steel Graphite (Bold Cobalt Blue) & Sovereign Slate (Bold Royal Purple) intensity + darkness verification
  {
    const rgbToHsl = (hex: string): [number, number, number] => {
      const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const l = (max + min) / 2;
      if (max === min) return [0, 0, l * 100];
      const d = max - min;
      const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      let h = 0;
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      return [h * 60, s * 100, l * 100];
    };

    const core = THEME_DEFINITIONS['dark-cyber'];
    assert(core.tokens.background.primary === '#060608', 'ARISE Core canvas untouched');
    assert(core.tokens.accent.primary === '#DC2626', 'ARISE Core red accent untouched');

    const sg = THEME_DEFINITIONS['neon-blue'];
    assert(sg.name === 'Steel Graphite', 'Steel Graphite name preserved');
    assert(sg.tokens.background.primary === '#06080B', 'Steel Graphite canvas stays deep dark');
    assert(sg.tokens.surface.card === '#10151E', 'Steel Graphite card stays deep dark graphite');
    assert(sg.tokens.accent.primary === '#2674CC', 'Steel Graphite uses bold cobalt steel blue');
    assert(sg.tokens.accent.light === '#3B95F6', 'Steel Graphite highlight uses saturated blue (no pale pastel)');
    assert(Boolean(sg.tokens.finish?.cardGradient), 'Steel Graphite glossy finish preserved');
    assert(
      relativeLuminance(sg.tokens.background.primary) < 0.004,
      'Steel Graphite background must stay near-black'
    );
    assert(
      relativeLuminance(sg.tokens.surface.card) < 0.01,
      'Steel Graphite card surface must stay deep dark'
    );
    const [, sgPrimarySat, sgPrimaryLight] = rgbToHsl(sg.tokens.accent.primary);
    const [, sgHighlightSat, sgHighlightLight] = rgbToHsl(sg.tokens.accent.light);
    assert(sgPrimarySat >= 65 && sgPrimaryLight <= 55, 'Steel Graphite primary blue must be bold & saturated');
    assert(sgHighlightSat >= 85 && sgHighlightLight <= 65, 'Steel Graphite highlight blue must not be pale/pastel');
    assert(
      contrastRatio('#FFFFFF', sg.tokens.accent.primary) >= 4.5,
      'Steel Graphite white text on primary blue button must pass WCAG AA'
    );
    assert(
      contrastRatio(sg.tokens.accent.light, sg.tokens.surface.card) >= 4.5,
      'Steel Graphite blue accent on dark card must pass WCAG AA'
    );

    const ss = THEME_DEFINITIONS['monarch-purple'];
    assert(ss.name === 'Sovereign Slate', 'Sovereign Slate name preserved');
    assert(ss.tokens.background.primary === '#07060A', 'Sovereign Slate canvas stays deep dark charcoal');
    assert(ss.tokens.surface.card === '#13101B', 'Sovereign Slate card stays deep dark slate');
    assert(ss.tokens.accent.primary === '#7B3FD1', 'Sovereign Slate uses bold royal purple');
    assert(ss.tokens.accent.light === '#A062F7', 'Sovereign Slate highlight uses saturated purple (no pale lavender)');
    assert(Boolean(ss.tokens.finish?.cardGradient), 'Sovereign Slate glossy finish preserved');
    assert(
      relativeLuminance(ss.tokens.background.primary) < 0.004,
      'Sovereign Slate background must stay near-black charcoal'
    );
    assert(
      relativeLuminance(ss.tokens.surface.card) < 0.01,
      'Sovereign Slate card surface must stay deep dark'
    );
    const [, ssPrimarySat, ssPrimaryLight] = rgbToHsl(ss.tokens.accent.primary);
    const [, ssHighlightSat, ssHighlightLight] = rgbToHsl(ss.tokens.accent.light);
    assert(ssPrimarySat >= 60 && ssPrimaryLight <= 56, 'Sovereign Slate primary purple must be bold & saturated');
    assert(ssHighlightSat >= 85 && ssHighlightLight <= 69, 'Sovereign Slate highlight purple must not be pale lavender');
    assert(
      contrastRatio('#FFFFFF', ss.tokens.accent.primary) >= 4.5,
      'Sovereign Slate white text on primary purple button must pass WCAG AA'
    );
    assert(
      contrastRatio(ss.tokens.accent.light, ss.tokens.surface.card) >= 4.5,
      'Sovereign Slate purple accent on dark card must pass WCAG AA'
    );

    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf-8');
    assert(css.includes('html[data-theme="neon-blue"]'), 'index.css preserves Steel Graphite scope');
    assert(
      css.includes('html[data-theme="monarch-purple"]'),
      'index.css preserves Sovereign Slate scope'
    );
    assert(
      css.includes('aside nav button.bg-\\[\\#19191F\\]'),
      'index.css applies bold blue/purple emphasis to selected navigation items'
    );
    assert(
      css.includes('html[data-theme="white-standard"]'),
      'index.css defines White Standard scope'
    );
    assert(
      css.includes('button[data-important-action="true"]'),
      'index.css defines ARISE Red important action styling for White Standard'
    );
    results.push(
      `PASS: Steel Graphite (L_card=${relativeLuminance(sg.tokens.surface.card).toFixed(4)}, blue=${sg.tokens.accent.primary}, sat=${sgPrimarySat.toFixed(0)}%) & Sovereign Slate (L_card=${relativeLuminance(ss.tokens.surface.card).toFixed(4)}, purple=${ss.tokens.accent.primary}, sat=${ssPrimarySat.toFixed(0)}%) verified dark, bold, and WCAG AA compliant`
    );
  }

  // 3. WCAG AA contrast verification for White Standard
  {
    const primaryOnWhite = contrastRatio('#111111', '#FFFFFF');
    const secondaryOnWhite = contrastRatio('#555555', '#FFFFFF');
    const primaryOnSoft = contrastRatio('#111111', '#F7F7F7');
    const primaryOnElevated = contrastRatio('#111111', '#F0F0F0');
    const redOnWhite = contrastRatio('#DC2626', '#FFFFFF');
    const whiteOnBlackBtn = contrastRatio('#FFFFFF', '#111111');
    const whiteOnRedBtn = contrastRatio('#FFFFFF', '#DC2626');

    assert(
      primaryOnWhite >= 15,
      `Primary text on white contrast too low: ${primaryOnWhite.toFixed(2)}`
    );
    assert(
      secondaryOnWhite >= 7,
      `Secondary text on white contrast too low: ${secondaryOnWhite.toFixed(2)}`
    );
    assert(
      primaryOnSoft >= 14,
      `Primary text on #F7F7F7 contrast too low: ${primaryOnSoft.toFixed(2)}`
    );
    assert(
      primaryOnElevated >= 14,
      `Primary text on #F0F0F0 contrast too low: ${primaryOnElevated.toFixed(2)}`
    );
    assert(
      redOnWhite >= 4.5,
      `ARISE Red on white must pass WCAG AA (>=4.5), got ${redOnWhite.toFixed(2)}`
    );
    assert(
      whiteOnBlackBtn >= 15,
      `White on black primary button contrast too low: ${whiteOnBlackBtn.toFixed(2)}`
    );
    assert(
      whiteOnRedBtn >= 4.5,
      `White on ARISE Red button must pass WCAG AA (>=4.5), got ${whiteOnRedBtn.toFixed(2)}`
    );

    results.push(
      `PASS: WCAG contrast verified (#111/#FFF=${primaryOnWhite.toFixed(2)}:1, #555/#FFF=${secondaryOnWhite.toFixed(2)}:1, #DC2626/#FFF=${redOnWhite.toFixed(2)}:1)`
    );
  }

  // 4. Switching, persistence, refresh & login hydration + fragment non-regression
  {
    const themesToCycle: ThemeMode[] = [
      'neon-blue',
      'monarch-purple',
      'white-standard',
      'neon-blue',
      'white-standard'
    ];
    for (const mode of themesToCycle) {
      const state = createTestState(mode);
      const serialized = JSON.stringify(state);
      const restored = normalizeHydratedAppState(JSON.parse(serialized));
      assert(
        restored.settings.themeMode === mode,
        `Hydrated themeMode must preserve ${mode}, got ${restored.settings.themeMode}`
      );
      assert(
        Boolean(restored.character?.unlockedThemes?.includes('white-standard')),
        'Hydrated character.unlockedThemes must include white-standard'
      );
    }

    // Legacy user profile without white-standard automatically unlocks it on login/hydration
    const legacyRaw = createTestState('neon-blue');
    legacyRaw.character!.unlockedThemes = ['dark-cyber', 'neon-blue'];
    const legacyHydrated = normalizeHydratedAppState(JSON.parse(JSON.stringify(legacyRaw)));
    assert(
      Boolean(legacyHydrated.character?.unlockedThemes?.includes('white-standard')),
      'Legacy user accounts must automatically unlock white-standard on hydration'
    );
    assert(
      isThemeUnlocked('white-standard', ['dark-cyber'], 0),
      'isThemeUnlocked must allow free white-standard preset'
    );

    // Free White Standard must NOT falsely trigger Fragment #29 (Vault Theme)
    const wsState = createTestState('white-standard');
    const fragEval = evaluateSystemFragments(wsState);
    assert(
      !fragEval.newlyDiscovered.some((f) => f.number === 29),
      'Free White Standard theme must not falsely unlock Premium Vault Theme fragment #29'
    );

    results.push('PASS: Theme switching, refresh/login persistence, and fragment checks verified');
  }

  // 5. Theme Selectors & Application-Wide SSR renders under White Standard
  {
    const wsState = createTestState('white-standard');
    const character = wsState.character!;

    // ThemeStoreView selector
    const storeHtml = renderToStaticMarkup(
      React.createElement(
        ThemeProvider,
        { initialTheme: 'white-standard' },
        React.createElement(ThemeStoreView, {
          character,
          onUpdateCharacter: () => {},
          unlockedThemes: character.unlockedThemes || [...STANDARD_FREE_THEMES],
          onUnlockTheme: () => ({ success: true }),
          onActivateTheme: () => ({ success: true }),
          soundEnabled: false,
          totalFragmentsCollected: 0
        })
      )
    );

    const sgIdx = storeHtml.indexOf('Steel Graphite');
    const ssIdx = storeHtml.indexOf('Sovereign Slate');
    const wsIdx = storeHtml.indexOf('White Standard');
    assert(sgIdx !== -1 && ssIdx !== -1 && wsIdx !== -1, 'ThemeStoreView must render all 3 themes');
    assert(
      sgIdx < ssIdx && ssIdx < wsIdx,
      'ThemeStoreView must list Steel Graphite, Sovereign Slate, and White Standard in order'
    );
    assert(
      storeHtml.includes('data-palette-preview="true"'),
      'ThemeStoreView cards must include isolated visual previews'
    );
    assert(storeHtml.includes('Active Preset'), 'ThemeStoreView must indicate White Standard as active');

    // SettingsView selector
    const settingsHtml = renderToStaticMarkup(
      React.createElement(
        ThemeProvider,
        { initialTheme: 'white-standard' },
        React.createElement(SettingsView, {
          settings: wsState.settings,
          character,
          onUpdateSettings: () => {},
          onResetProgress: () => {},
          onImportState: () => {},
          fullState: wsState,
          soundEnabled: false,
          onUpdateLifeCalendarSettings: () => {}
        })
      )
    );

    const setSgIdx = settingsHtml.indexOf('data-settings-theme="neon-blue"');
    const setSsIdx = settingsHtml.indexOf('data-settings-theme="monarch-purple"');
    const setWsIdx = settingsHtml.indexOf('data-settings-theme="white-standard"');
    assert(
      setSgIdx !== -1 && setSsIdx !== -1 && setWsIdx !== -1,
      'SettingsView must display Steel Graphite, Sovereign Slate, and White Standard'
    );
    assert(
      setSgIdx < setSsIdx && setSsIdx < setWsIdx,
      'SettingsView must order Steel Graphite, Sovereign Slate, and White Standard sequentially'
    );
    assert(
      settingsHtml.includes('data-settings-theme="white-standard" aria-pressed="true"'),
      'SettingsView must mark White Standard as active'
    );

    // Dashboard SSR
    const dashboardHtml = renderToStaticMarkup(
      React.createElement(
        ThemeProvider,
        { initialTheme: 'white-standard' },
        React.createElement(Dashboard, {
          character,
          quests: wsState.quests,
          streak: wsState.streak,
          achievements: wsState.achievements,
          inventory: wsState.inventory,
          missions: wsState.missions || [],
          onConsumeItem: () => {},
          onNavigate: () => {},
          soundEnabled: false,
          onUpdateState: () => {},
          onLogLearning: () => {},
          onLogBusiness: () => {},
          onLogFaith: () => {},
          onLogFitness: () => {}
        })
      )
    );
    assert(dashboardHtml.includes(character.name), 'Dashboard renders cleanly under White Standard');

    // Focus Command Center SSR
    const focusHtml = renderToStaticMarkup(
      React.createElement(
        ThemeProvider,
        { initialTheme: 'white-standard' },
        React.createElement(FocusMode, {
          focusData: wsState.focusCommand!,
          quests: wsState.quests,
          goals: character.goals,
          ambitions: [],
          missions: wsState.missions || [],
          soundEnabled: false,
          onUpdateFocusData: () => {},
          onRecordFocusSession: () => {}
        })
      )
    );
    assert(
      focusHtml.includes('FOCUS COMMAND CENTER'),
      'Focus Command Center renders cleanly under White Standard'
    );
    assert(
      focusHtml.includes('data-important-action="true"'),
      'Focus Start CTA uses important action styling'
    );

    // QuestsList SSR
    const questsHtml = renderToStaticMarkup(
      React.createElement(
        ThemeProvider,
        { initialTheme: 'white-standard' },
        React.createElement(QuestsList, {
          quests: wsState.quests,
          bossBattle: wsState.bossBattle,
          character,
          onToggleQuest: () => {},
          onAddQuest: () => {},
          onRollQuests: () => {},
          soundEnabled: false,
          fullState: wsState
        })
      )
    );
    assert(questsHtml.length > 500, 'QuestsList renders cleanly under White Standard');

    // MyJourneyView SSR
    const journeyHtml = renderToStaticMarkup(
      React.createElement(
        ThemeProvider,
        { initialTheme: 'white-standard' },
        React.createElement(MyJourneyView, {
          state: wsState,
          onUpdateJourney: () => {},
          onNavigateTab: () => {},
          soundEnabled: false
        })
      )
    );
    assert(journeyHtml.length > 500, 'MyJourneyView renders cleanly under White Standard');

    // AnalyticsView SSR
    const analyticsHtml = renderToStaticMarkup(
      React.createElement(
        ThemeProvider,
        { initialTheme: 'white-standard' },
        React.createElement(AnalyticsView, {
          character,
          xpHistory: wsState.xpHistory
        })
      )
    );
    assert(
      analyticsHtml.includes('Execution Velocity'),
      'AnalyticsView renders cleanly under White Standard'
    );

    results.push(
      'PASS: ThemeStoreView, SettingsView, Dashboard, FocusMode, Quests, MyJourney, and Analytics render cleanly under White Standard'
    );
  }

  for (const line of results) {
    console.log(line);
  }
}

runWhiteStandardThemeTests();
