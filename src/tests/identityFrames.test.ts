import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ALL_PROFILE_FRAMES,
  DEFAULT_FRAME_ID,
  FrameEligibilityContext,
  evaluateFrameProgression,
  evaluateFramePurchaseEligibility,
  extractFrameEligibilityContext,
  getFrameById,
  getFrameCatalogItem,
  isFrameCoinPurchasable,
  isFrameOwned,
  resolveAuthorizedFrames,
  resolveEquippedFrame
} from '../data/profileFramesData';
import { IdentityFrame, IdentityFrameSize } from '../components/IdentityFrame';
import { PremiumFrameSvg, PREMIUM_SVG_FRAME_IDS } from '../components/frames/PremiumFrameSvg';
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

  // Test 2 & 3: Equip Standard Operative & Graphite Vanguard + visually distinct rendering for all 19 frames
  run('2-3. All 19 frames render visually distinct SVG overlays around the untouched real avatar', () => {
    const customPhoto = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const seenMarkups = new Set<string>();

    assert(ALL_PROFILE_FRAMES.length === 19, `Expected 19 total frames (10 original + 9 ultra-premium), got ${ALL_PROFILE_FRAMES.length}`);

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

    assert(seenMarkups.size === 19, `Expected 19 distinct frame renderings, got ${seenMarkups.size}`);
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

  // Test 6 & 7 & 8 & 9 & 10: Prestige Coin pricing & progression eligibility validation
  run('6-10. Coin purchase logic enforces prestige prices, progression eligibility, prevents negative balance & rejects duplicates/non-coin frames', () => {
    const bronze = getFrameCatalogItem('frame_bronze')!;
    const steel = getFrameCatalogItem('frame_emerald')!;
    const tungsten = getFrameCatalogItem('frame_cyber_blue')!;
    const crimson = getFrameCatalogItem('frame_crimson_knight')!;
    const commander = getFrameCatalogItem('frame_commander')!;
    const legendary = getFrameCatalogItem('frame_legendary')!;
    const founder = getFrameCatalogItem('frame_founder')!;

    assert(isFrameCoinPurchasable(bronze) && bronze.coinCost === 1500, 'Common Graphite Vanguard costs 1,500 Coins');
    assert(isFrameCoinPurchasable(steel) && steel.coinCost === 3500, 'Rare Tactical Steel costs 3,500 Coins');
    assert(isFrameCoinPurchasable(tungsten) && tungsten.coinCost === 3500, 'Rare Tungsten Sentry costs 3,500 Coins');
    assert(isFrameCoinPurchasable(crimson) && crimson.coinCost === 7500, 'Epic Crimson Vanguard costs 7,500 Coins');
    assert(isFrameCoinPurchasable(legendary) && legendary.coinCost === 15000, 'Legendary Sovereign Noir costs 15,000 Coins');
    assert(!isFrameCoinPurchasable(commander), 'Commander Aegis (Lv. 20 progression) must NOT be coin-purchasable');
    assert(!isFrameCoinPurchasable(founder), 'Founder Vanguard 001 must NOT be coin-purchasable');

    // Simulate atomic purchase state machine matching App.tsx / firebase.ts
    let stateCoins = 4000;
    let stateUnlocked = ['frame_default'];
    let inFlight = false;
    let userCtx = makeBaseCtx({ level: 3 });

    const attemptPurchase = (frameId: string) => {
      if (inFlight) return { success: false, error: 'In-flight lock active' };
      const item = getFrameCatalogItem(frameId);
      if (!item || !isFrameCoinPurchasable(item) || !item.coinCost) {
        return { success: false, error: 'Not purchasable with coins' };
      }
      if (isFrameOwned(frameId, stateUnlocked)) {
        return { success: true, alreadyUnlocked: true };
      }
      const gate = evaluateFramePurchaseEligibility(item, userCtx);
      if (!gate.eligible) {
        return { success: false, error: gate.requirementError || 'Progression requirement not met' };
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

    // Unmet progression gate (Rare Tactical Steel requires Lv 5 even with 4,000 coins)
    const gateFail = attemptPurchase('frame_emerald');
    assert(!gateFail.success && stateCoins === 4000, 'Unmet level gate must reject without deducting coins');

    // Meet Lv 5 gate, insufficient funds for Epic Crimson (7,500 with 4,000 coins)
    userCtx = makeBaseCtx({ level: 15 });
    const failRes = attemptPurchase('frame_crimson_knight');
    assert(!failRes.success && stateCoins === 4000, 'Insufficient funds must reject without deducting coins');

    // Valid purchase (Rare Tactical Steel 3,500 with 4,000 coins at Lv 15)
    const okRes = attemptPurchase('frame_emerald');
    assert(okRes.success && !okRes.alreadyUnlocked && stateCoins === 500, 'Tactical Steel purchase must deduct 3,500 once');
    assert(stateUnlocked.includes('frame_emerald'), 'Ownership must be granted');

    // Duplicate / already-owned purchase
    const dupRes = attemptPurchase('frame_emerald');
    assert(dupRes.success && dupRes.alreadyUnlocked && stateCoins === 500, 'Already-owned purchase must NOT deduct coins again');

    // Non-purchasable Founder frame
    const founderRes = attemptPurchase('frame_founder');
    assert(!founderRes.success && !stateUnlocked.includes('frame_founder'), 'Founder frame cannot be purchased with coins');
  });

  // Test 11: Level-based progression unlocking (Level 20 Commander Aegis; Common frame_bronze is coin-purchasable)
  run('11. Level-based progression unlocking grants Commander Aegis at Level 20 without auto-granting coin-only frames', () => {
    const bronze = getFrameCatalogItem('frame_bronze')!;
    const commander = getFrameCatalogItem('frame_commander')!;

    assert(!evaluateFrameProgression(bronze, makeBaseCtx({ level: 5 })).eligible, 'Common Graphite Vanguard is coin-purchasable (1,500 CR), not auto-granted');
    assert(!evaluateFrameProgression(commander, makeBaseCtx({ level: 19 })).eligible, 'Level 19 cannot unlock Commander Aegis');
    assert(evaluateFrameProgression(commander, makeBaseCtx({ level: 20 })).eligible, 'Level 20 unlocks Commander Aegis');

    const lvl20 = resolveAuthorizedFrames(['frame_default'], makeBaseCtx({ level: 20 }));
    assert(lvl20.normalizedUnlocked.includes('frame_commander'), 'Level 20 automatically includes frame_commander');
  });

  // Test 12: Legendary Sovereign Noir dual progression gate (Lv 30 + 30-day streak OR 5 achievements)
  run('12. Legendary Sovereign Noir requires Level 30 AND (30-day streak OR 5 unlocked achievements) for purchase eligibility', () => {
    const sovereign = getFrameCatalogItem('frame_legendary')!;
    assert(!evaluateFramePurchaseEligibility(sovereign, makeBaseCtx({ level: 29, currentStreak: 30, longestStreak: 30 })).eligible, 'Level 29 cannot buy Sovereign Noir even with 30-day streak');
    assert(!evaluateFramePurchaseEligibility(sovereign, makeBaseCtx({ level: 30, currentStreak: 29, longestStreak: 29, unlockedAchievementsCount: 4 })).eligible, 'Level 30 alone without 30d streak or 5 achievements is not enough');
    assert(evaluateFramePurchaseEligibility(sovereign, makeBaseCtx({ level: 30, currentStreak: 30, longestStreak: 30 })).eligible, 'Level 30 + 30-day streak satisfies Sovereign Noir gate');
    assert(evaluateFramePurchaseEligibility(sovereign, makeBaseCtx({ level: 30, currentStreak: 2, longestStreak: 30 })).eligible, 'Level 30 + 30-day longestStreak satisfies Sovereign Noir gate');
    assert(evaluateFramePurchaseEligibility(sovereign, makeBaseCtx({ level: 30, unlockedAchievementsCount: 5 })).eligible, 'Level 30 + 5 achievements satisfies Sovereign Noir gate');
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
    assert(html.includes('Locked Frames (16)'), 'Locked Frames count must show 16 (19 total - 3 unlocked)');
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

  // Test 18: All 9 new ultra-premium SVG frames render bespoke 3:4 portrait layered vectors and honor forceStatic pausing
  run('18. All 9 new ultra-premium SVG frames render unique 3:4 layered SVGs with forceStatic pausing', () => {
    const premiumFrames = ALL_PROFILE_FRAMES.filter((f) => f.premiumSvg);
    assert(premiumFrames.length === 9, `Expected 9 ultra-premium frames, got ${premiumFrames.length}`);
    assert(PREMIUM_SVG_FRAME_IDS.size === 9, `Expected PREMIUM_SVG_FRAME_IDS size 9, got ${PREMIUM_SVG_FRAME_IDS.size}`);

    const seenSvgs = new Set<string>();
    for (const frame of premiumFrames) {
      const animatedHtml = renderToStaticMarkup(
        React.createElement(PremiumFrameSvg, {
          frameId: frame.id,
          size: 'xl',
          showcase: true
        })
      );
      assert(animatedHtml.includes('viewBox="0 0 120 160"'), `${frame.id} must use exact 3:4 portrait viewBox 0 0 120 160`);
      assert(animatedHtml.includes('<defs>'), `${frame.id} must define layered SVG gradients/filters`);
      assert(!seenSvgs.has(animatedHtml), `${frame.id} produced duplicate SVG markup`);
      seenSvgs.add(animatedHtml);

      const staticHtml = renderToStaticMarkup(
        React.createElement(PremiumFrameSvg, {
          frameId: frame.id,
          size: 'xl',
          forceStatic: true
        })
      );
      assert(staticHtml.includes('data-paused="true"'), `${frame.id} must pause animations when forceStatic is true`);
    }
    assert(seenSvgs.size === 9, 'All 9 ultra-premium frames rendered distinct layered SVGs');
  });

  // Test 19: New ultra-premium progression & lifetime economy gates (including 3 non-purchasable progression-only frames)
  run('19. Ultra-premium frames enforce lifetime coin/relic/fragment gates and non-purchasable guards', () => {
    const voidSov = getFrameCatalogItem('frame_void_sovereign')!;
    const eclipse = getFrameCatalogItem('frame_eclipse_warden')!;
    const eternalSov = getFrameCatalogItem('frame_eternal_sovereign')!;
    const obsidianMonarch = getFrameCatalogItem('frame_obsidian_monarch')!;
    const aurum = getFrameCatalogItem('frame_aurum_dominion')!;

    // 3 progression-only frames must NOT be coin-purchasable
    assert(!isFrameCoinPurchasable(voidSov), 'Void Sovereign must be progression-only (not purchasable)');
    assert(!isFrameCoinPurchasable(eclipse), 'Eclipse Warden must be progression-only (not purchasable)');
    assert(!isFrameCoinPurchasable(eternalSov), 'Eternal Sovereign must be progression-only (not purchasable)');

    // Void Sovereign: 50 fragments + Lv 25
    assert(!evaluateFrameProgression(voidSov, makeBaseCtx({ level: 25, discoveredFragments: 49 })).eligible, '49 fragments cannot unlock Void Sovereign');
    assert(!evaluateFrameProgression(voidSov, makeBaseCtx({ level: 24, discoveredFragments: 50 })).eligible, 'Level 24 cannot unlock Void Sovereign');
    assert(evaluateFrameProgression(voidSov, makeBaseCtx({ level: 25, discoveredFragments: 50 })).eligible, 'Lv 25 + 50 fragments unlocks Void Sovereign');

    // Eclipse Warden: 60d streak + 15 achievements + 3 relics
    assert(
      !evaluateFrameProgression(
        eclipse,
        makeBaseCtx({ longestStreak: 60, unlockedAchievementsCount: 15, unlockedRelicsCount: 2 })
      ).eligible,
      '2 relics cannot unlock Eclipse Warden'
    );
    assert(
      evaluateFrameProgression(
        eclipse,
        makeBaseCtx({ longestStreak: 60, unlockedAchievementsCount: 15, unlockedRelicsCount: 3 })
      ).eligible,
      '60d streak + 15 achievements + 3 relics unlocks Eclipse Warden'
    );

    // Eternal Sovereign: Lv 50 + 5 relics + 75 fragments + 100,000 lifetime coins
    const eternalFail = evaluateFrameProgression(
      eternalSov,
      makeBaseCtx({ level: 50, unlockedRelicsCount: 5, discoveredFragments: 75, lifetimeCoinsEarned: 99999 })
    );
    assert(!eternalFail.eligible && (eternalFail.gates?.length || 0) === 4, 'Eternal Sovereign requires 100k lifetime coins and exposes 4 progress gates');
    assert(
      evaluateFrameProgression(
        eternalSov,
        makeBaseCtx({ level: 50, unlockedRelicsCount: 5, discoveredFragments: 75, lifetimeCoinsEarned: 100000 })
      ).eligible,
      'All 4 Eternal Sovereign gates met unlocks Eternal Sovereign'
    );

    // Coin-gated ultra-premium frames check lifetime coins + level + streak
    assert(isFrameCoinPurchasable(obsidianMonarch) && obsidianMonarch.coinCost === 18000, 'Obsidian Monarch costs 18,000 CR');
    assert(
      !evaluateFramePurchaseEligibility(
        obsidianMonarch,
        makeBaseCtx({ level: 35, longestStreak: 45, lifetimeCoinsEarned: 20000 })
      ).eligible,
      'Obsidian Monarch blocks purchase below 35,000 lifetime coins'
    );
    assert(
      evaluateFramePurchaseEligibility(
        obsidianMonarch,
        makeBaseCtx({ level: 35, longestStreak: 45, lifetimeCoinsEarned: 35000 })
      ).eligible,
      'Obsidian Monarch allows purchase when Lv 35 + 45d streak + 35,000 lifetime coins met'
    );
    assert(
      evaluateFramePurchaseEligibility(
        aurum,
        makeBaseCtx({ level: 30, lifetimeCoinsEarned: 75000 })
      ).eligible,
      'Aurum Dominion allows purchase when Lv 30 + 75,000 lifetime coins met'
    );
  });

  return { passed: results.length, results };
}
