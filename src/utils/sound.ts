import { SoundCategoryId, SoundEventId, SoundSettings } from '../types';

export type PlayableSoundType =
  | SoundEventId
  | 'buttonClick'
  | 'reward'
  | 'bossDefeated'
  | 'heal'
  | 'systemUnlock'
  | 'focusStart'
  | 'focusComplete'
  | 'breakStart'
  | 'breakComplete'
  | 'focusInterrupted';

export const DEFAULT_SOUND_SETTINGS: SoundSettings = {
  masterEnabled: true,
  volume: 75,
  categories: {
    interface: true,
    progression: true,
    operations: true,
    social: true
  },
  events: {
    click: true,
    missionStart: true,
    missionComplete: true,
    levelUp: true,
    xpEarned: true,
    achievement: true,
    failure: true,
    allDailyComplete: true,
    guildInvite: true,
    dailyLogin: true
  }
};

let activeSoundSettings: SoundSettings = { ...DEFAULT_SOUND_SETTINGS };

export function normalizeSoundSettings(
  soundEnabled: boolean,
  partial?: Partial<SoundSettings>
): SoundSettings {
  return {
    masterEnabled: partial?.masterEnabled ?? soundEnabled,
    volume: typeof partial?.volume === 'number' ? Math.max(0, Math.min(100, partial.volume)) : 75,
    categories: {
      ...DEFAULT_SOUND_SETTINGS.categories,
      ...(partial?.categories || {})
    },
    events: {
      ...DEFAULT_SOUND_SETTINGS.events,
      ...(partial?.events || {})
    }
  };
}

export function syncSoundSettings(settings?: SoundSettings | null, fallbackEnabled: boolean = true) {
  activeSoundSettings = normalizeSoundSettings(fallbackEnabled, settings || undefined);
}

const EVENT_CATEGORY_MAP: Record<SoundEventId, SoundCategoryId> = {
  click: 'interface',
  dailyLogin: 'interface',
  failure: 'interface',
  missionStart: 'operations',
  missionComplete: 'operations',
  allDailyComplete: 'operations',
  xpEarned: 'progression',
  levelUp: 'progression',
  achievement: 'progression',
  guildInvite: 'social'
};

export const SOUND_CATEGORY_LABELS: Record<
  SoundCategoryId,
  { label: string; description: string }
> = {
  interface: {
    label: 'Interface',
    description: 'Tactile clicks, login chimes, and alerts'
  },
  progression: {
    label: 'Progression',
    description: 'XP gains, rank advancement, and milestones'
  },
  operations: {
    label: 'Operations',
    description: 'Mission activation, completion, and daily cadence'
  },
  social: {
    label: 'Social',
    description: 'Guild invitations and cooperative alerts'
  }
};

export const SOUND_EVENT_META: Record<
  SoundEventId,
  { label: string; category: SoundCategoryId }
> = {
  click: { label: 'System Click', category: 'interface' },
  missionStart: { label: 'Mission Start', category: 'operations' },
  missionComplete: { label: 'Mission Complete', category: 'operations' },
  xpEarned: { label: 'XP Earned', category: 'progression' },
  levelUp: { label: 'Level Up', category: 'progression' },
  achievement: { label: 'Achievement Unlocked', category: 'progression' },
  allDailyComplete: { label: 'All Daily Complete', category: 'operations' },
  dailyLogin: { label: 'Daily Login', category: 'interface' },
  guildInvite: { label: 'Guild Invitation', category: 'social' },
  failure: { label: 'System Alert / Failure', category: 'interface' }
};

function resolveCanonicalEvent(type: PlayableSoundType): SoundEventId {
  switch (type) {
    case 'buttonClick':
      return 'click';
    case 'reward':
      return 'missionComplete';
    case 'heal':
      return 'xpEarned';
    case 'bossDefeated':
      return 'allDailyComplete';
    case 'systemUnlock':
      return 'missionStart';
    case 'focusStart':
      return 'missionStart';
    case 'focusComplete':
      return 'missionComplete';
    case 'breakStart':
      return 'dailyLogin';
    case 'breakComplete':
      return 'xpEarned';
    case 'focusInterrupted':
      return 'failure';
    default:
      return type;
  }
}

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {
      // Ignore autoplay blocks prior to user gesture
    });
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  options: {
    startTime: number;
    duration: number;
    freqStart: number;
    freqEnd?: number;
    type?: OscillatorType;
    peakGain: number;
    attack?: number;
  }
) {
  const {
    startTime,
    duration,
    freqStart,
    freqEnd,
    type = 'sine',
    peakGain,
    attack = 0.008
  } = options;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2400, startTime);

  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, startTime);
  if (freqEnd && freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
  }

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(Math.max(0.0001, peakGain), startTime + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

export function playSound(
  type: PlayableSoundType,
  soundEnabled: boolean = true,
  overrideForce: boolean = false
) {
  const canonical = resolveCanonicalEvent(type);
  const category = EVENT_CATEGORY_MAP[canonical];

  if (!overrideForce) {
    if (!soundEnabled || !activeSoundSettings.masterEnabled) return;
    if (activeSoundSettings.volume <= 0) return;
    if (!activeSoundSettings.categories[category]) return;
    if (!activeSoundSettings.events[canonical]) return;
  }

  const vol = Math.max(0.02, (activeSoundSettings.volume / 100) * 0.22);

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    switch (canonical) {
      case 'click': {
        // Ultra-crisp damped industrial switch click
        playTone(ctx, {
          startTime: now,
          duration: 0.032,
          freqStart: 420,
          freqEnd: 140,
          type: 'triangle',
          peakGain: vol * 0.45,
          attack: 0.002
        });
        break;
      }

      case 'dailyLogin': {
        // Low-key warm atmospheric dual-note welcome
        playTone(ctx, {
          startTime: now,
          duration: 0.28,
          freqStart: 220,
          freqEnd: 220,
          type: 'sine',
          peakGain: vol * 0.35,
          attack: 0.03
        });
        playTone(ctx, {
          startTime: now + 0.09,
          duration: 0.35,
          freqStart: 329.63,
          freqEnd: 329.63,
          type: 'sine',
          peakGain: vol * 0.32,
          attack: 0.03
        });
        break;
      }

      case 'missionStart': {
        // Clean precision lock-on chord (D4 -> A4 -> D5)
        playTone(ctx, {
          startTime: now,
          duration: 0.16,
          freqStart: 293.66,
          type: 'sine',
          peakGain: vol * 0.45,
          attack: 0.015
        });
        playTone(ctx, {
          startTime: now + 0.07,
          duration: 0.22,
          freqStart: 440,
          type: 'triangle',
          peakGain: vol * 0.4,
          attack: 0.015
        });
        playTone(ctx, {
          startTime: now + 0.15,
          duration: 0.32,
          freqStart: 587.33,
          type: 'sine',
          peakGain: vol * 0.42,
          attack: 0.015
        });
        break;
      }

      case 'missionComplete': {
        // Crisp two-tone architectural confirmation chime (A4 -> E5)
        playTone(ctx, {
          startTime: now,
          duration: 0.18,
          freqStart: 440,
          type: 'sine',
          peakGain: vol * 0.55,
          attack: 0.01
        });
        playTone(ctx, {
          startTime: now + 0.08,
          duration: 0.34,
          freqStart: 659.25,
          type: 'triangle',
          peakGain: vol * 0.5,
          attack: 0.01
        });
        break;
      }

      case 'xpEarned': {
        // Subtle ascending harmonic shimmer
        playTone(ctx, {
          startTime: now,
          duration: 0.24,
          freqStart: 360,
          freqEnd: 540,
          type: 'sine',
          peakGain: vol * 0.4,
          attack: 0.02
        });
        break;
      }

      case 'levelUp': {
        // Deep cinematic sub-bass swell + resonant crisp fifth/octave cadence
        playTone(ctx, {
          startTime: now,
          duration: 0.65,
          freqStart: 98,
          freqEnd: 130.81,
          type: 'sine',
          peakGain: vol * 0.7,
          attack: 0.04
        });
        const notes = [261.63, 392.0, 523.25, 659.25, 783.99];
        notes.forEach((freq, idx) => {
          playTone(ctx, {
            startTime: now + 0.06 + idx * 0.075,
            duration: 0.42,
            freqStart: freq,
            type: idx % 2 === 0 ? 'sine' : 'triangle',
            peakGain: vol * 0.48,
            attack: 0.012
          });
        });
        break;
      }

      case 'achievement': {
        // Authoritative dual-harmonic milestone resonance
        playTone(ctx, {
          startTime: now,
          duration: 0.48,
          freqStart: 196,
          type: 'sine',
          peakGain: vol * 0.5,
          attack: 0.02
        });
        playTone(ctx, {
          startTime: now + 0.04,
          duration: 0.5,
          freqStart: 587.33,
          type: 'triangle',
          peakGain: vol * 0.45,
          attack: 0.015
        });
        playTone(ctx, {
          startTime: now + 0.14,
          duration: 0.55,
          freqStart: 880,
          type: 'sine',
          peakGain: vol * 0.42,
          attack: 0.015
        });
        break;
      }

      case 'allDailyComplete': {
        // Disciplined 3-step cadence resolution
        const cadence = [293.66, 369.99, 440, 587.33, 880];
        cadence.forEach((freq, idx) => {
          playTone(ctx, {
            startTime: now + idx * 0.08,
            duration: 0.45,
            freqStart: freq,
            type: 'sine',
            peakGain: vol * 0.45,
            attack: 0.015
          });
        });
        break;
      }

      case 'guildInvite': {
        // Subtle twin communications pulse
        playTone(ctx, {
          startTime: now,
          duration: 0.14,
          freqStart: 523.25,
          type: 'sine',
          peakGain: vol * 0.42,
          attack: 0.01
        });
        playTone(ctx, {
          startTime: now + 0.14,
          duration: 0.22,
          freqStart: 659.25,
          type: 'sine',
          peakGain: vol * 0.45,
          attack: 0.01
        });
        break;
      }

      case 'failure': {
        // Low muted double thud (non-jarring, industrial)
        playTone(ctx, {
          startTime: now,
          duration: 0.14,
          freqStart: 150,
          freqEnd: 95,
          type: 'triangle',
          peakGain: vol * 0.5,
          attack: 0.005
        });
        playTone(ctx, {
          startTime: now + 0.13,
          duration: 0.18,
          freqStart: 115,
          freqEnd: 72,
          type: 'sine',
          peakGain: vol * 0.45,
          attack: 0.005
        });
        break;
      }
    }
  } catch (err) {
    console.warn('Audio playback skipped:', err);
  }
}

export type FocusSoundCue =
  | 'focusStart'
  | 'focusComplete'
  | 'breakStart'
  | 'breakComplete'
  | 'sessionInterrupted';

/**
 * Plays restrained architectural cues tailored for Focus Command Center events,
 * honoring both global sound state and Focus-specific independent sound preferences.
 */
export function playFocusSound(
  cue: FocusSoundCue,
  globalSoundEnabled: boolean,
  focusPrefs?: {
    enabled: boolean;
    focusStart: boolean;
    focusComplete: boolean;
    breakStart: boolean;
    breakComplete: boolean;
    sessionInterrupted: boolean;
  }
): void {
  if (!globalSoundEnabled || !activeSoundSettings.masterEnabled) return;
  if (focusPrefs) {
    if (!focusPrefs.enabled) return;
    if (!focusPrefs[cue]) return;
  }

  const vol = Math.max(0.02, (activeSoundSettings.volume / 100) * 0.18);
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    switch (cue) {
      case 'focusStart': {
        // Calm precision lock-in (D4 -> A4)
        playTone(ctx, { startTime: now, duration: 0.16, freqStart: 293.66, type: 'sine', peakGain: vol * 0.45, attack: 0.018 });
        playTone(ctx, { startTime: now + 0.09, duration: 0.28, freqStart: 440, type: 'sine', peakGain: vol * 0.42, attack: 0.02 });
        break;
      }
      case 'focusComplete': {
        // Dignified three-note resolution (A4 -> C#5 -> E5)
        playTone(ctx, { startTime: now, duration: 0.22, freqStart: 440, type: 'sine', peakGain: vol * 0.5, attack: 0.02 });
        playTone(ctx, { startTime: now + 0.11, duration: 0.26, freqStart: 554.37, type: 'triangle', peakGain: vol * 0.42, attack: 0.02 });
        playTone(ctx, { startTime: now + 0.22, duration: 0.44, freqStart: 659.25, type: 'sine', peakGain: vol * 0.48, attack: 0.025 });
        break;
      }
      case 'breakStart': {
        // Soft descending exhale (E4 -> B3)
        playTone(ctx, { startTime: now, duration: 0.26, freqStart: 329.63, type: 'sine', peakGain: vol * 0.34, attack: 0.03 });
        playTone(ctx, { startTime: now + 0.14, duration: 0.36, freqStart: 246.94, type: 'sine', peakGain: vol * 0.3, attack: 0.035 });
        break;
      }
      case 'breakComplete': {
        // Gentle ascending readiness pulse (G4 -> D5)
        playTone(ctx, { startTime: now, duration: 0.2, freqStart: 392, type: 'sine', peakGain: vol * 0.4, attack: 0.02 });
        playTone(ctx, { startTime: now + 0.12, duration: 0.34, freqStart: 587.33, type: 'sine', peakGain: vol * 0.42, attack: 0.02 });
        break;
      }
      case 'sessionInterrupted': {
        // Quiet low release tone
        playTone(ctx, { startTime: now, duration: 0.18, freqStart: 196, freqEnd: 146.83, type: 'sine', peakGain: vol * 0.35, attack: 0.015 });
        break;
      }
    }
  } catch (err) {
    console.warn('Focus audio playback skipped:', err);
  }
}
