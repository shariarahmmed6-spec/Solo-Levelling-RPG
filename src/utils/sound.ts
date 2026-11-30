import {
  AchievementRarity,
  SoundCategoryId,
  SoundEventId,
  SoundPackId,
  SoundSettings
} from '../types';
import { triggerHaptic } from './appExperience';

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

export interface PlaySoundOptions {
  rarity?: AchievementRarity;
  bypassRateLimit?: boolean;
}

export const DEFAULT_EVENT_VOLUMES: Record<SoundEventId, number> = {
  click: 80,
  missionStart: 90,
  missionComplete: 95,
  xpEarned: 85,
  levelUp: 100,
  achievement: 100,
  failure: 90,
  allDailyComplete: 100,
  guildInvite: 90,
  dailyLogin: 90
};

export const DEFAULT_SOUND_SETTINGS: SoundSettings = {
  masterEnabled: true,
  volume: 75,
  soundPack: 'cinematic',
  ambientEnabled: false,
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
  },
  eventVolumes: { ...DEFAULT_EVENT_VOLUMES }
};

export const SOUND_PACK_META: Record<
  SoundPackId,
  { label: string; description: string }
> = {
  cinematic: {
    label: 'Cinematic',
    description: 'Layered sub-bass hits, rising harmonic motifs, crystalline shimmer & studio reverb'
  },
  minimal: {
    label: 'Minimal',
    description: 'Clean, quiet acoustic-sine tones with zero reverb tail for low-distraction focus'
  },
  silent: {
    label: 'Silent',
    description: 'Mutes all synthesized sound cues and ambient audio while preserving your settings'
  }
};

let activeSoundSettings: SoundSettings = { ...DEFAULT_SOUND_SETTINGS };

export function normalizeSoundPack(pack?: unknown): SoundPackId {
  if (pack === 'cinematic' || pack === 'minimal' || pack === 'silent') {
    return pack;
  }
  return 'cinematic';
}

export function normalizeSoundSettings(
  soundEnabled: boolean,
  partial?: Partial<SoundSettings>
): SoundSettings {
  const normalizedEventVolumes: Record<SoundEventId, number> = { ...DEFAULT_EVENT_VOLUMES };
  if (partial?.eventVolumes && typeof partial.eventVolumes === 'object') {
    (Object.keys(DEFAULT_EVENT_VOLUMES) as SoundEventId[]).forEach((eventId) => {
      const raw = partial.eventVolumes?.[eventId];
      if (typeof raw === 'number' && Number.isFinite(raw)) {
        normalizedEventVolumes[eventId] = Math.max(0, Math.min(100, Math.round(raw)));
      }
    });
  }

  return {
    masterEnabled: partial?.masterEnabled ?? soundEnabled,
    volume:
      typeof partial?.volume === 'number' && Number.isFinite(partial.volume)
        ? Math.max(0, Math.min(100, Math.round(partial.volume)))
        : 75,
    soundPack: normalizeSoundPack(partial?.soundPack),
    ambientEnabled: Boolean(partial?.ambientEnabled ?? false),
    categories: {
      ...DEFAULT_SOUND_SETTINGS.categories,
      ...(partial?.categories || {})
    },
    events: {
      ...DEFAULT_SOUND_SETTINGS.events,
      ...(partial?.events || {})
    },
    eventVolumes: normalizedEventVolumes
  };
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
  click: { label: 'Button Click', category: 'interface' },
  missionStart: { label: 'Mission Started', category: 'operations' },
  missionComplete: { label: 'Mission Completed', category: 'operations' },
  xpEarned: { label: 'XP Earned', category: 'progression' },
  levelUp: { label: 'Level Up', category: 'progression' },
  achievement: { label: 'Achievement Unlocked', category: 'progression' },
  allDailyComplete: { label: 'All Daily Completed', category: 'operations' },
  dailyLogin: { label: 'Daily Login', category: 'interface' },
  guildInvite: { label: 'Guild Invitation', category: 'social' },
  failure: { label: 'Error / Failed Action', category: 'interface' }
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

// ---------------------------------------------------------------------------
// RATE LIMITER & SIMULTANEOUS VOICE CAP (prevents overlapping spam)
// ---------------------------------------------------------------------------
const EVENT_MIN_INTERVAL_MS: Record<SoundEventId, number> = {
  click: 55,
  xpEarned: 110,
  missionStart: 140,
  missionComplete: 140,
  guildInvite: 180,
  failure: 170,
  dailyLogin: 300,
  achievement: 220,
  allDailyComplete: 260,
  levelUp: 260
};

const EVENT_PRIORITY: Record<SoundEventId, number> = {
  click: 1,
  xpEarned: 2,
  guildInvite: 3,
  failure: 3,
  missionStart: 4,
  missionComplete: 5,
  dailyLogin: 6,
  achievement: 8,
  allDailyComplete: 9,
  levelUp: 10
};

const MAX_CONCURRENT_VOICES = 6;

interface ActiveVoiceSlot {
  id: number;
  eventId: SoundEventId;
  priority: number;
  startedAt: number;
  endsAt: number;
  gainNode: GainNode;
}

const lastPlayedAtMap = new Map<SoundEventId, number>();
let activeVoices: ActiveVoiceSlot[] = [];
let nextVoiceSeq = 1;

function pruneExpiredVoices(nowMs: number): void {
  activeVoices = activeVoices.filter((v) => v.endsAt > nowMs);
}

function isRateLimited(eventId: SoundEventId, nowMs: number): boolean {
  const last = lastPlayedAtMap.get(eventId) ?? 0;
  return nowMs - last < EVENT_MIN_INTERVAL_MS[eventId];
}

function allocateVoiceGain(
  ctx: AudioContext,
  eventId: SoundEventId,
  durationSec: number
): GainNode | null {
  const nowMs = Date.now();
  pruneExpiredVoices(nowMs);

  const incomingPriority = EVENT_PRIORITY[eventId];
  if (activeVoices.length >= MAX_CONCURRENT_VOICES) {
    // Find lowest-priority, oldest voice to steal if incoming has >= priority
    let victimIdx = -1;
    for (let i = 0; i < activeVoices.length; i++) {
      const candidate = activeVoices[i];
      if (candidate.priority <= incomingPriority) {
        if (
          victimIdx === -1 ||
          candidate.priority < activeVoices[victimIdx].priority ||
          (candidate.priority === activeVoices[victimIdx].priority &&
            candidate.startedAt < activeVoices[victimIdx].startedAt)
        ) {
          victimIdx = i;
        }
      }
    }

    if (victimIdx === -1) {
      // All active slots are higher-priority cinematic cues; skip lower-priority spam
      return null;
    }

    const [victim] = activeVoices.splice(victimIdx, 1);
    try {
      const t = ctx.currentTime;
      victim.gainNode.gain.cancelScheduledValues(t);
      victim.gainNode.gain.setValueAtTime(Math.max(0.0001, victim.gainNode.gain.value), t);
      victim.gainNode.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
    } catch {
      // Ignore fade-out failure on stolen voice
    }
  }

  const voiceGain = ctx.createGain();
  voiceGain.gain.setValueAtTime(1, ctx.currentTime);
  const slot: ActiveVoiceSlot = {
    id: nextVoiceSeq++,
    eventId,
    priority: incomingPriority,
    startedAt: nowMs,
    endsAt: nowMs + Math.ceil((durationSec + 0.15) * 1000),
    gainNode: voiceGain
  };
  activeVoices.push(slot);
  return voiceGain;
}

export function getActiveVoiceCount(): number {
  pruneExpiredVoices(Date.now());
  return activeVoices.length;
}

export function resetAudioRateLimiterForTests(): void {
  lastPlayedAtMap.clear();
  activeVoices = [];
}

// ---------------------------------------------------------------------------
// LAZY WEB AUDIO ENGINE (Zero external audio files; generated stereo reverb)
// ---------------------------------------------------------------------------
interface MasterAudioGraph {
  ctx: AudioContext;
  dryBus: GainNode;
  wetBus: GainNode;
  compressor: DynamicsCompressorNode;
  noiseBuffer: AudioBuffer | null;
}

let audioCtx: AudioContext | null = null;
let masterGraph: MasterAudioGraph | null = null;
let userGestureUnlocked = false;
let visibilityHookInstalled = false;

let ambientNodes: {
  osc1: OscillatorNode;
  osc2: OscillatorNode;
  osc3: OscillatorNode;
  noiseSrc?: AudioBufferSourceNode;
  lfo: OscillatorNode;
  lfoGain: GainNode;
  filter: BiquadFilterNode;
  masterGain: GainNode;
} | null = null;

function createReverbImpulseResponse(
  ctx: AudioContext,
  durationSec = 1.65,
  decay = 3.1
): AudioBuffer | null {
  try {
    const sampleRate = ctx.sampleRate || 44100;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const impulse = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        // Exponential decay with smooth onset to avoid harsh metallic slap
        const onset = Math.min(1, i / (sampleRate * 0.018));
        const envelope = onset * Math.pow(1 - t, decay);
        // One-pole lowpass damping for dark cinematic room warmth
        const white = Math.random() * 2 - 1;
        lastOut = lastOut * 0.62 + white * 0.38;
        data[i] = lastOut * envelope;
      }
    }
    return impulse;
  } catch {
    return null;
  }
}

function createNoiseBuffer(ctx: AudioContext, durationSec = 1.2): AudioBuffer | null {
  try {
    const sampleRate = ctx.sampleRate || 44100;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  } catch {
    return null;
  }
}

function ensureMasterGraph(fromUserGesture = false): MasterAudioGraph | null {
  if (typeof window === 'undefined') return null;
  if (fromUserGesture) {
    userGestureUnlocked = true;
  }
  // Strictly respect browser autoplay policies: do not create AudioContext before a user gesture
  if (!audioCtx && !userGestureUnlocked) {
    return null;
  }

  try {
    if (!audioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      audioCtx = new AudioCtx();
    }

    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {
        // Ignore autoplay rejection until next direct user gesture
      });
    }

    if (!masterGraph || masterGraph.ctx !== audioCtx) {
      const compressor = audioCtx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, audioCtx.currentTime);
      compressor.knee.setValueAtTime(16, audioCtx.currentTime);
      compressor.ratio.setValueAtTime(5, audioCtx.currentTime);
      compressor.attack.setValueAtTime(0.004, audioCtx.currentTime);
      compressor.release.setValueAtTime(0.18, audioCtx.currentTime);
      compressor.connect(audioCtx.destination);

      const dryBus = audioCtx.createGain();
      dryBus.gain.setValueAtTime(1.0, audioCtx.currentTime);
      dryBus.connect(compressor);

      const wetBus = audioCtx.createGain();
      wetBus.gain.setValueAtTime(0.85, audioCtx.currentTime);

      const impulse = createReverbImpulseResponse(audioCtx, 1.65, 3.1);
      if (impulse && typeof audioCtx.createConvolver === 'function') {
        const convolver = audioCtx.createConvolver();
        convolver.buffer = impulse;
        const wetFilter = audioCtx.createBiquadFilter();
        wetFilter.type = 'lowpass';
        wetFilter.frequency.setValueAtTime(3200, audioCtx.currentTime);
        wetBus.connect(convolver);
        convolver.connect(wetFilter);
        wetFilter.connect(compressor);
      } else {
        wetBus.connect(compressor);
      }

      masterGraph = {
        ctx: audioCtx,
        dryBus,
        wetBus,
        compressor,
        noiseBuffer: createNoiseBuffer(audioCtx, 1.2)
      };
    }

    installVisibilityListener();
    return masterGraph;
  } catch {
    return null;
  }
}

function installVisibilityListener(): void {
  if (visibilityHookInstalled || typeof document === 'undefined') return;
  visibilityHookInstalled = true;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopAmbientLoop(true);
      stopLegacyWindLoop(true);
    } else {
      if (
        activeSoundSettings.masterEnabled &&
        activeSoundSettings.ambientEnabled &&
        normalizeSoundPack(activeSoundSettings.soundPack) !== 'silent'
      ) {
        startAmbientLoop();
      }
      if (legacyWindRequested) {
        syncLegacyWindLoop(true, legacyWindSeason);
      }
    }
  });
}

// ---------------------------------------------------------------------------
// SYNTHESIS PRIMITIVES (Oscillators, Filtered Noise, Envelopes, Shimmer)
// ---------------------------------------------------------------------------
interface VoiceOut {
  dry: AudioNode;
  wet: AudioNode;
  noiseBuffer: AudioBuffer | null;
}

function synthTone(
  ctx: AudioContext,
  out: VoiceOut,
  opts: {
    startTime: number;
    duration: number;
    freqStart: number;
    freqEnd?: number;
    type?: OscillatorType;
    detune?: number;
    peakGain: number;
    attack?: number;
    filterType?: BiquadFilterType;
    filterFreqStart?: number;
    filterFreqEnd?: number;
    filterQ?: number;
    reverbSend?: number;
  }
) {
  const {
    startTime,
    duration,
    freqStart,
    freqEnd,
    type = 'sine',
    detune = 0,
    peakGain,
    attack = 0.01,
    filterType = 'lowpass',
    filterFreqStart = 2800,
    filterFreqEnd,
    filterQ = 0.8,
    reverbSend = 0.22
  } = opts;

  if (peakGain <= 0.0001 || duration <= 0.005) return;

  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, freqStart), startTime);
  if (detune) {
    osc.detune.setValueAtTime(detune, startTime);
  }
  if (freqEnd && freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
  }

  filter.type = filterType;
  filter.Q.setValueAtTime(filterQ, startTime);
  filter.frequency.setValueAtTime(Math.max(40, filterFreqStart), startTime);
  if (filterFreqEnd && filterFreqEnd !== filterFreqStart) {
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(40, filterFreqEnd),
      startTime + duration
    );
  }

  const safeAttack = Math.min(attack, duration * 0.45);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(Math.max(0.0001, peakGain), startTime + safeAttack);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(out.dry);

  if (reverbSend > 0.01) {
    const send = ctx.createGain();
    send.gain.setValueAtTime(reverbSend, startTime);
    gain.connect(send);
    send.connect(out.wet);
  }

  osc.start(startTime);
  osc.stop(startTime + duration + 0.04);
}

function synthNoise(
  ctx: AudioContext,
  out: VoiceOut,
  opts: {
    startTime: number;
    duration: number;
    peakGain: number;
    attack?: number;
    filterType?: BiquadFilterType;
    filterFreqStart: number;
    filterFreqEnd?: number;
    filterQ?: number;
    reverbSend?: number;
  }
) {
  if (!out.noiseBuffer || opts.peakGain <= 0.0001) return;

  const {
    startTime,
    duration,
    peakGain,
    attack = 0.004,
    filterType = 'bandpass',
    filterFreqStart,
    filterFreqEnd,
    filterQ = 1.6,
    reverbSend = 0.18
  } = opts;

  const src = ctx.createBufferSource();
  src.buffer = out.noiseBuffer;
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.Q.setValueAtTime(filterQ, startTime);
  filter.frequency.setValueAtTime(Math.max(80, filterFreqStart), startTime);
  if (filterFreqEnd && filterFreqEnd !== filterFreqStart) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, filterFreqEnd), startTime + duration);
  }

  const gain = ctx.createGain();
  const safeAttack = Math.min(attack, duration * 0.45);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(Math.max(0.0001, peakGain), startTime + safeAttack);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(out.dry);

  if (reverbSend > 0.01) {
    const send = ctx.createGain();
    send.gain.setValueAtTime(reverbSend, startTime);
    gain.connect(send);
    send.connect(out.wet);
  }

  src.start(startTime);
  src.stop(startTime + duration + 0.03);
}

// ---------------------------------------------------------------------------
// CINEMATIC PACK SYNTHESIS (Sub hit + Rising harmonic tone + Soft shimmer)
// ---------------------------------------------------------------------------
function synthesizeCinematicEvent(
  ctx: AudioContext,
  out: VoiceOut,
  canonical: SoundEventId,
  now: number,
  vol: number,
  rarity: AchievementRarity = 'Rare'
): number {
  switch (canonical) {
    case 'click': {
      // Weighted luxury industrial micro-switch: sub tap + filtered transient + crisp body
      synthTone(ctx, out, {
        startTime: now,
        duration: 0.045,
        freqStart: 120,
        freqEnd: 56,
        type: 'sine',
        peakGain: vol * 0.34,
        attack: 0.002,
        filterFreqStart: 320,
        reverbSend: 0.04
      });
      synthTone(ctx, out, {
        startTime: now,
        duration: 0.032,
        freqStart: 460,
        freqEnd: 210,
        type: 'triangle',
        peakGain: vol * 0.28,
        attack: 0.0015,
        filterFreqStart: 1600,
        reverbSend: 0.06
      });
      synthNoise(ctx, out, {
        startTime: now,
        duration: 0.018,
        peakGain: vol * 0.14,
        attack: 0.001,
        filterType: 'bandpass',
        filterFreqStart: 2400,
        filterQ: 2.2,
        reverbSend: 0.04
      });
      return 0.07;
    }

    case 'missionStart': {
      // Sub lock-in hit + rising precision fifth + soft high shimmer
      synthTone(ctx, out, {
        startTime: now,
        duration: 0.28,
        freqStart: 74,
        freqEnd: 48,
        type: 'sine',
        peakGain: vol * 0.46,
        attack: 0.008,
        filterFreqStart: 260,
        reverbSend: 0.18
      });
      synthTone(ctx, out, {
        startTime: now + 0.015,
        duration: 0.34,
        freqStart: 220,
        freqEnd: 293.66,
        type: 'triangle',
        peakGain: vol * 0.34,
        attack: 0.02,
        filterFreqStart: 750,
        filterFreqEnd: 2100,
        reverbSend: 0.24
      });
      synthTone(ctx, out, {
        startTime: now + 0.09,
        duration: 0.42,
        freqStart: 440,
        freqEnd: 587.33,
        type: 'sine',
        peakGain: vol * 0.32,
        attack: 0.025,
        filterFreqStart: 2600,
        reverbSend: 0.32
      });
      // Soft shimmer air
      synthTone(ctx, out, {
        startTime: now + 0.16,
        duration: 0.45,
        freqStart: 1174.66,
        type: 'sine',
        peakGain: vol * 0.12,
        attack: 0.04,
        filterFreqStart: 3600,
        reverbSend: 0.4
      });
      synthNoise(ctx, out, {
        startTime: now + 0.02,
        duration: 0.22,
        peakGain: vol * 0.07,
        attack: 0.05,
        filterType: 'bandpass',
        filterFreqStart: 1200,
        filterFreqEnd: 3400,
        filterQ: 2.0,
        reverbSend: 0.28
      });
      return 0.65;
    }

    case 'missionComplete': {
      // Weighted sub thud + rising resolution triad + crystalline shimmer
      synthTone(ctx, out, {
        startTime: now,
        duration: 0.32,
        freqStart: 86,
        freqEnd: 52,
        type: 'sine',
        peakGain: vol * 0.52,
        attack: 0.006,
        filterFreqStart: 280,
        reverbSend: 0.2
      });
      synthTone(ctx, out, {
        startTime: now + 0.01,
        duration: 0.28,
        freqStart: 329.63,
        freqEnd: 440,
        type: 'triangle',
        peakGain: vol * 0.38,
        attack: 0.014,
        filterFreqStart: 1200,
        filterFreqEnd: 2600,
        reverbSend: 0.28
      });
      synthTone(ctx, out, {
        startTime: now + 0.085,
        duration: 0.48,
        freqStart: 659.25,
        type: 'sine',
        peakGain: vol * 0.38,
        attack: 0.014,
        filterFreqStart: 3200,
        reverbSend: 0.36
      });
      synthTone(ctx, out, {
        startTime: now + 0.15,
        duration: 0.56,
        freqStart: 1318.51,
        type: 'sine',
        peakGain: vol * 0.14,
        attack: 0.03,
        filterFreqStart: 4200,
        reverbSend: 0.45
      });
      synthNoise(ctx, out, {
        startTime: now + 0.06,
        duration: 0.2,
        peakGain: vol * 0.06,
        attack: 0.02,
        filterType: 'highpass',
        filterFreqStart: 3200,
        reverbSend: 0.32
      });
      return 0.74;
    }

    case 'xpEarned': {
      // Soft sub pulse + smooth ascending harmonic shimmer
      synthTone(ctx, out, {
        startTime: now,
        duration: 0.18,
        freqStart: 98,
        freqEnd: 65,
        type: 'sine',
        peakGain: vol * 0.28,
        attack: 0.006,
        filterFreqStart: 280,
        reverbSend: 0.14
      });
      synthTone(ctx, out, {
        startTime: now + 0.01,
        duration: 0.26,
        freqStart: 360,
        freqEnd: 540,
        type: 'sine',
        peakGain: vol * 0.32,
        attack: 0.018,
        filterFreqStart: 2400,
        reverbSend: 0.3
      });
      synthTone(ctx, out, {
        startTime: now + 0.07,
        duration: 0.32,
        freqStart: 1080,
        freqEnd: 1320,
        type: 'sine',
        peakGain: vol * 0.13,
        attack: 0.025,
        filterFreqStart: 4000,
        reverbSend: 0.42
      });
      return 0.44;
    }

    case 'levelUp': {
      // Full cinematic ascension: deep sub impact + detuned warm brass swell + rising cadence + shimmer halo
      // 1. Sub drop & swell
      synthTone(ctx, out, {
        startTime: now,
        duration: 1.15,
        freqStart: 78,
        freqEnd: 46,
        type: 'sine',
        peakGain: vol * 0.74,
        attack: 0.012,
        filterFreqStart: 220,
        reverbSend: 0.26
      });
      synthTone(ctx, out, {
        startTime: now + 0.08,
        duration: 1.0,
        freqStart: 65.41,
        freqEnd: 130.81,
        type: 'sine',
        peakGain: vol * 0.42,
        attack: 0.08,
        filterFreqStart: 420,
        reverbSend: 0.32
      });
      // 2. Detuned filtered harmonic pad swell
      synthTone(ctx, out, {
        startTime: now + 0.04,
        duration: 1.05,
        freqStart: 196.0,
        freqEnd: 261.63,
        type: 'sawtooth',
        detune: -7,
        peakGain: vol * 0.14,
        attack: 0.1,
        filterFreqStart: 380,
        filterFreqEnd: 1700,
        reverbSend: 0.42
      });
      synthTone(ctx, out, {
        startTime: now + 0.04,
        duration: 1.05,
        freqStart: 196.0,
        freqEnd: 261.63,
        type: 'sawtooth',
        detune: 7,
        peakGain: vol * 0.14,
        attack: 0.1,
        filterFreqStart: 380,
        filterFreqEnd: 1700,
        reverbSend: 0.42
      });
      // 3. Rising heroic fifth/octave motif
      const motif = [261.63, 392.0, 523.25, 659.25, 783.99];
      motif.forEach((freq, idx) => {
        synthTone(ctx, out, {
          startTime: now + 0.06 + idx * 0.08,
          duration: 0.62,
          freqStart: freq,
          type: idx % 2 === 0 ? 'sine' : 'triangle',
          peakGain: vol * 0.36,
          attack: 0.016,
          filterFreqStart: 2400,
          reverbSend: 0.42
        });
      });
      // 4. Airy noise lift + crystalline shimmer tail
      synthNoise(ctx, out, {
        startTime: now,
        duration: 0.45,
        peakGain: vol * 0.11,
        attack: 0.08,
        filterType: 'bandpass',
        filterFreqStart: 800,
        filterFreqEnd: 4200,
        filterQ: 1.5,
        reverbSend: 0.48
      });
      synthTone(ctx, out, {
        startTime: now + 0.36,
        duration: 0.95,
        freqStart: 1046.5,
        type: 'sine',
        peakGain: vol * 0.22,
        attack: 0.03,
        filterFreqStart: 4200,
        reverbSend: 0.55
      });
      synthTone(ctx, out, {
        startTime: now + 0.45,
        duration: 0.9,
        freqStart: 1567.98,
        type: 'sine',
        peakGain: vol * 0.13,
        attack: 0.04,
        filterFreqStart: 4800,
        reverbSend: 0.58
      });
      return 1.45;
    }

    case 'achievement': {
      // Rarity-aware progressive synthesis: Common < Rare < Epic < Legendary
      if (rarity === 'Common') {
        synthTone(ctx, out, {
          startTime: now,
          duration: 0.28,
          freqStart: 92,
          freqEnd: 62,
          type: 'sine',
          peakGain: vol * 0.34,
          attack: 0.008,
          filterFreqStart: 300,
          reverbSend: 0.18
        });
        synthTone(ctx, out, {
          startTime: now + 0.02,
          duration: 0.38,
          freqStart: 440,
          type: 'sine',
          peakGain: vol * 0.32,
          attack: 0.015,
          reverbSend: 0.28
        });
        synthTone(ctx, out, {
          startTime: now + 0.11,
          duration: 0.46,
          freqStart: 659.25,
          type: 'triangle',
          peakGain: vol * 0.28,
          attack: 0.016,
          reverbSend: 0.34
        });
        synthTone(ctx, out, {
          startTime: now + 0.18,
          duration: 0.48,
          freqStart: 1318.51,
          type: 'sine',
          peakGain: vol * 0.11,
          attack: 0.025,
          reverbSend: 0.4
        });
        return 0.72;
      }

      if (rarity === 'Rare') {
        synthTone(ctx, out, {
          startTime: now,
          duration: 0.48,
          freqStart: 78,
          freqEnd: 52,
          type: 'sine',
          peakGain: vol * 0.46,
          attack: 0.01,
          filterFreqStart: 280,
          reverbSend: 0.24
        });
        const notes = [392.0, 587.33, 783.99];
        notes.forEach((f, idx) => {
          synthTone(ctx, out, {
            startTime: now + 0.02 + idx * 0.085,
            duration: 0.54,
            freqStart: f,
            type: idx === 1 ? 'triangle' : 'sine',
            peakGain: vol * 0.36,
            attack: 0.014,
            reverbSend: 0.36
          });
        });
        synthTone(ctx, out, {
          startTime: now + 0.22,
          duration: 0.68,
          freqStart: 1567.98,
          type: 'sine',
          peakGain: vol * 0.16,
          attack: 0.025,
          filterFreqStart: 4400,
          reverbSend: 0.48
        });
        synthNoise(ctx, out, {
          startTime: now + 0.03,
          duration: 0.25,
          peakGain: vol * 0.07,
          attack: 0.04,
          filterType: 'bandpass',
          filterFreqStart: 1600,
          filterFreqEnd: 3800,
          reverbSend: 0.36
        });
        return 0.96;
      }

      if (rarity === 'Epic') {
        // Heavy sub hit + warm filtered swell + 4-note rising motif + bright crystalline shimmer
        synthTone(ctx, out, {
          startTime: now,
          duration: 0.78,
          freqStart: 66,
          freqEnd: 46,
          type: 'sine',
          peakGain: vol * 0.62,
          attack: 0.01,
          filterFreqStart: 250,
          reverbSend: 0.3
        });
        synthTone(ctx, out, {
          startTime: now + 0.03,
          duration: 0.82,
          freqStart: 146.83,
          freqEnd: 220.0,
          type: 'sawtooth',
          detune: -5,
          peakGain: vol * 0.13,
          attack: 0.08,
          filterFreqStart: 360,
          filterFreqEnd: 1500,
          reverbSend: 0.42
        });
        const epicNotes = [440, 587.33, 739.99, 880];
        epicNotes.forEach((f, idx) => {
          synthTone(ctx, out, {
            startTime: now + 0.04 + idx * 0.085,
            duration: 0.64,
            freqStart: f,
            type: idx % 2 === 0 ? 'sine' : 'triangle',
            peakGain: vol * 0.38,
            attack: 0.014,
            reverbSend: 0.44
          });
        });
        synthNoise(ctx, out, {
          startTime: now,
          duration: 0.36,
          peakGain: vol * 0.1,
          attack: 0.06,
          filterType: 'bandpass',
          filterFreqStart: 1000,
          filterFreqEnd: 4200,
          reverbSend: 0.45
        });
        synthTone(ctx, out, {
          startTime: now + 0.3,
          duration: 0.85,
          freqStart: 1174.66,
          type: 'sine',
          peakGain: vol * 0.2,
          attack: 0.025,
          filterFreqStart: 4600,
          reverbSend: 0.54
        });
        synthTone(ctx, out, {
          startTime: now + 0.38,
          duration: 0.8,
          freqStart: 1760,
          type: 'sine',
          peakGain: vol * 0.13,
          attack: 0.03,
          filterFreqStart: 5200,
          reverbSend: 0.56
        });
        return 1.25;
      }

      // Legendary: monumental sovereign fanfare with seismic sub, detuned brass swell, heroic chord, halo shimmer
      synthTone(ctx, out, {
        startTime: now,
        duration: 1.35,
        freqStart: 58,
        freqEnd: 42,
        type: 'sine',
        peakGain: vol * 0.82,
        attack: 0.012,
        filterFreqStart: 220,
        reverbSend: 0.32
      });
      synthTone(ctx, out, {
        startTime: now + 0.06,
        duration: 1.25,
        freqStart: 73.42,
        freqEnd: 146.83,
        type: 'sine',
        peakGain: vol * 0.46,
        attack: 0.09,
        filterFreqStart: 440,
        reverbSend: 0.38
      });
      synthTone(ctx, out, {
        startTime: now + 0.04,
        duration: 1.3,
        freqStart: 146.83,
        freqEnd: 293.66,
        type: 'sawtooth',
        detune: -9,
        peakGain: vol * 0.16,
        attack: 0.12,
        filterFreqStart: 320,
        filterFreqEnd: 2200,
        reverbSend: 0.5
      });
      synthTone(ctx, out, {
        startTime: now + 0.04,
        duration: 1.3,
        freqStart: 146.83,
        freqEnd: 293.66,
        type: 'sawtooth',
        detune: 9,
        peakGain: vol * 0.16,
        attack: 0.12,
        filterFreqStart: 320,
        filterFreqEnd: 2200,
        reverbSend: 0.5
      });
      const legendaryNotes = [293.66, 440, 587.33, 739.99, 880, 1174.66];
      legendaryNotes.forEach((f, idx) => {
        synthTone(ctx, out, {
          startTime: now + 0.05 + idx * 0.085,
          duration: 0.82,
          freqStart: f,
          type: idx % 2 === 0 ? 'sine' : 'triangle',
          peakGain: vol * 0.38,
          attack: 0.015,
          reverbSend: 0.5
        });
      });
      synthNoise(ctx, out, {
        startTime: now,
        duration: 0.58,
        peakGain: vol * 0.13,
        attack: 0.1,
        filterType: 'bandpass',
        filterFreqStart: 700,
        filterFreqEnd: 4800,
        reverbSend: 0.55
      });
      synthTone(ctx, out, {
        startTime: now + 0.44,
        duration: 1.15,
        freqStart: 1760,
        type: 'sine',
        peakGain: vol * 0.2,
        attack: 0.035,
        filterFreqStart: 5400,
        reverbSend: 0.62
      });
      synthTone(ctx, out, {
        startTime: now + 0.54,
        duration: 1.1,
        freqStart: 2349.32,
        type: 'sine',
        peakGain: vol * 0.12,
        attack: 0.04,
        filterFreqStart: 6000,
        reverbSend: 0.65
      });
      return 1.72;
    }

    case 'allDailyComplete': {
      // "DAY CLEARED" celebratory chord: sub foundation + warm pad + ascending major resolution + shimmer
      synthTone(ctx, out, {
        startTime: now,
        duration: 1.05,
        freqStart: 73.42,
        freqEnd: 55,
        type: 'sine',
        peakGain: vol * 0.64,
        attack: 0.012,
        filterFreqStart: 260,
        reverbSend: 0.28
      });
      synthTone(ctx, out, {
        startTime: now + 0.04,
        duration: 0.95,
        freqStart: 146.83,
        freqEnd: 220,
        type: 'sawtooth',
        detune: 6,
        peakGain: vol * 0.12,
        attack: 0.09,
        filterFreqStart: 420,
        filterFreqEnd: 1650,
        reverbSend: 0.4
      });
      const cadence = [293.66, 369.99, 440, 587.33, 880];
      cadence.forEach((freq, idx) => {
        synthTone(ctx, out, {
          startTime: now + 0.04 + idx * 0.08,
          duration: 0.62,
          freqStart: freq,
          type: idx === cadence.length - 1 ? 'triangle' : 'sine',
          peakGain: vol * 0.36,
          attack: 0.015,
          reverbSend: 0.42
        });
      });
      synthNoise(ctx, out, {
        startTime: now + 0.02,
        duration: 0.42,
        peakGain: vol * 0.09,
        attack: 0.08,
        filterType: 'bandpass',
        filterFreqStart: 900,
        filterFreqEnd: 3800,
        reverbSend: 0.45
      });
      synthTone(ctx, out, {
        startTime: now + 0.36,
        duration: 0.85,
        freqStart: 1174.66,
        type: 'sine',
        peakGain: vol * 0.2,
        attack: 0.03,
        filterFreqStart: 4400,
        reverbSend: 0.55
      });
      synthTone(ctx, out, {
        startTime: now + 0.46,
        duration: 0.8,
        freqStart: 1479.98,
        type: 'sine',
        peakGain: vol * 0.12,
        attack: 0.03,
        filterFreqStart: 4800,
        reverbSend: 0.58
      });
      return 1.32;
    }

    case 'guildInvite': {
      // Sub ping + twin resonant beacon pulses + crystalline tail
      synthTone(ctx, out, {
        startTime: now,
        duration: 0.2,
        freqStart: 110,
        freqEnd: 82.41,
        type: 'sine',
        peakGain: vol * 0.34,
        attack: 0.008,
        filterFreqStart: 320,
        reverbSend: 0.2
      });
      synthTone(ctx, out, {
        startTime: now + 0.01,
        duration: 0.22,
        freqStart: 523.25,
        type: 'sine',
        peakGain: vol * 0.34,
        attack: 0.012,
        reverbSend: 0.34
      });
      synthTone(ctx, out, {
        startTime: now + 0.14,
        duration: 0.34,
        freqStart: 659.25,
        type: 'triangle',
        peakGain: vol * 0.36,
        attack: 0.012,
        reverbSend: 0.38
      });
      synthTone(ctx, out, {
        startTime: now + 0.2,
        duration: 0.36,
        freqStart: 1318.51,
        type: 'sine',
        peakGain: vol * 0.12,
        attack: 0.02,
        reverbSend: 0.44
      });
      return 0.6;
    }

    case 'dailyLogin': {
      // Warm architectural awakening: sub rise + open-fifth chord + soft shimmer
      synthTone(ctx, out, {
        startTime: now,
        duration: 0.65,
        freqStart: 65.41,
        freqEnd: 110,
        type: 'sine',
        peakGain: vol * 0.44,
        attack: 0.05,
        filterFreqStart: 340,
        reverbSend: 0.26
      });
      synthTone(ctx, out, {
        startTime: now + 0.04,
        duration: 0.48,
        freqStart: 220,
        type: 'sine',
        peakGain: vol * 0.32,
        attack: 0.03,
        reverbSend: 0.32
      });
      synthTone(ctx, out, {
        startTime: now + 0.13,
        duration: 0.56,
        freqStart: 329.63,
        type: 'sine',
        peakGain: vol * 0.32,
        attack: 0.03,
        reverbSend: 0.38
      });
      synthTone(ctx, out, {
        startTime: now + 0.23,
        duration: 0.62,
        freqStart: 440,
        type: 'triangle',
        peakGain: vol * 0.24,
        attack: 0.03,
        filterFreqStart: 2100,
        reverbSend: 0.44
      });
      synthTone(ctx, out, {
        startTime: now + 0.3,
        duration: 0.66,
        freqStart: 880,
        type: 'sine',
        peakGain: vol * 0.12,
        attack: 0.04,
        filterFreqStart: 3600,
        reverbSend: 0.5
      });
      return 0.98;
    }

    case 'failure': {
      // Controlled low-end denial: sub double-thud + damped dark harmonic drop (never harsh)
      synthTone(ctx, out, {
        startTime: now,
        duration: 0.16,
        freqStart: 120,
        freqEnd: 56,
        type: 'sine',
        peakGain: vol * 0.5,
        attack: 0.004,
        filterFreqStart: 260,
        reverbSend: 0.12
      });
      synthTone(ctx, out, {
        startTime: now,
        duration: 0.14,
        freqStart: 185,
        freqEnd: 130,
        type: 'triangle',
        peakGain: vol * 0.28,
        attack: 0.004,
        filterFreqStart: 620,
        reverbSend: 0.12
      });
      synthTone(ctx, out, {
        startTime: now + 0.14,
        duration: 0.22,
        freqStart: 96,
        freqEnd: 46,
        type: 'sine',
        peakGain: vol * 0.46,
        attack: 0.005,
        filterFreqStart: 220,
        reverbSend: 0.14
      });
      synthNoise(ctx, out, {
        startTime: now,
        duration: 0.045,
        peakGain: vol * 0.09,
        attack: 0.002,
        filterType: 'lowpass',
        filterFreqStart: 480,
        reverbSend: 0.08
      });
      return 0.4;
    }
  }
}

// ---------------------------------------------------------------------------
// MINIMAL PACK SYNTHESIS (Clean, ultra-restrained pure sine/triangle cues)
// ---------------------------------------------------------------------------
function synthesizeMinimalEvent(
  ctx: AudioContext,
  out: VoiceOut,
  canonical: SoundEventId,
  now: number,
  vol: number,
  rarity: AchievementRarity = 'Rare'
): number {
  const mVol = vol * 0.72;
  switch (canonical) {
    case 'click':
      synthTone(ctx, out, {
        startTime: now,
        duration: 0.022,
        freqStart: 360,
        freqEnd: 180,
        type: 'sine',
        peakGain: mVol * 0.34,
        attack: 0.002,
        reverbSend: 0
      });
      return 0.04;
    case 'missionStart':
      synthTone(ctx, out, {
        startTime: now,
        duration: 0.16,
        freqStart: 330,
        freqEnd: 440,
        type: 'sine',
        peakGain: mVol * 0.38,
        attack: 0.012,
        reverbSend: 0.04
      });
      return 0.2;
    case 'missionComplete':
      synthTone(ctx, out, {
        startTime: now,
        duration: 0.14,
        freqStart: 440,
        type: 'sine',
        peakGain: mVol * 0.36,
        attack: 0.01,
        reverbSend: 0.04
      });
      synthTone(ctx, out, {
        startTime: now + 0.08,
        duration: 0.22,
        freqStart: 659.25,
        type: 'sine',
        peakGain: mVol * 0.34,
        attack: 0.01,
        reverbSend: 0.06
      });
      return 0.34;
    case 'xpEarned':
      synthTone(ctx, out, {
        startTime: now,
        duration: 0.16,
        freqStart: 420,
        freqEnd: 560,
        type: 'sine',
        peakGain: mVol * 0.3,
        attack: 0.015,
        reverbSend: 0.04
      });
      return 0.2;
    case 'levelUp':
      [330, 440, 659.25].forEach((f, idx) => {
        synthTone(ctx, out, {
          startTime: now + idx * 0.08,
          duration: 0.34,
          freqStart: f,
          type: 'sine',
          peakGain: mVol * 0.42,
          attack: 0.015,
          reverbSend: 0.08
        });
      });
      return 0.56;
    case 'achievement': {
      const notes =
        rarity === 'Legendary'
          ? [392, 587.33, 783.99, 1046.5]
          : rarity === 'Epic'
          ? [392, 587.33, 783.99]
          : rarity === 'Rare'
          ? [440, 659.25]
          : [440];
      notes.forEach((f, idx) => {
        synthTone(ctx, out, {
          startTime: now + idx * 0.075,
          duration: 0.32,
          freqStart: f,
          type: 'sine',
          peakGain: mVol * 0.38,
          attack: 0.014,
          reverbSend: 0.08
        });
      });
      return 0.55;
    }
    case 'allDailyComplete':
      [293.66, 440, 587.33].forEach((f, idx) => {
        synthTone(ctx, out, {
          startTime: now + idx * 0.085,
          duration: 0.34,
          freqStart: f,
          type: 'sine',
          peakGain: mVol * 0.4,
          attack: 0.014,
          reverbSend: 0.08
        });
      });
      return 0.56;
    case 'guildInvite':
      synthTone(ctx, out, {
        startTime: now,
        duration: 0.12,
        freqStart: 523.25,
        type: 'sine',
        peakGain: mVol * 0.32,
        attack: 0.01,
        reverbSend: 0.04
      });
      synthTone(ctx, out, {
        startTime: now + 0.12,
        duration: 0.18,
        freqStart: 659.25,
        type: 'sine',
        peakGain: mVol * 0.32,
        attack: 0.01,
        reverbSend: 0.04
      });
      return 0.34;
    case 'dailyLogin':
      synthTone(ctx, out, {
        startTime: now,
        duration: 0.28,
        freqStart: 293.66,
        freqEnd: 440,
        type: 'sine',
        peakGain: mVol * 0.32,
        attack: 0.025,
        reverbSend: 0.06
      });
      return 0.34;
    case 'failure':
      synthTone(ctx, out, {
        startTime: now,
        duration: 0.14,
        freqStart: 150,
        freqEnd: 110,
        type: 'sine',
        peakGain: mVol * 0.36,
        attack: 0.008,
        reverbSend: 0
      });
      return 0.18;
  }
}

// ---------------------------------------------------------------------------
// OPTIONAL AMBIENT DRONE LAYER (Default OFF, smooth fade in/out, stops when tab hidden)
// ---------------------------------------------------------------------------
function stopAmbientLoop(immediate = false): void {
  if (!ambientNodes) return;
  const nodes = ambientNodes;
  ambientNodes = null;

  try {
    const ctx = audioCtx;
    if (ctx && !immediate) {
      const now = ctx.currentTime;
      nodes.masterGain.gain.cancelScheduledValues(now);
      nodes.masterGain.gain.setValueAtTime(Math.max(0.0001, nodes.masterGain.gain.value), now);
      nodes.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
      window.setTimeout(() => {
        try {
          nodes.osc1.stop();
          nodes.osc2.stop();
          nodes.osc3.stop();
          nodes.noiseSrc?.stop();
          nodes.lfo.stop();
          nodes.masterGain.disconnect();
        } catch {
          // Already stopped
        }
      }, 720);
    } else {
      nodes.osc1.stop();
      nodes.osc2.stop();
      nodes.osc3.stop();
      nodes.noiseSrc?.stop();
      nodes.lfo.stop();
      nodes.masterGain.disconnect();
    }
  } catch {
    // Silently ignore cleanup errors
  }
}

function startAmbientLoop(): void {
  if (typeof window === 'undefined') return;
  if (typeof document !== 'undefined' && document.hidden) return;
  const pack = normalizeSoundPack(activeSoundSettings.soundPack);
  if (
    pack === 'silent' ||
    !activeSoundSettings.masterEnabled ||
    !activeSoundSettings.ambientEnabled ||
    activeSoundSettings.volume <= 0
  ) {
    return;
  }

  const graph = ensureMasterGraph(false);
  if (!graph || graph.ctx.state === 'suspended') return;
  const { ctx } = graph;

  const packGainScale = pack === 'minimal' ? 0.6 : 1;
  const targetGain = Math.max(0.003, (activeSoundSettings.volume / 100) * 0.026 * packGainScale);

  if (ambientNodes) {
    try {
      const now = ctx.currentTime;
      ambientNodes.masterGain.gain.cancelScheduledValues(now);
      ambientNodes.masterGain.gain.linearRampToValueAtTime(targetGain, now + 0.4);
    } catch {
      // Ignore gain update failure
    }
    return;
  }

  try {
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(210, now);
    filter.Q.setValueAtTime(0.75, now);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(targetGain, now + 1.1);

    // Subtle low architectural triad drone (A1 55Hz + E2 82.41Hz + A2 110.2Hz)
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(55, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(82.41, now);

    const osc3 = ctx.createOscillator();
    osc3.type = 'triangle';
    osc3.frequency.setValueAtTime(110.2, now);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.55, now);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.28, now);
    const g3 = ctx.createGain();
    g3.gain.setValueAtTime(0.14, now);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.07, now);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(44, now);

    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    osc1.connect(g1);
    osc2.connect(g2);
    osc3.connect(g3);
    g1.connect(filter);
    g2.connect(filter);
    g3.connect(filter);

    // Whisper-quiet filtered room-air bed
    let noiseSrc: AudioBufferSourceNode | undefined;
    if (graph.noiseBuffer) {
      noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = graph.noiseBuffer;
      noiseSrc.loop = true;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.035, now);
      noiseSrc.connect(nGain);
      nGain.connect(filter);
      noiseSrc.start(now);
    }

    filter.connect(masterGain);
    masterGain.connect(graph.compressor);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    lfo.start(now);

    ambientNodes = { osc1, osc2, osc3, noiseSrc, lfo, lfoGain, filter, masterGain };
  } catch {
    ambientNodes = null;
  }
}

export function syncAmbientLoop(forceStop = false): void {
  const pack = normalizeSoundPack(activeSoundSettings.soundPack);
  if (
    !forceStop &&
    pack !== 'silent' &&
    activeSoundSettings.masterEnabled &&
    activeSoundSettings.ambientEnabled &&
    activeSoundSettings.volume > 0
  ) {
    startAmbientLoop();
  } else {
    stopAmbientLoop();
  }
}

export function warmUpAudioEngine(): void {
  try {
    const graph = ensureMasterGraph(true);
    if (!graph) return;
    if (graph.ctx.state === 'suspended') {
      graph.ctx
        .resume()
        .then(() => {
          syncAmbientLoop();
          if (legacyWindRequested) {
            syncLegacyWindLoop(true, legacyWindSeason);
          }
        })
        .catch(() => {});
    } else {
      syncAmbientLoop();
      if (legacyWindRequested) {
        syncLegacyWindLoop(true, legacyWindSeason);
      }
    }
  } catch {
    // Ignore audio warmup failure
  }
}

export function syncSoundSettings(settings?: SoundSettings | null, fallbackEnabled: boolean = true) {
  activeSoundSettings = normalizeSoundSettings(fallbackEnabled, settings || undefined);
  syncAmbientLoop();
  if (legacyWindRequested) {
    syncLegacyWindLoop(true, legacyWindSeason);
  }
}

export function getEventVolume(eventId: SoundEventId, settings: SoundSettings = activeSoundSettings): number {
  const v = settings.eventVolumes?.[eventId];
  if (typeof v === 'number' && Number.isFinite(v)) {
    return Math.max(0, Math.min(100, Math.round(v)));
  }
  return DEFAULT_EVENT_VOLUMES[eventId];
}

export function playSound(
  type: PlayableSoundType,
  soundEnabled: boolean = true,
  overrideForce: boolean = false,
  options?: PlaySoundOptions
) {
  const canonical = resolveCanonicalEvent(type);
  const category = EVENT_CATEGORY_MAP[canonical];
  const pack = normalizeSoundPack(activeSoundSettings.soundPack);

  if (canonical === 'failure') {
    triggerHaptic('error');
  }

  // Silent pack always mutes unless user explicitly presses a Test button in Settings
  if (!overrideForce) {
    if (pack === 'silent') return;
    if (!soundEnabled || !activeSoundSettings.masterEnabled) return;
    if (activeSoundSettings.volume <= 0) return;
    if (!activeSoundSettings.categories[category]) return;
    if (!activeSoundSettings.events[canonical]) return;
  } else if (pack === 'silent') {
    // Even on Test click, Silent pack produces no sound
    return;
  }

  const eventVolPct = getEventVolume(canonical, activeSoundSettings);
  if (!overrideForce && eventVolPct <= 0) return;

  const nowMs = Date.now();
  if (!overrideForce && !options?.bypassRateLimit && isRateLimited(canonical, nowMs)) {
    return;
  }

  // Interactive test buttons or direct clicks count as user gestures
  const graph = ensureMasterGraph(overrideForce || canonical === 'click');
  if (!graph) return;

  const effectiveEventFactor = overrideForce ? Math.max(0.25, eventVolPct / 100) : eventVolPct / 100;
  const masterFactor = Math.max(0.05, activeSoundSettings.volume / 100);
  const vol = Math.max(0.015, masterFactor * effectiveEventFactor * 0.28);

  const estimatedDur =
    canonical === 'levelUp' || canonical === 'achievement' || canonical === 'allDailyComplete'
      ? 1.5
      : canonical === 'dailyLogin' || canonical === 'missionComplete' || canonical === 'missionStart'
      ? 0.8
      : 0.35;

  const voiceGain = allocateVoiceGain(graph.ctx, canonical, estimatedDur);
  if (!voiceGain) return;

  lastPlayedAtMap.set(canonical, nowMs);

  try {
    const drySend = graph.ctx.createGain();
    drySend.gain.setValueAtTime(1, graph.ctx.currentTime);
    const wetSend = graph.ctx.createGain();
    wetSend.gain.setValueAtTime(1, graph.ctx.currentTime);

    drySend.connect(voiceGain);
    voiceGain.connect(graph.dryBus);

    const wetVoiceGain = graph.ctx.createGain();
    wetVoiceGain.gain.setValueAtTime(1, graph.ctx.currentTime);
    wetSend.connect(wetVoiceGain);
    wetVoiceGain.connect(graph.wetBus);

    const out: VoiceOut = {
      dry: drySend,
      wet: wetSend,
      noiseBuffer: graph.noiseBuffer
    };

    const rarity = options?.rarity || 'Rare';
    const now = graph.ctx.currentTime;

    if (pack === 'minimal') {
      synthesizeMinimalEvent(graph.ctx, out, canonical, now, vol, rarity);
    } else {
      synthesizeCinematicEvent(graph.ctx, out, canonical, now, vol, rarity);
    }
  } catch {
    // Silently skip if audio playback is unavailable
  }
}

export function playAchievementSound(
  rarity: AchievementRarity,
  soundEnabled: boolean = true,
  overrideForce: boolean = false
): void {
  playSound('achievement', soundEnabled, overrideForce, {
    rarity,
    bypassRateLimit: overrideForce
  });
}

export type FocusSoundCue =
  | 'focusStart'
  | 'focusComplete'
  | 'breakStart'
  | 'breakComplete'
  | 'sessionInterrupted';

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
  if (cue === 'focusComplete') {
    triggerHaptic('medium');
  } else if (cue === 'sessionInterrupted') {
    triggerHaptic('error');
  }

  const pack = normalizeSoundPack(activeSoundSettings.soundPack);
  if (pack === 'silent' || !globalSoundEnabled || !activeSoundSettings.masterEnabled) return;
  if (activeSoundSettings.volume <= 0) return;
  if (focusPrefs) {
    if (!focusPrefs.enabled) return;
    if (!focusPrefs[cue]) return;
  }

  const graph = ensureMasterGraph(false);
  if (!graph) return;

  const vol = Math.max(0.02, (activeSoundSettings.volume / 100) * 0.22);
  const voiceGain = allocateVoiceGain(graph.ctx, 'missionComplete', 0.7);
  if (!voiceGain) return;

  try {
    voiceGain.connect(graph.dryBus);
    const out: VoiceOut = {
      dry: voiceGain,
      wet: graph.wetBus,
      noiseBuffer: graph.noiseBuffer
    };
    const now = graph.ctx.currentTime;
    const rev = pack === 'minimal' ? 0.04 : 0.28;

    switch (cue) {
      case 'focusStart': {
        synthTone(graph.ctx, out, { startTime: now, duration: 0.18, freqStart: 98, freqEnd: 65, type: 'sine', peakGain: vol * 0.3, attack: 0.008, reverbSend: rev * 0.5 });
        synthTone(graph.ctx, out, { startTime: now + 0.01, duration: 0.22, freqStart: 293.66, type: 'sine', peakGain: vol * 0.38, attack: 0.018, reverbSend: rev });
        synthTone(graph.ctx, out, { startTime: now + 0.09, duration: 0.34, freqStart: 440, type: 'sine', peakGain: vol * 0.36, attack: 0.02, reverbSend: rev });
        break;
      }
      case 'focusComplete': {
        synthTone(graph.ctx, out, { startTime: now, duration: 0.28, freqStart: 82.41, freqEnd: 55, type: 'sine', peakGain: vol * 0.42, attack: 0.008, reverbSend: rev * 0.6 });
        synthTone(graph.ctx, out, { startTime: now + 0.01, duration: 0.26, freqStart: 440, type: 'sine', peakGain: vol * 0.42, attack: 0.02, reverbSend: rev });
        synthTone(graph.ctx, out, { startTime: now + 0.11, duration: 0.3, freqStart: 554.37, type: 'triangle', peakGain: vol * 0.36, attack: 0.02, reverbSend: rev });
        synthTone(graph.ctx, out, { startTime: now + 0.22, duration: 0.52, freqStart: 659.25, type: 'sine', peakGain: vol * 0.4, attack: 0.025, reverbSend: rev * 1.2 });
        break;
      }
      case 'breakStart': {
        synthTone(graph.ctx, out, { startTime: now, duration: 0.28, freqStart: 329.63, type: 'sine', peakGain: vol * 0.32, attack: 0.03, reverbSend: rev });
        synthTone(graph.ctx, out, { startTime: now + 0.14, duration: 0.4, freqStart: 246.94, type: 'sine', peakGain: vol * 0.28, attack: 0.035, reverbSend: rev });
        break;
      }
      case 'breakComplete': {
        synthTone(graph.ctx, out, { startTime: now, duration: 0.22, freqStart: 392, type: 'sine', peakGain: vol * 0.36, attack: 0.02, reverbSend: rev });
        synthTone(graph.ctx, out, { startTime: now + 0.12, duration: 0.36, freqStart: 587.33, type: 'sine', peakGain: vol * 0.38, attack: 0.02, reverbSend: rev });
        break;
      }
      case 'sessionInterrupted': {
        synthTone(graph.ctx, out, { startTime: now, duration: 0.2, freqStart: 185, freqEnd: 130, type: 'sine', peakGain: vol * 0.32, attack: 0.014, reverbSend: rev * 0.4 });
        break;
      }
    }
  } catch {
    // Silently skip if focus audio is unavailable
  }
}

// ---------------------------------------------------------------------------
// LEGACY TREE OPTIONAL AMBIENT WIND & LEAF RUSTLE (PURE WEB AUDIO, ZERO FILES)
// ---------------------------------------------------------------------------
export type LegacyWindSeason = 'spring' | 'summer' | 'autumn' | 'winter';

interface LegacyWindGraph {
  noiseSrc: AudioBufferSourceNode;
  bandFilter: BiquadFilterNode;
  lowFilter: BiquadFilterNode;
  lfo: OscillatorNode;
  lfoGain: GainNode;
  masterGain: GainNode;
}

let legacyWindNodes: LegacyWindGraph | null = null;
let legacyWindRequested = false;
let legacyWindSeason: LegacyWindSeason = 'autumn';
let lastRustleAtMs = 0;

function getSeasonalWindProfile(season: LegacyWindSeason): {
  bandHz: number;
  bandQ: number;
  lowHz: number;
  lfoHz: number;
  lfoDepth: number;
} {
  switch (season) {
    case 'winter':
      return { bandHz: 520, bandQ: 1.4, lowHz: 960, lfoHz: 0.14, lfoDepth: 190 };
    case 'autumn':
      return { bandHz: 390, bandQ: 1.05, lowHz: 780, lfoHz: 0.12, lfoDepth: 150 };
    case 'spring':
      return { bandHz: 460, bandQ: 0.95, lowHz: 860, lfoHz: 0.09, lfoDepth: 120 };
    case 'summer':
    default:
      return { bandHz: 340, bandQ: 0.85, lowHz: 680, lfoHz: 0.075, lfoDepth: 95 };
  }
}

function stopLegacyWindLoop(immediate = false): void {
  if (!legacyWindNodes) return;
  const nodes = legacyWindNodes;
  legacyWindNodes = null;
  try {
    const ctx = masterGraph?.ctx;
    if (ctx) {
      const now = ctx.currentTime;
      const fadeSec = immediate ? 0.08 : 0.75;
      nodes.masterGain.gain.cancelScheduledValues(now);
      nodes.masterGain.gain.setValueAtTime(Math.max(0.0001, nodes.masterGain.gain.value), now);
      nodes.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
      const stopAt = now + fadeSec + 0.05;
      try { nodes.noiseSrc.stop(stopAt); } catch {}
      try { nodes.lfo.stop(stopAt); } catch {}
    } else {
      try { nodes.noiseSrc.stop(); } catch {}
      try { nodes.lfo.stop(); } catch {}
    }
  } catch {
    // Ignore cleanup errors
  }
}

function startLegacyWindLoop(season: LegacyWindSeason, forceGesture = false): void {
  if (typeof document !== 'undefined' && document.hidden) return;
  const pack = normalizeSoundPack(activeSoundSettings.soundPack);
  if (pack === 'silent' || !activeSoundSettings.masterEnabled || activeSoundSettings.volume <= 0) {
    stopLegacyWindLoop();
    return;
  }

  const graph = ensureMasterGraph(forceGesture);
  if (!graph || !graph.noiseBuffer) return;

  const { ctx } = graph;
  const profile = getSeasonalWindProfile(season);
  const targetGain = Math.min(0.052, (activeSoundSettings.volume / 100) * (pack === 'minimal' ? 0.022 : 0.042));

  if (legacyWindNodes) {
    try {
      const now = ctx.currentTime;
      legacyWindNodes.bandFilter.frequency.setTargetAtTime(profile.bandHz, now, 0.35);
      legacyWindNodes.lowFilter.frequency.setTargetAtTime(profile.lowHz, now, 0.35);
      legacyWindNodes.lfo.frequency.setTargetAtTime(profile.lfoHz, now, 0.35);
      legacyWindNodes.masterGain.gain.setTargetAtTime(Math.max(0.0001, targetGain), now, 0.3);
    } catch {
      // Ignore param update error
    }
    return;
  }

  try {
    const now = ctx.currentTime;
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = graph.noiseBuffer;
    noiseSrc.loop = true;

    const bandFilter = ctx.createBiquadFilter();
    bandFilter.type = 'bandpass';
    bandFilter.frequency.setValueAtTime(profile.bandHz, now);
    bandFilter.Q.setValueAtTime(profile.bandQ, now);

    const lowFilter = ctx.createBiquadFilter();
    lowFilter.type = 'lowpass';
    lowFilter.frequency.setValueAtTime(profile.lowHz, now);
    lowFilter.Q.setValueAtTime(0.65, now);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(profile.lfoHz, now);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(profile.lfoDepth, now);
    lfo.connect(lfoGain);
    lfoGain.connect(bandFilter.frequency);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(targetGain, now + 1.2);

    noiseSrc.connect(bandFilter);
    bandFilter.connect(lowFilter);
    lowFilter.connect(masterGain);
    masterGain.connect(graph.dryBus);

    // Subtle soft reverb bloom in cinematic pack
    if (pack === 'cinematic') {
      const wetSend = ctx.createGain();
      wetSend.gain.setValueAtTime(0.28, now);
      masterGain.connect(wetSend);
      wetSend.connect(graph.wetBus);
    }

    noiseSrc.start(now);
    lfo.start(now);

    legacyWindNodes = {
      noiseSrc,
      bandFilter,
      lowFilter,
      lfo,
      lfoGain,
      masterGain
    };
  } catch {
    legacyWindNodes = null;
  }
}

export function syncLegacyWindLoop(
  enabled: boolean,
  season: LegacyWindSeason = 'autumn',
  forceGesture = false
): void {
  legacyWindRequested = Boolean(enabled);
  legacyWindSeason = season;

  const pack = normalizeSoundPack(activeSoundSettings.soundPack);
  if (
    enabled &&
    pack !== 'silent' &&
    activeSoundSettings.masterEnabled &&
    activeSoundSettings.volume > 0
  ) {
    startLegacyWindLoop(season, forceGesture);
  } else {
    stopLegacyWindLoop();
  }
}

export function updateLegacyWindIntensity(windStrength01: number): void {
  if (!legacyWindNodes || !masterGraph) return;
  try {
    const clamped = Math.max(0, Math.min(1, windStrength01));
    const profile = getSeasonalWindProfile(legacyWindSeason);
    const now = masterGraph.ctx.currentTime;
    legacyWindNodes.bandFilter.frequency.setTargetAtTime(
      profile.bandHz * (0.82 + clamped * 0.45),
      now,
      0.4
    );
  } catch {
    // Ignore modulation errors
  }
}

export function playLeafRustle(soundEnabled: boolean = true): void {
  const pack = normalizeSoundPack(activeSoundSettings.soundPack);
  if (!soundEnabled || !activeSoundSettings.masterEnabled || pack === 'silent') return;
  if (activeSoundSettings.volume <= 0 || !activeSoundSettings.categories.interface) return;

  const nowMs = Date.now();
  if (nowMs - lastRustleAtMs < 240) return;
  lastRustleAtMs = nowMs;

  const graph = ensureMasterGraph(false);
  if (!graph || !graph.noiseBuffer) return;

  const voiceGain = allocateVoiceGain(graph.ctx, 'click', 0.24);
  if (!voiceGain) return;

  try {
    const { ctx } = graph;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = graph.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1450, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.16);
    filter.Q.setValueAtTime(1.8, now);

    const env = ctx.createGain();
    const vol = Math.max(0.008, (activeSoundSettings.volume / 100) * (pack === 'minimal' ? 0.025 : 0.045));
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.035);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);

    src.connect(filter);
    filter.connect(env);
    env.connect(voiceGain);
    voiceGain.connect(graph.dryBus);

    src.start(now, Math.random() * 0.8, 0.23);
  } catch {
    // Silently skip if audio is unavailable
  }
}

