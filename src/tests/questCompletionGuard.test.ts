import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  completeQuestTransaction,
  undoQuestCompletionTransaction,
  QUEST_UNDO_WINDOW_MS,
  getInitialState,
  getTodayDateString
} from '../utils/state';
import {
  QuestCompletionConfirmModal,
  QuestCompletionUndoToast
} from '../components/QuestCompletionGuard';
import { PWAInstallButton } from '../components/PWAInstallPrompt';
import * as PWAInstallPromptModule from '../components/PWAInstallPrompt';
import { AppState, Quest } from '../types';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function runTest(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}`);
    throw err;
  }
}

function createTestState(today: string): AppState {
  const base = getInitialState();
  const quests: Quest[] = [
    {
      id: `q_${today}_study`,
      text: '📚 DEEP STUDY: Study Organic Chemistry for 2 hours',
      difficulty: 'hard',
      category: 'Intelligence',
      completed: false,
      date: today,
      xpReward: 50,
      coinReward: 70
    },
    {
      id: `q_${today}_salah`,
      text: '🕋 PRAY ALL 5 OBLIGATORY SALAH ON TIME: Complete all 5 daily prayers',
      difficulty: 'hard',
      category: 'Faith',
      completed: false,
      date: today,
      xpReward: 50,
      coinReward: 50
    },
    {
      id: `q_${today}_levelup`,
      text: '🏋️ STRENGTH SESSION: Heavy compound workout',
      difficulty: 'extreme',
      category: 'Strength',
      completed: false,
      date: today,
      xpReward: 120,
      coinReward: 150
    }
  ];

  return {
    ...base,
    character: {
      name: 'Aria',
      avatar: '',
      createdAt: today,
      level: 1,
      rank: 'Rank E',
      xp: 0,
      xpNeeded: 100,
      hp: 100,
      maxHp: 100,
      energy: 50,
      maxEnergy: 50,
      coins: 200,
      activeTitle: 'The Practitioner',
      titles: ['The Practitioner'],
      equippedFrame: 'frame_default',
      unlockedFrames: ['frame_default'],
      unlockedThemes: ['dark-cyber'],
      stats: {
        Strength: { level: 1, xp: 0, xpNeeded: 50 },
        Agility: { level: 1, xp: 0, xpNeeded: 50 },
        Endurance: { level: 1, xp: 0, xpNeeded: 50 },
        Intelligence: { level: 1, xp: 0, xpNeeded: 50 },
        Discipline: { level: 1, xp: 0, xpNeeded: 50 },
        Charisma: { level: 1, xp: 0, xpNeeded: 50 },
        Knowledge: { level: 1, xp: 0, xpNeeded: 50 },
        Faith: { level: 1, xp: 0, xpNeeded: 50 },
        Vitality: { level: 1, xp: 0, xpNeeded: 50 },
        Business: { level: 1, xp: 0, xpNeeded: 50 }
      }
    },
    quests,
    settings: {
      ...base.settings,
      soundEnabled: false
    }
  };
}

export function runQuestCompletionGuardTests() {
  console.log('\n[Quest Completion Protection & PWA Popup Removal Tests]');
  const today = getTodayDateString();

  runTest('1. Confirmation dialog renders exact required copy and buttons before any reward occurs', () => {
    const state = createTestState(today);
    const quest = state.quests[0];

    const html = renderToStaticMarkup(
      React.createElement(QuestCompletionConfirmModal, {
        quest,
        onCancel: () => {},
        onConfirm: () => {}
      })
    );

    assert(html.includes('MARK MISSION AS COMPLETED?'), 'Dialog must display exact heading');
    assert(
      html.includes('Have you actually completed this commitment in real life?'),
      'Dialog must display exact real-life confirmation prompt'
    );
    assert(html.includes('CANCEL'), 'Dialog must display CANCEL button');
    assert(html.includes('YES, COMPLETE MISSION'), 'Dialog must display YES, COMPLETE MISSION button');
    assert(html.includes('+50 XP'), 'Dialog must preview XP reward');
    assert(html.includes('+70 CR'), 'Dialog must preview coin reward');

    // Verify original state remained completely untouched
    assert(state.quests[0].completed === false, 'Quest must remain incomplete prior to confirmation');
    assert(state.character!.coins === 200, 'Coins must not change prior to confirmation');
    assert(state.character!.xp === 0, 'XP must not change prior to confirmation');
  });

  runTest('2. Confirming completion awards exact XP and coins once and blocks duplicate completions', () => {
    const state = createTestState(today);
    const now = 1_700_000_000_000;
    const tx1 = completeQuestTransaction(state, `q_${today}_study`, now);

    assert(tx1.success === true, 'First completion must succeed');
    assert(tx1.receipt !== undefined, 'Completion must return a transactional receipt');
    assert(tx1.newState.quests[0].completed === true, 'Quest must be marked completed');
    // Under hardcore progression (Lv1 = 500 XP, Stat Lv1 = 150 XP), a single 50 XP quest awards exact coins (200 + 70 = 270) and stays Lv 1
    assert(tx1.newState.character!.coins === 270, `Expected 270 coins (200 + 70 quest reward), got ${tx1.newState.character!.coins}`);
    assert(tx1.newState.character!.level === 1, `Expected character level 1 (50/500 XP), got ${tx1.newState.character!.level}`);
    assert(tx1.newState.character!.xp === 50, `Expected character XP 50, got ${tx1.newState.character!.xp}`);
    assert(tx1.newState.xpHistory[today] === 50, `Expected 50 daily XP logged, got ${tx1.newState.xpHistory[today]}`);

    // Duplicate / rapid repeat click on already completed quest
    const txDuplicate = completeQuestTransaction(tx1.newState, `q_${today}_study`, now + 50);
    assert(txDuplicate.success === false, 'Repeated completion must fail');
    assert(txDuplicate.alreadyCompleted === true, 'Repeated completion must flag alreadyCompleted');
    assert(txDuplicate.newState.character!.coins === tx1.newState.character!.coins, 'Duplicate tap must never award extra coins');
    assert(txDuplicate.newState.character!.xp === tx1.newState.character!.xp, 'Duplicate tap must never award extra XP');
  });

  runTest('3. Undo toast renders exact MISSION COMPLETED copy with UNDO button', () => {
    const state = createTestState(today);
    const now = Date.now();
    const tx = completeQuestTransaction(state, `q_${today}_salah`, now);
    assert(tx.success && tx.receipt, 'Completion must succeed');

    const html = renderToStaticMarkup(
      React.createElement(QuestCompletionUndoToast, {
        receipt: tx.receipt,
        feedback: null,
        onUndo: () => {},
        onDismiss: () => {}
      })
    );

    assert(html.includes('MISSION COMPLETED'), 'Toast must display MISSION COMPLETED');
    assert(html.includes('UNDO'), 'Toast must include UNDO action button');
    assert(html.includes('+50 XP'), 'Toast must show awarded XP');
    assert(html.includes('+50 CR'), 'Toast must show awarded coins');
  });

  runTest('4. UNDO atomically reverses quest, XP, coins, level-ups, stat level-ups, and levelHistory with zero drift', () => {
    const baseState = createTestState(today);
    // Position character near Lv1->Lv2 (450/500 XP) and Strength near Lv1->Lv2 (100/150 XP) so +120 XP quest crosses both thresholds
    const state: AppState = {
      ...baseState,
      character: {
        ...baseState.character!,
        xp: 450,
        xpNeeded: 500,
        stats: {
          ...baseState.character!.stats,
          Strength: { level: 1, xp: 100, xpNeeded: 150 }
        }
      }
    };
    const now = 1_700_000_000_000;
    const tx = completeQuestTransaction(state, `q_${today}_levelup`, now);

    assert(tx.success && tx.receipt, 'Level-up quest completion must succeed');
    assert(tx.leveledUp === true, 'Quest crossing 500 XP threshold should trigger a level-up');
    assert(tx.newState.character!.level === 2, 'Character level should rise to 2');
    assert(tx.newState.character!.stats.Strength.level === 2, 'Strength level should rise to 2');
    assert((tx.newState.personalJourney?.levelHistory || []).length === 1, 'Level-up should record 1 levelHistory entry');
    assert(tx.newState.character!.coins > state.character!.coins + 150, 'Coins should include modest level-up reserve');

    // Undo within 10s window
    const undoRes = undoQuestCompletionTransaction(tx.newState, tx.receipt, now + 3_000);
    assert(undoRes.success === true, 'Undo within window must succeed');
    assert(undoRes.revertedExactSnapshot === true, 'Undo with no intervening actions must perform exact snapshot rollback');
    assert(undoRes.newState.quests.find(q => q.id === `q_${today}_levelup`)!.completed === false, 'Quest must be restored to incomplete');
    assert(undoRes.newState.character!.level === 1, 'Character level must be restored to 1');
    assert(undoRes.newState.character!.xp === 450, 'Character XP must be restored to 450');
    assert(undoRes.newState.character!.coins === 200, `Coins must be restored to 200, got ${undoRes.newState.character!.coins}`);
    assert(undoRes.newState.character!.stats.Strength.level === 1, 'Strength level must be restored to 1');
    assert(undoRes.newState.character!.stats.Strength.xp === 100, 'Strength XP must be restored to 100');
    assert((undoRes.newState.personalJourney?.levelHistory || []).length === 0, 'levelHistory must be rolled back on undo');
    assert((undoRes.newState.xpHistory[today] || 0) === 0, 'Daily xpHistory must be restored to 0');

    // Duplicate undo must be rejected
    const secondUndo = undoQuestCompletionTransaction(undoRes.newState, tx.receipt, now + 3_500);
    assert(secondUndo.success === false, 'Duplicate undo must be rejected');
    assert(secondUndo.reason === 'already_reverted', 'Duplicate undo must report already_reverted');
    assert(secondUndo.newState.character!.coins === 200, 'Duplicate undo must never deduct coins twice');
  });

  runTest('5. UNDO expires after 10 seconds and refuses unsafe rollback after dependent spend/claim', () => {
    const state = createTestState(today);
    const now = 1_700_000_000_000;
    const tx = completeQuestTransaction(state, `q_${today}_salah`, now);
    assert(tx.success && tx.receipt, 'Salah completion must succeed');

    // Expired undo
    const expiredUndo = undoQuestCompletionTransaction(
      tx.newState,
      tx.receipt,
      now + QUEST_UNDO_WINDOW_MS + 1
    );
    assert(expiredUndo.success === false && expiredUndo.reason === 'expired', 'Undo after 10s must fail as expired');

    // Dependent progression event: user spent credits after completion
    const spentState: AppState = {
      ...tx.newState,
      character: {
        ...tx.newState.character!,
        coins: 10 // Spent credits below awarded coinReward (50)
      }
    };
    const spentUndo = undoQuestCompletionTransaction(spentState, tx.receipt, now + 2_000);
    assert(
      spentUndo.success === false && spentUndo.reason === 'insufficient_balance',
      'Undo must refuse reversal if awarded credits were already spent'
    );
    assert(spentUndo.newState.character!.coins === 10, 'Failed undo must preserve existing balance without going negative');

    // Dependent progression event: user claimed a supply crate after completion
    const claimedState: AppState = {
      ...tx.newState,
      crateClaims: [
        ...(tx.newState.crateClaims || []),
        {
          claimKey: 'daily_claim_1',
          crateId: 'crate_common',
          sourceLabel: 'Daily Discipline Cache',
          claimedAt: new Date(now + 1_000).toISOString()
        }
      ]
    };
    const crateUndo = undoQuestCompletionTransaction(claimedState, tx.receipt, now + 2_000);
    assert(
      crateUndo.success === false && crateUndo.reason === 'dependent_event',
      'Undo must refuse reversal if a supply crate was claimed afterward'
    );
  });

  runTest('6. Completed quest state survives JSON persistence round-trip (refresh simulation)', () => {
    const state = createTestState(today);
    const tx = completeQuestTransaction(state, `q_${today}_salah`, 1_700_000_000_000);
    assert(tx.success, 'Completion must succeed');

    const serialized = JSON.stringify(tx.newState);
    const hydrated = JSON.parse(serialized) as AppState;
    const persistedQuest = hydrated.quests.find(q => q.id === `q_${today}_salah`);
    assert(persistedQuest?.completed === true, 'Persisted quest must remain completed after reload');
    assert(hydrated.character?.coins === tx.newState.character?.coins, 'Persisted coins must match');
    assert(hydrated.questPlanner?.worshipStreaks['Salah'] === 1, 'Persisted worship streak must match');
  });

  runTest('7. Floating installation instruction popup is completely removed while PWA button preserves native install', () => {
    assert(
      !('PWAInstallBanner' in PWAInstallPromptModule),
      'PWAInstallBanner export must be completely removed'
    );
    assert(
      !('AndroidInstallModal' in PWAInstallPromptModule),
      'AndroidInstallModal export must be completely removed'
    );

    // Sidebar and compact variants must render nothing when browser is not offering native install prompt
    const sidebarHtml = renderToStaticMarkup(
      React.createElement(PWAInstallButton, { variant: 'sidebar', soundEnabled: false })
    );
    assert(sidebarHtml === '', 'Sidebar PWA button must not render promotional UI when not natively installable');

    const settingsHtml = renderToStaticMarkup(
      React.createElement(PWAInstallButton, { variant: 'settings', soundEnabled: false })
    );
    assert(!settingsHtml.includes('Install Guide'), 'Settings PWA card must not contain Install Guide');
    assert(!settingsHtml.includes('Install ARISE on Device'), 'Floating banner headline must not appear');
    assert(settingsHtml.includes('Progressive Web App'), 'Settings should quietly preserve PWA status');
  });
}

runQuestCompletionGuardTests();
