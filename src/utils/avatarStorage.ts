// Dedicated persistent storage for System Identity Profile Avatar
// Uses IndexedDB with localStorage fallback to ensure large images never fail due to quota limits

const DB_NAME = 'arise_profile_db';
const DB_VERSION = 1;
const STORE_NAME = 'identity_store';
const AVATAR_KEY = 'user_avatar_image';
const LOCAL_STORAGE_KEY = 'arise_custom_avatar';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('IndexedDB not supported in this browser'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      reject(request.error || new Error('Failed to open profile IndexedDB'));
    };
  });
}

/**
 * Persists an avatar image URL (DataURL or URL string) to IndexedDB and localStorage
 */
export async function saveAvatarToStorage(avatarDataUrl: string): Promise<boolean> {
  let savedToIndexedDB = false;

  // 1. Save to IndexedDB
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(avatarDataUrl, AVATAR_KEY);

      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    savedToIndexedDB = true;
  } catch (err) {
    console.warn('[AvatarStorage] IndexedDB write error, falling back to localStorage:', err);
  }

  // 2. Also save to dedicated localStorage fallback key
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, avatarDataUrl);
  } catch (err) {
    console.warn('[AvatarStorage] localStorage quota error:', err);
    // If it saved to IndexedDB, it is still successful
    if (!savedToIndexedDB) {
      throw new Error('Storage quota exceeded. Could not persist profile picture.');
    }
  }

  return true;
}

/**
 * Retrieves the stored avatar from IndexedDB or localStorage
 */
export async function getAvatarFromStorage(): Promise<string | null> {
  // Try IndexedDB first
  try {
    const db = await openDatabase();
    const result = await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(AVATAR_KEY);

      req.onsuccess = () => resolve((req.result as string) || null);
      req.onerror = () => reject(req.error);
    });

    if (result) return result;
  } catch (err) {
    console.warn('[AvatarStorage] IndexedDB read fallback:', err);
  }

  // Fallback to localStorage
  try {
    return localStorage.getItem(LOCAL_STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Removes the stored custom avatar
 */
export async function removeAvatarFromStorage(): Promise<boolean> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(AVATAR_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('[AvatarStorage] IndexedDB delete error:', err);
  }

  try {
    localStorage.removeItem(LOCAL_STORAGE_KEY);
  } catch (err) {
    console.warn('[AvatarStorage] localStorage delete error:', err);
  }

  return true;
}
