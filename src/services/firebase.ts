import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  User
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  collection,
  addDoc,
  getDocFromServer,
  runTransaction
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  AppState,
  CrateMilestoneClaim,
  InventoryItem,
  SupplyCrateId,
  ThemeMode
} from '../types';
import {
  getThemeCatalogItem,
  isThemeUnlocked,
  ORIGIN_REQUIRED_FRAGMENTS,
  STANDARD_FREE_THEMES
} from '../data/themesData';
import {
  DEFAULT_FRAME_ID,
  evaluateFrameProgression,
  evaluateFramePurchaseEligibility,
  extractFrameEligibilityContext,
  getFrameCatalogItem,
  isFrameCoinPurchasable,
  isFrameOwned,
  resolveAuthorizedFrames
} from '../data/profileFramesData';
import { appendCoinTransaction } from '../data/progressionData';
import {
  claimEarnedCrateInState,
  getLocalDateKey
} from '../data/supplyCachesData';
import { openChest, CrateOpenLoot } from '../utils/state';

// Initialize Firebase App
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

// Firestore and Auth instances
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Google Auth Provider
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account'
});

// Standard Error Handling conforming to Firebase Skill specification
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('[Firestore Error]', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Connection Validation on Boot
export async function testFirestoreConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('[Firebase] Client is offline; offline cache active.');
    }
  }
}
testFirestoreConnection();

/**
 * Sign In with Google Popup
 */
export async function signInWithGoogle(): Promise<User> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error: any) {
    console.error('[Auth Error] Google Sign-in failed:', error);
    throw error;
  }
}

/**
 * Sign Out from Firebase
 */
export async function signOutUser(): Promise<void> {
  try {
    await firebaseSignOut(auth);
  } catch (error) {
    console.error('[Auth Error] Sign-out failed:', error);
    throw error;
  }
}

export interface CloudSaveData {
  gameState: AppState;
  avatar?: string;
  lastSyncedAt: string;
  email?: string;
  displayName?: string;
}

import { getAvatarFromStorage } from '../utils/avatarStorage';
import { DEFAULT_ARISE_AVATAR } from '../components/ProfileAvatar';

/**
 * Save user progression to Cloud Firestore
 */
export async function saveStateToCloud(
  user: User,
  state: AppState,
  avatarDataUrl?: string
): Promise<string> {
  const path = `users/${user.uid}`;
  const timestamp = new Date().toISOString();

  try {
    let resolvedAvatar = avatarDataUrl || state.character?.avatar || '';
    if (!resolvedAvatar || resolvedAvatar === DEFAULT_ARISE_AVATAR) {
      try {
        const localAvatar = await getAvatarFromStorage();
        if (localAvatar) {
          resolvedAvatar = localAvatar;
        }
      } catch {
        // Fallback non-fatal
      }
    }

    const stateToSave = {
      ...state,
      character: state.character
        ? {
            ...state.character,
            avatar: resolvedAvatar || state.character.avatar || DEFAULT_ARISE_AVATAR
          }
        : null
    };

    const rawDocData = {
      userId: user.uid,
      email: user.email || '',
      displayName: user.displayName || '',
      photoURL: user.photoURL || '',
      avatar: resolvedAvatar,
      gameState: stateToSave,
      lastSyncedAt: timestamp,
      updatedAt: timestamp
    };

    // Deep sanitize undefined values to guarantee Firestore compatibility
    const docData = JSON.parse(JSON.stringify(rawDocData));

    await setDoc(doc(db, 'users', user.uid), docData, { merge: true });

    // Also write a historical recovery snapshot
    try {
      const backupData = JSON.parse(JSON.stringify({
        userId: user.uid,
        level: state.character?.level || 1,
        rank: state.character?.rank || 'Rank E',
        gameState: stateToSave,
        createdAt: timestamp
      }));
      await addDoc(collection(db, 'users', user.uid, 'backups'), backupData);
    } catch {
      // Historical backup non-fatal
    }

    return timestamp;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Fetch existing cloud save from Cloud Firestore
 */
export async function fetchStateFromCloud(user: User): Promise<CloudSaveData | null> {
  const path = `users/${user.uid}`;
  try {
    const docRef = doc(db, 'users', user.uid);
    const snap = await getDoc(docRef);

    if (!snap.exists()) {
      return null;
    }

    const data = snap.data();
    const loadedGameState = data.gameState as AppState;
    if (loadedGameState && loadedGameState.character && data.avatar) {
      if (!loadedGameState.character.avatar || loadedGameState.character.avatar === DEFAULT_ARISE_AVATAR) {
        loadedGameState.character.avatar = data.avatar;
      }
    }

    return {
      gameState: loadedGameState,
      avatar: data.avatar,
      lastSyncedAt: data.lastSyncedAt || data.updatedAt || new Date().toISOString(),
      email: data.email,
      displayName: data.displayName
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export interface ThemeUnlockResult {
  success: boolean;
  coins: number;
  unlockedThemes: string[];
  alreadyUnlocked?: boolean;
  error?: string;
}

/**
 * Atomically unlock a coin-based Visual Layout Preset using server-authoritative Firestore state.
 * Never trusts client-side balance or price values.
 */
export async function unlockThemeWithTransaction(
  user: User,
  themeId: ThemeMode
): Promise<ThemeUnlockResult> {
  const path = `users/${user.uid}`;
  const catalogItem = getThemeCatalogItem(themeId);

  if (!catalogItem) {
    return { success: false, coins: 0, unlockedThemes: [], error: 'Preset not found in catalog.' };
  }

  if (catalogItem.id === 'origin-protocol' || catalogItem.category === 'Mythic') {
    return {
      success: false,
      coins: 0,
      unlockedThemes: [],
      error: 'Mythic preset requires 100 System Fragments and cannot be purchased with coins.'
    };
  }

  try {
    const result = await runTransaction(db, async (transaction) => {
      const userRef = doc(db, 'users', user.uid);
      const snap = await transaction.get(userRef);

      if (!snap.exists()) {
        throw new Error('PROFILE_NOT_SYNCED');
      }

      const data = snap.data();
      const serverGameState = data?.gameState as AppState | undefined;
      const serverChar = serverGameState?.character;

      if (!serverGameState || !serverChar) {
        throw new Error('CHARACTER_NOT_INITIALIZED');
      }

      const serverCoins = Number(serverChar.coins ?? 0);
      const rawUnlocked = Array.isArray(serverChar.unlockedThemes)
        ? serverChar.unlockedThemes
        : [...STANDARD_FREE_THEMES];
      const serverUnlocked = Array.from(new Set([...STANDARD_FREE_THEMES, ...rawUnlocked]));

      if (serverUnlocked.includes(themeId)) {
        return {
          success: true,
          coins: serverCoins,
          unlockedThemes: serverUnlocked,
          alreadyUnlocked: true
        };
      }

      if (!Number.isFinite(serverCoins) || serverCoins < catalogItem.price) {
        throw new Error(`INSUFFICIENT_COINS:${Math.max(0, serverCoins)}`);
      }

      const nextCoins = serverCoins - catalogItem.price;
      const nextUnlocked = [...serverUnlocked, themeId];
      const timestamp = new Date().toISOString();

      const updatedGameState = JSON.parse(
        JSON.stringify({
          ...serverGameState,
          character: {
            ...serverChar,
            coins: nextCoins,
            unlockedThemes: nextUnlocked
          }
        })
      );

      transaction.update(userRef, {
        gameState: updatedGameState,
        lastSyncedAt: timestamp,
        updatedAt: timestamp
      });

      return {
        success: true,
        coins: nextCoins,
        unlockedThemes: nextUnlocked,
        alreadyUnlocked: false
      };
    });

    return result;
  } catch (error: any) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.startsWith('INSUFFICIENT_COINS:')) {
      const serverBalance = Number(msg.split(':')[1] || 0);
      const shortfall = Math.max(1, catalogItem.price - serverBalance);
      return {
        success: false,
        coins: serverBalance,
        unlockedThemes: [],
        error: `Insufficient Coins: ${shortfall.toLocaleString()} more Coins required to unlock ${catalogItem.name}.`
      };
    }
    if (msg === 'PROFILE_NOT_SYNCED' || msg === 'CHARACTER_NOT_INITIALIZED') {
      return {
        success: false,
        coins: 0,
        unlockedThemes: [],
        error: 'Cloud profile not synchronized yet. Please wait a moment and try again.'
      };
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Atomically unlock the Mythic Origin Sovereign preset once 100 real fragments are verified on server.
 */
export async function unlockOriginThemeWithTransaction(
  user: User
): Promise<ThemeUnlockResult> {
  const path = `users/${user.uid}`;
  try {
    return await runTransaction(db, async (transaction) => {
      const userRef = doc(db, 'users', user.uid);
      const snap = await transaction.get(userRef);

      if (!snap.exists()) {
        return {
          success: false,
          coins: 0,
          unlockedThemes: [],
          error: 'Cloud profile not synchronized yet.'
        };
      }

      const data = snap.data();
      const serverGameState = data?.gameState as AppState | undefined;
      const serverChar = serverGameState?.character;

      if (!serverGameState || !serverChar) {
        return { success: false, coins: 0, unlockedThemes: [], error: 'Character missing.' };
      }

      const discoveredCount = Array.isArray(serverGameState.systemFragments)
        ? serverGameState.systemFragments.filter((f) => f.discoveryDate !== null).length
        : 0;

      const serverCoins = Number(serverChar.coins ?? 0);
      const rawUnlocked = Array.isArray(serverChar.unlockedThemes)
        ? serverChar.unlockedThemes
        : [...STANDARD_FREE_THEMES];
      const serverUnlocked = Array.from(new Set([...STANDARD_FREE_THEMES, ...rawUnlocked]));

      if (serverUnlocked.includes('origin-protocol')) {
        return {
          success: true,
          coins: serverCoins,
          unlockedThemes: serverUnlocked,
          alreadyUnlocked: true
        };
      }

      if (discoveredCount < ORIGIN_REQUIRED_FRAGMENTS) {
        return {
          success: false,
          coins: serverCoins,
          unlockedThemes: serverUnlocked,
          error: `${ORIGIN_REQUIRED_FRAGMENTS - discoveredCount} more System Fragments required (${discoveredCount}/100).`
        };
      }

      const nextUnlocked = [...serverUnlocked, 'origin-protocol'];
      const timestamp = new Date().toISOString();
      const updatedGameState = JSON.parse(
        JSON.stringify({
          ...serverGameState,
          character: {
            ...serverChar,
            unlockedThemes: nextUnlocked
          }
        })
      );

      transaction.update(userRef, {
        gameState: updatedGameState,
        lastSyncedAt: timestamp,
        updatedAt: timestamp
      });

      return {
        success: true,
        coins: serverCoins,
        unlockedThemes: nextUnlocked,
        alreadyUnlocked: false
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Persist the active preset selection to Firestore immediately after verifying ownership.
 */
export async function saveThemeSelectionToCloud(
  user: User,
  themeId: ThemeMode
): Promise<{ success: boolean; error?: string }> {
  const path = `users/${user.uid}`;
  try {
    return await runTransaction(db, async (transaction) => {
      const userRef = doc(db, 'users', user.uid);
      const snap = await transaction.get(userRef);

      if (!snap.exists()) {
        return { success: false, error: 'Cloud profile not synced yet.' };
      }

      const data = snap.data();
      const serverGameState = data?.gameState as AppState | undefined;
      const serverChar = serverGameState?.character;
      if (!serverGameState || !serverChar) {
        return { success: false, error: 'Character missing.' };
      }

      const serverUnlocked = Array.isArray(serverChar.unlockedThemes)
        ? serverChar.unlockedThemes
        : [...STANDARD_FREE_THEMES];
      const discoveredCount = Array.isArray(serverGameState.systemFragments)
        ? serverGameState.systemFragments.filter((f) => f.discoveryDate !== null).length
        : 0;

      if (!isThemeUnlocked(themeId, serverUnlocked, discoveredCount)) {
        return { success: false, error: 'This preset is locked.' };
      }

      const timestamp = new Date().toISOString();
      const updatedGameState = JSON.parse(
        JSON.stringify({
          ...serverGameState,
          settings: {
            ...serverGameState.settings,
            themeMode: themeId
          }
        })
      );

      transaction.update(userRef, {
        gameState: updatedGameState,
        lastSyncedAt: timestamp,
        updatedAt: timestamp
      });

      return { success: true };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface FrameTransactionResult {
  success: boolean;
  coins: number;
  unlockedFrames: string[];
  equippedFrame?: string;
  alreadyUnlocked?: boolean;
  error?: string;
}

/**
 * Atomically purchase a coin-purchasable Identity Frame using server-authoritative Firestore state.
 * Never trusts client-side balance or price values.
 */
export async function unlockFrameWithTransaction(
  user: User,
  frameId: string,
  autoEquip: boolean = false
): Promise<FrameTransactionResult> {
  const path = `users/${user.uid}`;
  const catalogItem = getFrameCatalogItem(frameId);

  if (!catalogItem) {
    return { success: false, coins: 0, unlockedFrames: [], error: 'Identity frame not found in catalog.' };
  }

  if (!isFrameCoinPurchasable(catalogItem) || typeof catalogItem.coinCost !== 'number') {
    return {
      success: false,
      coins: 0,
      unlockedFrames: [],
      error: `${catalogItem.name} cannot be purchased with coins (${catalogItem.unlockRequirement}).`
    };
  }

  const price = catalogItem.coinCost;

  try {
    return await runTransaction(db, async (transaction) => {
      const userRef = doc(db, 'users', user.uid);
      const snap = await transaction.get(userRef);

      if (!snap.exists()) {
        throw new Error('PROFILE_NOT_SYNCED');
      }

      const data = snap.data();
      const serverGameState = data?.gameState as AppState | undefined;
      const serverChar = serverGameState?.character;

      if (!serverGameState || !serverChar) {
        throw new Error('CHARACTER_NOT_INITIALIZED');
      }

      const ctx = extractFrameEligibilityContext(serverGameState);
      const { normalizedUnlocked } = resolveAuthorizedFrames(serverChar.unlockedFrames, ctx);
      const serverCoins = Number(serverChar.coins ?? 0);

      if (isFrameOwned(frameId, normalizedUnlocked)) {
        return {
          success: true,
          coins: serverCoins,
          unlockedFrames: normalizedUnlocked,
          equippedFrame: serverChar.equippedFrame || DEFAULT_FRAME_ID,
          alreadyUnlocked: true
        };
      }

      const purchaseEval = evaluateFramePurchaseEligibility(catalogItem, ctx);
      if (!purchaseEval.purchasable || !purchaseEval.eligible) {
        throw new Error(`ELIGIBILITY_NOT_MET:${purchaseEval.requirementError || catalogItem.unlockRequirement}`);
      }

      if (!Number.isFinite(serverCoins) || serverCoins < price) {
        throw new Error(`INSUFFICIENT_COINS:${Math.max(0, serverCoins)}`);
      }

      const nextCoins = serverCoins - price;
      const nextUnlocked = Array.from(new Set([...normalizedUnlocked, frameId]));
      const nextEquipped = autoEquip ? frameId : serverChar.equippedFrame || DEFAULT_FRAME_ID;
      const timestamp = new Date().toISOString();
      const nextTransactions = appendCoinTransaction(serverGameState.coinTransactions, {
        type: 'spend',
        amount: price,
        balanceAfter: nextCoins,
        source: `Identity Frame: ${catalogItem.name}`,
        referenceId: frameId,
        timestamp
      });

      const updatedGameState = JSON.parse(
        JSON.stringify({
          ...serverGameState,
          coinTransactions: nextTransactions,
          character: {
            ...serverChar,
            coins: nextCoins,
            unlockedFrames: nextUnlocked,
            equippedFrame: nextEquipped
          }
        })
      );

      transaction.update(userRef, {
        gameState: updatedGameState,
        lastSyncedAt: timestamp,
        updatedAt: timestamp
      });

      return {
        success: true,
        coins: nextCoins,
        unlockedFrames: nextUnlocked,
        equippedFrame: nextEquipped,
        alreadyUnlocked: false
      };
    });
  } catch (error: any) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.startsWith('ELIGIBILITY_NOT_MET:')) {
      return {
        success: false,
        coins: 0,
        unlockedFrames: [],
        error: msg.slice('ELIGIBILITY_NOT_MET:'.length)
      };
    }
    if (msg.startsWith('INSUFFICIENT_COINS:')) {
      const serverBalance = Number(msg.split(':')[1] || 0);
      const shortfall = Math.max(1, price - serverBalance);
      return {
        success: false,
        coins: serverBalance,
        unlockedFrames: [],
        error: `Insufficient Coins: ${shortfall.toLocaleString()} more Coins required to unlock ${catalogItem.name}.`
      };
    }
    if (msg === 'PROFILE_NOT_SYNCED' || msg === 'CHARACTER_NOT_INITIALIZED') {
      return {
        success: false,
        coins: 0,
        unlockedFrames: [],
        error: 'Cloud profile not synchronized yet. Please wait a moment and try again.'
      };
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Atomically claim a progression-based Identity Frame (level, streak, fragments, legacy relics)
 * after verifying the real progression requirements on server state.
 */
export async function claimProgressionFrameWithTransaction(
  user: User,
  frameId: string
): Promise<FrameTransactionResult> {
  const path = `users/${user.uid}`;
  const catalogItem = getFrameCatalogItem(frameId);

  if (!catalogItem) {
    return { success: false, coins: 0, unlockedFrames: [], error: 'Identity frame not found in catalog.' };
  }

  try {
    return await runTransaction(db, async (transaction) => {
      const userRef = doc(db, 'users', user.uid);
      const snap = await transaction.get(userRef);

      if (!snap.exists()) {
        return {
          success: false,
          coins: 0,
          unlockedFrames: [],
          error: 'Cloud profile not synchronized yet.'
        };
      }

      const data = snap.data();
      const serverGameState = data?.gameState as AppState | undefined;
      const serverChar = serverGameState?.character;
      if (!serverGameState || !serverChar) {
        return { success: false, coins: 0, unlockedFrames: [], error: 'Character missing.' };
      }

      const ctx = extractFrameEligibilityContext(serverGameState);
      const { normalizedUnlocked } = resolveAuthorizedFrames(serverChar.unlockedFrames, ctx);
      const serverCoins = Number(serverChar.coins ?? 0);

      if (isFrameOwned(frameId, normalizedUnlocked)) {
        return {
          success: true,
          coins: serverCoins,
          unlockedFrames: normalizedUnlocked,
          equippedFrame: serverChar.equippedFrame || DEFAULT_FRAME_ID,
          alreadyUnlocked: true
        };
      }

      const evalRes = evaluateFrameProgression(catalogItem, ctx);
      if (!evalRes.eligible) {
        return {
          success: false,
          coins: serverCoins,
          unlockedFrames: normalizedUnlocked,
          error: evalRes.requirementError || `Unlock requirement not met: ${catalogItem.unlockRequirement}`
        };
      }

      const nextUnlocked = Array.from(new Set([...normalizedUnlocked, frameId]));
      const timestamp = new Date().toISOString();
      const updatedGameState = JSON.parse(
        JSON.stringify({
          ...serverGameState,
          character: {
            ...serverChar,
            unlockedFrames: nextUnlocked
          }
        })
      );

      transaction.update(userRef, {
        gameState: updatedGameState,
        lastSyncedAt: timestamp,
        updatedAt: timestamp
      });

      return {
        success: true,
        coins: serverCoins,
        unlockedFrames: nextUnlocked,
        equippedFrame: serverChar.equippedFrame || DEFAULT_FRAME_ID,
        alreadyUnlocked: false
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Persist the equipped Identity Frame to Cloud Firestore immediately after validating ownership.
 */
export async function saveEquippedFrameToCloud(
  user: User,
  frameId: string
): Promise<{ success: boolean; equippedFrame?: string; unlockedFrames?: string[]; error?: string }> {
  const path = `users/${user.uid}`;
  const catalogItem = getFrameCatalogItem(frameId);

  if (!catalogItem) {
    return { success: false, error: 'Selected identity frame does not exist.' };
  }

  try {
    return await runTransaction(db, async (transaction) => {
      const userRef = doc(db, 'users', user.uid);
      const snap = await transaction.get(userRef);

      if (!snap.exists()) {
        return { success: false, error: 'Cloud profile not synced yet.' };
      }

      const data = snap.data();
      const serverGameState = data?.gameState as AppState | undefined;
      const serverChar = serverGameState?.character;
      if (!serverGameState || !serverChar) {
        return { success: false, error: 'Character missing.' };
      }

      const ctx = extractFrameEligibilityContext(serverGameState);
      const { normalizedUnlocked } = resolveAuthorizedFrames(serverChar.unlockedFrames, ctx);

      if (!isFrameOwned(frameId, normalizedUnlocked)) {
        return {
          success: false,
          error: `${catalogItem.name} is locked. Unlock it before equipping.`
        };
      }

      const timestamp = new Date().toISOString();
      const updatedGameState = JSON.parse(
        JSON.stringify({
          ...serverGameState,
          character: {
            ...serverChar,
            unlockedFrames: normalizedUnlocked,
            equippedFrame: frameId
          }
        })
      );

      transaction.update(userRef, {
        gameState: updatedGameState,
        lastSyncedAt: timestamp,
        updatedAt: timestamp
      });

      return {
        success: true,
        equippedFrame: frameId,
        unlockedFrames: normalizedUnlocked
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Atomically verify and claim the Founder Collection Cohort 001 allocation for a verified signed-in user.
 * Creates an immutable `founder_allocations/{uid}` record and updates `users/{uid}` in one transaction.
 */
export async function claimFounderAllocationWithTransaction(
  user: User
): Promise<FrameTransactionResult & { founderClaimed: boolean }> {
  const path = `founder_allocations/${user.uid}`;

  if (!user.emailVerified) {
    return {
      success: false,
      coins: 0,
      unlockedFrames: [],
      founderClaimed: false,
      error: 'A verified Google account is required for Founder Collection eligibility.'
    };
  }

  try {
    return await runTransaction(db, async (transaction) => {
      const userRef = doc(db, 'users', user.uid);
      const allocRef = doc(db, 'founder_allocations', user.uid);

      const [userSnap, allocSnap] = await Promise.all([
        transaction.get(userRef),
        transaction.get(allocRef)
      ]);

      if (!userSnap.exists()) {
        return {
          success: false,
          coins: 0,
          unlockedFrames: [],
          founderClaimed: false,
          error: 'Cloud profile not synchronized yet. Please try again in a moment.'
        };
      }

      const data = userSnap.data();
      const serverGameState = data?.gameState as AppState | undefined;
      const serverChar = serverGameState?.character;
      if (!serverGameState || !serverChar) {
        return {
          success: false,
          coins: 0,
          unlockedFrames: [],
          founderClaimed: false,
          error: 'Character profile not initialized.'
        };
      }

      const serverCoins = Number(serverChar.coins ?? 0);
      const alreadyClaimed = Boolean(serverGameState.founderClaimed) || allocSnap.exists();
      const nextUnlocked = Array.from(
        new Set([DEFAULT_FRAME_ID, ...(serverChar.unlockedFrames || []), 'frame_founder'])
      );
      const nextTitles = Array.from(new Set([...(serverChar.titles || []), 'System Founder']));
      const timestamp = new Date().toISOString();
      const today = timestamp.slice(0, 10);

      const nextFragments = Array.isArray(serverGameState.systemFragments)
        ? serverGameState.systemFragments.map((f) =>
            f.number === 1 && !f.discoveryDate ? { ...f, discoveryDate: today } : f
          )
        : serverGameState.systemFragments;

      if (!allocSnap.exists()) {
        transaction.set(allocRef, {
          userId: user.uid,
          cohort: 'COHORT_001',
          frameId: 'frame_founder',
          claimedAt: timestamp
        });
      }

      const updatedGameState = JSON.parse(
        JSON.stringify({
          ...serverGameState,
          founderClaimed: true,
          systemFragments: nextFragments,
          character: {
            ...serverChar,
            unlockedFrames: nextUnlocked,
            titles: nextTitles,
            activeTitle: alreadyClaimed ? serverChar.activeTitle : 'System Founder',
            equippedFrame: alreadyClaimed ? serverChar.equippedFrame || 'frame_founder' : 'frame_founder'
          }
        })
      );

      transaction.update(userRef, {
        gameState: updatedGameState,
        lastSyncedAt: timestamp,
        updatedAt: timestamp
      });

      return {
        success: true,
        coins: serverCoins,
        unlockedFrames: nextUnlocked,
        equippedFrame: updatedGameState.character.equippedFrame,
        founderClaimed: true,
        alreadyUnlocked: alreadyClaimed
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface CrateClaimTransactionResult {
  success: boolean;
  crateId?: SupplyCrateId;
  claim?: CrateMilestoneClaim;
  inventory?: InventoryItem[];
  crateClaims?: CrateMilestoneClaim[];
  alreadyClaimed?: boolean;
  error?: string;
}

/**
 * Atomically verify a merit-based Supply Cache milestone on authoritative server state
 * and grant +1 Supply Cache while recording its deterministic claimKey to prevent duplicates.
 */
export async function claimEarnedCrateWithTransaction(
  user: User,
  claimKey: string,
  todayKey: string = getLocalDateKey()
): Promise<CrateClaimTransactionResult> {
  const path = `users/${user.uid}`;

  try {
    return await runTransaction(db, async (transaction) => {
      const userRef = doc(db, 'users', user.uid);
      const snap = await transaction.get(userRef);

      if (!snap.exists()) {
        return {
          success: false,
          error: 'Cloud profile not synchronized yet. Please wait a moment and try again.'
        };
      }

      const data = snap.data();
      const serverGameState = data?.gameState as AppState | undefined;
      if (!serverGameState || !serverGameState.character) {
        return {
          success: false,
          error: 'Operative profile not initialized.'
        };
      }

      const claimRes = claimEarnedCrateInState(serverGameState, claimKey, todayKey);
      if (!claimRes.success) {
        return {
          success: false,
          alreadyClaimed: claimRes.alreadyClaimed,
          error: claimRes.error || 'Milestone requirement not verified.'
        };
      }

      const timestamp = new Date().toISOString();
      const updatedGameState = JSON.parse(JSON.stringify(claimRes.newState));

      transaction.update(userRef, {
        gameState: updatedGameState,
        lastSyncedAt: timestamp,
        updatedAt: timestamp
      });

      return {
        success: true,
        crateId: claimRes.crateId,
        claim: claimRes.claim,
        inventory: updatedGameState.inventory,
        crateClaims: updatedGameState.crateClaims,
        alreadyClaimed: false
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface CrateOpenTransactionResult {
  success: boolean;
  loot: CrateOpenLoot | null;
  newState?: AppState;
  error?: string;
}

/**
 * Atomically validate ownership (>= 1 crate), consume exactly 1 Supply Cache,
 * grant truthful non-duplicate rewards, and append the opening record to crateHistory.
 */
export async function openSupplyCrateWithTransaction(
  user: User,
  crateId: SupplyCrateId
): Promise<CrateOpenTransactionResult> {
  const path = `users/${user.uid}`;

  try {
    return await runTransaction(db, async (transaction) => {
      const userRef = doc(db, 'users', user.uid);
      const snap = await transaction.get(userRef);

      if (!snap.exists()) {
        return {
          success: false,
          loot: null,
          error: 'Cloud profile not synchronized yet. Please wait a moment and try again.'
        };
      }

      const data = snap.data();
      const serverGameState = data?.gameState as AppState | undefined;
      if (!serverGameState || !serverGameState.character) {
        return {
          success: false,
          loot: null,
          error: 'Operative profile not initialized.'
        };
      }

      const openRes = openChest(serverGameState, crateId);
      if (!openRes.success || !openRes.loot) {
        return {
          success: false,
          loot: null,
          error: openRes.error || 'You do not own an available supply cache of this tier.'
        };
      }

      const timestamp = new Date().toISOString();
      const updatedGameState = JSON.parse(JSON.stringify(openRes.newState)) as AppState;

      transaction.update(userRef, {
        gameState: updatedGameState,
        lastSyncedAt: timestamp,
        updatedAt: timestamp
      });

      return {
        success: true,
        loot: openRes.loot,
        newState: updatedGameState
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}


