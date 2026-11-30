import React, { useState, useEffect } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  auth,
  signInWithGoogle,
  signOutUser,
  formatGoogleAuthError,
  saveStateToCloud,
  fetchStateFromCloud,
  CloudSaveData
} from '../../services/firebase';
import { AppState } from '../../types';
import { playSound } from '../../utils/sound';
import {
  Cloud,
  CloudUpload,
  CloudDownload,
  Shield,
  LogOut,
  Database,
  CheckCircle2
} from 'lucide-react';

interface CloudBackupCardProps {
  currentState: AppState;
  onRestoreState: (restoredState: AppState) => void;
  soundEnabled?: boolean;
}

export const CloudBackupCard: React.FC<CloudBackupCardProps> = ({
  currentState,
  onRestoreState,
  soundEnabled = true
}) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [photoError, setPhotoError] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(() => {
    return localStorage.getItem('arise_last_cloud_sync') || null;
  });
  const [syncStatusMessage, setSyncStatusMessage] = useState<string | null>(null);
  const [conflictModalData, setConflictModalData] = useState<{
    cloudSave: CloudSaveData;
  } | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setPhotoError(false);
    });
    return () => unsubscribe();
  }, []);

  const handleConnectGoogle = async () => {
    try {
      setIsAuthenticating(true);
      setSyncStatusMessage(null);
      playSound('click', soundEnabled);

      const user = await signInWithGoogle();
      setCurrentUser(user);

      setIsSyncing(true);
      const existingCloud = await fetchStateFromCloud(user);

      if (existingCloud && existingCloud.gameState?.character) {
        const localLevel = currentState.character?.level || 1;
        const localXP = currentState.character?.xp || 0;
        const cloudLevel = existingCloud.gameState.character?.level || 1;

        if (cloudLevel > localLevel || (cloudLevel >= localLevel && localXP === 0)) {
          setConflictModalData({ cloudSave: existingCloud });
          setIsSyncing(false);
          setIsAuthenticating(false);
          return;
        }
      }

      const savedTime = await saveStateToCloud(user, currentState);
      setLastSyncTime(savedTime);
      localStorage.setItem('arise_last_cloud_sync', savedTime);
      playSound('achievement', soundEnabled);
      setSyncStatusMessage('Progression backed up to Cloud.');
    } catch (err: any) {
      const authError = formatGoogleAuthError(err);
      setSyncStatusMessage(authError.message);
      if (authError.kind !== 'cancelled') {
        console.error('[CloudSync] Login or sync error:', err);
        playSound('failure', soundEnabled);
      }
    } finally {
      setIsAuthenticating(false);
      setIsSyncing(false);
    }
  };

  const handleManualBackup = async () => {
    if (!currentUser || isSyncing) return;
    try {
      setIsSyncing(true);
      setSyncStatusMessage(null);
      playSound('click', soundEnabled);

      const savedTime = await saveStateToCloud(currentUser, currentState);
      setLastSyncTime(savedTime);
      localStorage.setItem('arise_last_cloud_sync', savedTime);
      playSound('achievement', soundEnabled);
      setSyncStatusMessage('System state synchronized to Cloud.');

      setTimeout(() => {
        setSyncStatusMessage(null);
      }, 4000);
    } catch (err) {
      console.error('[CloudSync] Backup failed:', err);
      setSyncStatusMessage('Backup failed. Check internet connection.');
      playSound('failure', soundEnabled);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleRestoreFromCloud = async () => {
    if (!currentUser || isSyncing) return;
    try {
      setIsSyncing(true);
      setSyncStatusMessage(null);
      playSound('click', soundEnabled);

      const cloudData = await fetchStateFromCloud(currentUser);
      if (cloudData && cloudData.gameState) {
        onRestoreState(cloudData.gameState);
        playSound('achievement', soundEnabled);
        setSyncStatusMessage('Restored progress from Cloud Save.');
      } else {
        setSyncStatusMessage('No previous cloud save found on this account.');
      }
    } catch (err) {
      console.error('[CloudSync] Restore failed:', err);
      setSyncStatusMessage('Failed to download cloud save.');
      playSound('failure', soundEnabled);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSignOut = async () => {
    try {
      playSound('click', soundEnabled);
      if (currentUser && currentState.character) {
        try {
          await saveStateToCloud(currentUser, currentState);
        } catch (syncErr) {
          console.warn('[CloudSync] Pre-signout flush failed:', syncErr);
        }
      }
      await signOutUser();
      setCurrentUser(null);
      setSyncStatusMessage('Disconnected from Google Identity.');
    } catch (err) {
      console.error('[CloudSync] Sign out error:', err);
    }
  };

  const formatTimestamp = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return isoString;
    }
  };

  return (
    <>
      <div className="bg-[#121216] border border-[#24242C] rounded-[2px] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-[#24242C] pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-[2px] bg-[#08080A] border border-[#24242C] text-red-500">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-display text-white tracking-wide">
                Cloud Sync & Backup
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Sync operator level, missions, portrait, and unlocks across devices via Cloud Firestore.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-display">
            <span className={currentUser ? 'text-white' : 'text-red-400'}>
              {currentUser ? 'Cloud Sync Verified' : 'Local Guest Mode'}
            </span>
          </div>
        </div>

        {!currentUser && (
          <div className="p-4 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="space-y-1.5 text-center md:text-left">
              <div className="flex items-center gap-2 justify-center md:justify-start text-xs font-display text-white">
                <Shield className="w-3.5 h-3.5 text-red-500" />
                <span>Progress Recovery</span>
              </div>
              <p className="text-xs text-zinc-400 max-w-lg leading-relaxed">
                Connect your Google Account to store progression in Cloud Firestore and restore seamlessly if you switch devices.
              </p>
            </div>

            <button
              type="button"
              onClick={handleConnectGoogle}
              disabled={isAuthenticating}
              className="px-5 py-2.5 rounded-[2px] bg-white hover:bg-zinc-200 text-black text-xs font-display flex items-center gap-2.5 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>{isAuthenticating ? 'Connecting...' : 'Sign in with Google'}</span>
            </button>
          </div>
        )}

        {currentUser && (
          <div className="space-y-4">
            <div className="p-4 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                {currentUser.photoURL && !photoError ? (
                  <img
                    src={currentUser.photoURL}
                    alt="Google Account"
                    referrerPolicy="no-referrer"
                    onError={() => setPhotoError(true)}
                    className="w-10 h-10 rounded-[2px] border border-[#383844] object-cover"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-[2px] bg-[#19191F] border border-[#383844] text-white flex items-center justify-center font-display text-sm">
                    {currentUser.email?.[0]?.toUpperCase() || 'A'}
                  </div>
                )}
                <div>
                  <h4 className="text-sm font-display text-white">
                    {currentUser.displayName || 'Authorized Operator'}
                  </h4>
                  <p className="text-xs text-zinc-400 truncate max-w-xs">
                    {currentUser.email}
                  </p>
                </div>
              </div>

              <div className="text-center sm:text-right text-xs">
                <span className="text-zinc-500 block text-[10px] font-display">Last Cloud Sync</span>
                <span className="text-zinc-200 font-display tabular-nums">
                  {lastSyncTime ? formatTimestamp(lastSyncTime) : 'Pending initial sync'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 justify-between">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleManualBackup}
                  disabled={isSyncing}
                  className="px-4 py-2 rounded-[2px] bg-red-600 hover:bg-red-500 text-white font-display text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  <span>{isSyncing ? 'Backing up...' : 'Backup Progress'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleRestoreFromCloud}
                  disabled={isSyncing}
                  className="px-3.5 py-2 rounded-[2px] bg-[#0B0B0E] hover:bg-[#19191F] border border-[#383844] text-zinc-200 hover:text-white font-display text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <CloudDownload className="w-3.5 h-3.5 text-red-500" />
                  <span>Restore Save</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                className="px-3 py-2 rounded-[2px] text-zinc-400 hover:text-red-400 hover:bg-[#19191F] font-display text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Disconnect</span>
              </button>
            </div>
          </div>
        )}

        {syncStatusMessage && (
          <div className="px-3.5 py-2.5 rounded-[2px] bg-[#0B0B0E] border border-red-600/40 text-zinc-100 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-red-500 shrink-0" />
            <span>{syncStatusMessage}</span>
          </div>
        )}
      </div>

      {conflictModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 animate-fadeIn select-none">
          <div className="relative w-full max-w-md bg-[#121216] border border-[#383844] rounded-[2px] p-6 space-y-5 shadow-[0_24px_48px_rgba(0,0,0,0.9)]">
            <div className="flex items-center gap-3 border-b border-[#24242C] pb-3.5">
              <Database className="w-5 h-5 text-red-500" />
              <div>
                <h3 className="text-sm font-display text-white">
                  Cloud Save Detected
                </h3>
                <p className="text-[11px] text-zinc-400">
                  {conflictModalData.cloudSave.email}
                </p>
              </div>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed">
              An existing operator profile was found in Cloud Firestore for this account:
            </p>

            <div className="p-3.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] space-y-2 text-xs tabular-nums">
              <div className="flex justify-between items-center text-zinc-400">
                <span>Operator Name</span>
                <span className="text-white font-display">{conflictModalData.cloudSave.gameState.character?.name || 'Operator'}</span>
              </div>
              <div className="flex justify-between items-center text-zinc-400">
                <span>Rank & Level</span>
                <span className="text-red-400 font-display">
                  {conflictModalData.cloudSave.gameState.character?.rank} · Level {conflictModalData.cloudSave.gameState.character?.level}
                </span>
              </div>
              <div className="flex justify-between items-center text-zinc-400">
                <span>Last Backup</span>
                <span className="text-zinc-200 font-display">{formatTimestamp(conflictModalData.cloudSave.lastSyncedAt)}</span>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  onRestoreState(conflictModalData.cloudSave.gameState);
                  setConflictModalData(null);
                  playSound('achievement', soundEnabled);
                  setSyncStatusMessage('Cloud progression restored.');
                }}
                className="w-full py-3 px-4 rounded-[2px] bg-red-600 hover:bg-red-500 text-white font-display text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <CloudDownload className="w-4 h-4" />
                <span>Restore Cloud Save</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  if (currentUser) {
                    await saveStateToCloud(currentUser, currentState);
                  }
                  setConflictModalData(null);
                  playSound('click', soundEnabled);
                  setSyncStatusMessage('Cloud backup updated with current device state.');
                }}
                className="w-full py-2.5 px-4 rounded-[2px] bg-[#0B0B0E] hover:bg-[#19191F] border border-[#383844] text-zinc-300 hover:text-white font-display text-xs transition-colors cursor-pointer"
              >
                Keep Current Device & Overwrite Cloud
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
