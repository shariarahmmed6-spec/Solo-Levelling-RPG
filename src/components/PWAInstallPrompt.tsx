import React, { useState } from 'react';
import { Download, Smartphone, CheckCircle2 } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { playSound } from '../utils/sound';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'sidebar' | 'settings';
  soundEnabled?: boolean;
  className?: string;
}

/**
 * Native PWA installation trigger (strictly uses browser beforeinstallprompt).
 * All intrusive floating banners, automatic promotional popups, and manual Install Guide / Steps modals have been removed.
 */
export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  soundEnabled = true,
  className = ''
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [justInstalled, setJustInstalled] = useState(false);

  if (isInstalled || justInstalled) {
    if (variant === 'settings') {
      return (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-[2px] bg-[#121216] border border-[#24242C] text-zinc-200 text-xs font-display">
          <CheckCircle2 className="w-4 h-4 text-red-500 shrink-0" />
          <span>Installed as Standalone App</span>
        </div>
      );
    }
    return null;
  }

  const handleClick = async () => {
    if (!isInstallable) return;
    playSound('click', soundEnabled);
    const success = await install();
    if (success) {
      playSound('missionComplete', soundEnabled);
      setJustInstalled(true);
    }
  };

  if (variant === 'sidebar') {
    if (!isInstallable) return null;
    return (
      <div className={className || 'pt-4 border-t border-[#24242C] mt-3'}>
        <button
          id="pwa-install-sidebar-btn"
          type="button"
          onClick={handleClick}
          className="w-full flex items-center justify-between px-3 py-2.5 rounded-[2px] text-xs transition-colors bg-[#121216] hover:bg-[#19191F] border border-[#24242C] hover:border-red-600/60 text-zinc-200 group cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-[2px] bg-[#08080A] border border-[#24242C] flex items-center justify-center shrink-0">
              <Smartphone className="w-3.5 h-3.5 text-red-500" />
            </div>
            <div className="text-left min-w-0">
              <span className="block font-display text-[11px] text-white leading-tight truncate">Install App</span>
              <span className="block text-[10px] text-zinc-500 truncate">Standalone PWA</span>
            </div>
          </div>
          <Download className="w-3.5 h-3.5 text-zinc-400 group-hover:text-red-500 transition-colors shrink-0" />
        </button>
      </div>
    );
  }

  if (variant === 'settings') {
    return (
      <div className="p-5 rounded-[2px] bg-[#121216] border border-[#24242C] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-[2px] bg-[#08080A] border border-[#24242C] flex items-center justify-center text-red-500 shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-[11px] text-zinc-400">
              <span className="font-display text-sm text-white">Progressive Web App</span>
              <span aria-hidden="true">·</span>
              <span className="text-zinc-400">Offline Ready</span>
            </div>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              {isInstallable
                ? 'Install ARISE directly on your device for fullscreen operation and offline persistence.'
                : 'Install ARISE anytime from your browser menu using Add to Home Screen or Install App.'}
            </p>
          </div>
        </div>
        {isInstallable && (
          <button
            type="button"
            onClick={handleClick}
            className="px-4 py-2.5 rounded-[2px] bg-red-600 hover:bg-red-500 text-white text-xs font-display flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install App</span>
          </button>
        )}
      </div>
    );
  }

  if (!isInstallable) return null;

  return (
    <button
      id="pwa-install-header-btn"
      type="button"
      onClick={handleClick}
      className="flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-[2px] bg-[#121216] hover:bg-[#19191F] border border-[#24242C] hover:border-red-600/60 text-zinc-200 text-[11px] font-display transition-colors cursor-pointer whitespace-nowrap shrink-0"
      title="Install ARISE App"
    >
      <Smartphone className="w-3.5 h-3.5 text-red-500" />
      <span>Install</span>
    </button>
  );
};
