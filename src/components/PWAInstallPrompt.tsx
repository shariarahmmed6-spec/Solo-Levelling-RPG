import React, { useState } from 'react';
import {
  Download,
  Smartphone,
  CheckCircle2,
  Copy,
  Share2,
  X,
  ShieldCheck,
  Zap,
  Layers
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { playSound } from '../utils/sound';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'sidebar' | 'settings';
  soundEnabled?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  soundEnabled = true
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);

  if (isInstalled || justInstalled) {
    if (variant === 'settings') {
      return (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-[2px] bg-[#121216] border border-[#24242C] text-zinc-200 text-xs font-display">
          <CheckCircle2 className="w-4 h-4 text-red-500 shrink-0" />
          <span>Installed as Standalone Android App</span>
        </div>
      );
    }
    return null;
  }

  const handleClick = async () => {
    playSound('click', soundEnabled);
    if (isInstallable) {
      const success = await install();
      if (success) {
        playSound('missionComplete', soundEnabled);
        setJustInstalled(true);
        return;
      }
    }
    setShowModal(true);
  };

  if (variant === 'sidebar') {
    return (
      <>
        <button
          id="pwa-install-sidebar-btn"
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

        {showModal && (
          <AndroidInstallModal
            isOpen={showModal}
            onClose={() => setShowModal(false)}
            onDirectInstall={handleClick}
            isInstallable={isInstallable}
            soundEnabled={soundEnabled}
          />
        )}
      </>
    );
  }

  if (variant === 'settings') {
    return (
      <>
        <div className="p-5 rounded-[2px] bg-[#121216] border border-[#24242C] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-[2px] bg-[#08080A] border border-[#24242C] flex items-center justify-center text-red-500 shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                <span className="font-display text-sm text-white">Android Installation</span>
                <span aria-hidden="true">·</span>
                <span className="text-zinc-400">Standalone Mode</span>
              </div>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                Install ARISE directly on your device for fullscreen operation and offline persistence.
              </p>
            </div>
          </div>
          <button
            onClick={handleClick}
            className="px-4 py-2.5 rounded-[2px] bg-red-600 hover:bg-red-500 text-white text-xs font-display flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isInstallable ? 'Install App' : 'Install Guide'}</span>
          </button>
        </div>

        {showModal && (
          <AndroidInstallModal
            isOpen={showModal}
            onClose={() => setShowModal(false)}
            onDirectInstall={handleClick}
            isInstallable={isInstallable}
            soundEnabled={soundEnabled}
          />
        )}
      </>
    );
  }

  return (
    <>
      <button
        id="pwa-install-header-btn"
        onClick={handleClick}
        className="flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-[2px] bg-[#121216] hover:bg-[#19191F] border border-[#24242C] hover:border-red-600/60 text-zinc-200 text-[11px] font-display transition-colors cursor-pointer whitespace-nowrap shrink-0"
        title="Install ARISE App"
      >
        <Smartphone className="w-3.5 h-3.5 text-red-500" />
        <span>Install</span>
      </button>

      {showModal && (
        <AndroidInstallModal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          onDirectInstall={handleClick}
          isInstallable={isInstallable}
          soundEnabled={soundEnabled}
        />
      )}
    </>
  );
};

export const PWAInstallBanner: React.FC<{ soundEnabled?: boolean }> = ({ soundEnabled = true }) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);
  const [showModal, setShowModal] = useState(false);

  if (isInstalled || dismissed) return null;

  const handleInstallClick = async () => {
    playSound('click', soundEnabled);
    if (isInstallable) {
      const success = await install();
      if (success) {
        playSound('missionComplete', soundEnabled);
        setDismissed(true);
        return;
      }
    }
    setShowModal(true);
  };

  return (
    <>
      <div
        id="pwa-install-floating-banner"
        className="fixed bottom-20 md:bottom-6 left-4 right-4 md:left-auto md:right-6 md:max-w-sm z-40 bg-[#121216] border border-[#383844] rounded-[2px] p-4 shadow-[0_12px_32px_rgba(0,0,0,0.85)]"
      >
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-[2px] bg-[#08080A] border border-[#24242C] flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4 text-red-500" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-xs text-white tracking-wide">
                Install ARISE on Device
              </h4>
              <button
                onClick={() => {
                  playSound('click', soundEnabled);
                  setDismissed(true);
                }}
                className="text-zinc-500 hover:text-white p-1 cursor-pointer"
                aria-label="Dismiss install notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
              Launch ARISE directly from your home screen with offline support and fullscreen layout.
            </p>
            <div className="flex items-center gap-2 mt-3">
              <button
                onClick={handleInstallClick}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-[2px] bg-red-600 hover:bg-red-500 text-white text-[11px] font-display transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3 h-3" />
                <span>{isInstallable ? 'Install Now' : 'Install Guide'}</span>
              </button>
              <button
                onClick={() => {
                  playSound('click', soundEnabled);
                  setShowModal(true);
                }}
                className="px-3 py-2 rounded-[2px] border border-[#24242C] text-zinc-300 hover:text-white hover:bg-[#19191F] text-[11px] font-display transition-colors cursor-pointer"
              >
                Steps
              </button>
            </div>
          </div>
        </div>
      </div>

      {showModal && (
        <AndroidInstallModal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          onDirectInstall={handleInstallClick}
          isInstallable={isInstallable}
          soundEnabled={soundEnabled}
        />
      )}
    </>
  );
};

interface AndroidInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDirectInstall: () => void;
  isInstallable: boolean;
  soundEnabled: boolean;
}

export const AndroidInstallModal: React.FC<AndroidInstallModalProps> = ({
  isOpen,
  onClose,
  onDirectInstall,
  isInstallable,
  soundEnabled
}) => {
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'android' | 'features'>('android');

  if (!isOpen) return null;

  const currentUrl = window.location.href;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      playSound('missionComplete', soundEnabled);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  const handleShare = async () => {
    playSound('click', soundEnabled);
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'ARISE Operating System',
          text: 'Transform daily objectives into measurable progression.',
          url: currentUrl
        });
      } catch {
        // Share cancelled
      }
    } else {
      handleCopy();
    }
  };

  return (
    <div
      id="android-install-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#121216] border border-[#383844] rounded-[2px] p-6 text-zinc-200 space-y-5 shadow-[0_24px_48px_rgba(0,0,0,0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between border-b border-[#24242C] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[2px] bg-[#08080A] border border-[#24242C] p-1 flex items-center justify-center shrink-0">
              <img src={`${import.meta.env.BASE_URL}pwa-192x192.png`} alt="ARISE Icon" className="w-full h-full object-contain" />
            </div>
            <div>
              <h3 className="font-display text-sm tracking-wide text-white">
                ARISE Operating System
              </h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Standalone PWA · Offline Storage
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-[2px] text-zinc-400 hover:text-white hover:bg-[#19191F] transition-colors cursor-pointer"
            aria-label="Close installation guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#08080A] rounded-[2px] border border-[#24242C] text-xs font-display">
          <button
            onClick={() => setActiveTab('android')}
            className={`py-2 rounded-[2px] transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'android'
                ? 'bg-red-600 text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Install Steps</span>
          </button>
          <button
            onClick={() => setActiveTab('features')}
            className={`py-2 rounded-[2px] transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'features'
                ? 'bg-red-600 text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Capabilities</span>
          </button>
        </div>

        {activeTab === 'android' ? (
          <div className="space-y-4">
            {isInstallable && (
              <div className="p-4 rounded-[2px] bg-[#0B0B0E] border border-red-600/40 space-y-2.5">
                <div className="flex items-center gap-2 text-red-400 font-display text-xs">
                  <Zap className="w-4 h-4" />
                  <span>Direct Installation Ready</span>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  Your browser supports native prompt installation. Install ARISE directly onto your device launcher.
                </p>
                <button
                  onClick={onDirectInstall}
                  className="w-full py-2.5 rounded-[2px] bg-red-600 hover:bg-red-500 text-white text-xs font-display flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Install Application</span>
                </button>
              </div>
            )}

            <div className="space-y-2.5">
              <h4 className="text-xs font-display text-zinc-200 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-red-500" />
                <span>Android Browser Steps</span>
              </h4>

              <div className="space-y-2 text-xs">
                <div className="flex items-start gap-3 p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C]">
                  <span className="w-5 h-5 rounded-[2px] bg-[#19191F] border border-[#383844] text-white font-display flex items-center justify-center shrink-0 text-[11px]">
                    1
                  </span>
                  <div className="text-zinc-300">
                    Open this workspace in <strong className="text-white">Google Chrome</strong> or your primary Android browser.
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C]">
                  <span className="w-5 h-5 rounded-[2px] bg-[#19191F] border border-[#383844] text-white font-display flex items-center justify-center shrink-0 text-[11px]">
                    2
                  </span>
                  <div className="text-zinc-300">
                    Open the browser menu <strong className="text-white">(⋮)</strong> in the top-right corner.
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C]">
                  <span className="w-5 h-5 rounded-[2px] bg-[#19191F] border border-[#383844] text-white font-display flex items-center justify-center shrink-0 text-[11px]">
                    3
                  </span>
                  <div className="text-zinc-300">
                    Select <strong className="text-white">Install app</strong> or <strong className="text-white">Add to Home screen</strong> and confirm.
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#24242C] flex gap-2">
              <button
                onClick={handleShare}
                className="flex-1 py-2 px-3 rounded-[2px] bg-[#19191F] hover:bg-[#22222A] border border-[#383844] text-zinc-200 text-xs font-display flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
              <button
                onClick={handleCopy}
                className="flex-1 py-2 px-3 rounded-[2px] bg-[#19191F] hover:bg-[#22222A] border border-[#383844] text-zinc-200 text-xs font-display flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-red-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy URL'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="p-3.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] space-y-1">
              <div className="font-display text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-red-500" />
                <span>Standalone Viewport</span>
              </div>
              <p className="text-zinc-400 leading-relaxed">
                Runs as an isolated full-screen utility without browser bars or tab distractions.
              </p>
            </div>

            <div className="p-3.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] space-y-1">
              <div className="font-display text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-red-500" />
                <span>Offline Persistence</span>
              </div>
              <p className="text-zinc-400 leading-relaxed">
                Cached assets ensure quests, attribute tracking, and session timers remain available offline.
              </p>
            </div>

            <div className="p-3.5 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] space-y-1">
              <div className="font-display text-white flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-red-500" />
                <span>Adaptive Launcher Icon</span>
              </div>
              <p className="text-zinc-400 leading-relaxed">
                Configured with maskable Android icons for clean integration on modern home launchers.
              </p>
            </div>
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-[2px] bg-[#19191F] hover:bg-[#22222A] border border-[#24242C] text-zinc-200 text-xs font-display cursor-pointer transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
