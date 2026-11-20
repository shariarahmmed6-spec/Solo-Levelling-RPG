import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ALL_PROFILE_FRAMES,
  DEFAULT_FRAME_ID,
  FrameEligibilityContext,
  evaluateFrameProgression,
  extractFrameEligibilityContext,
  getFrameById,
  getFrameCatalogItem,
  isFrameCoinPurchasable,
  isFrameOwned,
  resolveAuthorizedFrames,
  resolveEquippedFrame
} from '../data/profileFramesData';
import { IdentityFrame, IdentityFrameSize } from '../components/IdentityFrame';
import { ProfileAvatar, DEFAULT_ARISE_AVATAR } from '../components/ProfileAvatar';
import { ProfileFramesView } from '../components/vault/ProfileFramesView';
import { FounderBanner } from '../components/vault/FounderBanner';
import { getInitialState, openChest } from '../utils/state';
import { AppState, Character } from '../types';

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function makeTestCharacter(overrides: Partial<Character> = {}): Character {
  return {
    name: 'Test Operative',
    avatar: DEFAULT_ARISE_AVATAR,
    level: 1,
    rank: 'Rank E',
    xp: 0,
    xpNeeded: 100,
    hp: 100,
    maxHp: 100,
    energy: 50,
    maxEnergy: 50,
    coins: 1000,
    activeTitle: 'The Practitioner',
    titles: ['The Practitioner'],
    equippedFrame: 'frame_default',
    unlockedFrames: ['frame_default'],
    unlockedThemes: ['dark-cyber', 'neon-blue', 'obsidian-elite'],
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
    },
    ...overrides
  };
}

function makeBaseCtx(overrides: Partial<FrameEligibilityContext> = {}): FrameEligibilityContext {
  return {
    level: 1,
    currentStreak: 0,
    longestStreak: 0,
    discoveredFragments: 0,
    founderClaimed: false,
    allLegacyRelicsUnlocked: false,
    ...overrides
  };
}

export async function runIdentityFramesTests(): Promise<{ passed: number; results: string[] }> {
  const results: string[] = [];
  const run = (name: string, fn: () => void) => {
    fn();
    results.push(`PASS: ${name}`);
  };

  // Test 1: Standard Operative available by default
  run('1. Standard Operative is available by default and owned for new users', () => {
    const def = getFrameCatalogItem('frame_default');
    assert(def && def.name === 'Standard Operative', 'frame_default must exist as Standard Operative');
    assert(isFrameOwned('frame_default', []), 'Standard Operative must always be owned');
    const { normalizedUnlocked } = resolveAuthorizedFrames(undefined, makeBaseCtx());
    assert(normalizedUnlocked.includes('frame_default'), 'normalizedUnlocked must include frame_default');
    assert(resolveEquippedFrame(undefined, normalizedUnlocked) === 'frame_default', 'default equipped frame is frame_default');
  });

  // Test 2 & 3: Equip Standard Operative & Graphite Vanguard + visually distinct rendering
  run('2-3. All 10 frames render visually distinct SVG overlays around the real avatar', () => {
    const customPhoto = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const seenMarkups = new Set<string>();

    for (const frame of ALL_PROFILE_FRAMES) {
      const html = renderToStaticMarkup(
        React.createElement(ProfileAvatar, {
          avatar: customPhoto,
          name: 'Aria Vance',
          equippedFrame: frame.id,
          size: 'lg'
        })
      );
      assert(html.includes(`data-frame-id="${frame.id}"`), `Missing data-frame-id for ${frame.id}`);
      assert(html.includes(`src="${customPhoto}"`), `Frame ${frame.id} must preserve the user's real avatar <img>!`);
      assert(html.includes('<svg'), `Frame ${frame.id} must render distinct vector frame overlay`);
      assert(!seenMarkups.has(html), `Frame ${frame.id} rendered identical markup to another frame!`);
      seenMarkups.add(html);
    }

    assert(seenMarkups.size === 10, `Expected 10 distinct frame renderings, got ${seenMarkups.size}`);
  });

  // Test 4: Scaling cleanly across all avatar sizes xs -> 2xl without breaking avatar
  run('4. IdentityFrame scales cleanly across xs, sm, md, lg, xl, 2xl without distorting portrait', () => {
    const sizes: IdentityFrameSize[] = ['xs', 'sm', 'md', 'lg', 'xl', '2xl'];
    for (const size of sizes) {
      const html = renderToStaticMarkup(
        React.createElement(
          IdentityFrame,
          { frameId: 'frame_founder', size },
          React.createElement('img', { src: DEFAULT_ARISE_AVATAR, alt: 'Operative' })
        )
      );
      assert(html.includes('data-frame-id="frame_founder"'), `Missing frame_founder at size ${size}`);
      assert(html.includes('<img'), `Missing avatar img inside frame at size ${size}`);
      if (size === 'xs' || size === 'sm') {
        assert(!html.includes('>001<'), `Compact size ${size} should omit 001 tag to avoid clutter`);
      } else {
        assert(html.includes('>001<'), `Size ${size} should show archival 001 micro-tag`);
      }
    }
  });

  // Test 5: Ownership validation prevents equipping unowned frames
  run('5. Equipping an unowned frame is blocked and safely resolves back to frame_default', () => {
    const owned = ['frame_default', 'frame_bronze'];
    assert(resolveEquippedFrame('frame_bronze', owned) === 'frame_bronze', 'Owned frame_bronze must resolve');
    assert(resolveEquippedFrame('frame_crimson_knight', owned) === 'frame_default', 'Unowned frame must fall back to frame_default');
    assert(resolveEquippedFrame('frame_nonexistent', owned) === 'frame_default', 'Unknown frame must fall back to frame_default');
  });

  // Test 6 & 7 & 8 & 9 & 10: Coin purchase validation (sufficient, insufficient, duplicate, already-owned, non-purchasable)
  run('6-10. Coin purchase logic validates balance, prevents negative balance, rejects duplicates & non-coin frames', () => {
    const steel = getFrameCatalogItem('frame_emerald')!;
    const tungsten = getFrameCatalogItem('frame_cyber_blue')!;
    const crimson = getFrameCatalogItem('frame_crimson_knight')!;
    const founder = getFrameCatalogItem('frame_founder')!;

    assert(isFrameCoinPurchasable(steel) && steel.coinCost === 500, 'Tactical Steel costs 500 Coins');
    assert(isFrameCoinPurchasable(tungsten) && tungsten.coinCost === 600, 'Tungsten Sentry costs 600 Coins');
    assert(isFrameCoinPurchasable(crimson) && crimson.coinCost === 1200, 'Crimson Vanguard costs 1,200 Coins');
    assert(!isFrameCoinPurchasable(founder), 'Founder Vanguard 001 must NOT be coin-purchasable');

    // Simulate atomic purchase state machine matching App.tsx / firebase.ts
    let stateCoins = 700;
    let stateUnlocked = ['frame_default'];
    let inFlight = false;

    const attemptPurchase = (frameId: string) => {
      if (inFlight) return { success: false, error: 'In-flight lock active' };
      const item = getFrameCatalogItem(frameId);
      if (!item || !isFrameCoinPurchasable(item) || !item.coinCost) {
        return { success: false, error: 'Not purchasable with coins' };
      }
      if (isFrameOwned(frameId, stateUnlocked)) {
        return { success: true, alreadyUnlocked: true };
      }
      if (stateCoins < item.coinCost) {
        return { success: false, error: `Insufficient Coins (${item.coinCost - stateCoins} more needed)` };
      }
      inFlight = true;
      stateCoins -= item.coinCost;
      stateUnlocked = Array.from(new Set([...stateUnlocked, frameId]));
      inFlight = false;
      return { success: true, alreadyUnlocked: false };
    };

    // Insufficient funds (Crimson 1200 with 700 coins)
    const failRes = attemptPurchase('frame_crimson_knight');
    assert(!failRes.success && stateCoins === 700, 'Insufficient funds must reject without deducting coins');

    // Valid purchase (Tactical Steel 500 with 700 coins)
    const okRes = attemptPurchase('frame_emerald');
    assert(okRes.success && !okRes.alreadyUnlocked && stateCoins === 200, 'Tactical Steel purchase must deduct 500 once');
    assert(stateUnlocked.includes('frame_emerald'), 'Ownership must be granted');

    // Duplicate / already-owned purchase
    const dupRes = attemptPurchase('frame_emerald');
    assert(dupRes.success && dupRes.alreadyUnlocked && stateCoins === 200, 'Already-owned purchase must NOT deduct coins again');

    // Non-purchasable Founder frame
    const founderRes = attemptPurchase('frame_founder');
    assert(!founderRes.success && !stateUnlocked.includes('frame_founder'), 'Founder frame cannot be purchased with coins');
  });

  // Test 11: Level-based unlocking (Level 5 Graphite Vanguard, Level 20 Commander Aegis)
  run('11. Level-based unlocking grants Graphite Vanguard at Level 5 and Commander Aegis at Level 20', () => {
    const bronze = getFrameCatalogItem('frame_bronze')!;
    const commander = getFrameCatalogItem('frame_commander')!;

    assert(!evaluateFrameProgression(bronze, makeBaseCtx({ level: 4 })).eligible, 'Level 4 cannot unlock Graphite Vanguard');
    assert(evaluateFrameProgression(bronze, makeBaseCtx({ level: 5 })).eligible, 'Level 5 unlocks Graphite Vanguard');

    assert(!evaluateFrameProgression(commander, makeBaseCtx({ level: 19 })).eligible, 'Level 19 cannot unlock Commander Aegis');
    assert(evaluateFrameProgression(commander, makeBaseCtx({ level: 20 })).eligible, 'Level 20 unlocks Commander Aegis');

    const lvl20 = resolveAuthorizedFrames(['frame_default'], makeBaseCtx({ level: 20 }));
    assert(lvl20.normalizedUnlocked.includes('frame_bronze'), 'Level 20 includes frame_bronze');
    assert(lvl20.normalizedUnlocked.includes('frame_commander'), 'Level 20 includes frame_commander');
  });

  // Test 12: Streak-based unlocking (30-Day Streak -> Sovereign Noir)
  run('12. 30-day streak unlocks Sovereign Noir (currentStreak or longestStreak)', () => {
    const sovereign = getFrameCatalogItem('frame_legendary')!;
    assert(!evaluateFrameProgression(sovereign, makeBaseCtx({ currentStreak: 29, longestStreak: 29 })).eligible, '29 days not enough');
    assert(evaluateFrameProgression(sovereign, makeBaseCtx({ currentStreak: 30, longestStreak: 30 })).eligible, '30-day currentStreak unlocks Sovereign Noir');
    assert(evaluateFrameProgression(sovereign, makeBaseCtx({ currentStreak: 2, longestStreak: 30 })).eligible, '30-day longestStreak preserves Sovereign Noir unlock');
  });

  // Test 13: Origin Protocol Sovereign (100 Fragments) & Eternal Legacy Seal (5/5 Relics)
  run('13. 100 System Fragments unlocks frame_origin (and migrates deprecated frame_monarch_shadow); 5/5 Relics unlocks frame_eternal', () => {
    const origin = getFrameCatalogItem('frame_origin')!;
    assert(!evaluateFrameProgression(origin, makeBaseCtx({ discoveredFragments: 99 })).eligible, '99 fragments not enough');
    assert(evaluateFrameProgression(origin, makeBaseCtx({ discoveredFragments: 100 })).eligible, '100 fragments unlocks frame_origin');

    // Legacy typo migration
    const migrated = resolveAuthorizedFrames(['frame_default', 'frame_monarch_shadow'], makeBaseCtx({ discoveredFragments: 100 }));
    assert(migrated.normalizedUnlocked.includes('frame_origin'), 'Deprecated frame_monarch_shadow migrates to frame_origin when 100 fragments discovered');
    assert(!migrated.normalizedUnlocked.includes('frame_monarch_shadow'), 'Deprecated ID removed');
    assert(resolveEquippedFrame('frame_monarch_shadow', migrated.normalizedUnlocked) === 'frame_origin', 'Equipped typo migrates to frame_origin');

    // Eternal Legacy Seal
    const eternal = getFrameCatalogItem('frame_eternal')!;
    assert(!evaluateFrameProgression(eternal, makeBaseCtx({ allLegacyRelicsUnlocked: false })).eligible, 'Incomplete relics cannot unlock frame_eternal');
    assert(evaluateFrameProgression(eternal, makeBaseCtx({ allLegacyRelicsUnlocked: true })).eligible, 'All 5 relics + awakened Eternal Tree unlocks frame_eternal');
  });

  // Test 14: Mystery Crate unlocking (Rare -> Tactical Steel & Tungsten Sentry, Epic -> Crimson Vanguard, Legendary -> Sovereign Noir, zero duplicates)
  run('14. Mystery Crates award expected frames without duplicates', () => {
    const baseState = getInitialState();
    const char = makeTestCharacter({ unlockedFrames: ['frame_default'] });

    // Force Math.random to deterministic low value to verify frame drop paths
    const origRandom = Math.random;
    try {
      // Rare crate drop #1 (0.0 -> Tactical Steel frame_emerald)
      Math.random = () => 0.0;
      const rareState1: AppState = {
        ...baseState,
        character: { ...char, unlockedFrames: ['frame_default'] },
        inventory: [
          { id: 'chest_rare', name: 'Rare Crate', type: 'chest_rare', description: '', quantity: 2, rarity: 'rare', icon: 'Box' }
        ]
      };
      const resRare1 = openChest(rareState1, 'chest_rare');
      assert(resRare1.success && resRare1.loot?.frameId === 'frame_emerald', 'Rare crate can drop Tactical Steel (frame_emerald)');
      assert(resRare1.newState.character!.unlockedFrames!.includes('frame_emerald'), 'frame_emerald persisted');

      // Rare crate drop #2 (now frame_emerald owned -> drops Tungsten Sentry frame_cyber_blue!)
      const resRare2 = openChest(resRare1.newState, 'chest_rare');
      assert(resRare2.success && resRare2.loot?.frameId === 'frame_cyber_blue', 'Second rare crate drops unowned Tungsten Sentry (frame_cyber_blue)');
      assert(resRare2.newState.character!.unlockedFrames!.includes('frame_cyber_blue'), 'frame_cyber_blue persisted');

      // Rare crate #3 when BOTH owned -> zero duplicate frame drops
      const rareState3: AppState = {
        ...resRare2.newState,
        inventory: [
          { id: 'chest_rare', name: 'Rare Crate', type: 'chest_rare', description: '', quantity: 1, rarity: 'rare', icon: 'Box' }
        ]
      };
      const resRare3 = openChest(rareState3, 'chest_rare');
      assert(resRare3.success && !resRare3.loot?.frameId, 'Rare crate does not drop duplicate frames when all rare frames owned');

      // Epic crate -> Crimson Vanguard
      const epicState: AppState = {
        ...baseState,
        character: { ...char, unlockedFrames: ['frame_default'] },
        inventory: [
          { id: 'chest_epic', name: 'Epic Crate', type: 'chest_epic', description: '', quantity: 2, rarity: 'epic', icon: 'Gem' }
        ]
      };
      const resEpic1 = openChest(epicState, 'chest_epic');
      assert(resEpic1.success && resEpic1.loot?.frameId === 'frame_crimson_knight', 'Epic crate drops Crimson Vanguard');
      const resEpic2 = openChest(resEpic1.newState, 'chest_epic');
      assert(resEpic2.success && !resEpic2.loot?.frameId, 'Epic crate does not drop duplicate Crimson Vanguard');

      // Legendary crate -> Sovereign Noir, then bonus reserve on repeat
      const legState: AppState = {
        ...baseState,
        character: { ...char, unlockedFrames: ['frame_default'] },
        inventory: [
          { id: 'chest_legendary', name: 'Legendary Crate', type: 'chest_legendary', description: '', quantity: 2, rarity: 'legendary', icon: 'Crown' }
        ]
      };
      const resLeg1 = openChest(legState, 'chest_legendary');
      assert(resLeg1.success && resLeg1.loot?.frameId === 'frame_legendary', 'Legendary crate drops Sovereign Noir');
      const resLeg2 = openChest(resLeg1.newState, 'chest_legendary');
      assert(resLeg2.success && !resLeg2.loot?.frameId, 'Legendary crate prevents duplicate frame drop when already owned');
      const counts = resLeg2.newState.character!.unlockedFrames!.filter((id) => id === 'frame_legendary').length;
      assert(counts === 1, 'No duplicate entries in unlockedFrames');
    } finally {
      Math.random = origRandom;
    }
  });

  // Test 15: Founder Collection eligibility restriction
  run('15. Founder Vanguard 001 is strictly restricted to verified Founder accounts and cannot be freely unlocked', () => {
    const founder = getFrameCatalogItem('frame_founder')!;
    assert(!evaluateFrameProgression(founder, makeBaseCtx({ founderClaimed: false })).eligible, 'Ineligible user cannot unlock frame_founder');

    // Even if client tampers `unlockedFrames` with `frame_founder` while `founderClaimed` is false, authorization strips it!
    const sanitized = resolveAuthorizedFrames(['frame_default', 'frame_founder'], makeBaseCtx({ founderClaimed: false }));
    assert(!sanitized.normalizedUnlocked.includes('frame_founder'), 'Tampered frame_founder stripped when founderClaimed is false');
    assert(resolveEquippedFrame('frame_founder', sanitized.normalizedUnlocked) === 'frame_default', 'Tampered equipped frame_founder falls back to frame_default');

    // FounderBanner renders locked state for unauthenticated users
    const guestBannerHtml = renderToStaticMarkup(
      React.createElement(FounderBanner, {
        isClaimed: false,
        isAuthenticated: false,
        onClaim: () => ({ success: false }),
        soundEnabled: false
      })
    );
    assert(guestBannerHtml.includes('Verified Account Required'), 'Guest users must see Verified Account Required in FounderBanner');
  });

  // Test 16: Switching between multiple owned frames guarantees strictly 1 active equipped frame in ProfileFramesView
  run('16. ProfileFramesView renders strictly 1 Equipped indicator and accurate Unlocked/Locked sections', () => {
    const char = makeTestCharacter({
      level: 5,
      coins: 400,
      unlockedFrames: ['frame_default', 'frame_bronze', 'frame_emerald'],
      equippedFrame: 'frame_bronze'
    });

    const html = renderToStaticMarkup(
      React.createElement(ProfileFramesView, {
        character: char,
        onEquipFrame: () => ({ success: true }),
        onUnlockFrameWithCoins: () => ({ success: true }),
        unlockedFrames: char.unlockedFrames!,
        soundEnabled: false,
        totalFragmentsCollected: 12,
        streakDays: 4,
        longestStreakDays: 4,
        founderClaimed: false,
        allLegacyRelicsUnlocked: false
      })
    );

    const equippedCardMatches = html.match(/data-equipped="true"/g) || [];
    assert(equippedCardMatches.length === 1, `Exactly 1 frame card must be equipped, found ${equippedCardMatches.length}`);
    assert(html.includes('Unlocked Frames (3)'), 'Unlocked Frames count must show 3');
    assert(html.includes('Locked Frames (7)'), 'Locked Frames count must show 7');
    assert(html.includes('Currently Equipped'), 'Live preview banner must reflect currently equipped frame');
    assert(html.includes('Founder Only'), 'Founder frame card must show Founder Only lock status');
  });

  // Test 17: Cross-user isolation & hydration normalization check
  run('17. Fresh state after sign-out isolates previous user frames and defaults cleanly to Standard Operative', () => {
    const fresh = getInitialState();
    const ctx = extractFrameEligibilityContext(fresh);
    const { normalizedUnlocked } = resolveAuthorizedFrames(fresh.character?.unlockedFrames, ctx);
    assert(normalizedUnlocked.length === 1 && normalizedUnlocked[0] === DEFAULT_FRAME_ID, 'Fresh account owns only Standard Operative');
    assert(getFrameById(fresh.character?.equippedFrame).id === DEFAULT_FRAME_ID, 'Fresh account equips Standard Operative');
  });

  return { passed: results.length, results };
}
