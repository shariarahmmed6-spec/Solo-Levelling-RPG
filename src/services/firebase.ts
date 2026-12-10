import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  signInWithCredential,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  User
} from 'firebase/auth';
import { Capacitor } from '@capacitor/core';
import {
  getFirestore,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  collection,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  getDocFromServer,
  runTransaction,
  writeBatch,
  QueryDocumentSnapshot,
  DocumentData
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  AppState,
  CrateMilestoneClaim,
  FocusRunningAggregates,
  FocusSessionRecord,
  InventoryItem,
  PersonalTask,
  SupplyCrateId,
  ThemeMode,
  UserGoal
} from '../types';
import {
  applySessionToRunningAggregates,
  deriveSessionActivityKey,
  sanitizeFocusRunningAggregates
} from '../data/focusAnalyticsData';
import {
  GoalReconciliationSummary,
  normalizeUserGoals,
  reconcileGoalsAndQuests
} from '../data/goalManagementData';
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
  getSystemFragmentStats,
  isFragmentDiscovered,
  normalizeSystemFragments
} from '../data/systemFragmentsData';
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

export type GoogleAuthErrorKind = 'cancelled' | 'network' | 'failed';

export interface FormattedGoogleAuthError {
  kind: GoogleAuthErrorKind;
  message: string;
}

/**
 * Classifies Google Sign-In errors across Web Firebase Auth and Capacitor Android native flows
 * into clear user-facing messages (cancelled, no network, or failed).
 */
export function formatGoogleAuthError(error: unknown): FormattedGoogleAuthError {
  const errObj = (error && typeof error === 'object' ? error : {}) as {
    code?: unknown;
    message?: unknown;
    authErrorKind?: unknown;
  };
  const code = typeof errObj.code === 'string' ? errObj.code.toLowerCase() : '';
  const message =
    typeof errObj.message === 'string'
      ? errObj.message
      : error instanceof Error
        ? error.message
        : String(error || '');
  const lowerMsg = message.toLowerCase();

  // Preserve pre-classified error if re-passed by a caller
  if (
    errObj.authErrorKind === 'cancelled' ||
    errObj.authErrorKind === 'network' ||
    errObj.authErrorKind === 'failed'
  ) {
    return {
      kind: errObj.authErrorKind,
      message: message || 'Google sign-in failed. Please try again.'
    };
  }

  // 1. User cancelled sign-in (Web popup closed or Android Credential Manager / Google Sign-In cancelled)
  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    code === 'auth/user-cancelled' ||
    code === 'auth/cancelled-by-user' ||
    code === '12501' ||
    code === '16' ||
    lowerMsg.includes('cancel') ||
    lowerMsg.includes('user dismissed') ||
    lowerMsg.includes('12501') ||
    lowerMsg.includes('getcredentialcancellationexception')
  ) {
    return {
      kind: 'cancelled',
      message: 'Google sign-in was cancelled.'
    };
  }

  // 2. Network / offline failure
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (
    isOffline ||
    code === 'auth/network-request-failed' ||
    code === '7' ||
    lowerMsg.includes('network') ||
    lowerMsg.includes('no internet') ||
    lowerMsg.includes('unable to resolve host') ||
    lowerMsg.includes('failed to connect') ||
    lowerMsg.includes('timed out') ||
    lowerMsg.includes('timeout')
  ) {
    return {
      kind: 'network',
      message: 'No internet connection. Check your network and try again.'
    };
  }

  // 3. Specific actionable failure modes
  if (code === 'auth/popup-blocked') {
    return {
      kind: 'failed',
      message: 'Google sign-in popup was blocked by your browser. Allow popups and try again.'
    };
  }

  if (
    lowerMsg.includes('no credentials available') ||
    lowerMsg.includes('nocredentialexception') ||
    lowerMsg.includes('no google account')
  ) {
    return {
      kind: 'failed',
      message: 'No Google account found on this device. Add a Google account in Android Settings and try again.'
    };
  }

  if (
    lowerMsg.includes('developer_error') ||
    lowerMsg.includes('12500') ||
    /\b10:/.test(lowerMsg)
  ) {
    return {
      kind: 'failed',
      message: 'Google sign-in failed due to an Android app configuration mismatch. Check SHA-1 and google-services.json.'
    };
  }

  return {
    kind: 'failed',
    message: 'Google sign-in failed. Please try again.'
  };
}

/**
 * Sign In with Google.
 * - Native (Capacitor Android/iOS): uses native @capacitor-firebase/authentication Google Sign-In
 *   to obtain an ID token and signs into the existing Firebase JS SDK via signInWithCredential().
 * - Web: preserves the existing signInWithPopup() flow unchanged.
 */
export async function signInWithGoogle(): Promise<User> {
  try {
    if (Capacitor.isNativePlatform()) {
      const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
      const result = await FirebaseAuthentication.signInWithGoogle();
      const idToken = result.credential?.idToken;
      if (!idToken || typeof idToken !== 'string') {
        const tokenErr = new Error('Google sign-in did not return an ID token.') as Error & { code?: string };
        tokenErr.code = 'auth/missing-id-token';
        throw tokenErr;
      }

      const credential = GoogleAuthProvider.credential(idToken);
      const userCredential = await signInWithCredential(auth, credential);
      return userCredential.user;
    }

    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error: unknown) {
    const classified = formatGoogleAuthError(error);
    const rawCode =
      error && typeof error === 'object' && typeof (error as { code?: unknown }).code === 'string'
        ? (error as { code: string }).code
        : undefined;
    console.error(
      '[Auth Error] Google Sign-in failed:',
      classified.kind,
      rawCode || (error instanceof Error ? error.message : 'unknown')
    );

    const normalized = new Error(classified.message) as Error & {
      code?: string;
      authErrorKind?: GoogleAuthErrorKind;
    };
    normalized.code =
      rawCode ||
      (classified.kind === 'cancelled'
        ? 'auth/cancelled-by-user'
        : classified.kind === 'network'
          ? 'auth/network-request-failed'
          : 'auth/google-signin-failed');
    normalized.authErrorKind = classified.kind;
    throw normalized;
  }
}

/**
 * Sign Out from Firebase JS SDK and (on native Capacitor platforms) from the native plugin.
 */
export async function signOutUser(): Promise<void> {
  let webError: unknown = null;
  let nativeError: unknown = null;

  try {
    await firebaseSignOut(auth);
  } catch (error) {
    webError = error;
  }

  if (Capacitor.isNativePlatform()) {
    try {
      const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
      await FirebaseAuthentication.signOut();
    } catch (error) {
      nativeError = error;
    }
  }

  if (webError || nativeError) {
    const err = webError || nativeError;
    console.error('[Auth Error] Sign-out failed:', err instanceof Error ? err.message : String(err));
    throw err;
  }
}

export interface CloudSaveData {
  gameState: AppState;
  avatar?: string;
  lastSyncedAt: string;
  email?: string;
  displayName?: string;
  goalsSubcollectionAuthoritative?: boolean;
  personalTasksSubcollectionAuthoritative?: boolean;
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
      displayName: data.displayName,
      goalsSubcollectionAuthoritative: Boolean(data.goalsSubcollectionAuthoritative),
      personalTasksSubcollectionAuthoritative: Boolean(data.personalTasksSubcollectionAuthoritative)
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

      const discoveredCount = getSystemFragmentStats(serverGameState.systemFragments).foundCount;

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
      const discoveredCount = getSystemFragmentStats(serverGameState.systemFragments).foundCount;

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

      const nextFragments = normalizeSystemFragments(serverGameState.systemFragments).map((f) =>
        f.number === 1 && !isFragmentDiscovered(f) ? { ...f, discoveryDate: today } : f
      );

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

/**
 * Persists a validated, immutable Focus Command Center session record under
 * `/users/{uid}/focus_sessions/{sessionId}` AND atomically updates running daily and
 * per-activity aggregates under `/users/{uid}/focus_aggregates/summary` (idempotent).
 */
export async function recordFocusSessionToCloud(
  user: User,
  session: FocusSessionRecord
): Promise<boolean> {
  if (!user?.uid || !session?.id) return false;
  const path = `users/${user.uid}/focus_sessions/${session.id}`;
  try {
    const sessionRef = doc(db, 'users', user.uid, 'focus_sessions', session.id);
    const aggRef = doc(db, 'users', user.uid, 'focus_aggregates', 'summary');

    const plannedMinutes = Math.max(1, Math.min(240, Math.round(session.plannedMinutes)));
    const maxSec = plannedMinutes * 60 + 5;
    const actualFocusedSeconds = Math.max(0, Math.min(maxSec, Math.round(session.actualFocusedSeconds)));
    const actualFocusedMinutes = Math.round((actualFocusedSeconds / 60) * 10) / 10;
    const activityKey = deriveSessionActivityKey(session).slice(0, 160);

    const payload: Record<string, unknown> = {
      id: session.id.slice(0, 128),
      userId: user.uid,
      date: session.date.slice(0, 10),
      taskTitle: (session.taskTitle || 'Focused Deep Work').slice(0, 160),
      category: (session.category || 'Personal Development').slice(0, 60),
      sessionType: session.sessionType,
      phase: 'focus',
      plannedMinutes,
      actualFocusedSeconds,
      actualFocusedMinutes,
      startedAt: session.startedAt.slice(0, 40),
      endedAt: session.endedAt.slice(0, 40),
      status: session.status,
      activityKey,
      xpAwarded: Math.max(0, Math.min(150, Math.round(session.xpAwarded || 0))),
      coinsAwarded: Math.max(0, Math.min(45, Math.round(session.coinsAwarded || 0)))
    };

    if (session.linkedGoalId) payload.linkedGoalId = session.linkedGoalId.slice(0, 128);
    if (session.linkedGoalTitle) payload.linkedGoalTitle = session.linkedGoalTitle.slice(0, 160);
    if (session.linkedMissionId) payload.linkedMissionId = session.linkedMissionId.slice(0, 128);
    if (session.linkedQuestId) payload.linkedQuestId = session.linkedQuestId.slice(0, 128);
    if (session.linkedTaskId) payload.linkedTaskId = session.linkedTaskId.slice(0, 128);

    const normalizedForAgg: FocusSessionRecord = {
      ...session,
      userId: user.uid,
      plannedMinutes,
      actualFocusedSeconds,
      actualFocusedMinutes,
      activityKey
    };

    await runTransaction(db, async (tx) => {
      const [sessionSnap, aggSnap] = await Promise.all([tx.get(sessionRef), tx.get(aggRef)]);
      if (!sessionSnap.exists()) {
        tx.set(sessionRef, payload);
      }

      const existingAgg = aggSnap.exists()
        ? sanitizeFocusRunningAggregates(aggSnap.data() as Partial<FocusRunningAggregates>, user.uid)
        : undefined;

      const updatedAgg = applySessionToRunningAggregates(existingAgg, normalizedForAgg, user.uid);
      const cleanAggPayload = JSON.parse(
        JSON.stringify({
          id: 'summary',
          userId: user.uid,
          version: updatedAgg.version,
          updatedAt: updatedAgg.updatedAt,
          totalCompletedSeconds: updatedAgg.totalCompletedSeconds,
          totalInterruptedSeconds: updatedAgg.totalInterruptedSeconds,
          totalCompletedSessions: updatedAgg.totalCompletedSessions,
          totalInterruptedSessions: updatedAgg.totalInterruptedSessions,
          daily: updatedAgg.daily,
          activities: updatedAgg.activities,
          accountedSessionIds: updatedAgg.accountedSessionIds
        })
      );
      tx.set(aggRef, cleanAggPayload);
    });

    return true;
  } catch (error) {
    console.warn('[Firebase] Non-fatal focus session ledger write error:', path, error);
    return false;
  }
}

/**
 * Reads the single compact Focus Command running aggregate document without scanning session docs.
 */
export async function fetchFocusAggregatesFromCloud(
  user: User
): Promise<FocusRunningAggregates | null> {
  if (!user?.uid) return null;
  const path = `users/${user.uid}/focus_aggregates/summary`;
  try {
    const aggRef = doc(db, 'users', user.uid, 'focus_aggregates', 'summary');
    const snap = await getDoc(aggRef);
    if (!snap.exists()) return null;
    return sanitizeFocusRunningAggregates(snap.data() as Partial<FocusRunningAggregates>, user.uid);
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.GET, path);
    }
    console.warn('[Firebase] Non-fatal focus aggregates read warning:', error);
    return null;
  }
}

/**
 * Persists normalized running aggregates (used for idempotent backfill/sync on sign-in).
 */
export async function syncFocusAggregatesToCloud(
  user: User,
  aggregates: FocusRunningAggregates
): Promise<boolean> {
  if (!user?.uid) return false;
  const path = `users/${user.uid}/focus_aggregates/summary`;
  try {
    const aggRef = doc(db, 'users', user.uid, 'focus_aggregates', 'summary');
    const sanitized = sanitizeFocusRunningAggregates(aggregates, user.uid);
    const payload = JSON.parse(
      JSON.stringify({
        id: 'summary',
        userId: user.uid,
        version: sanitized.version,
        updatedAt: sanitized.updatedAt,
        totalCompletedSeconds: sanitized.totalCompletedSeconds,
        totalInterruptedSeconds: sanitized.totalInterruptedSeconds,
        totalCompletedSessions: sanitized.totalCompletedSessions,
        totalInterruptedSessions: sanitized.totalInterruptedSessions,
        daily: sanitized.daily,
        activities: sanitized.activities,
        accountedSessionIds: sanitized.accountedSessionIds
      })
    );
    await setDoc(aggRef, payload);
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
    console.warn('[Firebase] Non-fatal focus aggregates write warning:', error);
    return false;
  }
}

export interface PagedFocusSessionsResult {
  sessions: FocusSessionRecord[];
  nextCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

/**
 * Pages the immutable `/users/{uid}/focus_sessions` log using Firestore cursor pagination
 * (`orderBy('startedAt', 'desc')` + `startAfter` + `limit`), never reading every session at once.
 */
export async function fetchFocusSessionsPageFromCloud(
  user: User,
  options?: {
    pageSize?: number;
    cursor?: QueryDocumentSnapshot<DocumentData> | null;
    activityKey?: string;
    groupBy?: 'task' | 'goal_category';
  }
): Promise<PagedFocusSessionsResult> {
  if (!user?.uid) {
    return { sessions: [], nextCursor: null, hasMore: false };
  }
  const pageSize = Math.max(1, Math.min(50, options?.pageSize ?? 15));
  const path = `users/${user.uid}/focus_sessions`;

  try {
    const sessionsCol = collection(db, 'users', user.uid, 'focus_sessions');
    const collected: FocusSessionRecord[] = [];
    let currentCursor = options?.cursor || null;
    let hasMore = true;
    let rounds = 0;

    // Fetch up to 4 batches when filtering for a specific activity so UI gets a full page cleanly
    const maxRounds = options?.activityKey ? 4 : 1;

    while (hasMore && collected.length < pageSize && rounds < maxRounds) {
      rounds += 1;
      const fetchLimit = options?.activityKey ? Math.min(40, pageSize * 2) : pageSize + 1;
      const constraints = currentCursor
        ? [orderBy('startedAt', 'desc'), startAfter(currentCursor), limit(fetchLimit)]
        : [orderBy('startedAt', 'desc'), limit(fetchLimit)];

      const snap = await getDocs(query(sessionsCol, ...constraints));
      if (snap.empty) {
        hasMore = false;
        break;
      }

      const docs = snap.docs;
      const reachedEnd = docs.length < fetchLimit;
      const pageDocs = !options?.activityKey && docs.length > pageSize ? docs.slice(0, pageSize) : docs;

      for (const d of pageDocs) {
        const raw = d.data() as FocusSessionRecord;
        const normalized: FocusSessionRecord = {
          ...raw,
          activityKey: deriveSessionActivityKey(raw)
        };
        if (options?.activityKey) {
          if (options.groupBy === 'goal_category') {
            const gTitle = normalized.linkedGoalTitle?.trim();
            const gId = normalized.linkedGoalId?.trim();
            const gKey = gId
              ? `goal:${gId}`
              : gTitle
                ? `goal_title:${gTitle.toLowerCase()}`
                : `cat:${(normalized.category || 'Personal Development').trim().toLowerCase()}`;
            if (gKey === options.activityKey) {
              collected.push(normalized);
            }
          } else if (normalized.activityKey === options.activityKey) {
            collected.push(normalized);
          }
        } else {
          collected.push(normalized);
        }
      }

      currentCursor = pageDocs[pageDocs.length - 1] || currentCursor;
      hasMore = !reachedEnd && (options?.activityKey ? true : docs.length > pageSize);
      if (reachedEnd) break;
    }

    return {
      sessions: collected,
      nextCursor: currentCursor,
      hasMore
    };
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
    console.warn('[Firebase] Paged focus sessions query warning:', error);
    return { sessions: [], nextCursor: null, hasMore: false };
  }
}

function buildValidatedUserGoalPayload(userId: string, goal: UserGoal): Record<string, unknown> {
  const nowIso = new Date().toISOString();
  const status = goal.status === 'paused' || goal.status === 'archived' ? goal.status : 'active';
  const payload: Record<string, unknown> = {
    id: goal.id.slice(0, 128),
    userId,
    text: goal.text.trim().slice(0, 140),
    category: goal.category,
    priority: Math.max(1, Math.min(50, Math.floor(goal.priority || 1))),
    missionName: (goal.missionName || 'Personal Sovereignty Protocol').trim().slice(0, 100),
    status,
    isPrimary: status === 'active' ? Boolean(goal.isPrimary) : false,
    createdAt: (goal.createdAt || nowIso).slice(0, 40),
    updatedAt: (goal.updatedAt || nowIso).slice(0, 40)
  };

  if (goal.description && goal.description.trim().length > 0) {
    payload.description = goal.description.trim().slice(0, 500);
  }
  if (goal.target && goal.target.trim().length > 0) {
    payload.target = goal.target.trim().slice(0, 200);
  }
  if (status === 'paused') {
    payload.pausedAt = (goal.pausedAt || nowIso).slice(0, 40);
  }
  if (status === 'archived') {
    payload.archivedAt = (goal.archivedAt || nowIso).slice(0, 40);
  }

  return payload;
}

/**
 * Persists a single user goal under `/users/{uid}/goals/{goalId}` strictly owned by `user.uid`.
 */
export async function syncUserGoalToCloud(
  user: User,
  goal: UserGoal
): Promise<void> {
  if (!user?.uid || !goal?.id) return;
  const path = `users/${user.uid}/goals/${goal.id}`;
  try {
    const goalRef = doc(db, 'users', user.uid, 'goals', goal.id);
    const payload = buildValidatedUserGoalPayload(user.uid, goal);
    await setDoc(goalRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Syncs all goals in the user's unified goal list to `/users/{uid}/goals/{goalId}`.
 */
export async function syncAllUserGoalsToCloud(
  user: User,
  goals: UserGoal[]
): Promise<void> {
  if (!user?.uid || !Array.isArray(goals)) return;
  for (const goal of goals) {
    if (!goal?.id) continue;
    await syncUserGoalToCloud(user, goal);
  }
}

/**
 * Deletes a goal document from `/users/{uid}/goals/{goalId}` without affecting historical quests or XP.
 */
export async function deleteUserGoalFromCloud(
  user: User,
  goalId: string
): Promise<void> {
  if (!user?.uid || !goalId) return;
  const path = `users/${user.uid}/goals/${goalId}`;
  try {
    const goalRef = doc(db, 'users', user.uid, 'goals', goalId);
    await deleteDoc(goalRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Fetches owner-private goals from `/users/{uid}/goals` scoped strictly by `userId == user.uid`.
 */
export async function fetchUserGoalsFromCloud(
  user: User
): Promise<UserGoal[]> {
  if (!user?.uid) return [];
  const path = `users/${user.uid}/goals`;
  try {
    const q = query(
      collection(db, 'users', user.uid, 'goals'),
      where('userId', '==', user.uid)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserGoal);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Atomically commits the user's synchronized game state (goals, reconciled quests, missions,
 * and Focus Command selection) together with all `/users/{uid}/goals/{goalId}` upserts and
 * deletions in a single Firestore `writeBatch`. Strictly scoped to `user.uid` so partial
 * failures cannot leave goals and quests inconsistent.
 */
export async function commitGoalSyncBatchToCloud(
  user: User,
  state: AppState,
  options?: {
    deletedGoalIds?: string[];
  }
): Promise<string> {
  if (!user?.uid) {
    throw new Error('Authentication required to synchronize goals.');
  }

  const path = `users/${user.uid}`;
  const timestamp = new Date().toISOString();

  try {
    let resolvedAvatar = state.character?.avatar || '';
    if (!resolvedAvatar || resolvedAvatar === DEFAULT_ARISE_AVATAR) {
      try {
        const localAvatar = await getAvatarFromStorage();
        if (localAvatar) {
          resolvedAvatar = localAvatar;
        }
      } catch {
        // Non-fatal fallback
      }
    }

    const normalizedGoals = state.character
      ? normalizeUserGoals(state.character.goals, user.uid)
      : [];

    const stateToSave: AppState = {
      ...state,
      character: state.character
        ? {
            ...state.character,
            avatar: resolvedAvatar || state.character.avatar || DEFAULT_ARISE_AVATAR,
            goals: normalizedGoals
          }
        : null
    };

    const userDocData = JSON.parse(
      JSON.stringify({
        userId: user.uid,
        email: user.email || '',
        displayName: user.displayName || '',
        photoURL: user.photoURL || '',
        avatar: resolvedAvatar,
        gameState: stateToSave,
        goalsSubcollectionAuthoritative: true,
        lastSyncedAt: timestamp,
        updatedAt: timestamp
      })
    );

    const batch = writeBatch(db);
    batch.set(doc(db, 'users', user.uid), userDocData, { merge: true });

    const currentGoalIds = new Set<string>();
    for (const goal of normalizedGoals) {
      if (!goal?.id) continue;
      currentGoalIds.add(goal.id);
      const goalRef = doc(db, 'users', user.uid, 'goals', goal.id);
      batch.set(goalRef, buildValidatedUserGoalPayload(user.uid, goal));
    }

    const deletedIds = Array.from(new Set(options?.deletedGoalIds || [])).filter(
      (id) => Boolean(id) && !currentGoalIds.has(id)
    );
    for (const delId of deletedIds) {
      const goalRef = doc(db, 'users', user.uid, 'goals', delId);
      batch.delete(goalRef);
    }

    await batch.commit();
    return timestamp;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Reconciles the authenticated user's Daily Quests and Focus Command Center against the
 * authoritative cloud Goals database (`/users/{uid}/goals`), cleans up stale subcollection
 * entries if needed, and commits the reconciled state atomically.
 */
export async function reconcileUserGoalsAndQuestsInCloud(
  user: User,
  currentState: AppState,
  dateStr: string
): Promise<{
  reconciledState: AppState;
  summary: GoalReconciliationSummary;
  syncedAt: string;
}> {
  if (!user?.uid) {
    throw new Error('Authentication required to reconcile cloud goals.');
  }

  const [cloudProfile, cloudGoals] = await Promise.all([
    fetchStateFromCloud(user),
    fetchUserGoalsFromCloud(user)
  ]);

  const baseState = currentState.character
    ? currentState
    : cloudProfile?.gameState || currentState;

  if (!baseState.character) {
    const emptySummary: GoalReconciliationSummary = {
      activeGoalsCount: 0,
      addedQuestsCount: 0,
      updatedQuestsCount: 0,
      withdrawnQuestsCount: 0,
      clearedFocusSelection: false,
      focusSelectionNotice: null
    };
    return {
      reconciledState: baseState,
      summary: emptySummary,
      syncedAt: new Date().toISOString()
    };
  }

  // Determine authoritative goals:
  // If local state already holds the user's current session goals and cloud subcollection is empty
  // without authoritative flag, migrate local goals up; otherwise use the current goals list
  // while removing any stale docs from `/users/{uid}/goals` that are no longer present.
  const localGoals = normalizeUserGoals(baseState.character.goals, user.uid);
  const authoritativeGoals =
    cloudGoals.length > 0 && !currentState.character
      ? normalizeUserGoals(cloudGoals, user.uid)
      : localGoals;

  const stateWithAuthoritativeGoals: AppState = {
    ...baseState,
    character: {
      ...baseState.character,
      goals: authoritativeGoals
    }
  };

  const { newState, summary } = reconcileGoalsAndQuests(
    stateWithAuthoritativeGoals,
    dateStr,
    user.uid
  );

  // Detect any orphaned cloud goal docs that were deleted locally/previously
  const authoritativeIds = new Set((newState.character?.goals || []).map((g) => g.id));
  const staleCloudGoalIds = cloudGoals
    .map((g) => g.id)
    .filter((id) => Boolean(id) && !authoritativeIds.has(id));

  const syncedAt = await commitGoalSyncBatchToCloud(user, newState, {
    deletedGoalIds: staleCloudGoalIds
  });

  return {
    reconciledState: newState,
    summary,
    syncedAt
  };
}

function buildValidatedPersonalTaskPayload(
  userId: string,
  task: PersonalTask
): Record<string, unknown> {
  const nowIso = new Date().toISOString();
  const payload: Record<string, unknown> = {
    id: task.id.slice(0, 128),
    userId,
    title: task.title.trim().slice(0, 160),
    category: (task.category || 'Personal').trim().slice(0, 40) || 'Personal',
    priority:
      task.priority === 'high' || task.priority === 'low' || task.priority === 'medium'
        ? task.priority
        : 'medium',
    completed: Boolean(task.completed),
    scheduledDate: (task.scheduledDate || nowIso.slice(0, 10)).slice(0, 10),
    order: Math.max(0, Math.min(10000, Math.floor(Number(task.order) || 0))),
    createdAt: (task.createdAt || nowIso).slice(0, 40),
    updatedAt: (task.updatedAt || nowIso).slice(0, 40)
  };

  if (task.description && task.description.trim().length > 0) {
    payload.description = task.description.trim().slice(0, 800);
  }
  if (
    typeof task.estimatedMinutes === 'number' &&
    Number.isFinite(task.estimatedMinutes) &&
    task.estimatedMinutes >= 5
  ) {
    payload.estimatedMinutes = Math.max(5, Math.min(720, Math.round(task.estimatedMinutes)));
  }
  if (task.deadline && task.deadline.trim().length > 0) {
    payload.deadline = task.deadline.trim().slice(0, 40);
  }
  if (task.reminder && task.reminder.trim().length > 0) {
    payload.reminder = task.reminder.trim().slice(0, 80);
  }
  if (task.completed && task.completedAt) {
    payload.completedAt = task.completedAt.slice(0, 40);
  } else {
    payload.completedAt = null;
  }
  if (task.linkedGoalId && task.linkedGoalId.trim().length > 0) {
    payload.linkedGoalId = task.linkedGoalId.trim().slice(0, 128);
  }
  if (task.linkedGoalTitle && task.linkedGoalTitle.trim().length > 0) {
    payload.linkedGoalTitle = task.linkedGoalTitle.trim().slice(0, 160);
  }
  if (task.carryOverDismissedDate && task.carryOverDismissedDate.trim().length === 10) {
    payload.carryOverDismissedDate = task.carryOverDismissedDate.trim();
  }

  return payload;
}

/**
 * Fetches owner-private personal tasks from `/users/{uid}/personal_tasks` scoped strictly by `userId == user.uid`.
 */
export async function fetchPersonalTasksFromCloud(
  user: User
): Promise<PersonalTask[]> {
  if (!user?.uid) return [];
  const path = `users/${user.uid}/personal_tasks`;
  try {
    const q = query(
      collection(db, 'users', user.uid, 'personal_tasks'),
      where('userId', '==', user.uid)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PersonalTask);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Atomically persists personal tasks under `/users/{uid}/personal_tasks/{taskId}` and updates
 * the user's cloud profile document in a single Firestore `writeBatch`.
 */
export async function commitPersonalTasksBatchToCloud(
  user: User,
  tasks: PersonalTask[],
  options?: {
    deletedTaskIds?: string[];
  }
): Promise<void> {
  if (!user?.uid) return;
  const path = `users/${user.uid}/personal_tasks`;
  try {
    const batch = writeBatch(db);
    const activeIds = new Set<string>();
    for (const task of tasks) {
      if (!task?.id) continue;
      activeIds.add(task.id);
      const taskRef = doc(db, 'users', user.uid, 'personal_tasks', task.id);
      batch.set(taskRef, buildValidatedPersonalTaskPayload(user.uid, task));
    }

    const deletedIds = Array.from(new Set(options?.deletedTaskIds || [])).filter(
      (id) => Boolean(id) && !activeIds.has(id)
    );
    for (const delId of deletedIds) {
      const taskRef = doc(db, 'users', user.uid, 'personal_tasks', delId);
      batch.delete(taskRef);
    }

    batch.set(
      doc(db, 'users', user.uid),
      {
        personalTasksSubcollectionAuthoritative: true,
        updatedAt: new Date().toISOString()
      },
      { merge: true }
    );

    await batch.commit();
  } catch (error) {
    console.warn('[Firebase] Non-fatal personal tasks subcollection sync warning:', path, error);
  }
}

