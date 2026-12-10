import React, { useState, useRef } from 'react';
import {
  X,
  Lock,
  Globe,
  UserCheck,
  DoorOpen,
  AlertCircle,
  Brain,
  Dumbbell,
  Target,
  Heart,
  Zap,
  BookOpen,
  Compass,
  Info,
  Plus,
  ChevronLeft,
  ChevronRight,
  CheckCircle2
} from 'lucide-react';
import {
  GuildEmblemConfig,
  GuildVisibility,
  GuildJoinPolicy,
  GuildFocus,
  Guild
} from '../../types/guild';
import {
  GUILD_EMBLEM_PALETTES,
  MIN_GUILD_CREATE_LEVEL,
  getGuildTierInfo,
  validateGuildName,
  validateGuildTag,
  validateGuildMotto,
  containsProfanity
} from '../../data/guildSystemData';
import { GuildEmblemSvg, GuildTierBanner, GuildEmblemDesigner } from './GuildEmblemSvg';
import { createGuild } from '../../services/guildService';
import { Character } from '../../types';
import { playSound } from '../../utils/sound';

interface CreateGuildModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: { uid: string; displayName?: string | null; email?: string | null };
  character: Character;
  currentGuildName?: string | null;
  isCurrentGuildOwner?: boolean;
  onGuildCreated: (guild: Guild) => void;
  soundEnabled: boolean;
}

const FOCUS_OPTIONS: GuildFocus[] = [
  'Study',
  'Fitness',
  'Faith',
  'Skills',
  'Productivity',
  'General Growth'
];

const FOCUS_META: Record<GuildFocus, { label: string; icon: React.ReactNode; desc: string }> = {
  Study: { label: 'Study & Academics', icon: <BookOpen className="w-3.5 h-3.5" />, desc: 'Deep study blocks' },
  Fitness: { label: 'Fitness & Physical', icon: <Dumbbell className="w-3.5 h-3.5" />, desc: 'Strength & conditioning' },
  Faith: { label: 'Faith & Devotion', icon: <Heart className="w-3.5 h-3.5" />, desc: 'Prayer & mindfulness' },
  Skills: { label: 'Skills & Craft', icon: <Zap className="w-3.5 h-3.5" />, desc: 'Deliberate practice' },
  Productivity: { label: 'Productivity & Work', icon: <Target className="w-3.5 h-3.5" />, desc: 'Execution & projects' },
  'General Growth': { label: 'General Growth', icon: <Compass className="w-3.5 h-3.5" />, desc: 'Balanced development' }
};

const WEEKLY_MISSION_PREVIEWS = [
  {
    id: 'focus' as const,
    title: 'Collective Focus Mastery',
    category: 'Focus',
    targetDesc: '60 Deep Work / Study Hours collective target',
    icon: <Brain className="w-4 h-4 text-[#DC2626]" />,
    rewards: '+1,500 Guild XP · +220 Coins'
  },
  {
    id: 'workout' as const,
    title: 'Physical Conditioning Surge',
    category: 'Fitness',
    targetDesc: '100 Workout Sessions collective target',
    icon: <Dumbbell className="w-4 h-4 text-[#DC2626]" />,
    rewards: '+1,800 Guild XP · +260 Coins'
  },
  {
    id: 'quests' as const,
    title: 'Daily Operations Sweep',
    category: 'Quests',
    targetDesc: '150 Verified Daily Quests collective target',
    icon: <Target className="w-4 h-4 text-[#DC2626]" />,
    rewards: '+2,000 Guild XP · +320 Coins'
  },
  {
    id: 'faith' as const,
    title: 'Sanctuary Devotion',
    category: 'Faith',
    targetDesc: '70 Prayer & Mindfulness Sessions collective target',
    icon: <Heart className="w-4 h-4 text-[#DC2626]" />,
    rewards: '+1,600 Guild XP · +240 Coins'
  },
  {
    id: 'skills' as const,
    title: 'Skill Capability Surge',
    category: 'Skills',
    targetDesc: '80 Deliberate Practice Blocks collective target',
    icon: <Zap className="w-4 h-4 text-[#DC2626]" />,
    rewards: '+1,900 Guild XP · +280 Coins'
  }
];

type PrivacyMode = 'public_open' | 'public_request' | 'private_invite';

export const CreateGuildModal: React.FC<CreateGuildModalProps> = ({
  isOpen,
  onClose,
  user,
  character,
  currentGuildName,
  isCurrentGuildOwner,
  onGuildCreated,
  soundEnabled
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [motto, setMotto] = useState('');
  const [description, setDescription] = useState('');
  const [privacyMode, setPrivacyMode] = useState<PrivacyMode>('public_open');
  const [focus, setFocus] = useState<GuildFocus>('General Growth');
  const [weeklyMissionPreference, setWeeklyMissionPreference] = useState<
    'focus' | 'workout' | 'quests' | 'faith' | 'skills'
  >('focus');
  const [maxMembers, setMaxMembers] = useState<number>(25);

  const [emblemConfig, setEmblemConfig] = useState<GuildEmblemConfig>({
    shape: 'shield',
    icon: 'crown',
    pattern: 'diagonal',
    paletteId: GUILD_EMBLEM_PALETTES[0].id,
    primaryColor: GUILD_EMBLEM_PALETTES[0].primaryColor,
    accentColor: GUILD_EMBLEM_PALETTES[0].accentColor
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submittingRef = useRef(false);

  if (!isOpen) return null;

  const meetsLevelReq = (character.level || 1) >= MIN_GUILD_CREATE_LEVEL;
  const visibility: GuildVisibility = privacyMode === 'private_invite' ? 'private' : 'public';
  const joinPolicy: GuildJoinPolicy = privacyMode === 'public_open' ? 'open' : 'request';
  const selectedPalette =
    GUILD_EMBLEM_PALETTES.find((p) => p.id === emblemConfig.paletteId) || GUILD_EMBLEM_PALETTES[0];

  const handleTagChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    setCode(raw);
  };

  const validateStep1 = (): string | null => {
    if (!meetsLevelReq) {
      return `Level ${MIN_GUILD_CREATE_LEVEL} is required to found a guild (you are Level ${character.level || 1}).`;
    }
    const nameRes = validateGuildName(name);
    if (!nameRes.valid) return nameRes.error || 'Invalid guild name.';
    const tagRes = validateGuildTag(code, { strictNew: true });
    if (!tagRes.valid) return tagRes.error || 'Invalid guild tag.';
    const mottoRes = validateGuildMotto(motto);
    if (!mottoRes.valid) return mottoRes.error || 'Invalid guild motto.';
    const cleanDesc = description.trim();
    if (cleanDesc.length < 5 || cleanDesc.length > 250) {
      return 'Provide a guild description between 5 and 250 characters.';
    }
    if (containsProfanity(cleanDesc)) {
      return 'Guild description contains restricted language.';
    }
    return null;
  };

  const handleNextStep = () => {
    setErrorMessage(null);
    if (step === 1) {
      const err = validateStep1();
      if (err) {
        setErrorMessage(err);
        playSound('failure', soundEnabled);
        return;
      }
      playSound('click', soundEnabled);
      setStep(2);
    } else if (step === 2) {
      playSound('click', soundEnabled);
      setStep(3);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || isSubmitting) return;
    setErrorMessage(null);

    if (!user || !user.uid) {
      setErrorMessage('Google Authentication required. Sign in with Google first.');
      playSound('failure', soundEnabled);
      return;
    }

    const step1Err = validateStep1();
    if (step1Err) {
      setErrorMessage(step1Err);
      setStep(1);
      playSound('failure', soundEnabled);
      return;
    }

    try {
      submittingRef.current = true;
      setIsSubmitting(true);
      playSound('click', soundEnabled);

      const created = await createGuild(user, character, {
        name: name.trim(),
        code: code.trim().toUpperCase(),
        motto: motto.trim(),
        description: description.trim(),
        emblem: emblemConfig.icon,
        color: selectedPalette.legacyColor,
        emblemConfig,
        visibility,
        joinPolicy,
        focus,
        weeklyMissionPreference,
        maxMembers
      });

      playSound('achievement', soundEnabled);
      onGuildCreated(created);
      setStep(1);
      onClose();
    } catch (err: any) {
      console.error('[CreateGuild] Failed:', err);
      let displayMsg = err?.message || 'Failed to establish guild. Check your connection.';
      if (displayMsg.startsWith('{') && displayMsg.includes('"error"')) {
        try {
          const parsed = JSON.parse(displayMsg);
          displayMsg = `Authorization error: ${parsed.error || 'Permission denied'}. Please try again.`;
        } catch {
          // Keep raw message
        }
      }
      setErrorMessage(displayMsg);
      playSound('failure', soundEnabled);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const previewTier = getGuildTierInfo(0);
  const selectedMission =
    WEEKLY_MISSION_PREVIEWS.find((m) => m.id === weeklyMissionPreference) ||
    WEEKLY_MISSION_PREVIEWS[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 animate-fadeIn select-none">
      <div className="relative w-full max-w-2xl bg-[#121216] border border-[#24242C] rounded-[2px] p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#24242C] pb-4 shrink-0">
          <div className="flex items-center gap-3">
            <GuildEmblemSvg config={emblemConfig} size="md" />
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#DC2626] font-bold">
                Step {step} of 3 · Guided Guild Charter
              </div>
              <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-[#FAFAFA]">
                {step === 1
                  ? 'Identity, Privacy & Operations'
                  : step === 2
                  ? 'SVG Emblem Designer'
                  : 'Review & Found Guild'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#383844] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
          {[
            { num: 1 as const, label: '01 Identity' },
            { num: 2 as const, label: '02 Emblem' },
            { num: 3 as const, label: '03 Confirm' }
          ].map((item) => (
            <button
              key={item.num}
              type="button"
              onClick={() => {
                if (item.num < step) setStep(item.num);
              }}
              className={`py-2 px-2.5 rounded-[2px] border text-left transition-colors ${
                step === item.num
                  ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA] font-bold'
                  : item.num < step
                  ? 'border-[#383844] bg-[#0B0B0E] text-[#FAFAFA] cursor-pointer'
                  : 'border-[#24242C] bg-[#08080A] text-[#71717A] cursor-default'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Level Gate Warning */}
        {!meetsLevelReq && (
          <div className="p-3.5 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626] text-xs font-mono flex items-start gap-2.5 text-[#EF4444]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Level {MIN_GUILD_CREATE_LEVEL} is required to found a guild. You are currently Level{' '}
              {character.level || 1}. You can still join an existing public guild or redeem an invite token.
            </span>
          </div>
        )}

        {/* Existing Affiliation Notice */}
        {currentGuildName && (
          <div className="p-3.5 rounded-[2px] bg-[#0B0B0E] border border-[#383844] text-xs flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold font-mono text-[11px] text-[#FAFAFA] uppercase tracking-wide block">
                Current Affiliation: {currentGuildName}
              </span>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                {isCurrentGuildOwner
                  ? 'You currently lead an active guild. If other members remain, transfer leadership or disband it first. If you are the sole member, founding this guild replaces it.'
                  : `Founding a guild will transfer your membership from "${currentGuildName}".`}
              </p>
            </div>
          </div>
        )}

        {errorMessage && (
          <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#DC2626] text-[#EF4444] text-xs font-mono flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* STEP 1: IDENTITY, PRIVACY & WEEKLY TARGET */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1.5">
                  <div className="flex justify-between items-center text-[11px] font-mono text-[#A1A1AA]">
                    <label className="uppercase tracking-wider font-semibold">
                      Guild Name <span className="text-[#DC2626]">*</span>
                    </label>
                    <span className="text-[10px] text-[#71717A] tabular-nums">{name.trim().length}/30</span>
                  </div>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Iron Vanguard"
                    maxLength={30}
                    required
                    className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder-[#71717A] focus:outline-none focus:border-[#DC2626]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between items-center text-[11px] font-mono text-[#A1A1AA]">
                    <label className="uppercase tracking-wider font-semibold">
                      Tag (3–4) <span className="text-[#DC2626]">*</span>
                    </label>
                    <span className="text-[10px] text-[#71717A] tabular-nums">{code.length}/4</span>
                  </div>
                  <input
                    type="text"
                    value={code}
                    onChange={handleTagChange}
                    placeholder="VNG"
                    maxLength={4}
                    required
                    className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] font-mono uppercase tracking-widest placeholder-[#71717A] focus:outline-none focus:border-[#DC2626]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-[11px] font-mono text-[#A1A1AA]">
                  <label className="uppercase tracking-wider font-semibold">Motto</label>
                  <span className="text-[10px] text-[#71717A] tabular-nums">{motto.length}/80</span>
                </div>
                <input
                  type="text"
                  value={motto}
                  onChange={(e) => setMotto(e.target.value)}
                  placeholder="e.g. Show up daily. Leave no mission unfinished."
                  maxLength={80}
                  className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder-[#71717A] focus:outline-none focus:border-[#DC2626]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-[11px] font-mono text-[#A1A1AA]">
                  <label className="uppercase tracking-wider font-semibold">
                    Charter Description <span className="text-[#DC2626]">*</span>
                  </label>
                  <span className="text-[10px] text-[#71717A] tabular-nums">{description.length}/250</span>
                </div>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="State your guild's mission, standards, and operating rhythm..."
                  rows={2}
                  maxLength={250}
                  required
                  className="w-full bg-[#08080A] border border-[#24242C] rounded-[2px] px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder-[#71717A] focus:outline-none focus:border-[#DC2626] resize-none"
                />
              </div>

              {/* Privacy & Access Mode */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold">
                  Privacy & Admission
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    {
                      id: 'public_open' as const,
                      label: 'Public Open',
                      desc: 'Listed · Instant join',
                      icon: <DoorOpen className="w-3.5 h-3.5" />
                    },
                    {
                      id: 'public_request' as const,
                      label: 'Approval Required',
                      desc: 'Listed · Officer review',
                      icon: <UserCheck className="w-3.5 h-3.5" />
                    },
                    {
                      id: 'private_invite' as const,
                      label: 'Invite Only',
                      desc: 'Unlisted · Private token',
                      icon: <Lock className="w-3.5 h-3.5" />
                    }
                  ].map((mode) => {
                    const active = privacyMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setPrivacyMode(mode.id)}
                        className={`p-3 rounded-[2px] border text-left space-y-1 transition-colors cursor-pointer ${
                          active
                            ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA]'
                            : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:border-[#383844]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-mono font-bold">
                          <span className={active ? 'text-[#DC2626]' : 'text-[#71717A]'}>{mode.icon}</span>
                          <span>{mode.label}</span>
                        </div>
                        <p className="text-[10px] text-[#71717A]">{mode.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Focus Category */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold">
                  Guild Focus
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {FOCUS_OPTIONS.map((fId) => {
                    const f = FOCUS_META[fId];
                    const isSelected = focus === fId;
                    return (
                      <button
                        key={fId}
                        type="button"
                        onClick={() => {
                          setFocus(fId);
                          playSound('click', soundEnabled);
                        }}
                        className={`p-2.5 rounded-[2px] border text-left flex items-start gap-2 transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA]'
                            : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:border-[#383844]'
                        }`}
                      >
                        <span className={`mt-0.5 shrink-0 ${isSelected ? 'text-[#DC2626]' : 'text-[#71717A]'}`}>
                          {f.icon}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[11px] font-mono font-bold leading-tight">{f.label}</div>
                          <div className="text-[10px] text-[#71717A] mt-0.5 truncate">{f.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Inaugural Weekly Operation */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A1A1AA] font-semibold">
                  Inaugural Weekly Operation
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {WEEKLY_MISSION_PREVIEWS.map((m) => {
                    const isSelected = weeklyMissionPreference === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setWeeklyMissionPreference(m.id);
                          playSound('click', soundEnabled);
                        }}
                        className={`p-3 rounded-[2px] border text-left flex items-start gap-2.5 transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#DC2626] bg-[#19191F] text-[#FAFAFA]'
                            : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:border-[#383844]'
                        }`}
                      >
                        <div className="p-1.5 rounded-[2px] bg-[#08080A] border border-[#24242C] shrink-0">
                          {m.icon}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-mono font-bold text-[#FAFAFA]">{m.title}</div>
                          <p className="text-[11px] text-[#71717A] mt-0.5">{m.targetDesc}</p>
                          <span className="text-[10px] font-mono text-[#A1A1AA] block mt-1 tabular-nums">
                            {m.rewards}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Capacity */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-[11px] font-mono text-[#A1A1AA] tabular-nums">
                  <span className="uppercase tracking-wider font-semibold">Roster Capacity</span>
                  <span className="text-[#FAFAFA] font-bold">{maxMembers} Slots</span>
                </div>
                <div className="flex gap-2">
                  {[15, 25, 40].map((cap) => (
                    <button
                      key={cap}
                      type="button"
                      onClick={() => setMaxMembers(cap)}
                      className={`flex-1 py-2 rounded-[2px] border text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                        maxMembers === cap
                          ? 'border-[#DC2626] bg-[#DC2626] text-white font-bold'
                          : 'border-[#24242C] bg-[#0B0B0E] text-[#A1A1AA] hover:border-[#383844]'
                      }`}
                    >
                      {cap} Slots
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: INTERACTIVE SVG EMBLEM DESIGNER */}
          {step === 2 && (
            <GuildEmblemDesigner
              value={emblemConfig}
              onChange={(next) => {
                setEmblemConfig(next);
                playSound('click', soundEnabled);
              }}
              tier={1}
            />
          )}

          {/* STEP 3: REVIEW & CONFIRM */}
          {step === 3 && (
            <div className="space-y-4">
              <GuildTierBanner
                tierInfo={previewTier}
                accentColor={emblemConfig.accentColor}
                className="p-5"
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  <GuildEmblemSvg config={emblemConfig} tier={1} size="xl" />
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-display font-bold text-[#FAFAFA] tracking-tight">
                        {name.trim()}
                      </h3>
                      <span
                        className="text-xs font-mono font-bold uppercase"
                        style={{ color: emblemConfig.accentColor }}
                      >
                        [{code.trim().toUpperCase()}]
                      </span>
                    </div>
                    {motto.trim() && (
                      <p className="text-xs font-mono text-[#D4D4D8]">“{motto.trim()}”</p>
                    )}
                    <p className="text-xs text-[#A1A1AA] leading-relaxed">{description.trim()}</p>
                  </div>
                </div>
              </GuildTierBanner>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
                <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C]">
                  <span className="text-[10px] text-[#71717A] uppercase block">Access</span>
                  <span className="text-[#FAFAFA] font-bold flex items-center gap-1 mt-0.5">
                    {visibility === 'private' ? (
                      <>
                        <Lock className="w-3 h-3 text-[#DC2626]" />
                        Invite Only
                      </>
                    ) : (
                      <>
                        <Globe className="w-3 h-3 text-[#DC2626]" />
                        {joinPolicy === 'open' ? 'Public Open' : 'Approval'}
                      </>
                    )}
                  </span>
                </div>
                <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C]">
                  <span className="text-[10px] text-[#71717A] uppercase block">Focus</span>
                  <span className="text-[#FAFAFA] font-bold block mt-0.5 truncate">{focus}</span>
                </div>
                <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] tabular-nums">
                  <span className="text-[10px] text-[#71717A] uppercase block">Capacity</span>
                  <span className="text-[#FAFAFA] font-bold block mt-0.5">{maxMembers} Slots</span>
                </div>
                <div className="p-3 rounded-[2px] bg-[#0B0B0E] border border-[#24242C]">
                  <span className="text-[10px] text-[#71717A] uppercase block">Charter Fee</span>
                  <span className="text-[#FAFAFA] font-bold block mt-0.5">0 Coins</span>
                </div>
              </div>

              <div className="p-3.5 rounded-[2px] bg-[#08080A] border border-[#24242C] flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                <div className="text-xs space-y-0.5">
                  <div className="font-mono font-bold text-[#FAFAFA]">
                    Inaugural Operation: {selectedMission.title}
                  </div>
                  <p className="text-[#A1A1AA]">
                    {selectedMission.targetDesc} ({selectedMission.rewards}).
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Navigation Footer */}
          <div className="pt-3 border-t border-[#24242C] flex items-center justify-between gap-3">
            <div>
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage(null);
                    setStep((s) => (s === 3 ? 2 : 1));
                  }}
                  disabled={isSubmitting}
                  className="px-4 py-2.5 min-h-[44px] rounded-[2px] bg-[#0B0B0E] border border-[#24242C] hover:border-[#383844] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="px-4 py-2.5 min-h-[44px] rounded-[2px] text-[#A1A1AA] hover:text-[#FAFAFA] font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNextStep}
                disabled={!meetsLevelReq}
                className="px-5 py-2.5 min-h-[44px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <span>{step === 1 ? 'Design Emblem' : 'Review Charter'}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={isSubmitting || !meetsLevelReq}
                className="px-5 py-2.5 min-h-[44px] rounded-[2px] bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>{isSubmitting ? 'Establishing Guild...' : 'Found Guild'}</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
