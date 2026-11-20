import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      id="system-offline-banner"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-2 rounded-[2px] bg-[#121216] border border-red-600/60 text-zinc-100 text-xs font-display shadow-xl"
    >
      <WifiOff className="w-3.5 h-3.5 text-red-500 shrink-0" />
      <span>Offline Mode · Local cache active</span>
    </div>
  );
};
