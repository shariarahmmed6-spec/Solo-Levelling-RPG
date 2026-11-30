import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { AppState, Character, ThemeMode } from '../types';
import { THEME_DEFINITIONS, STANDARD_FREE_THEMES } from '../data/themesData';
import {
  calculateStatXpNeeded,
  calculateXpNeeded,
  generateDailyQuests,
  getInitialState
} from '../utils/state';
import { normalizeHydratedAppState } from '../App';
import { createDefaultFocusCommandData } from '../data/focusCommandData';
import { ThemeProvider } from '../context/ThemeContext';
import { ThemeStoreView } from '../components/vault/ThemeStoreView';
import SettingsView from '../components/SettingsView';
import Dashboard from '../components/Dashboard';
import FocusMode from '../components/FocusMode';
import QuestsList from '../components/QuestsList';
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

function createTestCharacter(): Character {
  return {
    name: 'Operator',
    avatar: '',
    createdAt: '2026-01-01',
    level: 5,
    rank: 'Rank E',
    xp: 180,
    xpNeeded: calculateXpNeeded(5),
    hp: 100,
    maxHp: 100,
    energy: 85,
    maxEnergy: 100,
    coins: 500,
    activeTitle: 'The Practitioner',
    titles: ['The Practitioner'],
    equippedFrame: 'frame_default',
    unlockedFrames: ['frame_default'],
    unlockedThemes: [...STANDARD_FREE_THEMES],
    goals: [
      {
        id: 'goal_1',
        text: 'Master daily execution',
        category: 'Personal Growth',
        priority: 1,
        missionName: 'Core Discipline'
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

function createState(themeMode: ThemeMode): AppState {
  const base = getInitialState();
  return {
    ...base,
    character: createTestCharacter(),
    quests: generateDailyQuests('2026-05-01').slice(0, 3),
    focusCommand: createDefaultFocusCommandData(),
    xpHistory: {
      '2026-04-30': 140,
      '2026-05-01': 220
    },
    settings: {
      ...base.settings,
      soundEnabled: false,
      themeMode
    }
  };
}

export function runThemeTypographyTests(): void {
  const results: string[] = [];

  // 1. ARISE Core (dark-cyber) lock check
  {
    const core = THEME_DEFINITIONS['dark-cyber'];
    assert(
      core.tokens.typography === undefined,
      'ARISE Core (dark-cyber) must NOT define custom typography overrides'
    );
    assert(core.tokens.background.primary === '#060608', 'ARISE Core canvas untouched');
    assert(core.tokens.accent.primary === '#DC2626', 'ARISE Core accent untouched');

    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf-8');
    assert(
      css.includes("@import url('https://fonts.cdnfonts.com/css/vcr-osd-mono');"),
      'VCR OSD Mono import preserved'
    );
    assert(
      css.includes('--font-display: "VCR OSD Mono", "JetBrains Mono", ui-monospace, monospace;'),
      'ARISE Core --font-display token preserved verbatim'
    );
    assert(
      css.includes(
        '.font-display {\n  font-family: "VCR OSD Mono", "JetBrains Mono", ui-monospace, monospace;\n  font-variant-numeric: tabular-nums;\n  letter-spacing: 0.04em;\n}'
      ),
      'ARISE Core base .font-display rule preserved verbatim'
    );
    assert(
      !css.includes('html[data-theme="dark-cyber"] .font-display'),
      'No override rule may target dark-cyber .font-display'
    );
    assert(
      !css.includes('html[data-theme]:not([data-theme="dark-cyber"]) .font-display'),
      'Typography overrides must be strictly scoped to neon-blue, monarch-purple, and white-standard'
    );
    results.push('PASS: ARISE Core VCR OSD Mono typography & base rules are 100% locked and untouched');
  }

  // 2. Exact theme-specific typography token verification
  {
    const sg = THEME_DEFINITIONS['neon-blue'].tokens.typography;
    assert(sg, 'Steel Graphite must define typography tokens');
    assert(sg!.display.startsWith("'Barlow Condensed'"), 'Steel Graphite headings must use Barlow Condensed');
    assert(sg!.body.startsWith("'Inter'"), 'Steel Graphite body must use Inter');
    assert(sg!.mono.startsWith("'IBM Plex Mono'"), 'Steel Graphite technical data must use IBM Plex Mono');

    const ss = THEME_DEFINITIONS['monarch-purple'].tokens.typography;
    assert(ss, 'Sovereign Slate must define typography tokens');
    assert(ss!.display.startsWith("'Space Grotesk'"), 'Sovereign Slate headings must use Space Grotesk');
    assert(ss!.body.startsWith("'DM Sans'"), 'Sovereign Slate body must use DM Sans');
    assert(ss!.mono.startsWith("'IBM Plex Mono'"), 'Sovereign Slate technical data must use IBM Plex Mono');

    const ws = THEME_DEFINITIONS['white-standard'].tokens.typography;
    assert(ws, 'White Standard must define typography tokens');
    assert(ws!.display.startsWith("'Manrope'"), 'White Standard headings must use Manrope');
    assert(ws!.body.startsWith("'Manrope'"), 'White Standard body must use Manrope');
    assert(ws!.mono.startsWith("'IBM Plex Mono'"), 'White Standard technical data must use IBM Plex Mono');

    results.push(
      'PASS: Steel Graphite (Barlow Condensed/Inter/IBM Plex Mono), Sovereign Slate (Space Grotesk/DM Sans/IBM Plex Mono), and White Standard (Manrope/Manrope/IBM Plex Mono) tokens verified'
    );
  }

  // 3. Verify locally bundled @fontsource font files exist and are loaded via main.tsx -> themeFonts.css
  {
    const mainTsx = fs.readFileSync(path.resolve(process.cwd(), 'src/main.tsx'), 'utf-8');
    const themeFontsCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/styles/themeFonts.css'),
      'utf-8'
    );
    assert(
      mainTsx.includes('./styles/themeFonts.css'),
      'src/main.tsx must load ./styles/themeFonts.css'
    );
    const requiredPackages = [
      'barlow-condensed',
      'inter',
      'space-grotesk',
      'dm-sans',
      'manrope',
      'ibm-plex-mono'
    ];
    for (const pkg of requiredPackages) {
      assert(
        themeFontsCss.includes(`@fontsource/${pkg}/`),
        `src/styles/themeFonts.css must import @fontsource/${pkg}`
      );
      const filesDir = path.resolve(process.cwd(), 'node_modules', '@fontsource', pkg, 'files');
      assert(fs.existsSync(filesDir), `@fontsource/${pkg}/files directory must exist`);
      const woff2Count = fs.readdirSync(filesDir).filter((f) => f.endsWith('.woff2')).length;
      assert(woff2Count > 0, `@fontsource/${pkg} must provide actual .woff2 font binaries`);
    }
    results.push('PASS: All 6 local @fontsource packages have real .woff2 binaries and are loaded via main.tsx -> themeFonts.css');
  }

  // 4. Verify CSS scoping covers headings, body, forms, navigation, technical data & SVG labels
  {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf-8');
    for (const themeId of ['neon-blue', 'monarch-purple', 'white-standard']) {
      assert(
        css.includes(`html[data-theme="${themeId}"] .font-display`),
        `index.css must scope .font-display typography for ${themeId}`
      );
      assert(
        css.includes(`html[data-theme="${themeId}"] .font-sans`),
        `index.css must scope .font-sans body typography for ${themeId}`
      );
      assert(
        css.includes(`html[data-theme="${themeId}"] .font-mono`),
        `index.css must scope .font-mono technical data typography for ${themeId}`
      );
      assert(
        css.includes(`html[data-theme="${themeId}"] h1`),
        `index.css must scope h1–h4 heading typography for ${themeId}`
      );
      assert(
        css.includes(`html[data-theme="${themeId}"] .tech-label`),
        `index.css must scope .tech-label for ${themeId}`
      );
    }
    results.push('PASS: Complete scoped CSS coverage verified across headings, body, forms, nav, mono data & SVG labels');
  }

  // 5. Verify SSR rendering & persistence across all 4 themes
  {
    const themes: ThemeMode[] = ['dark-cyber', 'neon-blue', 'monarch-purple', 'white-standard'];
    for (const mode of themes) {
      const state = createState(mode);
      const hydrated = normalizeHydratedAppState(JSON.parse(JSON.stringify(state)));
      assert(hydrated.settings.themeMode === mode, `Hydration preserves ${mode}`);

      const character = state.character!;
      const storeHtml = renderToStaticMarkup(
        React.createElement(
          ThemeProvider,
          { initialTheme: mode },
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
      assert(storeHtml.includes('System Themes'), `ThemeStoreView renders cleanly under ${mode}`);

      const settingsHtml = renderToStaticMarkup(
        React.createElement(
          ThemeProvider,
          { initialTheme: mode },
          React.createElement(SettingsView, {
            settings: state.settings,
            character,
            onUpdateSettings: () => {},
            onResetProgress: () => {},
            onImportState: () => {},
            fullState: state,
            soundEnabled: false,
            onUpdateLifeCalendarSettings: () => {}
          })
        )
      );
      assert(settingsHtml.includes('Theme Preset'), `SettingsView renders cleanly under ${mode}`);

      const dashHtml = renderToStaticMarkup(
        React.createElement(
          ThemeProvider,
          { initialTheme: mode },
          React.createElement(Dashboard, {
            character,
            quests: state.quests,
            streak: state.streak,
            achievements: state.achievements,
            inventory: state.inventory,
            missions: state.missions || [],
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
      assert(dashHtml.includes(character.name), `Dashboard renders cleanly under ${mode}`);

      const focusHtml = renderToStaticMarkup(
        React.createElement(
          ThemeProvider,
          { initialTheme: mode },
          React.createElement(FocusMode, {
            focusData: state.focusCommand!,
            quests: state.quests,
            goals: character.goals,
            ambitions: [],
            missions: state.missions || [],
            soundEnabled: false,
            onUpdateFocusData: () => {},
            onRecordFocusSession: () => {}
          })
        )
      );
      assert(focusHtml.includes('FOCUS COMMAND CENTER'), `FocusMode renders cleanly under ${mode}`);

      const questsHtml = renderToStaticMarkup(
        React.createElement(
          ThemeProvider,
          { initialTheme: mode },
          React.createElement(QuestsList, {
            quests: state.quests,
            bossBattle: state.bossBattle,
            character,
            onToggleQuest: () => {},
            onAddQuest: () => {},
            onRollQuests: () => {},
            soundEnabled: false,
            fullState: state
          })
        )
      );
      assert(questsHtml.length > 500, `QuestsList renders cleanly under ${mode}`);

      const analyticsHtml = renderToStaticMarkup(
        React.createElement(
          ThemeProvider,
          { initialTheme: mode },
          React.createElement(AnalyticsView, {
            character,
            xpHistory: state.xpHistory
          })
        )
      );
      assert(analyticsHtml.includes('Execution Velocity'), `AnalyticsView renders cleanly under ${mode}`);
    }
    results.push('PASS: All 4 themes render cleanly across Vault, Settings, Dashboard, Focus, Quests, and Analytics');
  }

  for (const line of results) {
    console.log(line);
  }
}

runThemeTypographyTests();
