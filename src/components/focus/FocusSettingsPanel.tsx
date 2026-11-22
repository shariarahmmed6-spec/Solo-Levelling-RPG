import React, { useState } from 'react';
import { FocusCommandSettings } from '../../types';
import { Bell, Settings, Volume2 } from 'lucide-react';

interface FocusSettingsPanelProps {
  settings: FocusCommandSettings;
  timerLocked: boolean;
  onUpdateSettings: (updater: (prev: FocusCommandSettings) => FocusCommandSettings) => void;
}

export const FocusSettingsPanel: React.FC<FocusSettingsPanelProps> = ({
  settings,
  timerLocked,
  onUpdateSettings
}) => {
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);

  const notificationSupported =
    typeof window !== 'undefined' && typeof Notification !== 'undefined';
  const notificationPermission = notificationSupported ? Notification.permission : 'unsupported';

  const handleToggleBrowserNotifications = async () => {
    if (!notificationSupported) {
      setNotifFeedback('Browser notifications are not supported in this browser environment.');
      return;
    }

    if (settings.notificationsEnabled) {
      onUpdateSettings((prev) => ({ ...prev, notificationsEnabled: false }));
      setNotifFeedback('Browser notifications disabled.');
      return;
    }

    if (Notification.permission === 'granted') {
      onUpdateSettings((prev) => ({ ...prev, notificationsEnabled: true }));
      setNotifFeedback('Browser notifications enabled.');
      return;
    }

    if (Notification.permission === 'denied') {
      setNotifFeedback(
        'Notification permission is blocked in your browser settings. In-app alerts and audio cues remain active.'
      );
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        onUpdateSettings((prev) => ({ ...prev, notificationsEnabled: true }));
        setNotifFeedback('Browser notifications enabled.');
      } else {
        onUpdateSettings((prev) => ({ ...prev, notificationsEnabled: false }));
        setNotifFeedback('Permission not granted. In-app alerts remain active.');
      }
    } catch {
      setNotifFeedback('Unable to request notification permission in this context.');
    }
  };

  const updateNumberField = (
    field:
      | 'focusMinutes'
      | 'shortBreakMinutes'
      | 'longBreakMinutes'
      | 'sessionsBeforeLongBreak'
      | 'dailyTargetMinutes'
      | 'weeklyTargetMinutes',
    rawValue: string,
    min: number,
    max: number
  ) => {
    const parsed = parseInt(rawValue, 10);
    if (Number.isNaN(parsed)) return;
    const clamped = Math.max(min, Math.min(max, parsed));
    onUpdateSettings((prev) => ({
      ...prev,
      mode:
        field === 'focusMinutes' ||
        field === 'shortBreakMinutes' ||
        field === 'longBreakMinutes' ||
        field === 'sessionsBeforeLongBreak'
          ? 'custom'
          : prev.mode,
      [field]: clamped
    }));
  };

  return (
    <section
      aria-label="Focus Command Settings"
      className="bg-[#121216] border border-[#24242C] rounded-[2px] p-5 space-y-6"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#24242C] pb-3.5">
        <div className="flex items-center gap-2">
          <Settings className="w-4 h-4 text-[#DC2626]" />
          <h3 className="text-sm font-semibold text-[#FAFAFA]">Focus Settings</h3>
        </div>
        {timerLocked && (
          <span className="text-[11px] font-mono text-[#A1A1AA]">
            Durations lock while a session is active
          </span>
        )}
      </div>

      {/* Durations & Cycle Rules */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-[#FAFAFA]">Durations & Cycle Cadence</h4>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="block text-[11px] font-mono text-[#A1A1AA]">Focus (min)</span>
              <input
                type="number"
                min={5}
                max={180}
                disabled={timerLocked}
                value={settings.focusMinutes}
                onChange={(e) => updateNumberField('focusMinutes', e.target.value, 5, 180)}
                className="w-full min-h-[40px] px-3 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] text-xs font-mono tabular-nums text-[#FAFAFA] disabled:opacity-45"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-[11px] font-mono text-[#A1A1AA]">Short Break (min)</span>
              <input
                type="number"
                min={1}
                max={45}
                disabled={timerLocked}
                value={settings.shortBreakMinutes}
                onChange={(e) => updateNumberField('shortBreakMinutes', e.target.value, 1, 45)}
                className="w-full min-h-[40px] px-3 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] text-xs font-mono tabular-nums text-[#FAFAFA] disabled:opacity-45"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-[11px] font-mono text-[#A1A1AA]">Long Break (min)</span>
              <input
                type="number"
                min={5}
                max={60}
                disabled={timerLocked}
                value={settings.longBreakMinutes}
                onChange={(e) => updateNumberField('longBreakMinutes', e.target.value, 5, 60)}
                className="w-full min-h-[40px] px-3 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] text-xs font-mono tabular-nums text-[#FAFAFA] disabled:opacity-45"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-[11px] font-mono text-[#A1A1AA]">
                Sessions Before Long Break
              </span>
              <input
                type="number"
                min={2}
                max={8}
                disabled={timerLocked}
                value={settings.sessionsBeforeLongBreak}
                onChange={(e) => updateNumberField('sessionsBeforeLongBreak', e.target.value, 2, 8)}
                className="w-full min-h-[40px] px-3 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] text-xs font-mono tabular-nums text-[#FAFAFA] disabled:opacity-45"
              />
            </label>
          </div>

          <h4 className="text-xs font-semibold text-[#FAFAFA] pt-2">Productivity Targets</h4>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="block text-[11px] font-mono text-[#A1A1AA]">
                Daily Target (min)
              </span>
              <input
                type="number"
                min={15}
                max={720}
                step={15}
                value={settings.dailyTargetMinutes}
                onChange={(e) => updateNumberField('dailyTargetMinutes', e.target.value, 15, 720)}
                className="w-full min-h-[40px] px-3 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] text-xs font-mono tabular-nums text-[#FAFAFA]"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-[11px] font-mono text-[#A1A1AA]">
                Weekly Target (min)
              </span>
              <input
                type="number"
                min={60}
                max={4200}
                step={30}
                value={settings.weeklyTargetMinutes}
                onChange={(e) => updateNumberField('weeklyTargetMinutes', e.target.value, 60, 4200)}
                className="w-full min-h-[40px] px-3 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] text-xs font-mono tabular-nums text-[#FAFAFA]"
              />
            </label>
          </div>
        </div>

        {/* Transitions, Sound & Notifications */}
        <div className="space-y-4">
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-[#FAFAFA]">Automatic Cycle Transitions</h4>

            <label className="flex items-center justify-between gap-3 p-3 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] cursor-pointer">
              <div className="space-y-0.5">
                <span className="block text-xs font-medium text-[#FAFAFA]">
                  Automatic Break Transition
                </span>
                <span className="block text-[11px] text-[#71717A]">
                  Start the scheduled break automatically when a focus block ends.
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.autoStartBreak}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({ ...prev, autoStartBreak: e.target.checked }))
                }
                className="w-4 h-4 accent-[#DC2626] shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] cursor-pointer">
              <div className="space-y-0.5">
                <span className="block text-xs font-medium text-[#FAFAFA]">
                  Automatic Next Focus Session
                </span>
                <span className="block text-[11px] text-[#71717A]">
                  Begin the next focus session automatically when a break concludes.
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.autoStartNextFocus}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({ ...prev, autoStartNextFocus: e.target.checked }))
                }
                className="w-4 h-4 accent-[#DC2626] shrink-0"
              />
            </label>
          </div>

          {/* Independent Focus Sound Preferences */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-[#FAFAFA] flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-[#DC2626]" />
                Focus Audio Cues
              </h4>
              <label className="inline-flex items-center gap-2 text-xs text-[#A1A1AA] cursor-pointer">
                <span>Enabled</span>
                <input
                  type="checkbox"
                  checked={settings.sound.enabled}
                  onChange={(e) =>
                    onUpdateSettings((prev) => ({
                      ...prev,
                      sound: { ...prev.sound, enabled: e.target.checked }
                    }))
                  }
                  className="w-4 h-4 accent-[#DC2626]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { key: 'focusStart', label: 'Focus Started' },
                  { key: 'focusComplete', label: 'Focus Completed' },
                  { key: 'breakStart', label: 'Break Started' },
                  { key: 'breakComplete', label: 'Break Completed' },
                  { key: 'sessionInterrupted', label: 'Session Interrupted' }
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className={`flex items-center justify-between gap-2 px-2.5 py-2 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] text-xs cursor-pointer ${
                    !settings.sound.enabled ? 'opacity-45' : ''
                  }`}
                >
                  <span className="text-[#A1A1AA] truncate">{item.label}</span>
                  <input
                    type="checkbox"
                    disabled={!settings.sound.enabled}
                    checked={settings.sound[item.key]}
                    onChange={(e) =>
                      onUpdateSettings((prev) => ({
                        ...prev,
                        sound: { ...prev.sound, [item.key]: e.target.checked }
                      }))
                    }
                    className="w-3.5 h-3.5 accent-[#DC2626] shrink-0"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Optional Browser Notifications */}
          <div className="p-3 bg-[#0B0B0E] border border-[#24242C] rounded-[2px] space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <span className="text-xs font-medium text-[#FAFAFA] flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-[#DC2626]" />
                  Browser Notifications
                </span>
                <span className="block text-[11px] text-[#71717A]">
                  Status: {notificationPermission} · Background delivery depends on device &amp; browser rules.
                </span>
              </div>
              <button
                type="button"
                onClick={handleToggleBrowserNotifications}
                className={`min-h-[36px] px-3 py-1.5 text-[11px] font-mono font-semibold rounded-[2px] border cursor-pointer whitespace-nowrap shrink-0 ${
                  settings.notificationsEnabled
                    ? 'bg-[#DC2626] border-[#DC2626] text-[#FAFAFA]'
                    : 'bg-[#121216] border-[#383844] text-[#FAFAFA] hover:bg-[#19191F]'
                }`}
              >
                {settings.notificationsEnabled ? 'Enabled' : 'Enable'}
              </button>
            </div>
            {notifFeedback && (
              <p className="text-[11px] text-[#A1A1AA]">{notifFeedback}</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
