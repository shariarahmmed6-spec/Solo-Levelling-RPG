// Dedicated local storage for optional personal memory photographs.
// Keeps binary photo payloads out of Firestore documents (staying well within the 1MB limit)
// and keeps private personal photos strictly on the user's device.

const DB_NAME = 'arise_journey_photos_db';
const DB_VERSION = 1;
const STORE_NAME = 'memory_photos';
const FALLBACK_PREFIX = 'arise_memory_photo_';

function openPhotoDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open memory photo store'));
  });
}

/**
 * Downscales an uploaded image file to a clean JPEG DataURL (max 960px edge) so local storage stays fast.
 */
export function compressMemoryPhotoFile(file: File, maxDimension = 960): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const rawUrl = reader.result as string;
      const img = new Image();
      img.onerror = () => resolve(rawUrl);
      img.onload = () => {
        try {
          const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
          const width = Math.max(1, Math.round(img.width * scale));
          const height = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        } catch {
          resolve(rawUrl);
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export async function saveMemoryPhoto(photoId: string, dataUrl: string): Promise<boolean> {
  let savedIdb = false;
  try {
    const db = await openPhotoDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(dataUrl, photoId);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    savedIdb = true;
  } catch (err) {
    console.warn('[JourneyPhotoStorage] IndexedDB save fallback:', err);
  }

  if (!savedIdb && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(`${FALLBACK_PREFIX}${photoId}`, dataUrl);
      return true;
    } catch {
      throw new Error('Device storage full. Try a smaller image.');
    }
  }
  return true;
}

export async function getMemoryPhoto(photoId: string): Promise<string | null> {
  try {
    const db = await openPhotoDatabase();
    const res = await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(photoId);
      req.onsuccess = () => resolve((req.result as string) || null);
      req.onerror = () => reject(req.error);
    });
    if (res) return res;
  } catch {
    // Fall through to localStorage
  }

  if (typeof localStorage !== 'undefined') {
    try {
      return localStorage.getItem(`${FALLBACK_PREFIX}${photoId}`);
    } catch {
      return null;
    }
  }
  return null;
}

export async function removeMemoryPhoto(photoId: string): Promise<void> {
  try {
    const db = await openPhotoDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(photoId);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore
  }

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(`${FALLBACK_PREFIX}${photoId}`);
    } catch {
      // Ignore
    }
  }
}
